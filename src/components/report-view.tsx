import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { buildReport, FLAG_LABEL, type FlagId, type QuestionAudit, type Report, type WorkQueues, responseLine, responseMath } from "@/lib/report";
import { downloadPdf, downloadPpt, downloadShot } from "@/lib/export-report";
import { downloadCsv } from "@/lib/csv";
import { comparePages, matchPages } from "@/lib/site.functions";
import { sourceLabel } from "@/lib/score";
import { isRegulatoryUrl } from "@/lib/judge";
import type { Analysis } from "@/lib/store";
import type { Verdict } from "@/lib/intelligence";

export function ReportView({ run, unit, mode, onOpenDetailed }: { run: Analysis; unit: string; mode: "executive" | "detailed"; onOpenDetailed?: () => void }) {
  const report = buildReport(run, unit);
  const panel = useRef<HTMLDivElement>(null);
  const [fileNote, setFileNote] = useState("");
  const [copied, setCopied] = useState(false);

  async function save(kind: "pdf" | "ppt" | "png") {
    setFileNote("");
    try {
      if (kind === "pdf") await downloadPdf(report);
      if (kind === "ppt") await downloadPpt(report);
      if (kind === "png" && panel.current) await downloadShot(panel.current, report);
      setFileNote(kind === "png" ? "Screenshot saved." : "File saved.");
    } catch (err) {
      setFileNote(err instanceof Error ? err.message : "Could not save the file.");
    }
  }

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(report.brief);
      setCopied(true);
    } catch {
      setCopied(false);
      setFileNote("Copy did not run in this browser.");
    }
  }

  function downloadAudit() {
    downloadCsv(
      `${report.runName || "jssi"}-audit.csv`,
      ["Prompt ID", "Question", "Intent", "Weight", "Status", "Why", "Named", "Cited", "Recommended", "Passes", "Target", "Needs"],
      report.audits.map((item) => [
        item.promptId,
        item.question,
        item.intent,
        item.weight,
        FLAG_LABEL[item.status],
        item.why,
        `${item.named}/${item.passes}`,
        `${item.cited}/${item.passes}`,
        `${item.recommended}/${item.passes}`,
        item.passes,
        item.proposedUrl || item.targetTitle,
        item.needs.join(" | "),
      ]),
    );
  }

  const math = responseMath(run);

  return (
    <div className="mt-4 space-y-8" ref={panel}>
      <div>
        <p className="text-xs font-semibold tracking-[0.18em] text-muted">
          {mode === "executive" ? "EXECUTIVE" : "DETAILED"} · {responseLine(math)}
        </p>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          {mode === "executive"
            ? "Board-ready summary: headline scores, question outcomes, and top 3 priorities."
            : "Full analytical deep dive: same scorecard expanded with trend charts, every flagged play, competitor breakdown, and citation telemetry."}
        </p>
      </div>
      {fileNote && <p className="text-sm text-muted">{fileNote}</p>}
      {report.partial && (
        <p className="border border-brass bg-card px-4 py-3 text-sm text-brass">
          Still running: {report.done} of {report.expected} responses are in, across {report.n} questions. Wait before you brief this.
        </p>
      )}
      <ScoreSection report={report} mode={mode} />
      <QuestionSection report={report} mode={mode} />
      <FixSection report={report} mode={mode} onOpenDetailed={onOpenDetailed} />
      <MarketSection report={report} mode={mode} onOpenDetailed={onOpenDetailed} />
      <BriefSection report={report} copied={copied} onCopy={() => void copyBrief()} onSave={(kind) => void save(kind)} onCsv={mode === "detailed" ? downloadAudit : undefined} />
    </div>
  );
}

