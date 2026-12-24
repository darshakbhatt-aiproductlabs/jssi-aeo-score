import { useEffect, useState } from "react";
import { Legend, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import { GuideButton } from "@/components/guide";
import { CHAIN, chainIdOf, chainLabel, type ChainId } from "@/lib/field";
import { FAN_FLOW } from "@/lib/fan";
import { chartPalette, chartTip } from "@/lib/chart-theme";
import { isOwned } from "@/lib/owned";
import type { QuestionAudit, Report } from "@/lib/report";
import { FLAG_LABEL } from "@/lib/report";
import { cleanUrl, sourceKind } from "@/lib/score";
import { useApp, type Analysis, type AnswerRow } from "@/lib/store";

type Stage = { key: string; label: string; n: number };

export function FanExplorer({ report, run, mode }: { report: Report; run: Analysis; mode: "executive" | "detailed" }) {
  const fan = report.fan;
  const recorded = fan?.recorded ?? 0;
  const custom = useApp((s) => s.custom);
  const [unit, setUnit] = useState<"responses" | "questions">(recorded > 0 ? "responses" : "questions");
  const [pick, setPick] = useState<string | null>(null);
  const responses = responseStages(run.rows ?? []);
  const questions = questionStages(report.audits);
  const view = unit === "responses" && responses.n > 0 ? responses : questions;
  const missed = topQueries((fan?.questions ?? []).filter((item) => item.gap === "retrieval").flatMap((item) => item.queries));
  const rows = (run.rows ?? []).filter((row) => (row.turn ?? 1) === 1);
  const buOf = new Map(custom.map((row) => [row.id, row.bu]));
  function toggle(key: string) {
    setPick((current) => (current === key ? null : key));
  }
  function openChain(id: ChainId) {
    window.dispatchEvent(new CustomEvent("jssi-chain", { detail: id }));
    document.getElementById("buyer-chain")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className={unit === "responses" ? "rounded-full bg-pine px-3 py-1 text-xs font-semibold text-pine-ink" : "rounded-full bg-chip px-3 py-1 text-xs font-semibold text-navy"} onClick={() => { setUnit("responses"); setPick(null); }} disabled={recorded === 0}>By Responses{responses.n ? ` (${responses.n} answers)` : ""}</button>
        <button type="button" className={unit === "questions" ? "rounded-full bg-pine px-3 py-1 text-xs font-semibold text-pine-ink" : "rounded-full bg-chip px-3 py-1 text-xs font-semibold text-navy"} onClick={() => { setUnit("questions"); setPick(null); }}>By Questions ({questions.n})</button>
      </div>
      {unit === "responses" && recorded === 0 ? (
        <p className="rounded-xl border border-line bg-paper px-3 py-2 text-sm text-muted">Web search fan-out telemetry was not captured on this legacy run. Switch to By Questions for the scorecard view.</p>
      ) : (
        <>
          <p className="mb-2 text-xs text-muted">Top of funnel is the search. Bottom of funnel is the recommendation. Citation is always inside Synthesis, so that step never exceeds 100%.</p>
          <FunnelBars stages={view.stages} total={view.n} active={pick} onPick={toggle} />
          <div className="mt-3 flex flex-wrap gap-2">
            {CHAIN.map((step) => {
              const n = report.audits.filter((item) => chainIdOf(item, buOf.get(item.promptId)) === step.id).length;
              return (
                <button key={step.id} type="button" onClick={() => openChain(step.id)} className="rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-navy">
                  {step.subject} · {n}
                </button>
              );
            })}
          </div>
          {fan && recorded > 0 && (
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <Leak title="Never found" note="Retrieval gap. The model searched and never opened a JSSI page." n={fan.retrieval} total={recorded} tone="rose" active={pick === "retrieval"} onClick={() => toggle("retrieval")} />
              <Leak title="Opened and dropped" note="Synthesis gap. A JSSI URL was opened and then left out of the answer." n={fan.synthesis} total={recorded} tone="amber" active={pick === "synthesis"} onClick={() => toggle("synthesis")} />
              <Leak title="Named without a link" note="Memory. JSSI was named and no JSSI website was cited." n={fan.memory} total={recorded} tone="sky" active={pick === "memory"} onClick={() => toggle("memory")} />
            </div>
          )}
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold tracking-wide text-faint">HIGHEST-IMPACT MISSED SEARCHES</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {missed.slice(0, mode === "detailed" ? 8 : 4).map((item) => (
                  <button key={item.query} type="button" onClick={() => toggle(`q:${item.query}`)} className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-sm text-navy ${pick === `q:${item.query}` ? "border-link bg-pine-soft" : "border-line bg-chip"}`}>
                    <span className="truncate">{item.query}</span>
                    <span className="rounded-full bg-pine px-1.5 text-[11px] font-semibold text-pine-ink">{item.n}×</span>
                  </button>
                ))}
                {missed.length === 0 && <p className="text-sm text-muted">No retrieval-gap query in this run.</p>}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-faint">COMPETING PAGES</p>
              <div className="mt-2 space-y-2">
                {(fan?.hitlist ?? []).slice(0, mode === "detailed" ? 8 : 3).map((item) => <HostLine key={item.url} url={item.url} kind={item.kind} n={item.n} />)}
                {(fan?.hitlist.length ?? 0) === 0 && <p className="text-sm text-muted">No third-party URL took the citation.</p>}
              </div>
            </div>
          </div>
          {pick && <DrillDrawer pick={pick} rows={rows} audits={report.audits} unit={unit} onClear={() => setPick(null)} />}
        </>
      )}
    </>
  );
}

function DrillDrawer({ pick, rows, audits, unit, onClear }: { pick: string; rows: AnswerRow[]; audits: QuestionAudit[]; unit: "responses" | "questions"; onClear: () => void }) {
  const matched = rows.filter((row) => rowMatches(row, pick, unit, audits));
  const groups = new Map<string, AnswerRow[]>();
  for (const row of matched) {
    const list = groups.get(row.text) ?? [];
    list.push(row);
    groups.set(row.text, list);
  }
  return (
    <div className="mt-4 rounded-xl border-2 border-link bg-paper p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy">{groups.size} question{groups.size === 1 ? "" : "s"} · {matched.length} answer{matched.length === 1 ? "" : "s"}</p>
        <button type="button" className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-navy" onClick={onClear}>Clear selection</button>
      </div>
      <div className="mt-3 space-y-3">
        {[...groups.entries()].map(([question, group]) => {
          const id = group[0]?.promptId ?? "";
          return (
            <article key={question} className="rounded-xl border border-line bg-card p-3">
              <p className="font-medium text-navy">{question}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <a href={`#audit-${id}`} className="rounded-lg border border-line px-2 py-1 text-xs font-semibold text-navy">Open answer</a>
                <a href={`#fix-${id}`} className="rounded-lg border border-navy px-2 py-1 text-xs font-semibold text-navy">Jump to fix play</a>
              </div>
              <div className="mt-3 space-y-3">
                {group.map((row, index) => (
                  <div key={`${row.engine}-${row.pass ?? index}-${row.read ?? "primary"}`} className="border-t border-line pt-2 text-sm">
                    <p className="font-semibold text-navy">{modelName(row)} · pass {row.pass ?? 1}</p>
                    <p className="mt-1 text-muted">Searches: {(row.fan?.queries ?? []).join(" · ") || "None recorded"}</p>
                    <ul className="mt-1 space-y-1">
                      {(row.fan?.read ?? []).map((url) => {
                        const dropped = isOwned(url) && !(row.fan?.cites ?? []).some((cite) => isOwned(cite.url));
                        return (
                          <li key={url} className="break-all text-xs">
                            {dropped ? <span className="tone-warn mr-1 rounded-full px-1.5 py-0.5 font-semibold">AI opened this page and dropped it</span> : null}
                            <a className="text-link" href={cleanUrl(url)} target="_blank" rel="noreferrer">{cleanUrl(url)}</a>
                          </li>
                        );
                      })}
                      {(row.fan?.read ?? []).length === 0 && <li className="text-xs text-muted">No page opened.</li>}
                    </ul>
                    <p className="mt-1 text-xs text-muted">Cited: {(row.fan?.cites ?? []).map((cite) => cleanUrl(cite.url)).join(" · ") || (row.cited ? "JSSI cited" : "None")}</p>
                  </div>
                ))}
              </div>
            </article>
          );
        })}
        {groups.size === 0 && <p className="text-sm text-muted">Nothing in this run matches that slice.</p>}
      </div>
    </div>
  );
}

