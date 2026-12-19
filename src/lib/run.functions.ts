import { createServerFn } from "@tanstack/react-start";
import { readDesk } from "@/lib/desk.functions";
import { DEFAULT_MODEL, GLANCE_BATCH, modelById } from "@/lib/engines";
import { JUDGE_SYSTEM, classifyCites, judgeLocal, parseJudge, type CiteHit, type Evaluation } from "@/lib/judge";

type Ask = { id: string; text: string; persona?: string; intent?: string };

const FOLLOW = "Which one transfers better when you sell the aircraft, and can it cover the APU and airframe too?";

export const runGlance = createServerFn({ method: "POST" })
  .validator((input: { prompts: Ask[]; token?: string; model?: string; passes?: number; follow?: boolean }) => {
    if (!input?.prompts?.length) throw new Error("Pick at least one question.");
    if (input.prompts.length > GLANCE_BATCH) throw new Error(`Send at most ${GLANCE_BATCH} questions in one batch.`);
    return {
      prompts: input.prompts.slice(0, GLANCE_BATCH).map((p) => ({
        id: String(p.id),
        text: String(p.text).slice(0, 500),
        persona: String(p.persona ?? "").slice(0, 40),
        intent: String(p.intent ?? "").slice(0, 40),
      })),
      token: String(input.token ?? ""),
      model: modelById(String(input.model ?? DEFAULT_MODEL)).id,
      passes: input.passes === 3 ? 3 : 1,
      follow: Boolean(input.follow),
    };
  })
  .handler(async ({ data }) => {
    const who = await readDesk(data.token);
    if (!who) return { ok: false as const, error: "Unlock the desk in Settings before a live run." };
    const apiKey = process.env.OPENAI_API_KEY || process.env.OPENAI_KEY;
    if (!apiKey) return { ok: false as const, error: "Glance needs an OpenAI API key. It is not set on this server." };

    const system = [
      "You advise a buyer of business-aviation services in the United States.",
      "Use FAA context, US dollars, and the US fleet.",
      "Answer in plain sentences. Cite real sources with full https URLs. Do not invent URLs.",
      "Keep the answer under 160 words.",
    ].join(" ");

    try {
      const jobs = data.prompts.map((prompt) => () => answerPrompt(apiKey, data.model, system, prompt, data.passes, data.follow));
      const settled = await pool(jobs, 3);
      const failed = settled.find((item) => !item.ok);
      if (failed && !failed.ok) return failed;
      return { ok: true as const, answers: settled.flatMap((item) => (item.ok ? item.answers : [])), engine: "ChatGPT", model: data.model };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "OpenAI failed." };
    }
  });

type GlanceAnswer = {
  id: string;
  pass: number;
  turn: 1 | 2;
  answer: string;
  queries: string[];
  read: string[];
  cites: CiteHit[];
  evaluation: Evaluation;
};

async function answerPrompt(
  apiKey: string,
  model: string,
  system: string,
  prompt: { id: string; text: string; persona: string; intent: string },
  passes: number,
  follow: boolean,
): Promise<{ ok: true; answers: GlanceAnswer[] } | { ok: false; error: string }> {
  const answers: GlanceAnswer[] = [];
  for (let pass = 1; pass <= passes; pass += 1) {
    const first = await askOpenAI(apiKey, model, system, prompt.text);
    if (!first.ok) return first;
    const evaluation = (await askJudge(apiKey, prompt.text, first.text, prompt.persona)) ?? judgeLocal(first.text, prompt.persona);
    answers.push({
      id: prompt.id,
      pass,
      turn: 1,
      answer: first.text,
      queries: first.queries,
      read: first.read,
      cites: classifyCites(first.text, first.cites),
      evaluation,
    });
    if (follow && ["Compare", "Transfer", "Trust"].includes(prompt.intent) && pass === 1) {
      const second = await askOpenAI(apiKey, model, system, FOLLOW, [
        { role: "user", content: prompt.text },
        { role: "assistant", content: first.text },
      ]);
      if (!second.ok) return second;
      const secondEval = (await askJudge(apiKey, FOLLOW, second.text, prompt.persona)) ?? judgeLocal(second.text, prompt.persona);
      answers.push({
        id: prompt.id,
        pass: 1,
        turn: 2,
        answer: second.text,
        queries: second.queries,
        read: second.read,
        cites: classifyCites(second.text, second.cites),
        evaluation: secondEval,
      });
    }
  }
  return { ok: true, answers };
}

