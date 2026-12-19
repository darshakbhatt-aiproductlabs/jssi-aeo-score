import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GuideButton } from "@/components/guide";
import { useFocus } from "@/components/shell";
import { promptsFor } from "@/data/prompts";
import { chainCoverage, fieldSplit, movement } from "@/lib/field";
import { buildReport } from "@/lib/report";
import { probeAccess, probePages } from "@/lib/site.functions";
import { engineStatus } from "@/lib/desk.functions";
import { engineLine, planBadge, type EngineStatus } from "@/lib/engines";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/next")({
  component: NextPage,
});

const now = [
  ["Buyer decision stages", "Compare and select, trust and transfer, pricing, and operations. A shared recommendation beside the manufacturer is not a loss."],
  ["Truth card", "A sentence that says JSSI builds the engine, is an insurer, or wins by being cheapest is marked false."],
  ["The chain", "Conklin, then financing, then the program, then tracking, then the part. Each question is tagged with that moment and that person."],
  ["One question, one page", "The action names the question, the hosts that outrank jetsupport.com, and the sentence the page has to say."],
  ["Two models", "The same question can be asked of a second ChatGPT model. A split is shown side by side and is not briefed as the market."],
  ["llms.txt", "One check, on the report, for https://jetsupport.com/llms.txt. It is not a step on every page."],
  ["Page against page", "What to do next matches a losing question to a real sitemap URL, or says to create a new page. It can compare the winning URL with yours: first 100 words, table, list, FAQ, date, schema, Tip-to-Tail, and transfer."],
  ["Owned domains", "A citation on jetsupport.com, jssi.com, traxxall.com, aviatormx.com, or conklindd.com counts as owned. The exact domain is still shown."],
];

const refused = [
  ["Prompt volume", "Athena and Ahrefs weight a question by how often it is searched. An engine program is chosen once, at acquisition. Volume would call that a small topic."],
  ["One share-of-voice number", "Semrush, SE Visible, RankinLLM and Ahrefs Brand Radar lead with mention share. The manufacturer is the name of the category, so that number puts the OEM ahead even when JSSI holds the seat."],
  ["Generic sentiment", "Positive or negative is the wrong dial. The check that fits is whether the argument matches the person: a director of maintenance is not moved by cheapest, a broker is not asked to sell JSSI, a technician wants the part today."],
  ["Impressions", "Ahrefs multiplies mentions by Google search volume and calls them impressions. That is potential exposure, not a buyer in a flight department."],
];

const later: { feature: string; from: string; service: string; why: string }[] = [
  {
    feature: "The same question on Gemini, Claude and Perplexity",
    from: "AthenaHQ, Wintraction, RankinLLM, SE Visible",
    service: "Google AI Studio or Vertex key, Anthropic API key, Perplexity API key. All called with a United States locale.",
    why: "",
  },
  {
    feature: "Google AI Overviews and AI Mode",
    from: "Ahrefs Brand Radar, Semrush, SE Ranking",
    service: "A SERP provider, not an LLM key. DataForSEO or SerpAPI, United States, with the AI Overview and AI Mode endpoints.",
    why: "Those answers appear inside Google, not inside ChatGPT. An LLM key cannot see them.",
  },
  {
    feature: "The same pack, every week, stored for the team",
    from: "SE Visible daily tracking, Semrush prompt tracking",
    service: "Vercel Cron, and a database. Runs today live in this browser. A cleared desk loses them.",
    why: "Movement between two runs already works on this machine. A week-over-week line for the whole team needs a store that is not local.",
  },
  {
    feature: "Which cited domains we could earn a mention on",
    from: "Ahrefs web visibility, SE Visible source gaps",
    service: "Ahrefs API or Semrush API: referring domains and the pages that already mention the peer.",
    why: "The winning URL is already listed. This desk does not know whether that host already links to a peer, or whether a journalist there would take a dated comparison.",
  },
  {
    feature: "Visits that actually came from an assistant",
    from: "Wintraction AI traffic, Athena GA4",
    service: "Google Analytics 4 Data API, read-only, on the jetsupport.com property.",
    why: "A citation is not a visit. Until GA4 is connected, the desk cannot say whether a gained URL produced a session.",
  },
];

function engineNote(keys: EngineStatus | null) {
  if (!keys) return "Checking which keys are on this server.";
  const missing = [
    !keys.gemini && "Gemini",
    !keys.claude && "Claude",
    !keys.perplexity && "Perplexity",
  ].filter(Boolean);
  if (!keys.openai) return `${engineLine(keys)} Glance cannot run until an OpenAI key is set.`;
  if (!missing.length) return `${engineLine(keys)} Those keys are on the server. This desk still calls ChatGPT only.`;
  return `${engineLine(keys)} ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} not on this server. A second ChatGPT model is not a second engine.`;
}