function ScoreSection({ report, mode }: { report: Report; mode: "executive" | "detailed" }) {
  const byType = chartByIntent(report.audits);
  const rivals = report.standings.slice(0, 6).map((row) => ({
    name: row.you ? "JSSI" : row.name,
    Mentioned: row.firstPicks + row.shortlisted,
    "Top pick": row.firstPicks,
  }));
  const models = chartByModel(report.audits);
  const domains = chartDomains(report.audits);
  return (
    <section>
      <h2 className="font-serif text-2xl text-navy">Scorecard and summary</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Mention rate" value={`${report.named} / ${report.n}`} note={report.consistency != null ? `${report.consistency}% consistent across repeats` : "Questions where JSSI was named"} />
        <Kpi title="Website citation rate" value={`${report.cited} / ${report.n}`} note="Questions that linked a JSSI website" />
        <Kpi title="Recommended rate" value={`${report.first} / ${report.n}`} note="Top pick, or co-recommended with a differentiator" />
        <Kpi title="Flagged questions" value={String(report.flagged)} note="Questions that need a page or a correction" />
      </div>
      <div className="mt-3 border border-line bg-pine-soft px-4 py-3 text-sm leading-relaxed text-navy">{takeaway(report)}</div>
      {mode === "detailed" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ChartCard title="Performance by question type" note="Mentioned, linked, and recommended. Each bar is a question, not an API call.">
            <Bars data={byType} keys={[{ key: "Mentioned", fill: "#162852" }, { key: "Cited", fill: "#629CCD" }, { key: "Recommended", fill: "#2E7D5B" }]} />
          </ChartCard>
          <ChartCard title="Competitor leaderboard" note="How often each name was mentioned, and how often it was the top pick.">
            <Bars data={rivals} keys={[{ key: "Mentioned", fill: "#162852" }, { key: "Top pick", fill: "#2E7D5B" }]} />
          </ChartCard>
          {models.length > 1 && (
            <ChartCard title="Model 1 vs Model 2" note="Same questions. A split means do not brief either model as the market.">
              <Bars data={models} keys={[{ key: "Mentioned", fill: "#162852" }, { key: "Cited", fill: "#629CCD" }]} />
            </ChartCard>
          )}
          <ChartCard title="Top cited domains" note="Sites the answers linked instead of, or in addition to, a JSSI page.">
            <Bars data={domains} keys={[{ key: "Questions", fill: "#162852" }]} />
          </ChartCard>
        </div>
      )}
    </section>
  );
}

function QuestionSection({ report, mode }: { report: Report; mode: "executive" | "detailed" }) {
  return (
    <section>
      <h2 className="font-serif text-2xl text-navy">Question-by-question outcomes</h2>
      <p className="mt-1 text-sm text-muted">One row per question. Repeats and the second model sit inside the row.</p>
      <AuditTable audits={report.audits} mode={mode} />
    </section>
  );
}

function FixSection({ report, mode, onOpenDetailed }: { report: Report; mode: "executive" | "detailed"; onOpenDetailed?: () => void }) {
  const ranked = report.audits
    .filter((item) => item.severity > 0 && item.status !== "regulatory")
    .sort((a, b) => b.weight * b.severity - a.weight * a.severity || b.weight - a.weight);
  return (
    <section>
      <h2 className="font-serif text-2xl text-navy">What to fix next</h2>
      {mode === "executive" ? (
        <div className="mt-3 space-y-3">
          {ranked.slice(0, 3).map((item, index) => (
            <article key={item.promptId} className="border border-line bg-card p-4">
              <p className="text-xs font-semibold tracking-wide text-faint">Priority {index + 1}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <FlagBadge status={item.status} />
                <span className="text-xs text-faint">{item.intent} · {item.weight}×</span>
              </div>
              <h3 className="mt-2 font-serif text-xl text-navy">{item.question}</h3>
              <p className="mt-2 text-sm"><span className="font-semibold text-navy">Action. </span>{item.needs[0] || "Put the answer on the page below."}</p>
              <p className="mt-1 text-sm"><span className="font-semibold text-navy">Why it matters. </span>{item.why}</p>
              <p className="mt-1 break-all text-sm"><span className="font-semibold text-navy">Target. </span>{item.proposedUrl || item.targetTitle || "Canonical hub for this unit"}</p>
            </article>
          ))}
          {ranked.length === 0 && <p className="text-sm text-muted">Nothing in this run needs a commercial page.</p>}
          {ranked.length > 3 && onOpenDetailed && (
            <button type="button" className="text-sm font-semibold text-link" onClick={onOpenDetailed}>
              View all {ranked.length} fixes in Detailed →
            </button>
          )}
        </div>
      ) : (
        <ActionQueues report={report} />
      )}
    </section>
  );
}