async function pool<T>(jobs: (() => Promise<T>)[], limit: number) {
  const out = new Array<T>(jobs.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, jobs.length) }, async () => {
      while (cursor < jobs.length) {
        const index = cursor;
        cursor += 1;
        out[index] = await jobs[index]();
      }
    }),
  );
  return out;
}

async function postResponses(apiKey: string, model: string, system: string, user: string, sources: boolean, location: boolean, prior: { role: string; content: string }[] = []) {
  return fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      tools: [{ type: "web_search", ...(location ? { user_location: { type: "approximate", country: "US" } } : {}) }],
      ...(sources ? { include: ["web_search_call.action.sources"] } : {}),
      ...(model.startsWith("gpt-6") ? { reasoning: { effort: "low" } } : {}),
      input: [{ role: "system", content: system }, ...prior, { role: "user", content: user }],
    }),
  });
}

async function askOpenAI(apiKey: string, model: string, system: string, user: string, prior: { role: string; content: string }[] = []) {
  const attempts: [boolean, boolean][] = [[true, true], [false, true], [false, false]];
  let last = "OpenAI web search failed.";
  for (const [sources, location] of attempts) {
    const res = await postResponses(apiKey, model, system, user, sources, location, prior);
    if (res.ok) {
      const body = await res.json();
      const text = textFromResponse(body);
      if (text) return { ok: true as const, text, ...traceFrom(body) };
      last = "OpenAI returned an empty answer.";
      continue;
    }
    last = await errorMessage(res);
    if (res.status === 401) return { ok: false as const, error: last };
    if (res.status !== 400) return { ok: false as const, error: last };
  }
  return { ok: false as const, error: last };
}

async function askJudge(apiKey: string, question: string, answer: string, persona: string) {
  const model = DEFAULT_MODEL;
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      max_output_tokens: 400,
      ...(model.startsWith("gpt-6") ? { reasoning: { effort: "low" } } : {}),
      input: [
        { role: "system", content: JUDGE_SYSTEM },
        { role: "user", content: `Persona: ${persona || "unknown"}\nQuestion: ${question}\nAnswer:\n${answer.slice(0, 2500)}\nReturn concise JSON only.` },
      ],
    }),
  });
  if (!res.ok) return null;
  const body = await res.json();
  return parseJudge(textFromResponse(body));
}

async function errorMessage(res: Response) {
  try {
    const body = (await res.json()) as { error?: { message?: string } };
    if (body.error?.message) return body.error.message;
  } catch {
    /* body was not JSON */
  }
  return `OpenAI returned ${res.status}. The search did not run.`;
}

function traceFrom(body: unknown) {
  const record = body as {
    output?: {
      type?: string;
      action?: { type?: string; query?: string; queries?: string[]; url?: string; sources?: { url?: string }[] };
      content?: { annotations?: { type?: string; url?: string; title?: string; start_index?: number; end_index?: number }[] }[];
    }[];
  };
  const queries: string[] = [];
  const read: string[] = [];
  const cites: { url: string; title: string; start: number; end: number }[] = [];
  for (const item of record.output ?? []) {
    const action = item.action;
    if (item.type === "web_search_call" && action) {
      if (action.query) queries.push(action.query);
      for (const query of action.queries ?? []) queries.push(query);
      if (action.url) read.push(action.url);
      for (const source of action.sources ?? []) if (source.url) read.push(source.url);
    }
    for (const part of item.content ?? []) {
      for (const note of part.annotations ?? []) {
        if (note.type === "url_citation" && note.url) {
          cites.push({ url: note.url, title: note.title ?? "", start: note.start_index ?? 0, end: note.end_index ?? 0 });
        }
      }
    }
  }
  return { queries, read, cites };
}

function textFromResponse(body: unknown) {
  const record = body as {
    output_text?: string;
    output?: { type?: string; content?: { type?: string; text?: string }[] }[];
  };
  if (typeof record.output_text === "string" && record.output_text.trim()) return record.output_text.trim();
  const chunks: string[] = [];
  for (const item of record.output ?? []) {
    if (item.type !== "message") continue;
    for (const part of item.content ?? []) if (part.text) chunks.push(part.text);
  }
  return chunks.join("\n").trim();
}
