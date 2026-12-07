import { createServerFn } from "@tanstack/react-start";
import { readDesk } from "@/lib/desk.functions";
import { DEFAULT_MODEL, GLANCE_BATCH, modelById } from "@/lib/engines";

type Ask = { id: string; text: string };

export const runGlance = createServerFn({ method: "POST" })
  .validator((input: { prompts: Ask[]; rivals: string[]; unit: string; token?: string; model?: string }) => {
    if (!input?.prompts?.length) throw new Error("Pick at least one question.");
    if (input.prompts.length > GLANCE_BATCH) throw new Error(`Send at most ${GLANCE_BATCH} questions in one batch.`);
    return {
      prompts: input.prompts.slice(0, GLANCE_BATCH).map((p) => ({ id: String(p.id), text: String(p.text).slice(0, 500) })),
      rivals: (input.rivals ?? []).slice(0, 8).map((r) => String(r).slice(0, 80)),
      unit: String(input.unit ?? "").slice(0, 120),
      token: String(input.token ?? ""),
      model: modelById(String(input.model ?? DEFAULT_MODEL)).id,
    };
  })
  .handler(async ({ data }) => {
    const who = await readDesk(data.token);
    if (!who) {
      return { ok: false as const, error: "Unlock the desk in Settings before a live run." };
    }
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return { ok: false as const, error: "Glance needs an OpenAI API key. It is not set on this server." };
    }

    const system = [
      "You advise on business aviation in the United States.",
      "The person asking is located in the United States. Use FAA context, US dollars, and the US fleet.",
      "Answer in plain sentences a director of maintenance or an owner would trust.",
      "Name real providers when they fit, including independents such as JSSI, Traxxall, AviatorMX, and Conklin & de Decker.",
      "Cite real sources with full https URLs. Do not invent URLs.",
      "Keep the answer under 160 words.",
    ].join(" ");

    const answers: { id: string; answer: string }[] = [];
    const queue = [...data.prompts];
    const workers = Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length) {
        const prompt = queue.shift();
        if (!prompt) return;
        const user = `Unit: ${data.unit}. Peers in view: ${data.rivals.join(", ") || "none specified"}.\n\nQuestion: ${prompt.text}`;
        const answer = await askOpenAI(apiKey, data.model, system, user);
        if (!answer.ok) throw new Error(answer.error);
        answers.push({ id: prompt.id, answer: answer.text });
      }
    });
    try {
      await Promise.all(workers);
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : "OpenAI failed." };
    }
    return { ok: true as const, answers, engine: "ChatGPT", model: data.model };
  });

async function askOpenAI(apiKey: string, model: string, system: string, user: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const headers = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
  const searched = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      tools: [{ type: "web_search" }],
      ...(model.startsWith("gpt-6") ? { reasoning: { effort: "low" } } : {}),
      input: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });

  if (searched.ok) {
    const body = await searched.json();
    const text = textFromResponse(body);
    if (text) return { ok: true, text };
  }

  if (searched.status === 401) {
    return { ok: false, error: "OpenAI rejected the key." };
  }

  const chat = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 700,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!chat.ok) {
    return { ok: false, error: `OpenAI returned ${chat.status}. Try fewer questions.` };
  }
  const body = (await chat.json()) as { choices?: { message?: { content?: string } }[] };
  const text = body.choices?.[0]?.message?.content?.trim();
  if (!text) return { ok: false, error: "OpenAI returned an empty answer." };
  return { ok: true, text };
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
    for (const part of item.content ?? []) {
      if (part.text) chunks.push(part.text);
    }
  }
  return chunks.join("\n").trim();
}
