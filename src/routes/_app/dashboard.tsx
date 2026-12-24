import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { promptsFor } from "@/data/prompts";
import { VoiceChart } from "@/components/voice-chart";
import { GuideButton } from "@/components/guide";
import { useFocus } from "@/components/shell";
import { moments, personas, reading } from "@/data/market";
import { chainCoverage, fieldSplit, movement } from "@/lib/field";
import { sampleGlance, sampleVoice } from "@/lib/sample";
import { cn } from "@/lib/utils";
import { buildReport } from "@/lib/report";
import { voiceShare } from "@/lib/score";
import { useApp } from "@/lib/store";

export const Route = createFileRoute("/_app/dashboard")({
  component: Dashboard,
});

function ownedLine(n: number) {
  return `${n} owned URL${n === 1 ? "" : "s"}.`;
}

function Dashboard() {
  const { product, unit, bu } = useFocus();
  const runs = useApp((s) => s.runs);
  const setOpenRun = useApp((s) => s.setOpenRun);
  const prompts = promptsFor(bu, product.id);
  const unitRuns = runs.filter((run) => run.bu === bu && run.rows.length > 0);
  const [pick, setPick] = useState("latest");
  const selected = pick === "all" ? null : (unitRuns.find((run) => run.id === pick) ?? unitRuns[0] ?? null);
  const sample = unitRuns.length === 0 ? sampleGlance : null;
  const sampleUnit = runs.length === 0 && (bu === "all" || bu === sampleGlance.bu);
  const picture = selected ?? (unitRuns[0] ? { ...unitRuns[0], rows: unitRuns.flatMap((run) => run.rows), name: "All runs" } : sample);
  const report = picture ? buildReport(picture, sample ? "Hourly cost maintenance" : unit.full) : null;
  const latest = unitRuns[0];
  const previous = unitRuns[1];
  const splitRows = latest?.rows ?? (sampleUnit ? sampleGlance.rows : undefined);
  const split = splitRows ? fieldSplit(splitRows) : null;
  const moves = latest && previous ? movement(previous, latest).filter((row) => row.change !== "same").slice(0, 4) : [];
  const cover = chainCoverage(prompts, splitRows ?? []);
  const scored = (rows: { read?: string; pass?: number; turn?: number; named: boolean; cited: boolean; firstPick: boolean }[]) =>
    rows.filter((row) => row.read !== "second" && (row.pass ?? 1) === 1 && (row.turn ?? 1) === 1);
  const chart = selected
    ? [{ engine: selected.model || "ChatGPT", share: voiceShare(scored(selected.rows)) }]
    : unitRuns.length
      ? unitRuns.map((run) => ({ engine: run.name || run.model || "Run", share: voiceShare(scored(run.rows)) }))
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

      {sample && <p className="mt-4 text-xs font-semibold tracking-wide text-brass">Sample · Read-only · hourly programs, until this unit has a run</p>}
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
        <article className="rounded-xl border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">FIRST PICK</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.first}/${report.n}` : "—"}</p>
          <p className="mt-2 text-sm text-muted">{report ? "The buy" : "No run in this unit"}</p>
        </article>
        <article className="rounded-xl border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">OWNED URL</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.cited}/${report.n}` : prompts.length}</p>
          <p className="mt-2 text-sm text-muted">{report ? "jetsupport.com cited" : `${prompts.filter((p) => !p.asr).length} clean · ${prompts.filter((p) => p.asr).length} ASR`}</p>
        </article>
        <article className="rounded-xl border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">JOBS HELD</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.intel.jobsHeld}/${report.intel.jobs.filter((job) => job.result !== "empty").length}` : "—"}</p>
          <p className="mt-2 text-sm text-muted">{report ? `${report.intel.jobsWon} exclusive · ${report.intel.jobs.filter((job) => job.result === "shared").length} shared` : "No run in this unit"}</p>
        </article>
        <article className="rounded-xl border border-line bg-card p-5">
          <p className="text-xs font-semibold tracking-widest text-faint">SHARE OF VOICE</p>
          <p className="mt-3 font-serif text-4xl">{report ? `${report.share}%` : "—"}</p>
          <p className="mt-2 text-sm text-muted">{report ? report.engine : "Sample until a Glance"}</p>
        </article>
      </div>

      {report && (
        <p className="glass-sub mt-4 max-w-3xl p-4 text-sm leading-relaxed">
          {report.intel.jobs.find((job) => job.result === "loss")?.why ?? report.narrative}
        </p>
      )}

      <section className="mt-4 rounded-xl border border-line bg-card p-5">
        <h2 className="font-serif text-2xl">Read the number before you brief it</h2>
        <p className="mt-3 text-sm leading-relaxed">{reading.mention}</p>
        <p className="mt-2 text-sm leading-relaxed">{reading.volume}</p>
        <p className="mt-2 text-sm text-muted">{reading.limit}</p>
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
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

      <section className="mt-4 rounded-xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="font-serif text-2xl">
            Decision against operate
            {sampleUnit && <span className="ml-2 align-middle text-xs font-semibold tracking-wide text-brass">Sample</span>}
          </h2>
          <Link to="/next" className="text-sm font-semibold text-link">
            Phase 2
          </Link>
        </div>
        <p className="mt-1 text-sm text-muted">
          {sampleUnit ? "Sample · hourly programs, until this unit has a run. A volume tool would average these. Do not." : "The latest run in this unit. A volume tool would average these. Do not."}
        </p>
        {split ? (
          <div className="mt-4 grid items-stretch gap-3 md:grid-cols-2">
            <article className="glass-sub h-full p-4">
              <p className="text-xs font-semibold tracking-widest text-faint">DECISION</p>
              <p className="mt-2 font-serif text-3xl">{split.decision.named}/{split.decision.n} named</p>
              <p className="mt-1 text-sm text-muted">{ownedLine(split.decision.cited)} Chosen once.</p>
            </article>
            <article className="glass-sub h-full p-4">
              <p className="text-xs font-semibold tracking-widest text-faint">OPERATE</p>
              <p className="mt-2 font-serif text-3xl">{split.operate.named}/{split.operate.n} named</p>
              <p className="mt-1 text-sm text-muted">{ownedLine(split.operate.cited)} Asked often.</p>
            </article>
          </div>
        ) : (
          <p className="mt-3 text-sm">No run in this unit yet.</p>
        )}
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {cover.map((step) => (
            <li key={step.id} className={cn("border px-3 py-2 text-sm", step.bu === bu || bu === "all" ? "border-navy" : "border-line")}>
              <p className="font-semibold text-navy">{step.unit}</p>
              <p className="text-muted">{step.library ? `${step.asked}/${step.library} asked` : "—"}</p>
            </li>
          ))}
        </ol>
        {previous && (
          <ul className="mt-4 space-y-2 text-sm">
            {moves.map((row) => (
              <li key={row.question}>
                <span className="font-semibold text-navy">{row.change}.</span> {row.question}
              </li>
            ))}
            {moves.length === 0 && <li className="text-muted">Nothing moved between the last two runs.</li>}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-xl border border-line bg-card p-5 md:p-6">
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