function FunnelBars({ stages, total, active, onPick }: { stages: Stage[]; total: number; active: string | null; onPick: (key: string) => void }) {
  const leaks = ["", "Retrieval misses", "Read & dropped", "Unlinked mentions", "Not the pick"];
  const base = Math.max(total, 1);
  return (
    <div className="space-y-2">
      {stages.map((stage, index) => {
        const prev = index === 0 ? null : stages[index - 1].n;
        const width = Math.max(stage.n > 0 ? 6 : 0, Math.round((stage.n / base) * 100));
        const ofTotal = total ? Math.round((stage.n / total) * 100) : 0;
        const step = prev == null || prev === 0 ? null : Math.round((stage.n / prev) * 100);
        const drop = prev == null ? null : prev - stage.n;
        const on = active === stage.key;
        return (
          <div key={stage.key}>
            {drop != null && drop > 0 && <p className="mb-1 pl-1 text-xs font-semibold text-muted">−{drop} {leaks[index] ?? "Drop-off"}</p>}
            <button type="button" onClick={() => onPick(stage.key)} className={`flex w-full items-center gap-3 rounded-xl border px-2 py-1 text-left ${on ? "border-link bg-pine-soft" : "border-transparent"}`}>
              <div className="h-9 min-w-0 flex-1">
                <div className="h-9 rounded-lg" style={{ width: `${width}%`, minWidth: stage.n ? 48 : 8, background: "linear-gradient(90deg, #162852 0%, #38bdf8 100%)" }} />
              </div>
              <div className="w-44 shrink-0">
                <p className="text-sm font-semibold text-navy">{stage.label}</p>
                <p className="text-xs text-muted">{stage.n} · {ofTotal}% of total{step != null && step <= 100 ? ` · ${step}% of previous` : ""}</p>
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function BuyerModule({ report, run }: { report: Report; run: Analysis }) {
  const theme = useApp((s) => s.theme);
  const custom = useApp((s) => s.custom);
  const ink = chartPalette(theme);
  const buOf = new Map(custom.map((row) => [row.id, row.bu]));
  const [view, setView] = useState<"chain" | "stage">("chain");
  const [spoke, setSpoke] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [splits, setSplits] = useState(false);
  const [truth, setTruth] = useState(false);
  const data = view === "chain" ? chainSpokes(report.audits, buOf) : stageSpokes(report.audits);
  const owners = ["HCM · Conklin", "HCM · Transfer", "Conklin · Capital", "Traxxall · PartsHub"];
  const splitRows = report.secondRead.filter((row) => !row.same);
  const agreed = report.secondRead.length - splitRows.length;
  const alerts = report.intel.claims.filter((claim) => claim.verdict === "wrong" || claim.verdict === "wrong-argument");
  const spokeQuestions = spoke ? report.audits.filter((item) => chainIdOf(item, buOf.get(item.promptId)) === spoke) : [];
  useEffect(() => {
    const onChain = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      setView("chain");
      setSpoke(id);
    };
    window.addEventListener("jssi-chain", onChain);
    return () => window.removeEventListener("jssi-chain", onChain);
  }, []);
  return (
    <div id="buyer-chain" className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={view === "chain" ? "rounded-full bg-pine px-3 py-1 text-xs font-semibold text-pine-ink" : "rounded-full bg-chip px-3 py-1 text-xs font-semibold"} onClick={() => setView("chain")}>Top of funnel → in service (6 spokes)</button>
        <button type="button" className={view === "stage" ? "rounded-full bg-pine px-3 py-1 text-xs font-semibold text-pine-ink" : "rounded-full bg-chip px-3 py-1 text-xs font-semibold"} onClick={() => setView("stage")}>By Buyer Stage (4 spokes)</button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className={`rounded-xl border border-line bg-paper p-2 ${view === "stage" ? "h-[22rem]" : "h-80"}`}>
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart
              data={data}
              cx="50%"
              cy="50%"
              outerRadius={view === "stage" ? "58%" : "62%"}
              onClick={(state) => {
                if (view !== "chain") return;
                const label = (state as { activeLabel?: string } | undefined)?.activeLabel;
                const hit = CHAIN.find((step) => step.subject === label);
                if (hit) setSpoke((current) => (current === hit.id ? null : hit.id));
              }}
            >
              <PolarGrid stroke={ink.grid} />
              <PolarAngleAxis dataKey="subject" tick={(props) => <RadarTick {...props} fill={ink.axis} />} />
              <PolarRadiusAxis angle={view === "stage" ? 45 : 30} domain={[0, 100]} tick={{ fill: ink.axis, fontSize: 10 }} stroke={ink.grid} />
              <Radar name="Coverage %" dataKey="coverage" stroke="#94a3b8" fill="#94a3b8" fillOpacity={0.28} />
              <Radar name="JSSI visibility %" dataKey="visibility" stroke="#38bdf8" fill="#34d399" fillOpacity={0.45} />
              <Legend wrapperStyle={{ color: ink.tipText, fontSize: 12 }} />
              <Tooltip contentStyle={chartTip(theme)} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <ul className="space-y-2 text-sm">
          {data.map((item) => {
            const on = view === "chain" && spoke === item.id;
            return (
              <li key={item.subject}>
                <button type="button" onClick={() => view === "chain" && item.id && setSpoke(on ? null : item.id)} className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left ${on ? "border-link bg-pine-soft" : "border-line"}`}>
                  <span className="min-w-0 font-semibold text-navy">{item.subject}</span>
                  <span className="shrink-0 text-right text-xs text-muted">{`${item.tested} tested · coverage ${item.coverage}% · visibility ${item.visibility}%`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      {view === "chain" && spoke && (
        <div className="rounded-xl border-2 border-link bg-paper p-3">
          <p className="text-sm font-semibold text-navy">{chainLabel(spoke as ChainId)} · {spokeQuestions.length} question{spokeQuestions.length === 1 ? "" : "s"}</p>
          <ul className="mt-2 space-y-2 text-sm">
            {spokeQuestions.map((item) => (
              <li key={item.promptId} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-2">
                <a href={`#audit-${item.promptId}`} className="min-w-0 font-medium text-navy">{item.question}</a>
                <span className="shrink-0 text-xs text-muted">{FLAG_LABEL[item.status]} · {chainLabel(chainIdOf(item, buOf.get(item.promptId)))}</span>
              </li>
            ))}
            {spokeQuestions.length === 0 && <li className="text-muted">0 tested · coverage 0% · visibility 0%.</li>}
          </ul>
        </div>
      )}
      <div className="grid gap-2 md:grid-cols-4">
        {report.intel.jobs.map((job, index) => {
          const mine = auditsForStage(report.audits, job.id);
          const open = stage === job.id;
          return (
            <article key={job.id} className={`rounded-xl border p-3 text-left ${job.result === "empty" ? "border-line opacity-70" : "border-line bg-paper"} ${open ? "border-link" : ""}`}>
              <button type="button" className="w-full text-left" onClick={() => setStage(open ? null : job.id)} disabled={job.result === "empty"}>
                <p className="text-[11px] font-semibold tracking-wide text-faint">Stage {index + 1}</p>
                <div className="mt-1 flex items-start justify-between gap-2">
                  <h3 className="font-serif text-lg leading-tight text-navy">{job.label}</h3>
                  <span className="rounded-full bg-chip px-2 py-1 text-[11px] font-semibold text-navy">{job.result === "empty" ? "Not Asked" : jobWord(job.result)}</span>
                </div>
                <p className="mt-2 text-xs font-semibold text-navy">{owners[index]}</p>
                <p className="mt-1 text-xs text-muted">{mine.length ? `${mine.length} of ${report.n} questions` : "0 questions — untested"}</p>
                <p className="mt-2 text-sm text-muted">{job.result === "empty" ? "Not asked in this run." : job.why}</p>
              </button>
              {open && (
                <ul className="mt-2 space-y-2 border-t border-line pt-2 text-sm">
                  {mine.map((item) => (
                    <li key={item.promptId}>
                      <p className="text-navy">{item.question}</p>
                      <p className="text-xs text-muted">{item.why}</p>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          );
        })}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <button type="button" className={`rounded-xl border bg-paper p-3 text-left ${splits ? "border-link" : "border-line"}`} onClick={() => setSplits((value) => !value)}>
          <div className="flex items-center justify-between gap-2 text-sm">
            <p className="font-semibold text-navy">Model 1 vs Model 2</p>
            <p className="text-muted">{report.secondRead.length ? `${agreed} agreed · ${splitRows.length} split` : "One model ran"}</p>
          </div>
          <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-chip">
            {report.secondRead.length > 0 && (
              <>
                <div className="h-full bg-[#34d399]" style={{ width: `${(agreed / report.secondRead.length) * 100}%` }} />
                <div className="h-full bg-[#fbbf24]" style={{ width: `${(splitRows.length / report.secondRead.length) * 100}%` }} />
              </>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">Click to inspect only the splits.</p>
        </button>
        <button type="button" className={`flex items-center justify-between rounded-xl border bg-paper p-3 text-left ${truth ? "border-link" : "border-line"}`} onClick={() => setTruth((value) => !value)}>
          <div>
            <p className="text-xs font-semibold tracking-wide text-faint">TRUTH CARD</p>
            <p className="mt-1 text-sm text-muted">{alerts.length ? "A claim contradicted the truth card or the buyer." : "No false claim in this run."}</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${alerts.length ? "tone-danger" : "tone-success"}`}>{alerts.length ? `${alerts.length} Alert${alerts.length === 1 ? "" : "s"}` : "Clean"}</span>
        </button>
      </div>
      {splits && (
        <div className="space-y-3 rounded-xl border-2 border-link bg-paper p-3">
          {splitRows.length === 0 && <p className="text-sm text-muted">The two models agreed on every shared question.</p>}
          {splitRows.map((row) => {
            const primary = (run.rows ?? []).filter((item) => item.text === row.question && item.read !== "second" && (item.turn ?? 1) === 1);
            const other = (run.rows ?? []).filter((item) => item.text === row.question && item.read === "second" && (item.turn ?? 1) === 1);
            return (
              <article key={row.question} className="rounded-xl border border-line bg-card p-3 text-sm">
                <p className="font-semibold text-navy">{row.question}</p>
                <p className="mt-1 text-muted">{row.insight}</p>
                <div className="mt-2 grid gap-3 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold text-faint">{row.primaryModel || "Model 1"} · {row.primary}</p>
                    <p className="mt-1 text-xs text-muted">Searches: {uniq(primary.flatMap((item) => item.fan?.queries ?? [])).join(" · ") || "None"}</p>
                    <p className="text-xs text-muted">Cited: {uniq(primary.flatMap((item) => (item.fan?.cites ?? []).map((cite) => cleanUrl(cite.url)))).slice(0, 4).join(" · ") || (row.primaryCited ? "JSSI" : "None")}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-faint">{row.otherModel || "Model 2"} · {row.other}</p>
                    <p className="mt-1 text-xs text-muted">Searches: {uniq(other.flatMap((item) => item.fan?.queries ?? [])).join(" · ") || "None"}</p>
                    <p className="text-xs text-muted">Cited: {uniq(other.flatMap((item) => (item.fan?.cites ?? []).map((cite) => cleanUrl(cite.url)))).slice(0, 4).join(" · ") || (row.otherCited ? "JSSI" : "None")}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {truth && (
        <div className="space-y-2 rounded-xl border-2 border-link bg-paper p-3">
          {report.intel.claims.filter((claim) => claim.verdict === "wrong" || claim.verdict === "wrong-argument" || claim.verdict === "absent").slice(0, 8).map((claim, index) => (
            <article key={`${claim.question}-${index}`} className="rounded-xl border border-line bg-card p-3 text-sm">
              <p className="text-xs font-semibold text-faint">{verdictWord(claim.verdict)}</p>
              <p className="mt-1 font-medium text-navy">{claim.question}</p>
              <p className="mt-1">{claim.note}</p>
            </article>
          ))}
          {alerts.length === 0 && <p className="text-sm text-muted">Truth card is clean on this run.</p>}
        </div>
      )}
    </div>
  );
}

export function ImpactCard({ item, index, report }: { item: QuestionAudit; index: number; report: Report }) {
  const [open, setOpen] = useState(index === 0);
  const copy = impactCopy(item);
  const misses = item.passes - item.cited;
  const searches = uniq(item.models.flatMap((model) => model.rows.filter((row) => row.fan?.gap === "retrieval").flatMap((row) => row.fan?.queries ?? [])));
  const searchLine = `Captures ${searches.length} missed AI web ${searches.length === 1 ? "search" : "searches"}`;
  const questionWord = report.n === 1 ? "question" : "questions";
  return (
    <article id={`fix-${item.promptId}`} className="glass-sub p-4">
      <p className="text-xs font-semibold tracking-wide text-faint">Priority {index + 1}</p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <span className="tone-neutral rounded-full px-2 py-1 font-semibold">Weight {item.weight}× · {misses}/{item.passes} responses missed a citation</span>
        {item.cited * 2 < item.passes && <span className="tone-sky rounded-full px-2 py-1 font-semibold">+{Math.round(100 / Math.max(report.n, 1))}% citation rate (+1 of {report.n} {questionWord})</span>}
        {searches.length > 0 && <span className="tone-warn rounded-full px-2 py-1 font-semibold">{searchLine}</span>}
      </div>
      <h3 className="mt-2 font-serif text-xl text-navy">{item.question}</h3>
      <p className="mt-2 text-sm"><span className="font-semibold text-navy">Action. </span>{item.needs[0] || "Put the answer on the page below."}</p>
      <p className="mt-2 text-sm"><span className="font-semibold text-navy">Buyer & Deal Risk. </span>{copy.why}</p>
      <div className="mt-3 rounded-xl border border-line bg-paper p-3 text-sm">
        <p className="text-xs font-semibold tracking-wide text-faint">WHAT CAN IMPROVE</p>
        <p className="mt-2 font-semibold text-navy">Retrieval Gap</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{copy.retrieval.map((line) => <li key={line}>{line}</li>)}</ul>
        <p className="mt-2 font-semibold text-navy">Proof Gap</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{copy.content.map((line) => <li key={line}>{line}</li>)}</ul>
        <p className="mt-2 font-semibold text-navy">Structure Gap</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">{copy.schema.map((line) => <li key={line}>{line}</li>)}</ul>
      </div>
      <p className="mt-2 break-all text-sm"><span className="font-semibold text-navy">Target. </span>{item.proposedUrl || item.targetTitle || "Canonical hub for this unit"}</p>
      <button type="button" className="mt-3 text-sm font-semibold text-link" onClick={() => setOpen((value) => !value)}>{open ? "Hide content outline" : "Recommended content outline"}</button>
      {open && (
        <div className="mt-2 rounded-xl border border-line bg-paper p-3 text-sm">
          <p className="font-semibold text-navy">H2. {copy.h2}</p>
          <p className="mt-3 text-xs font-semibold tracking-wide text-faint">OPENING PARAGRAPH</p>
          <p className="mt-1">{copy.opening}</p>
          <p className="mt-3 font-semibold text-navy">Verification checklist</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
            {copy.checks.map((line) => <li key={line}>{line}</li>)}
          </ul>
        </div>
      )}
    </article>
  );
}

export function ProjectionBar({ report, ranked }: { report: Report; ranked: QuestionAudit[] }) {
  const top = ranked.slice(0, 3);
  const gain = top.filter((item) => item.cited * 2 < item.passes).length;
  const current = report.n ? Math.round((report.cited / report.n) * 100) : 0;
  const projected = report.n ? Math.min(100, Math.round(((report.cited + gain) / report.n) * 100)) : 0;
  return (
    <div className="rounded-xl border border-line bg-pine-soft px-4 py-3 text-sm text-navy">
      <p className="font-semibold">If the top {top.length} fixes get cited</p>
      <p className="mt-1">Current score: {current}% cited → Projected score: {projected}% cited ({gain} question{gain === 1 ? "" : "s"}).</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-card">
        <div className="h-full bg-[#38bdf8]" style={{ width: `${projected}%` }} />
      </div>
    </div>
  );
}

export function CitationsMap({ report }: { report: Report }) {
  const [pill, setPill] = useState("All");
  const [host, setHost] = useState<string | null>(null);
  const counts = new Map<string, number>();
  for (const domain of report.domains) {
    const label = domainWord(domain.kind);
    counts.set(label, (counts.get(label) ?? 0) + domain.count);
  }
  const order = ["Owned", "OEM / Competitor", "Trade Press", "Broker / Valuation", "FAA / Regulatory", "Other"];
  const slices = order.map((label) => ({ label, n: counts.get(label) ?? 0 })).filter((item) => item.n > 0);
  const total = slices.reduce((sum, item) => sum + item.n, 0) || 1;
  const domains = report.domains.filter((domain) => pill === "All" || domainWord(domain.kind) === pill);
  const regs = report.domains.filter((domain) => domainWord(domain.kind) === "FAA / Regulatory");
  const cited = citeRows(report);
  const regUrls = cited.filter((item) => item.label === "FAA / Regulatory").map((item) => item.url);
  const rules = extractRules(regUrls, report.audits);
  const detail = cited.filter((item) => (pill === "All" || item.label === pill) && (!host || item.host === host));
  const showDetail = pill !== "All" || Boolean(host);
  return (
    <div className="glass-sub flex h-full flex-col p-4">
      <div className="flex items-center gap-2">
        <h3 className="font-serif text-xl text-navy">Sources and citations map</h3>
        <GuideButton topic="domains" label="How to read cited domains" />
      </div>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-chip">
        {slices.map((item) => (
          <button key={item.label} type="button" title={`${item.label} ${item.n}`} onClick={() => { setPill(item.label); setHost(null); }} style={{ width: `${(item.n / total) * 100}%`, background: sliceColor(item.label) }} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={pill === "All" ? "rounded-full bg-pine px-2 py-1 text-xs font-semibold text-pine-ink" : "rounded-full bg-chip px-2 py-1 text-xs font-semibold"} onClick={() => { setPill("All"); setHost(null); }}>All</button>
        {slices.map((item) => (
          <button key={item.label} type="button" className={pill === item.label ? "rounded-full bg-pine px-2 py-1 text-xs font-semibold text-pine-ink" : "rounded-full border border-line bg-paper px-2 py-1 text-xs font-semibold text-navy"} onClick={() => { setPill(item.label); setHost(null); }}>
            <span className="mr-1 inline-block size-2 rounded-full align-middle" style={{ background: sliceColor(item.label) }} />
            {item.label} · {Math.round((item.n / total) * 100)}%
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-xl border border-line bg-paper p-3">
        <p className="text-xs font-semibold tracking-wide text-faint">COLOR LEGEND & STRATEGIC MEANING</p>
        <ul className="mt-2 space-y-1.5">
          {LEGEND.map((item) => (
            <li key={item.label} className="flex items-start gap-2 text-xs text-muted">
              <span className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
              <span><span className="font-semibold text-navy">{item.label}.</span> {item.note}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {domains.map((domain) => (
          <button key={domain.host} type="button" onClick={() => { setHost(host === domain.host ? null : domain.host); setPill(domainWord(domain.kind)); }} className={`rounded-full border px-3 py-1 text-xs font-semibold ${host === domain.host ? "border-link bg-pine-soft text-navy" : "border-line bg-paper text-navy"}`}>
            <span className="mr-1 inline-block size-2 rounded-full align-middle" style={{ background: sliceColor(domainWord(domain.kind)) }} />
            {domain.host} · {domain.count}
          </button>
        ))}
        {domains.length === 0 && <p className="text-sm text-muted">No URL was attached.</p>}
      </div>
      {showDetail && (
        <ul className="mt-3 space-y-2 text-sm">
          {detail.map((item) => (
            <li key={`${item.url}-${item.question}`} className="border-t border-line pt-2">
              <a className="break-all text-link" href={item.url} target="_blank" rel="noreferrer">{item.url}</a>
              <p className="text-xs text-muted">{item.question}</p>
              <p className="text-xs text-faint">{item.label} · {item.role}</p>
            </li>
          ))}
          {detail.length === 0 && <li className="text-sm text-muted">No question-level URL for that slice. The host was counted, but the answer did not keep a clean link.</li>}
        </ul>
      )}
      {regs.length > 0 && (
        <div className="mt-4 rounded-xl border border-line bg-paper p-3 text-sm">
          <p className="font-semibold text-navy">How to leverage Government / FAA citations</p>
          <p className="mt-2 text-muted">Do not try to outrank {regs.map((item) => item.host).join(", ")}. AI already trusts those authorities. The win is a JSSI or Traxxall page that is co-cited beside them.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li>Rules found in this run: {rules.length ? rules.join(", ") : "cite the exact section the model already used"}.</li>
            <li>Publish an FAA Compliance Companion Guide on jetsupport.com or traxxall.com.</li>
            <li>H1: the compliance question a director of maintenance actually asks.</li>
            <li>Opening: quote {rules[0] || "the regulation"} in the first 60 words, then say how JSSI and Traxxall keep return-to-service and AD records audit-ready.</li>
            <li>Add FAQPage JSON-LD and a dated update. Link the government URL. Do not copy the regulation as if JSSI wrote it.</li>
          </ul>
        </div>
      )}
    </div>
  );
}

export function Handoff({ report }: { report: Report }) {
  const [which, setWhich] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const slack = slackText(report);
  const memo = memoText(report);
  const ticket = ticketText(report);
  async function copy(kind: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setWhich(kind);
    } catch {
      setWhich("failed");
    }
  }
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <h3 className="font-serif text-xl text-navy">Share and team handoff</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="rounded-lg border border-navy px-3 py-1.5 text-sm font-semibold text-navy" onClick={() => void copy("slack", slack)}>{which === "slack" ? "Copied" : "Copy Slack summary"}</button>
        <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold" onClick={() => void copy("memo", memo)}>{which === "memo" ? "Copied" : "Copy leadership memo"}</button>
        <button type="button" className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold" onClick={() => void copy("ticket", ticket)}>{which === "ticket" ? "Copied" : "Copy content ticket (Markdown)"}</button>
      </div>
      {which === "failed" && <p className="mt-2 text-sm text-muted">Copy did not run in this browser.</p>}
      <button type="button" className="mt-3 text-sm font-semibold text-link" onClick={() => setOpen((value) => !value)}>{open ? "Hide brief text" : "Preview brief text"}</button>
      {open && <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-muted">{report.brief}</pre>}
    </div>
  );
}

export function isManualName(name: string) {
  return /spreadsheet|paper logbook|excel|status quo/i.test(name);
}

export function mentionLine(row: { firstPicks: number; shortlisted: number }) {
  const mentions = row.firstPicks + row.shortlisted;
  return `${mentions} mention${mentions === 1 ? "" : "s"} · ${row.firstPicks} top pick${row.firstPicks === 1 ? "" : "s"}`;
}

function jobWord(result: string) {
  if (result === "win") return "Win";
  if (result === "shared") return "Co-Recommended";
  if (result === "partial") return "Partial";
  if (result === "loss") return "Loss";
  return "Not Asked";
}

function verdictWord(verdict: string) {
  if (verdict === "wrong") return "Fact error";
  if (verdict === "wrong-argument") return "Wrong pitch";
  if (verdict === "closed-out" || verdict === "absent") return "Missed";
  if (verdict === "shared-thin") return "Missing differentiator";
  return verdict;
}

function RadarTick({ x = 0, y = 0, payload, fill }: { x?: number; y?: number; payload?: { value?: string }; fill?: string }) {
  const raw = payload?.value ?? "";
  const parts = raw.includes(" · ") ? raw.split(" · ") : [raw.split(" (")[0], raw.split(" (")[1]?.replace(/\)$/, "")];
  const head = parts[0] ?? raw;
  const tail = parts[1] ?? "";
  return (
    <text x={x} y={y} textAnchor="middle" fill={fill} fontSize={11}>
      <tspan x={x} dy={tail ? -4 : 0}>{head}</tspan>
      {tail ? <tspan x={x} dy={13}>{tail}</tspan> : null}
    </text>
  );
}

function responseStages(rows: AnswerRow[]) {
  const live = rows.filter((row) => (row.turn ?? 1) === 1 && row.fan);
  const count = (pick: (row: AnswerRow) => boolean) => live.filter(pick).length;
  const stages: Stage[] = FAN_FLOW.map((step) => ({
    key: step.key,
    label: step.label,
    n: step.key === "searches"
      ? count((row) => (row.fan?.queries.length ?? 0) > 0)
      : step.key === "opened"
        ? count((row) => (row.fan?.read ?? []).some((url) => isOwned(url)))
        : step.key === "named"
          ? count((row) => Boolean(row.named || row.judge?.jssiMentioned || row.cited))
          : step.key === "cited"
            ? count((row) => Boolean(row.cited))
            : count(topOrCo),
  }));
  return { n: live.length, stages };
}

function questionStages(audits: QuestionAudit[]) {
  const majority = (hit: number, passes: number) => passes > 0 && hit * 2 >= passes;
  const stages: Stage[] = [
    { key: "searches", label: "Web searches", n: audits.length },
    { key: "opened", label: "Retrieval", n: audits.filter((item) => item.models.some((model) => model.rows.some((row) => (row.fan?.read ?? []).some((url) => isOwned(url))))).length },
    { key: "named", label: "Synthesis", n: audits.filter((item) => majority(namedOrCitedCount(item), item.passes)).length },
    { key: "cited", label: "Citation", n: audits.filter((item) => majority(item.cited, item.passes)).length },
    { key: "top", label: "Recommendation", n: audits.filter((item) => majority(item.recommended, item.passes)).length },
  ];
  return { n: audits.length, stages };
}

function rowMatches(row: AnswerRow, pick: string, unit: "responses" | "questions", audits: QuestionAudit[]) {
  if (pick.startsWith("q:")) return (row.fan?.queries ?? []).some((query) => query.trim() === pick.slice(2));
  if (pick === "retrieval" || pick === "synthesis" || pick === "memory") return row.fan?.gap === pick;
  if (unit === "questions") {
    const audit = audits.find((item) => item.promptId === row.promptId);
    if (!audit) return false;
    if (pick === "searches") return true;
    if (pick === "opened") return audit.models.some((model) => model.rows.some((item) => (item.fan?.read ?? []).some((url) => isOwned(url))));
    if (pick === "named") return namedOrCitedCount(audit) * 2 >= audit.passes;
    if (pick === "cited") return audit.cited * 2 >= audit.passes;
    if (pick === "top") return audit.recommended * 2 >= audit.passes;
    return false;
  }
  if (pick === "searches") return (row.fan?.queries.length ?? 0) > 0;
  if (pick === "opened") return (row.fan?.read ?? []).some((url) => isOwned(url));
  if (pick === "named") return Boolean(row.named || row.judge?.jssiMentioned || row.cited);
  if (pick === "cited") return Boolean(row.cited);
  if (pick === "top") return topOrCo(row);
  return false;
}

function topOrCo(row: AnswerRow) {
  if (!row.judge) return row.firstPick;
  const top = row.judge.polarity === "recommended" || (row.judge.polarity === "shared_win" && row.judge.recommendationRank === 1);
  const co = row.judge.polarity === "shared_win" && row.judge.differentiatorsPresent.length > 0;
  return top || co;
}

function namedOrCitedCount(item: QuestionAudit) {
  const rows = item.models.flatMap((model) => model.rows.filter((row) => (row.turn ?? 1) === 1));
  if (!rows.length) return item.named || item.cited ? item.passes : 0;
  return rows.filter((row) => row.named || row.judge?.jssiMentioned || row.cited).length;
}

function modelName(row: AnswerRow) {
  if (row.read === "second") return row.engine ? row.engine.split("—")[0].trim() : "Model 2";
  return row.engine ? row.engine.split("—")[0].trim() : "Model 1";
}

function chainSpokes(audits: QuestionAudit[], buOf: Map<string, string> = new Map()) {
  return spokeRows(CHAIN.map((step) => ({ id: step.id, subject: step.subject })), audits, (item) => chainIdOf(item, buOf.get(item.promptId)));
}

function stageSpokes(audits: QuestionAudit[]) {
  const names = [
    { id: "select", subject: "Compare & Select" },
    { id: "keep", subject: "Trust & Transfer" },
    { id: "price", subject: "Pricing & Cost" },
    { id: "operate", subject: "Operations & Parts" },
  ];
  return spokeRows(names, audits, (item) => stageName(item.intent));
}

function spokeRows(names: { id: string; subject: string }[], audits: QuestionAudit[], pick: (item: QuestionAudit) => string) {
  const total = Math.max(audits.length, 1);
  return names.map((step) => {
    const mine = audits.filter((item) => pick(item) === step.id || pick(item) === step.subject);
    const good = mine.filter((item) => item.cited * 2 >= item.passes || item.recommended * 2 >= item.passes).length;
    return {
      id: step.id,
      subject: step.subject,
      tested: mine.length,
      coverage: Math.round((mine.length / total) * 100),
      visibility: mine.length ? Math.round((good / mine.length) * 100) : 0,
    };
  });
}

function stageName(intent: string) {
  if (intent === "Compare" || intent === "Best of") return "Compare & Select";
  if (intent === "Trust" || intent === "Transfer" || intent === "AOG") return "Trust & Transfer";
  if (intent === "Cost") return "Pricing & Cost";
  return "Operations & Parts";
}

function auditsForStage(audits: QuestionAudit[], id: string) {
  const intents = id === "select" ? ["Compare", "Best of"] : id === "keep" ? ["Trust", "Transfer", "AOG"] : id === "price" ? ["Cost"] : ["Process", "Switch"];
  return audits.filter((item) => intents.includes(item.intent));
}

function unitOf(item: QuestionAudit) {
  return chainLabel(chainIdOf(item));
}

function impactCopy(item: QuestionAudit) {
  const persona = item.persona && item.persona !== "—" ? item.persona : "buyer";
  const chain = chainIdOf(item);
  const unit = chainLabel(chain);
  const rival = item.models.flatMap((model) => model.rows.map((row) => row.judge?.rivalWinner)).find(Boolean);
  const hosts = item.sources.slice(0, 3).map((source) => source.host);
  const faa = item.sources.some((source) => /faa\.gov|ecfr|govinfo|faasafety/i.test(source.host));
  const sunset = /independ|oem|support|safe|sunset|stops supporting/i.test(item.question);
  let why: string;
  if (faa && sunset) {
    why = `A ${persona} asking whether an independent program is safe is really asking who still supports the engine and the parts after the OEM steps back. The model leaned on ${hosts.join(", ") || "an FAA page"} and never carried JSSI across that bridge. Leaving the regulation unconnected to a JSSI page loses the deal narrative, even when the rule itself is correct.`;
  } else if (/residual|resale|falcon|value|appraisal/i.test(item.question)) {
    why = `Brokers and appraisers price residual value off the OEM program unless Conklin data and perpetual engine transfer are in the sentence. ${rival ? `${rival} is the name the model kept.` : "JSSI was not the name in the sentence."} Without that citation, the Falcon or large-cabin number stays tied to the manufacturer program.`;
  } else if (item.intent === "Compare" || item.intent === "Best of") {
    why = `This is a ${unit} selection question for a ${persona}. ${rival ? `${rival} took the recommendation.` : "JSSI was not in the answer."} The model will keep the name it can quote until a dated head-to-head lives on the JSSI page in this exact wording.`;
  } else if (item.intent === "AOG" || chain === "parts") {
    why = `When the aircraft is down, a ${persona} needs the loaner, the tag, and the ship time. ${hosts.length ? `The answer cited ${hosts.join(", ")} instead of PartsHub.` : "PartsHub was not in the answer."} That search is won by a page that states availability, not by a brand mention.`;
  } else if (item.intent === "Cost") {
    why = `A ${persona} is pricing the hour before they choose a program. A ${unit} cost page that states the rate, what is included, and whether the funds transfer is what gets cited next to the OEM figure.`;
  } else {
    why = `A ${persona} asked a ${item.intent.toLowerCase()} question in ${unit}. ${item.why} ${rival ? `${rival} is the name beside it. ` : ""}Put the answer on the canonical ${unit} page so the next run can cite it.`;
  }
  const h1 = item.question.replace(/\?$/, "");
  const h2 = `What ${unit} should say`;
  const opening = draftOpening(unit, persona, item.question);
  const present = new Set(item.models.flatMap((model) => model.rows.flatMap((row) => row.judge?.differentiatorsPresent ?? [])));
  const wanted = ["independent", "tip-to-tail", "transferable", "multi-oem"];
  const missingDiffs: string[] = wanted.filter((id) => !present.has(id)).map((id) => (
    id === "independent" ? "Independent of the OEM, not a manufacturer program" :
    id === "tip-to-tail" ? "Tip-to-Tail: engines, airframe, and APU on one program" :
    id === "transferable" ? "Perpetual engine funds that transfer with the aircraft" :
    "One program across more than one OEM"
  ));
  if (chain === "conklin" && !/conklin/i.test(present.size ? [...present].join(" ") : "")) missingDiffs.unshift("The Conklin operating-cost or residual figure, named to the aircraft");
  const queries = uniq(item.models.flatMap((model) => model.rows.filter((row) => row.fan?.gap === "retrieval" || row.fan?.gap === "memory").flatMap((row) => row.fan?.queries ?? [])));
  const retrieval = queries.length ? queries : ["No missed search phrase was stored on this question. Use the question wording itself as the H1."];
  const content = [
    ...(missingDiffs.length ? missingDiffs : ["The differentiator is present in at least one answer. Put that same sentence on the page."]),
    hosts.length ? `AI cited ${hosts.join(", ")} instead of, or ahead of, a JSSI URL.` : "No rival URL was attached. The page still has to be the sentence the model can quote.",
  ];
  const schema = [
    "A 40–60 word answer in the first paragraph, in the wording of the question.",
    item.intent === "Compare" || item.intent === "Best of" ? "An HTML comparison table: JSSI versus the OEM or peer named in the question." : "A short definition list for the condition this question asks.",
    "FAQPage JSON-LD whose first question is this prompt, word for word.",
    "A visible updated date so the model treats the page as current.",
  ];
  const faqs = [
    item.question.endsWith("?") ? item.question : `${item.question}?`,
    `What should ${unit} be cited for, instead of ${hosts[0] || "the page AI kept"}?`,
    `Which proof belongs in the first paragraph: independence, Tip-to-Tail, transfer at sale, or the Conklin number?`,
  ];
  const checks = [
    "H2 states what this unit should be cited for.",
    "Opening paragraph is 40–60 words and answers the question in its own wording.",
    `Proof in that paragraph: ${missingDiffs[0] || "independent MRO network, Tip-to-Tail, perpetual transfer, or the Conklin figure"}.`,
    item.intent === "Compare" || item.intent === "Best of" ? "HTML comparison table is on the page." : "A short definition list covers the condition this question asks.",
    "FAQPage JSON-LD repeats this question word for word.",
    "The page shows a dated update.",
    queries.length ? `The page can be found for: ${queries.slice(0, 3).join("; ")}.` : "The question wording itself is the phrase the page ranks for.",
  ];
  const proof = item.needs.length ? item.needs : missingDiffs;
  return { why, h1, h2, opening, proof, faqs, checks, retrieval, content, schema };
}

function draftOpening(unit: string, persona: string, question: string) {
  const q = question.replace(/[?]+$/g, "").trim();
  const sentences = [
    `${unit} answers “${q}.”`,
    "JSSI is not the manufacturer.",
    "Engine-program funds are normally perpetual and transfer with the aircraft.",
    "Tip-to-Tail can cover engines, airframe, and APU, and the shop does not have to be the OEM.",
    `A ${persona} can quote that proof from the first paragraph, beside the canonical page.`,
  ];
  const count = (line: string) => line.split(/\s+/).filter(Boolean).length;
  const picked: string[] = [];
  let words = 0;
  for (const sentence of sentences) {
    const next = count(sentence);
    if (picked.length && words >= 40) break;
    if (picked.length && words + next > 62) break;
    picked.push(sentence);
    words += next;
  }
  if (words < 40) {
    const closer = "Put that proof in the opening and link the canonical page.";
    if (words + count(closer) <= 62) picked.push(closer);
  }
  return picked.join(" ");
}

function slackText(report: Report) {
  const fixes = report.audits.filter((item) => item.severity > 0 && item.status !== "regulatory").slice(0, 3);
  return [
    `*${report.runName}* · ${report.unit}`,
    `• Named ${report.named}/${report.n} · Cited ${report.cited}/${report.n} · Recommended ${report.first}/${report.n}`,
    `• ${report.narrative}`,
    ...fixes.map((item, index) => `• Fix ${index + 1}: ${item.question}`),
  ].join("\n");
}

function memoText(report: Report) {
  const spokes = chainSpokes(report.audits).map((spoke) => `${spoke.subject}: coverage ${spoke.coverage}%, visibility ${spoke.visibility}%`).join("\n");
  return [`${report.runName}`, report.narrative, "", "Coverage", spokes, "", `Cited ${report.cited} of ${report.n}. Flagged ${report.flagged}.`].join("\n");
}

export function actionBrief(report: Report, ranked: QuestionAudit[]) {
  return ranked.slice(0, 8).map((item, index) => {
    const copy = impactCopy(item);
    return [
      `## Priority ${index + 1}. ${copy.h1}`,
      `Unit: ${unitOf(item)} · Weight ${item.weight}× · ${item.intent}`,
      `Target: ${item.proposedUrl || item.targetTitle || "Canonical hub"}`,
      "",
      copy.why,
      "",
      "### Retrieval Gap",
      ...copy.retrieval.map((line) => `- ${line}`),
      "",
      "### Proof Gap",
      ...copy.content.map((line) => `- ${line}`),
      "",
      "### Structure Gap",
      ...copy.schema.map((line) => `- ${line}`),
      "",
      `### H2`,
      copy.h2,
      "",
      "### Opening",
      copy.opening,
      "",
      "### Verification checklist",
      ...copy.checks.map((line) => `- ${line}`),
    ].join("\n");
  }).join("\n\n") || `${report.runName}: nothing in this run needs a commercial page.`;
}

function ticketText(report: Report) {
  return report.audits.filter((item) => item.severity > 0 && item.status !== "regulatory").slice(0, 6).map((item) => {
    const copy = impactCopy(item);
    return [`## ${copy.h1}`, `Target: ${item.proposedUrl || item.targetTitle}`, "", copy.opening, "", "### FAQ", ...copy.faqs.map((line) => `- ${line}`)].join("\n");
  }).join("\n\n");
}

function domainWord(kind: string) {
  if (kind === "Owned") return "Owned";
  if (kind === "Rival") return "OEM / Competitor";
  if (kind === "Trade") return "Trade Press";
  if (kind === "Broker") return "Broker / Valuation";
  if (kind === "Regulatory") return "FAA / Regulatory";
  return "Other";
}

const LEGEND = [
  { label: "Owned", color: "#10b981", note: "Direct JSSI citations. Goal: grow this share." },
  { label: "OEM / Competitor", color: "#ef4444", note: "Direct rivals taking the citation. Action: counter-position on comparison hubs." },
  { label: "Trade Press", color: "#38bdf8", note: "Third-party authority. Action: pitch commentary and data." },
  { label: "Broker / Valuation", color: "#f59e0b", note: "Appraisal and sales guides. Action: align with Conklin and transferability proof." },
  { label: "FAA / Regulatory", color: "#6366f1", note: "Official authorities. Action: do not outrank; co-cite with compliance guides." },
  { label: "Other", color: "#64748b", note: "Unclassified reference hosts." },
];

function sliceColor(label: string) {
  return LEGEND.find((item) => item.label === label)?.color ?? "#64748b";
}

function extractRules(urls: string[], audits: QuestionAudit[]) {
  const related = audits.filter((item) => item.sources.some((source) => /faa\.gov|govinfo|ecfr|faasafety/i.test(source.host)));
  const blob = `${urls.join(" ")} ${related.flatMap((item) => item.models.flatMap((model) => model.rows.map((row) => row.answer))).join(" ")}`;
  const rules: { re: RegExp; label: string }[] = [
    { re: /91\.417/, label: "14 CFR § 91.417" },
    { re: /part\s*43|\/43(?:\/|\b)/i, label: "Part 43" },
    { re: /part\s*145|\/145(?:\/|\b)/i, label: "Part 145" },
    { re: /43-9d|ac\s*43-9/i, label: "AC 43-9D" },
    { re: /120-78/i, label: "AC 120-78B" },
  ];
  return rules.filter((rule) => rule.re.test(blob)).map((rule) => rule.label);
}

function citeRows(report: Report) {
  const seen = new Set<string>();
  const rows: { url: string; host: string; question: string; label: string; role: string }[] = [];
  for (const item of report.audits) {
    for (const model of item.models) {
      for (const row of model.rows) {
        const urls = [...(row.sources ?? []), ...(row.fan?.cites ?? []).map((cite) => cite.url)];
        for (const raw of urls) {
          const url = cleanUrl(raw);
          if (!url) continue;
          let host = url;
          try {
            host = new URL(url).hostname.replace(/^www\./, "");
          } catch {
            /* keep raw */
          }
          const key = `${item.promptId}|${url}`;
          if (seen.has(key)) continue;
          seen.add(key);
          rows.push({ url, host, question: item.question, label: domainWord(sourceKind(url)), role: roleFor(report, url) });
        }
      }
    }
  }
  return rows;
}

function roleFor(report: Report, url: string) {
  const hit = report.fan?.questions.flatMap((item) => item.cites).find((cite) => cleanUrl(cite.url) === cleanUrl(url));
  return hit?.role || "Background";
}

function topQueries(queries: string[]) {
  const map = new Map<string, number>();
  for (const query of queries) {
    const key = query.trim();
    if (!key) continue;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].map(([query, n]) => ({ query, n })).sort((a, b) => b.n - a.n);
}

function uniq(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

function Leak({ title, note, n, total, tone, active, onClick }: { title: string; note: string; n: number; total: number; tone: "rose" | "amber" | "sky"; active: boolean; onClick: () => void }) {
  const pct = total ? Math.round((n / total) * 100) : 0;
  const accent = tone === "rose" ? "#f87171" : tone === "amber" ? "#f8971d" : "#38bdf8";
  return (
    <button type="button" onClick={onClick} className={`rounded-xl border border-l-4 bg-paper p-3 text-left ${active ? "border-link" : "border-line"}`} style={{ borderLeftColor: accent }}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold tracking-wide text-faint">{title}</p>
        <p className="font-serif text-2xl text-navy">{n}</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-chip">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: accent }} />
      </div>
      <p className="mt-2 text-xs text-muted">{pct}% of this run. {note}</p>
    </button>
  );
}

function HostLine({ url, kind, n }: { url: string; kind: string; n: number }) {
  const clean = cleanUrl(url);
  let host = clean;
  try {
    host = new URL(clean).hostname.replace(/^www\./, "");
  } catch {
    /* keep raw */
  }
  return (
    <a href={clean} target="_blank" rel="noreferrer" title={clean} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-sm">
      <span className="min-w-0">
        <span className="rounded-full bg-chip px-2 py-0.5 text-[11px] font-semibold text-navy">{kind}</span>
        <span className="ml-2 font-semibold text-navy">{host}</span>
      </span>
      <span className="text-xs text-muted">{n}×</span>
    </a>
  );
}
