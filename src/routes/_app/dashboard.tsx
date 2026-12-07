import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { promptsFor } from "@/data/prompts";
import { VoiceChart } from "@/components/voice-chart";
import { GuideButton } from "@/components/guide";
import { useFocus } from "@/components/shell";
import { moments, personas, reading } from "@/data/market";
import { sampleVoice } from "@/lib/sample";
import { cn } from "@/lib/utils";
import { buildReport } from "@/lib/report";
import { voiceShare } from "@/lib/score";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { product, unit, bu } = useFocus();
  const runs = useApp((s) => s.runs);
  const setOpenRun = useApp((s) => s.setOpenRun);
  const prompts = promptsFor(bu, product.id);
  const unitRuns = runs.filter((run) => run.bu === bu && run.rows.length > 0);
  const [pick, setPick] = useState("latest");
  const selected = pick === "all" ? null : (unitRuns.find((run) => run.id === pick) ?? unitRuns[0] ?? null);
  const picture = selected ?? (unitRuns[0] ? { ...unitRuns[0], rows: unitRuns.flatMap((run) => run.rows), name: "All runs" } : null);
  const report = picture ? buildReport(picture, unit.full) : null;
  const chart = selected
    ? [{ engine: selected.model || "ChatGPT", share: voiceShare(selected.rows) }]
    : unitRuns.length
      ? unitRuns.map((run) => ({ engine: run.name || run.model || "Run", share: voiceShare(run.rows) }))
      : null;

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">AEO FOR JSSI · JETSUPPORT.COM</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="flex items-center gap-2 font-serif text-4xl font-medium tracking-tight md:text-5xl">
            {product.name}
            <GuideButton topic="dashboard" label="About the dashboard" />
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink">
            The same reading as the executive report, for {unit.ask} in the United States.
          </p>
        </div>
        <Link to="/runs" className="bg-cta px-4 py-2.5 text-sm font-semibold text-navy">
          Start a Glance
        </Link>
      </div>

      {unitRuns.length > 0 && (
        <label className="mt-6 block max-w-md text-sm">
          Run
          <select value={selected ? selected.id : "all"} onChange={(e) => setPick(e.target.value)} className="mt-1 w-full border border-line bg-card px-3 py-2">
            {unitRuns.map((run) => (
              <option key={run.id} value={run.id}>
                {run.name || "Glance"} · {run.model || "ChatGPT"} · {run.rows.length} answers
              </option>
            ))}
            {unitRuns.length > 1 && <option value="all">All runs in {unit.label}</option>}
          </select>
        </label>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-4">
        <article className="border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">FIRST PICK</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.first}/${report.n}` : "—"}</p>
          <p className="mt-2 text-sm text-muted">{report ? "The buy" : "No run in this unit"}</p>
        </article>
        <article className="border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">OWNED URL</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.cited}/${report.n}` : prompts.length}</p>
          <p className="mt-2 text-sm text-muted">{report ? "jetsupport.com cited" : `${prompts.filter((p) => !p.asr).length} clean · ${prompts.filter((p) => p.asr).length} ASR`}</p>
        </article>
        <article className="border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">JOBS HELD</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.intel.jobsHeld}/${report.intel.jobs.filter((job) => job.result !== "empty").length}` : "—"}</p>
          <p className="mt-2 text-sm text-muted">{report ? `${report.intel.jobsWon} exclusive · ${report.intel.jobs.filter((job) => job.result === "shared").length} shared` : "No run in this unit"}</p>
        </article>
        <article className="border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">SHARE OF VOICE</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.share}%` : "—"}</p>
          <p className="mt-2 text-sm text-muted">{report ? report.engine : "Sample until a Glance"}</p>
        </article>
      </div>

      {report && <p className="mt-4 max-w-3xl text-sm leading-relaxed">{report.intel.jobs.find((job) => job.result === "loss")?.why ?? report.narrative}</p>}

      <section className="mt-4 border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Read the number before you brief it</h2>
        <p className="mt-3 text-sm leading-relaxed">{reading.mention}</p>
        <p className="mt-2 text-sm leading-relaxed">{reading.volume}</p>
        <p className="mt-2 text-sm text-muted">{reading.limit}</p>
        <ol className="mt-4 grid gap-2 md:grid-cols-5">
          {moments.map((step, index) => (
            <li key={step.id} className={cn("border px-3 py-2 text-sm", step.bu === bu ? "border-navy" : "border-line")}>
              <span className="text-xs text-faint">{index + 1}</span>
              <p className="font-semibold text-navy">{step.label}</p>
              <p className="text-muted">{step.unit}</p>
            </li>
          ))}
        </ol>
        <ul className="mt-4 space-y-2 text-sm">
          {personas.map((person) => (
            <li key={person.id}>
              <span className="font-semibold text-navy">{person.label}.</span> {person.argument}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 border border-line bg-card p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-2xl">
              Share of voice
              <GuideButton topic="voice" label="What share of voice means" />
            </h2>
            <p className="mt-1 text-sm text-muted">
              {selected ? selected.model || "ChatGPT" : unitRuns.length ? "One bar per run in this unit." : "Sample, until this unit has a run."} Named, cited, or the first pick. The note above is why this bar is not the brief.
            </p>
          </div>
          {selected && (
            <Link to="/results" onClick={() => setOpenRun(selected.id)} className="text-sm font-semibold text-link">
              Open result
            </Link>
          )}
        </div>
        <div className="mt-4">
          <VoiceChart data={chart ?? sampleVoice[bu]} />
        </div>
      </section>
    </div>
  );
}