function pageLine(proof: Record<string, { live: boolean; says: boolean; status: number }> | "checking", url: string, wantSentence: boolean) {
  if (proof === "checking") return "Checking jetsupport.com.";
  const row = proof[url];
  if (!row || !row.live) return `No page here${row?.status ? ` (${row.status})` : ""}. Publishing is still the job.`;
  if (!wantSentence) return "This page answered. The model used it.";
  return row.says ? "The page is live and the required sentence is on it." : "The page is live. The required sentence is not on it.";
}

function NextPage() {
  const { unit, bu, product } = useFocus();
  const runs = useApp((s) => s.runs);
  const tasks = useApp((s) => s.tasks);
  const setTask = useApp((s) => s.setTask);
  const setOpenRun = useApp((s) => s.setOpenRun);
  const [keys, setKeys] = useState<EngineStatus | null>(null);
  useEffect(() => {
    engineStatus().then(setKeys);
  }, []);
  const unitRuns = runs.filter((run) => run.bu === bu && run.rows.some((row) => row.read !== "second"));
  const latest = unitRuns[0];
  const previous = unitRuns[1];
  const split = latest ? fieldSplit(latest.rows) : null;
  const moves = latest && previous ? movement(previous, latest).filter((row) => row.change !== "same") : [];
  const cover = chainCoverage(promptsFor(bu, product.id), latest?.rows ?? []);
  const report = latest ? buildReport(latest, unit.full) : null;
  const plays = report?.plays.slice(0, 6) ?? [];
  const cited = report?.ownedUrls.slice(0, 4) ?? [];
  const proofKey = [...plays.map((play) => play.url), ...cited.map((item) => item.url)].join("|");
  const [access, setAccess] = useState<Awaited<ReturnType<typeof probeAccess>> | "checking" | "failed">("checking");
  const [proof, setProof] = useState<Record<string, { live: boolean; says: boolean; status: number }> | "checking">("checking");

  useEffect(() => {
    let live = true;
    probeAccess()
      .then((res) => {
        if (live) setAccess(res);
      })
      .catch(() => {
        if (live) setAccess("failed");
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!proofKey) {
      setProof({});
      return;
    }
    let live = true;
    setProof("checking");
    const pages = [
      ...plays.map((play) => ({ url: play.url, needle: play.needle })),
      ...cited.map((item) => ({ url: item.url, needle: "" })),
    ];
    probePages({ data: { pages } })
      .then((res) => {
        if (!live) return;
        const next: Record<string, { live: boolean; says: boolean; status: number }> = {};
        for (const row of res.checks) next[row.url] = { live: row.live, says: row.says, status: row.status };
        setProof(next);
      })
      .catch(() => {
        if (live) setProof({});
      });
    return () => {
      live = false;
    };
  }, [proofKey]);

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">PHASE 2</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        What to build next
        <GuideButton topic="phase2" label="How to read this page" />
      </h1>
      <p className="mt-3 max-w-3xl leading-relaxed">
        AthenaHQ, Ahrefs Brand Radar, Semrush, SE Ranking’s SE Visible, RankinLLM and Wintraction were read for this page. They sell mention-share, prompt volume, and a daily crawl across many engines. This desk keeps the pieces that change a JSSI decision and leaves the rest until the service exists.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Already in the desk</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {now.map(([title, line]) => (
              <li key={title}>
                <span className="font-semibold text-navy">{title}.</span> {line}
              </li>
            ))}
          </ul>
        </section>
        <section className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">We will not copy</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {refused.map(([title, line]) => (
              <li key={title}>
                <span className="font-semibold text-navy">{title}.</span> {line}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-4 border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Decision against operate · {unit.label}</h2>
        <p className="mt-1 text-sm text-muted">From the latest run in this business unit. These two numbers are not averaged.</p>
        {!split && <p className="mt-3 text-sm">No finished run in this unit. The split appears after a Glance.</p>}
        {split && (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <article className="border border-line bg-rail p-4">
              <p className="text-xs font-semibold tracking-widest text-faint">DECISION</p>
              <p className="mt-2 font-serif text-3xl">{split.decision.named}/{split.decision.n || 0} named</p>
              <p className="mt-1 text-sm text-muted">{split.decision.cited} with an owned URL. Compare, trust, transfer, the aircraft, the financing. Chosen once.</p>
            </article>
            <article className="border border-line bg-rail p-4">
              <p className="text-xs font-semibold tracking-widest text-faint">OPERATE</p>
              <p className="mt-2 font-serif text-3xl">{split.operate.named}/{split.operate.n || 0} named</p>
              <p className="mt-1 text-sm text-muted">{split.operate.cited} with an owned URL. Cost, AOG, process, tracking, the part. Asked often. Not the enrollment.</p>
            </article>
          </div>
        )}
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {cover.map((step, index) => (
            <li key={step.id} className="border border-line px-3 py-2 text-sm">
              <span className="text-xs text-faint">{index + 1}</span>
              <p className="font-semibold text-navy">{step.label}</p>
              <p className="text-muted">{step.library ? `${step.asked} of ${step.library} asked` : "No clean question in this unit"}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-4 border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">What moved</h2>
        <p className="mt-1 text-sm text-muted">
          {previous && latest ? `${previous.name || "Earlier"} to ${latest.name || "Latest"}. Unchanged questions are left out.` : "Run this unit twice. One run cannot show a trend. SE Visible and Semrush sell this as a subscription. Here it is the last two Glances on this desk."}
        </p>
        {moves.length > 0 && (
          <ul className="mt-3 divide-y divide-line text-sm">
            {moves.slice(0, 8).map((row) => (
              <li key={row.question} className="py-3">
                <p className="font-semibold text-navy">{row.question}</p>
                <p className="mt-1 text-muted">{row.change}. {row.before} → {row.after}</p>
              </li>
            ))}
          </ul>
        )}
        {previous && moves.length === 0 && <p className="mt-3 text-sm">Nothing moved between those two runs.</p>}
      </section>

      <section className="mt-4 border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Pages owed</h2>
        <p className="mt-1 text-sm text-muted">From the latest run. Mark a page when the draft exists, and again when it is live. Then run the same question.</p>
        {plays.length === 0 && <p className="mt-3 text-sm">No page is owed, or this unit has no run.</p>}
        <ul className="mt-3 space-y-3">
          {plays.map((play) => {
            const state = tasks[play.question] ?? "open";
            return (
              <li key={play.question} className="border border-line p-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-semibold text-navy">{play.question}</p>
                  <select
                    value={state}
                    onChange={(e) => setTask(play.question, e.target.value as "open" | "drafted" | "live")}
                    className="border border-line bg-card px-2 py-1"
                  >
                    <option value="open">Open</option>
                    <option value="drafted">Drafted</option>
                    <option value="live">Live</option>
                  </select>
                </div>
                <p className="mt-1 text-muted">{play.reason}</p>
                <p className="mt-1 break-all text-link">
                  <span className="font-semibold text-navy">Proposed new URL </span>
                  {play.url}
                </p>
                <p className="mt-1">{pageLine(proof, play.url, true)}</p>
              </li>
            );
          })}
        </ul>
        {cited.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-navy">Pages the model already cited</p>
            <ul className="mt-2 space-y-2 text-sm">
              {cited.map((item) => (
                <li key={item.url}>
                  <span className="break-all text-link">{item.url}</span>
                  <span className="mt-0.5 block text-muted">{item.question}</span>
                  <span className="block">{pageLine(proof, item.url, false)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {latest && (
          <Link to="/results" onClick={() => setOpenRun(latest.id)} className="mt-3 inline-block text-sm font-semibold text-link">
            Open the full result
          </Link>
        )}
      </section>

      <section className="mt-4 border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">What a model can fetch today</h2>
        <p className="mt-1 text-sm text-muted">Checked live on jetsupport.com. No paid API. A blocked crawler means the page can be perfect and still not be read.</p>
        {access === "checking" && <p className="mt-3 text-sm">Checking robots.txt, the sitemap, and llms.txt.</p>}
        {access === "failed" && <p className="mt-3 text-sm">The check did not complete. Run it again from this page.</p>}
        {access !== "checking" && access !== "failed" && (
          <ul className="mt-3 grid gap-2 text-sm md:grid-cols-3">
            <li className="border border-line px-3 py-2">llms.txt · {access.llms ? "present" : "missing"}</li>
            <li className="border border-line px-3 py-2">sitemap.xml · {access.sitemap ? "present" : "missing"}</li>
            <li className="border border-line px-3 py-2">robots.txt · {access.robots ? "present" : "missing"}</li>
            {access.bots.map((bot) => (
              <li key={bot.name} className="border border-line px-3 py-2">
                {bot.name} · {bot.state}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Phase 2 needs another service</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Glance: {planBadge("glance", keys)}. Pulse: {planBadge("pulse", keys)}. Dossier: {planBadge("dossier", keys)}. A second ChatGPT model is not a second engine. Google AI Overviews need a search vendor.
        </p>
        <div className="mt-4 space-y-4">
          {later.map((item) => (
            <article key={item.feature} className="border border-line p-4">
              <h3 className="font-semibold text-navy">{item.feature}</h3>
              <p className="mt-1 text-xs tracking-wide text-faint">{item.from}</p>
              <p className="mt-2 text-sm"><span className="font-semibold">Service.</span> {item.service}</p>
              <p className="mt-1 text-sm text-muted">{item.feature.startsWith("The same question") ? engineNote(keys) : item.why}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