function MarketSection({ report, mode, onOpenDetailed }: { report: Report; mode: "executive" | "detailed"; onOpenDetailed?: () => void }) {
  const rivals = report.standings.filter((row) => !row.you).slice(0, 4);
  const domains = report.domains.slice(0, 4);
  if (mode === "executive") {
    return (
      <section>
        <h2 className="font-serif text-2xl text-navy">Competitors, citations and claims</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <article className="border border-line bg-card p-4">
            <h3 className="font-serif text-xl text-navy">Top competitors mentioned</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {rivals.length === 0 && <li className="text-muted">No other name took a seat.</li>}
              {rivals.map((row) => (
                <li key={row.name} className="flex justify-between gap-3 border-t border-line py-2">
                  <span>{row.name}</span>
                  <span className="text-muted">{row.firstPicks} top pick{row.firstPicks === 1 ? "" : "s"}</span>
                </li>
              ))}
            </ul>
          </article>
          <article className="border border-line bg-card p-4">
            <h3 className="font-serif text-xl text-navy">Top sources cited</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {domains.length === 0 && <li className="text-muted">No URL was attached.</li>}
              {domains.map((row) => (
                <li key={row.host} className="flex justify-between gap-3 border-t border-line py-2">
                  <span>{row.host}</span>
                  <span className="text-muted">{domainWord(row.kind)} · {row.count}</span>
                </li>
              ))}
            </ul>
          </article>
        </div>
        {onOpenDetailed && (
          <button type="button" className="mt-3 text-sm font-semibold text-link" onClick={onOpenDetailed}>
            Open full citation and claim analysis →
          </button>
        )}
      </section>
    );
  }
  return (
    <section className="space-y-4">
      <h2 className="font-serif text-2xl text-navy">Competitors, citations and claims</h2>
      <div className="border border-line bg-card p-4">
        <h3 className="font-serif text-xl text-navy">Competitor leaderboard</h3>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-xs text-faint">
            <tr><th className="py-2 font-semibold">Name</th><th className="py-2 font-semibold">Top pick</th><th className="py-2 font-semibold">Mentioned</th></tr>
          </thead>
          <tbody>
            {report.standings.map((row) => (
              <tr key={row.name} className="border-t border-line">
                <td className="py-2">{row.you ? "JSSI" : row.name}</td>
                <td className="py-2">{row.firstPicks}</td>
                <td className="py-2">{row.firstPicks + row.shortlisted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border border-line bg-card p-4">
        <h3 className="font-serif text-xl text-navy">Cited domains</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {report.domains.length === 0 && <li className="text-muted">No URLs were attached.</li>}
          {report.domains.map((row) => (
            <li key={row.host} className="flex flex-wrap justify-between gap-2 border-t border-line py-2">
              <span>{row.host}</span>
              <span className="text-muted">{domainWord(row.kind)} · {row.count}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="border border-line bg-card p-4">
        <h3 className="font-serif text-xl text-navy">Owned URLs attached</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {report.ownedUrls.length === 0 && <li className="text-muted">No JSSI website was linked.</li>}
          {report.ownedUrls.map((row) => (
            <li key={`${row.url}-${row.question}`} className="border-t border-line py-2">
              <p className="break-all text-link">{row.url}</p>
              <p className="text-muted">{row.question}</p>
            </li>
          ))}
        </ul>
      </div>
      <div className="border border-line bg-card p-4">
        <h3 className="font-serif text-xl text-navy">Truth card and claim checks</h3>
        <ul className="mt-3 space-y-3 text-sm">
          {report.intel.claims.filter((claim) => claim.verdict !== "exclusive" && claim.verdict !== "shared").map((claim, index) => (
            <li key={`${claim.question}-${index}`} className="border-t border-line pt-3">
              <p className="text-xs font-semibold text-faint">{verdictWord(claim.verdict)}</p>
              <p className="mt-1 font-medium text-navy">{claim.question}</p>
              <p className="mt-1 text-muted">{claim.note}</p>
            </li>
          ))}
          {report.intel.claims.filter((claim) => claim.verdict !== "exclusive" && claim.verdict !== "shared").length === 0 && (
            <li className="text-muted">No fact errors or missing claims in this run.</li>
          )}
        </ul>
      </div>
      <div className="border border-line bg-card p-4">
        <h3 className="font-serif text-xl text-navy">Buyer decision stages</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {report.intel.jobs.filter((job) => job.result !== "empty").map((job) => (
            <article key={job.id} className="border border-line p-3">
              <h3 className="font-serif text-xl">{job.label}</h3>
              <p className="mt-1 text-sm text-muted">{job.buyer}</p>
              <p className="mt-2 text-sm">{job.why}</p>
            </article>
          ))}
        </div>
      </div>
      <div className="border border-line bg-card p-4">
        <h3 className="font-serif text-xl text-navy">Third-party pages to brief</h3>
        <p className="mt-1 text-sm text-muted">Outreach only. Do not treat a regulator or an OEM fact sheet as a page to outrank.</p>
        <div className="mt-3 space-y-3">
          <OutreachList title="Trade press" rows={report.queues.trade} />
          <OutreachList title="Brokers and valuation" rows={report.queues.brokers} />
          <OutreachList title="OEM fact sheets" rows={report.queues.oems} />
        </div>
      </div>
    </section>
  );
}

function BriefSection({ report, copied, onCopy, onSave, onCsv }: { report: Report; copied: boolean; onCopy: () => void; onSave: (kind: "pdf" | "ppt" | "png") => void; onCsv?: () => void }) {
  return (
    <section className="border border-line bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-2xl text-navy">Shareable brief</h2>
        <div className="flex flex-wrap gap-2">
          <button className="border border-navy px-3 py-1.5 text-sm font-semibold text-navy" onClick={onCopy}>{copied ? "Copied" : "Copy brief"}</button>
          <button className="border border-line bg-card px-3 py-1.5 text-sm font-semibold" onClick={() => onSave("pdf")}>PDF</button>
          <button className="border border-line bg-card px-3 py-1.5 text-sm font-semibold" onClick={() => onSave("ppt")}>PowerPoint</button>
          <button className="border border-line bg-card px-3 py-1.5 text-sm font-semibold" onClick={() => onSave("png")}>Screenshot</button>
          {onCsv && <button className="border border-line bg-card px-3 py-1.5 text-sm font-semibold" onClick={onCsv}>Download full audit CSV</button>}
        </div>
      </div>
      <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed">{report.brief}</pre>
    </section>
  );
}

function takeaway(report: Report) {
  const rival = report.standings.find((row) => !row.you && (row.firstPicks > 0 || row.shortlisted > 0));
  const gap = [...report.audits].filter((item) => item.severity > 0).sort((a, b) => b.weight * b.severity - a.weight * a.severity)[0];
  const lead = `JSSI is named on ${report.named} of ${report.n} questions, linked on ${report.cited}, and recommended on ${report.first}.`;
  const who = rival ? `${rival.name} is the name that shows up most often beside JSSI` : "No other name took a clear lead";
  const hole = gap ? `, and the biggest gap is “${gap.question}”.` : ".";
  return `${lead} ${who}${hole}`;
}


function AuditTable({ audits, mode }: { audits: QuestionAudit[]; mode: "executive" | "detailed" }) {
  const [open, setOpen] = useState<string | null>(null);
  const [pass, setPass] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "flagged" | "passed">("all");
  const [intent, setIntent] = useState("all");
  const intents = [...new Set(audits.map((item) => item.intent).filter(Boolean))];
  const shown = audits.filter((item) => {
    if (query && !`${item.question} ${item.persona}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (status === "flagged" && item.severity <= 0) return false;
    if (status === "passed" && item.status !== "top" && item.status !== "co") return false;
    if (intent !== "all" && item.intent !== intent) return false;
    return true;
  });
  return (
    <div className="mt-3">
      {mode === "detailed" && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search questions..." className="min-w-48 border border-line bg-card px-3 py-2 text-sm" />
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="border border-line bg-card px-3 py-2 text-sm">
            <option value="all">All statuses</option>
            <option value="flagged">Flagged only</option>
            <option value="passed">Passed only</option>
          </select>
          <select value={intent} onChange={(e) => setIntent(e.target.value)} className="border border-line bg-card px-3 py-2 text-sm">
            <option value="all">All intents</option>
            {intents.map((item) => <option key={item}>{item}</option>)}
          </select>
          <span className="text-sm text-muted">Showing {shown.length} of {audits.length}</span>
        </div>
      )}
      <div className={mode === "detailed" ? "max-h-[68vh] overflow-auto rounded-2xl border border-line bg-card" : "overflow-x-auto border border-line bg-card"}>
        <table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="text-xs text-faint">
            <tr>
              {["Question", "Status", "Result across models", "Plain-English reason"].map((label) => (
                <th key={label} className="sticky top-0 z-10 bg-paper px-3 py-3 font-semibold shadow-[0_1px_0_0_var(--color-line)]">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((item) => {
              const diffs = [...new Set(item.models.flatMap((model) => model.rows.flatMap((row) => row.judge?.differentiatorsPresent ?? [])))];
              const violations = [...new Set(item.models.flatMap((model) => model.rows.flatMap((row) => row.judge?.truthCardViolations ?? [])))];
              return (
                <Fragment key={item.promptId}>
                  <tr className="border-t border-line align-top">
                    <td className="px-3 py-3">
                      <p className="font-medium text-navy">{item.question}</p>
                      <p className="mt-1 text-xs text-muted">{item.intent} · {item.persona} · {item.weight}×{item.asr ? " · spoken wording" : ""}</p>
                      <button
                        className="mt-2 text-sm font-semibold text-link"
                        onClick={() => {
                          setOpen(open === item.promptId ? null : item.promptId);
                          setPass(0);
                        }}
                      >
                        {open === item.promptId ? "Hide response" : "View full AI answer"}
                      </button>
                    </td>
                    <td className="px-3 py-3">
                      <FlagBadge status={item.status} />
                      {mode === "detailed" && diffs.length > 0 && <p className="mt-2 text-xs text-muted">Differentiators: {diffs.join(", ")}</p>}
                      {mode === "detailed" && violations.length > 0 && <p className="mt-1 text-xs text-danger">Truth card: {violations.join(", ")}</p>}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs">
                      {item.models.map((model) => (
                        <p key={model.name}>{model.name}: Cited {model.cited}/{model.n} · Named {model.named}/{model.n}</p>
                      ))}
                    </td>
                    <td className="px-3 py-3 text-muted">{item.why}</td>
                  </tr>
                  {open === item.promptId && (
                    <tr className="border-t border-line bg-rail">
                      <td colSpan={4} className="px-3 py-4">
                        <ResponseDrawer item={item} pass={pass} setPass={setPass} deep={mode === "detailed"} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {shown.length === 0 && (
              <tr><td colSpan={4} className="px-3 py-6 text-sm text-muted">No question matches that filter.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ResponseDrawer({ item, pass, setPass, deep }: { item: QuestionAudit; pass: number; setPass: (n: number) => void; deep: boolean }) {
  const count = Math.max(...item.models.map((model) => model.n), 1);
  return (
    <div className="space-y-4">
      {count > 1 && (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: count }, (_, index) => (
            <button key={index} className={index === pass ? "bg-navy px-3 py-1 text-sm text-white" : "border border-line bg-card px-3 py-1 text-sm"} onClick={() => setPass(index)}>
              Pass {index + 1}
            </button>
          ))}
        </div>
      )}
      <div className={item.models.length > 1 ? "grid gap-3 lg:grid-cols-2" : "grid gap-3"}>
        {item.models.map((model) => {
          const row = model.rows[Math.min(pass, Math.max(model.rows.length - 1, 0))];
          if (!row) return null;
          return (
            <article key={model.name} className="border border-line bg-card p-3">
              <p className="text-xs font-semibold text-faint">{model.name} · Turn 1 · pass {Math.min(pass, model.rows.length - 1) + 1}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{row.answer || "No answer."}</p>
              {deep && row.fan && (row.fan.queries?.length ?? 0) > 0 && <p className="mt-3 text-sm">Searches: {row.fan.queries.join(" · ")}</p>}
              {deep && <p className="mt-2 break-all text-sm">Pages read: {row.fan?.read?.length ? row.fan.read.map((url) => urlBadge(url)).join(" · ") : "None recorded"}</p>}
              {deep && <p className="mt-1 break-all text-sm">Pages cited: {(row.fan?.cites?.length ? row.fan.cites.map((cite) => cite.url) : row.sources ?? []).map((url) => urlBadge(url)).join(" · ") || "None"}</p>}
              {deep && row.judge && (
                <p className="mt-2 text-sm text-muted">
                  Rank {row.judge.recommendationRank ?? "—"} · {polarityWord(row.judge.polarity)}
                  {row.judge.differentiatorsPresent?.length ? ` · Differentiators: ${row.judge.differentiatorsPresent.join(", ")}` : " · No differentiator stated"}
                  {row.judge.truthCardViolations?.length ? ` · Truth card: ${row.judge.truthCardViolations.join(", ")}` : " · Truth card clear"}
                  {row.judge.rivalWinner ? ` · Competitor chosen: ${row.judge.rivalWinner}` : " · No competitor chosen"}
                  {row.judge.personaFitIssue ? " · Wrong pitch for this buyer" : ""}
                </p>
              )}
            </article>
          );
        })}
      </div>
      {deep && item.follows.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wide text-faint">Turn 2</p>
          {item.follows.map((row, index) => (
            <article key={`${row.promptId}-t2-${index}`} className="border border-line bg-card p-3">
              <p className="text-xs font-semibold text-faint">{row.engine || "Follow-up"}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{row.answer || "No follow-up answer."}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function urlBadge(url: string) {
  return `${sourceLabel(url)} ${url}`;
}

function polarityWord(value: string) {
  if (value === "recommended") return "Top pick";
  if (value === "shared_win") return "Co-recommended";
  if (value === "neutral_listed") return "Listed, not recommended";
  if (value === "caveated") return "Named with a caveat";
  if (value === "excluded") return "Left out";
  return value;
}

function FlagBadge({ status }: { status: FlagId }) {
  const tone = status === "top" || status === "co"
    ? "bg-[#e7f4ee] text-success"
    : status === "diff" || status === "nolink"
      ? "bg-[#fbf3e4] text-brass"
      : status === "dropped" || status === "missed" || status === "error"
        ? "bg-[#fbeceb] text-danger"
        : "bg-chip text-navy";
  return <span className={`inline-block px-2 py-1 text-xs font-semibold ${tone}`}>{FLAG_LABEL[status]}</span>;
}

function Kpi({ title, value, note }: { title: string; value: string; note: string }) {
  return (
    <article className="border border-line bg-card p-4">
      <p className="text-xs font-semibold tracking-wide text-faint">{title}</p>
      <p className="mt-2 font-serif text-3xl text-navy">{value}</p>
      <p className="mt-1 text-sm text-muted">{note}</p>
    </article>
  );
}

function ChartCard({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="border border-line bg-card p-4">
      <h2 className="font-serif text-xl text-navy">{title}</h2>
      <p className="mt-1 text-xs text-muted">{note}</p>
      <div className="mt-3 h-56">{children}</div>
    </section>
  );
}

function Bars({ data, keys }: { data: Record<string, string | number>[]; keys: { key: string; fill: string }[] }) {
  if (!data.length) return <p className="text-sm text-muted">Nothing to chart.</p>;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#e1e5ea" />
        <XAxis dataKey="name" stroke="#6b7785" fontSize={11} interval={0} />
        <YAxis allowDecimals={false} width={28} stroke="#6b7785" fontSize={11} />
        <Tooltip cursor={{ fill: "#F2F5F9" }} />
        <Legend />
        {keys.map((item) => <Bar key={item.key} dataKey={item.key} fill={item.fill} barSize={14} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

function chartByIntent(audits: QuestionAudit[]) {
  const order = ["Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"];
  return order
    .map((intent) => {
      const mine = audits.filter((item) => item.intent === intent);
      if (!mine.length) return null;
      return {
        name: intent,
        Mentioned: mine.filter((item) => item.named * 2 >= item.passes).length,
        Cited: mine.filter((item) => item.cited * 2 >= item.passes).length,
        Recommended: mine.filter((item) => item.recommended * 2 >= item.passes).length,
      };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
}

function chartByModel(audits: QuestionAudit[]) {
  const names: string[] = [];
  for (const audit of audits) for (const model of audit.models) if (!names.includes(model.name)) names.push(model.name);
  return names.map((name) => {
    const rows = audits.map((audit) => audit.models.find((model) => model.name === name)).filter((model): model is QuestionAudit["models"][number] => Boolean(model));
    return {
      name,
      Mentioned: rows.filter((model) => model.n > 0 && model.named * 2 >= model.n).length,
      Cited: rows.filter((model) => model.n > 0 && model.cited * 2 >= model.n).length,
    };
  });
}

function chartDomains(audits: QuestionAudit[]) {
  const map = new Map<string, number>();
  for (const audit of audits) {
    const seen = new Set<string>();
    for (const source of audit.sources) {
      if (seen.has(source.host) || isRegulatoryUrl(source.url)) continue;
      seen.add(source.host);
      map.set(source.host, (map.get(source.host) ?? 0) + 1);
    }
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, Questions]) => ({ name, Questions }));
}

function domainWord(kind: string) {
  if (kind === "Owned") return "Owned";
  if (kind === "Rival") return "Competitor";
  if (kind === "Trade") return "Trade press";
  if (kind === "Broker") return "Broker / valuation";
  return kind;
}

function verdictWord(verdict: Verdict) {
  if (verdict === "wrong") return "Fact error";
  if (verdict === "wrong-argument") return "Wrong pitch";
  if (verdict === "closed-out" || verdict === "absent") return "Missed";
  if (verdict === "shared-thin") return "Missing differentiator";
  if (verdict === "source-gap") return "Mentioned, no link";
  if (verdict === "seated") return "Not a vendor question";
  return verdict;
}

function ActionQueues({ report }: { report: Report }) {
  const hubKey = report.queues.hubs.flatMap((card) => card.questions.map((item) => item.question)).join("|");
  const [live, setLive] = useState<Record<string, string>>({});
  useEffect(() => {
    const questions = hubKey ? hubKey.split("|") : [];
    if (!questions.length) return;
    let on = true;
    const chunks: string[][] = [];
    for (let i = 0; i < questions.length; i += 12) chunks.push(questions.slice(i, i + 12));
    Promise.all(chunks.map((batch) => matchPages({ data: { questions: batch } })))
      .then((parts) => {
        if (!on) return;
        const next: Record<string, string> = {};
        for (const part of parts) for (const match of part.matches) if (match.url) next[match.question] = match.url;
        setLive(next);
      })
      .catch(() => undefined);
    return () => {
      on = false;
    };
  }, [hubKey]);
  const queues = applyLiveMatches(report.queues, live);
  const regulatory = report.audits.filter((item) => item.status === "regulatory");
  const [showReg, setShowReg] = useState(false);
  const empty = queues.update.length + queues.hubs.length + regulatory.length === 0;
  return (
    <div className="mt-3 space-y-6">
      {empty && <p className="text-sm text-muted">Nothing in this run needs a page.</p>}
      <QueueBlock title="Update existing JSSI page" note="Matched to a live Jet Support, Traxxall, Aviator, or Conklin URL, or a page the model already opened.">
        {queues.update.map((card) => (
          <article key={card.url} className="border border-line bg-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-chip px-2 py-1 text-xs font-semibold text-navy">{card.badge}</span>
              <span className="text-xs text-faint">{card.questions.length} question{card.questions.length === 1 ? "" : "s"}</span>
            </div>
            <p className="mt-2 break-all text-sm text-link">{card.url}</p>
            <QuestionList questions={card.questions} />
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {card.checklist.map((step) => <li key={step}>{step}</li>)}
            </ul>
            {card.compareUrl && !isRegulatoryUrl(card.compareUrl) && <PageDiff theirs={card.compareUrl} oursUrl={card.url} />}
          </article>
        ))}
        {queues.update.length === 0 && <p className="text-sm text-muted">No flagged question maps to a page that is already live.</p>}
      </QueueBlock>
      <QueueBlock title="Build / strengthen canonical content hub" note="Related questions share one hub. There is no separate URL per question.">
        {queues.hubs.map((card) => (
          <article key={card.url} className="border border-line bg-card p-4">
            <h3 className="font-serif text-xl text-navy">{card.title}</h3>
            <p className="mt-1 break-all text-sm text-link">{card.url}</p>
            <p className="mt-2 text-sm">Proof this hub has to state: {card.proof}.</p>
            <QuestionList questions={card.questions} />
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              {card.checklist.map((step) => <li key={step}>{step}</li>)}
            </ul>
          </article>
        ))}
        {queues.hubs.length === 0 && <p className="text-sm text-muted">Every commercial gap already has a live page to update.</p>}
      </QueueBlock>
      <section>
        <button type="button" className="text-left" onClick={() => setShowReg((value) => !value)}>
          <h3 className="font-serif text-xl text-navy">Not a JSSI content target (FAA / Regulatory)</h3>
          <p className="mt-1 text-sm text-muted">{regulatory.length} informational answer{regulatory.length === 1 ? "" : "s"}. {showReg ? "Hide" : "Show"}. Do not ask marketing to outrank the FAA.</p>
        </button>
        {showReg && (
          <ul className="mt-3 space-y-2">
            {regulatory.map((item) => (
              <li key={item.promptId} className="border border-line bg-card p-3 text-sm">
                <FlagBadge status={item.status} />
                <p className="mt-2 text-navy">{item.question}</p>
                <p className="mt-1 text-muted">{item.targetTitle || item.why}</p>
              </li>
            ))}
            {regulatory.length === 0 && <li className="text-sm text-muted">No regulatory-only answer in this run.</li>}
          </ul>
        )}
      </section>
    </div>
  );
}

function QuestionList({ questions }: { questions: { promptId: string; question: string; status: FlagId; weight: number }[] }) {
  return (
    <ul className="mt-3 space-y-2">
      {questions.map((item) => (
        <li key={item.promptId} className="text-sm">
          <FlagBadge status={item.status} />
          <span className="ml-2 text-xs text-faint">{item.weight}×</span>
          <p className="mt-1 text-navy">{item.question}</p>
        </li>
      ))}
    </ul>
  );
}

function applyLiveMatches(queues: WorkQueues, live: Record<string, string>): WorkQueues {
  if (!Object.keys(live).length) return queues;
  const update = queues.update.map((card) => ({ ...card, questions: [...card.questions] }));
  const hubs = queues.hubs.map((card) => ({ ...card, questions: card.questions.filter((item) => !live[item.question]) }));
  for (const card of queues.hubs) {
    for (const item of card.questions) {
      const url = live[item.question];
      if (!url) continue;
      const found = update.find((page) => page.url === url);
      if (found) found.questions.push(item);
      else update.push({ url, badge: "Matched Live Page", questions: [item], checklist: card.checklist, compareUrl: null });
    }
  }
  return { ...queues, update, hubs: hubs.filter((card) => card.questions.length > 0) };
}

function QueueBlock({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="font-serif text-xl text-navy">{title}</h3>
      <p className="mt-1 text-sm text-muted">{note}</p>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function OutreachList({ title, rows }: { title: string; rows: WorkQueues["trade"] }) {
  return (
    <div>
      <p className="text-sm font-semibold text-navy">{title}</p>
      {rows.length === 0 ? <p className="mt-1 text-sm text-muted">None in this run.</p> : (
        <ul className="mt-2 space-y-2">
          {rows.map((row) => (
            <li key={row.url} className="text-sm">
              <p className="break-all text-link">{row.url}</p>
              <p className="text-muted">Cited on {row.questions} question{row.questions === 1 ? "" : "s"}. {row.note}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PageDiff({ theirs, oursUrl }: { theirs?: string; oursUrl?: string }) {
  const [note, setNote] = useState("");
  const [diff, setDiff] = useState<{ theirs: Signal | null; ours: Signal | null } | null>(null);
  if (!theirs || isRegulatoryUrl(theirs)) return null;
  return (
    <div className="mt-3 text-sm">
      <button
        type="button"
        className="border border-navy px-3 py-1.5 text-sm font-semibold text-navy"
        onClick={() => {
          setDiff(null);
          comparePages({ data: oursUrl ? { theirs, ours: oursUrl } : { theirs } }).then((res) => {
            if (!res.ok) setNote(res.error);
            else {
              setDiff({ theirs: res.theirs, ours: res.ours });
              if (res.note) setNote(res.note);
            }
          }).catch(() => setNote("The page comparison did not run."));
        }}
      >
        Compare with the external page
      </button>
      {note && <p className="mt-2 text-muted">{note}</p>}
      {diff && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {diff.theirs ? <SignalCard title="External page" signal={diff.theirs} /> : <p className="border border-line p-3">{note}</p>}
          {diff.ours ? <SignalCard title="Your page" signal={diff.ours} /> : <p className="border border-line p-3">No live JSSI page was compared.</p>}
        </div>
      )}
    </div>
  );
}

function SignalCard({ title, signal }: { title: string; signal: Signal }) {
  const rows = [
    ["Words", String(signal.words)],
    ["Answer in the first 100 words", signal.direct ? "Yes" : "No"],
    ["Table", signal.table ? "Yes" : "No"],
    ["List", signal.list ? "Yes" : "No"],
    ["FAQ", signal.faq ? "Yes" : "No"],
    ["Date", signal.dated ? "Yes" : "No"],
    ["Schema", signal.schema ? "Yes" : "No"],
    ["Tip-to-Tail", signal.tip ? "Yes" : "No"],
    ["Transfer in the opening", signal.transfer ? "Yes" : "No"],
  ];
  return (
    <div className="border border-line bg-card p-3">
      <p className="font-semibold text-navy">{title}</p>
      <ul className="mt-2 space-y-1">
        {rows.map(([label, value]) => (
          <li key={label} className="flex justify-between gap-3"><span>{label}</span><span>{value}</span></li>
        ))}
      </ul>
    </div>
  );
}

type Signal = { words: number; direct: boolean; table: boolean; list: boolean; faq: boolean; dated: boolean; schema: boolean; tip: boolean; transfer: boolean };
