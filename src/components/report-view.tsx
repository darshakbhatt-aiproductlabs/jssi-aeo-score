import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { buildReport, FLAG_LABEL, type FlagId, type QuestionAudit, type Report, type WorkQueues, responseLine, responseMath } from "@/lib/report";
import { downloadPdf, downloadPpt, downloadShot } from "@/lib/export-report";
import { GuideButton } from "@/components/guide";
import { AnswerProse } from "@/components/answer-prose";
import { ReportPanel } from "@/components/report-panel";
import { downloadCsv } from "@/lib/csv";
import { comparePages, matchPages, probeAccess, probePages } from "@/lib/site.functions";
import { cleanUrl } from "@/lib/score";
import { stabilityOf } from "@/lib/fan";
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
      <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-card px-4 py-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-muted">{mode === "executive" ? "EXECUTIVE" : "DETAILED"} · {responseLine(math)}</p>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            {mode === "executive"
              ? "Board-ready summary: headline scores, question outcomes, and top 3 priorities."
              : "Full analytical deep dive: same scorecard expanded with trend charts, every flagged play, competitor breakdown, and citation telemetry."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="border border-navy px-3 py-1.5 text-sm font-semibold text-navy" onClick={() => void copyBrief()}>{copied ? "Copied" : "Copy brief"}</button>
          <button className="border border-line bg-paper px-3 py-1.5 text-sm font-semibold" onClick={() => void save("pdf")}>Download PDF</button>
          <button className="border border-line bg-paper px-3 py-1.5 text-sm font-semibold" onClick={() => void save("ppt")}>Download PowerPoint (.pptx)</button>
          <button className="border border-line bg-paper px-3 py-1.5 text-sm font-semibold" onClick={() => void save("png")}>Full page PNG</button>
          <button className="border border-line bg-paper px-3 py-1.5 text-sm font-semibold" onClick={downloadAudit}>Audit CSV</button>
        </div>
      </div>
      {fileNote && <p className="text-sm text-muted">{fileNote}</p>}
      {report.partial && (
        <p className="border border-brass bg-card px-4 py-3 text-sm text-brass">
          Still running: {report.done} of {report.expected} responses are in, across {report.n} questions. Wait before you brief this.
        </p>
      )}
      <ScoreSection report={report} mode={mode} />
      <FanSection report={report} run={run} mode={mode} />
      <JobsSection report={report} mode={mode} />
      <QuestionSection report={report} run={run} mode={mode} onCsv={downloadAudit} />
      <FixSection report={report} mode={mode} onOpenDetailed={onOpenDetailed} />
      <MarketSection report={report} mode={mode} copied={copied} onCopy={() => void copyBrief()} />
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
  const pct = (n: number) => (report.n ? `${Math.round((n / report.n) * 100)}%` : "—");
  return (
    <ReportPanel title="Scorecard and verdict" subtitle={takeaway(report)} topic="scoreboard" slug="scorecard" report={report}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Mention rate" value={pct(report.named)} fraction={`${report.named} / ${report.n} questions`} note={report.consistency != null ? `${report.consistency}% repeat consistency across ${report.repeats}× passes` : "Questions where JSSI was named"} tone="navy" />
        <Kpi title="Website citation rate" value={pct(report.cited)} fraction={`${report.cited} / ${report.n} questions`} note="Questions that linked a JSSI website" tone="blue" />
        <Kpi title="Recommended rate" value={pct(report.first)} fraction={`${report.first} / ${report.n} questions`} note="Top pick, or co-recommended with a differentiator" tone="pine" />
        <Kpi title="Flagged questions" value={String(report.flagged)} fraction={`of ${report.n}`} note="Questions that need a page or a correction" tone="danger" />
      </div>
      <div className="mt-3 border border-line bg-pine-soft px-4 py-3 text-sm leading-relaxed text-navy">
        <span className="mr-2 inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-faint">KEY VERDICT <GuideButton topic="takeaway" label="How to read the verdict" /></span>
        {takeaway(report)}
      </div>
      <div className="mt-3">
        <div className="mb-2 flex items-center gap-2">
          <p className="text-xs font-semibold tracking-wide text-faint">DECISION WEIGHTING</p>
          <GuideButton topic="intents" label="How the weights work" />
        </div>
        <div className="flex flex-wrap gap-2">
          {report.bands.map((band) => (
            <div key={band.label} className="border border-line bg-paper px-3 py-2 text-xs">
              <p className="font-semibold text-navy">{band.weight}× {band.label.split("—")[0].trim()}</p>
              <p className="mt-1 text-muted">Mentioned {band.firstPick + band.shortlisted}/{band.questions} · Cited {band.cited}/{band.questions} · Top pick {band.firstPick}/{band.questions}</p>
            </div>
          ))}
          {report.bands.length === 0 && <p className="text-sm text-muted">No weighted questions in this run.</p>}
        </div>
      </div>
      {mode === "detailed" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ReportPanel title="Performance by question type" subtitle="Mentioned, linked, and recommended. Each bar is a question, not an API call." topic="intents" slug="by-intent" report={report}>
            <div className="h-56"><Bars data={byType} keys={[{ key: "Mentioned", fill: "#162852" }, { key: "Cited", fill: "#629CCD" }, { key: "Recommended", fill: "#2E7D5B" }]} /></div>
          </ReportPanel>
          <ReportPanel title="Competitor leaderboard" subtitle="How often each name was mentioned, and how often it was the top pick." topic="mention" slug="leaderboard" report={report}>
            <HBars data={rivals} keys={[{ key: "Mentioned", fill: "#162852" }, { key: "Top pick", fill: "#2E7D5B" }]} />
          </ReportPanel>
          {models.length > 1 && (
            <ReportPanel title="Model 1 vs Model 2" subtitle="Same questions. A split means do not brief either model as the market." topic="models" slug="models" report={report}>
              <div className="h-56"><Bars data={models} keys={[{ key: "Mentioned", fill: "#162852" }, { key: "Cited", fill: "#629CCD" }]} /></div>
            </ReportPanel>
          )}
          <ReportPanel title="Top cited domains" subtitle="Sites the answers linked instead of, or in addition to, a JSSI page." topic="domains" slug="domains-chart" report={report}>
            <HBars data={domains} keys={[{ key: "Questions", fill: "#162852" }]} />
          </ReportPanel>
        </div>
      )}
    </ReportPanel>
  );
}

function FanSection({ report, run, mode }: { report: Report; run: Analysis; mode: "executive" | "detailed" }) {
  const fan = report.fan;
  const recorded = fan?.recorded ?? 0;
  const searches = (run.rows ?? []).filter((row) => (row.fan?.queries?.length ?? 0) > 0).length || recorded;
  const opened = (run.rows ?? []).filter((row) => (row.fan?.read ?? []).some((url) => /jetsupport|jssi\.com|traxxall|aviatormx|conklindd/i.test(url))).length;
  const stages = [
    { label: "Web searches ran", n: searches },
    { label: "Opened a JSSI page", n: opened },
    { label: "Named JSSI", n: report.named },
    { label: "Cited a JSSI URL", n: fan?.cited ?? report.cited },
    { label: "Top or co-pick", n: report.first },
  ];
  const missedQueries = topQueries(fan?.questions.filter((item) => item.gap === "retrieval").flatMap((item) => item.queries) ?? []);
  return (
    <ReportPanel title="AI search fan-out" subtitle="From the search the model ran, to the page it opened, to the sentence it kept." topic="fanout" slug="fanout" report={report}>
      {recorded === 0 ? (
        <p className="border border-line bg-paper px-3 py-2 text-sm text-muted">Web search fan-out telemetry was not captured on this legacy run.</p>
      ) : (
        <>
          <div className="grid gap-2 md:grid-cols-5">
            {stages.map((stage, index) => {
              const prev = index === 0 ? stage.n : stages[index - 1].n;
              const rate = index === 0 || !prev ? null : Math.round((stage.n / prev) * 100);
              return (
                <div key={stage.label} className="border border-line bg-paper px-3 py-2">
                  <p className="text-xs text-faint">{stage.label}</p>
                  <p className="mt-1 font-serif text-2xl text-navy">{stage.n}</p>
                  {rate != null && <p className="text-xs text-muted">{rate}% of the previous step</p>}
                </div>
              );
            })}
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <Bucket title="Never found" note="Retrieval gap. The model searched and never opened a JSSI page." n={fan.retrieval} />
            <Bucket title="Opened and dropped" note="Synthesis gap. A JSSI URL was opened and then left out of the answer." n={fan.synthesis} />
            <Bucket title="Named without a link" note="Memory. JSSI was named and jetsupport.com was not cited." n={fan.memory} />
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold tracking-wide text-faint">HIGHEST-IMPACT MISSED SEARCHES</p>
              <ul className="mt-2 space-y-1 text-sm">{missedQueries.slice(0, 3).map((item) => <li key={item.query}>{item.query} · {item.n}</li>)}{missedQueries.length === 0 && <li className="text-muted">No retrieval-gap query in this run.</li>}</ul>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-faint">COMPETING PAGES</p>
              <ul className="mt-2 space-y-1 text-sm">{fan.hitlist.slice(0, 3).map((item) => <li key={item.url} className="break-all">{item.kind} · {cleanUrl(item.url)}</li>)}{fan.hitlist.length === 0 && <li className="text-muted">No third-party URL took the citation.</li>}</ul>
            </div>
          </div>
        </>
      )}
      {mode === "detailed" && recorded > 0 && <FanDetail run={run} fan={fan} />}
    </ReportPanel>
  );
}

function FanDetail({ run, fan }: { run: Analysis; fan: Report["fan"] }) {
  const rows = (run.rows ?? []).filter((row) => (row.turn ?? 1) === 1 && row.fan);
  const byQuestion = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byQuestion.get(row.text) ?? [];
    list.push(row);
    byQuestion.set(row.text, list);
  }
  return (
    <div className="mt-4 space-y-4">
      <div>
        <p className="text-sm font-semibold text-navy">Queries by question and model</p>
        <div className="mt-2 max-h-[48vh] overflow-auto border border-line">
          <table className="w-full border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr>
                {["Question", "Model", "Searches", "Opened", "Cited", "Form"].map((label) => (
                  <th key={label} className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-2 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...byQuestion.entries()].map(([question, group]) => group.map((row, index) => (
                <tr key={`${question}-${index}`} className="align-top">
                  <td className="border-b border-line px-3 py-2">{index === 0 ? question : ""}</td>
                  <td className="border-b border-line px-3 py-2">{row.read === "second" ? "Model 2" : "Model 1"}</td>
                  <td className="border-b border-line px-3 py-2">{(row.fan?.queries ?? []).join(" · ") || "—"}</td>
                  <td className="border-b border-line px-3 py-2 break-all">{(row.fan?.read ?? []).map(cleanUrl).join(" ") || "—"}</td>
                  <td className="border-b border-line px-3 py-2 break-all">{(row.fan?.cites ?? []).map((cite) => cleanUrl(cite.url)).join(" ") || "—"}</td>
                  <td className="border-b border-line px-3 py-2">{row.fan?.form === "inline" ? "Inline" : row.fan?.form === "unlinked" ? "Unlinked" : "—"}</td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold text-navy">Search terms still uncaptured</p>
        <ul className="mt-2 space-y-1 text-sm">
          {topQueries(fan.questions.filter((item) => item.gap === "retrieval").flatMap((item) => item.queries)).map((item) => <li key={item.query}>{item.query}</li>)}
        </ul>
      </div>
      <div>
        <p className="text-sm font-semibold text-navy">Competing page hit list</p>
        <ul className="mt-2 space-y-1 text-sm">
          {fan.hitlist.map((item) => <li key={item.url} className="break-all">{item.kind} · {item.n} · {cleanUrl(item.url)}</li>)}
        </ul>
      </div>
    </div>
  );
}

function JobsSection({ report, mode }: { report: Report; mode: "executive" | "detailed" }) {
  const splits = report.secondRead.filter((row) => !row.same).length;
  const alerts = report.intel.claims.filter((claim) => claim.verdict === "wrong" || claim.verdict === "wrong-argument").length;
  return (
    <ReportPanel title="Buyer jobs, model splits, and truth card" subtitle="A compare is not a cost lookup. A split is not a settled finding." topic="reading" slug="jobs" report={report}>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {report.intel.jobs.map((job) => (
          <article key={job.id} className="border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif text-lg text-navy">{job.label}</h3>
              <span className="bg-chip px-2 py-1 text-xs font-semibold text-navy">{jobWord(job.result)}</span>
            </div>
            <p className="mt-2 text-sm text-muted">{job.result === "empty" ? "Not asked in this run." : job.why}</p>
          </article>
        ))}
      </div>
      <p className="mt-3 text-sm text-navy">
        {report.secondRead.length ? `Agreed on ${report.secondRead.length - splits} · Split on ${splits}` : "One model ran."}
        {alerts ? ` · ${alerts} truth-card alert${alerts === 1 ? "" : "s"}` : " · No truth-card alert"}
      </p>
      {mode === "detailed" && (
        <div className="mt-4 space-y-4">
          {report.secondRead.length > 0 && (
            <div className="overflow-auto">
              <table className="w-full border-separate border-spacing-0 text-left text-sm">
                <thead>
                  <tr>{["Question", "Result", "Model 1", "Model 2", "Why"].map((label) => <th key={label} className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-2 font-semibold">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {report.secondRead.map((row) => (
                    <tr key={row.question} className="align-top">
                      <td className="border-b border-line px-3 py-2">{row.question}</td>
                      <td className="border-b border-line px-3 py-2">{row.same ? "Agree" : "Split"}</td>
                      <td className="border-b border-line px-3 py-2">{row.primary}</td>
                      <td className="border-b border-line px-3 py-2">{row.other}</td>
                      <td className="border-b border-line px-3 py-2 text-muted">{row.insight}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="space-y-2">
            {report.intel.claims.filter((claim) => claim.verdict === "wrong" || claim.verdict === "wrong-argument" || claim.verdict === "absent" || claim.verdict === "closed-out").slice(0, 8).map((claim, index) => (
              <article key={`${claim.question}-${index}`} className="border border-line p-3 text-sm">
                <p className="text-xs font-semibold text-faint">{verdictWord(claim.verdict)}</p>
                <p className="mt-1 font-medium text-navy">{claim.question}</p>
                <p className="mt-1">{claim.note}</p>
                {claim.sentence && <p className="mt-1 text-muted">“{claim.sentence}”</p>}
              </article>
            ))}
          </div>
        </div>
      )}
    </ReportPanel>
  );
}

function QuestionSection({ report, run, mode, onCsv }: { report: Report; run: Analysis; mode: "executive" | "detailed"; onCsv: () => void }) {
  return (
    <ReportPanel title="Question-by-question outcomes" subtitle="One row per question. Repeats and the second model sit inside the row." topic="reading" slug="questions" report={report}>
      <AuditTable audits={report.audits} run={run} mode={mode} onCsv={onCsv} />
    </ReportPanel>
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
        <>
          <SiteReadiness />
          <ActionQueues report={report} />
        </>
      )}
    </section>
  );
}

function MarketSection({ report, mode, copied, onCopy }: { report: Report; mode: "executive" | "detailed"; copied: boolean; onCopy: () => void }) {
  const rivals = report.standings.filter((row) => !row.you).slice(0, 4);
  const domains = report.domains.slice(0, 4);
  if (mode === "executive") {
    return (
      <ReportPanel title="Competitors, citations, and the brief" subtitle="The names and the pages the answers kept. The brief matches the action queues." topic="brief" slug="brief" report={report}>
        <div className="grid gap-3 md:grid-cols-2">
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
        <button type="button" className="mt-3 border border-navy px-3 py-1.5 text-sm font-semibold text-navy" onClick={onCopy}>{copied ? "Copied" : "Copy brief"}</button>
        <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed">{report.brief}</pre>
      </ReportPanel>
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


function AuditTable({ audits, run, mode, onCsv }: { audits: QuestionAudit[]; run: Analysis; mode: "executive" | "detailed"; onCsv: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [pass, setPass] = useState(0);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "flagged" | "passed">("all");
  const [intent, setIntent] = useState("all");
  const [gap, setGap] = useState("all");
  const [splitsOnly, setSplitsOnly] = useState(false);
  const stability = stabilityOf(run.rows ?? []);
  const intents = [...new Set(audits.map((item) => item.intent).filter(Boolean))];
  const shown = audits.filter((item) => {
    if (query && !`${item.question} ${item.persona}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (status === "flagged" && item.severity <= 0) return false;
    if (status === "passed" && item.status !== "top" && item.status !== "co") return false;
    if (intent !== "all" && item.intent !== intent) return false;
    if (gap !== "all") {
      const gaps = item.models.flatMap((model) => model.rows.map((row) => row.fan?.gap));
      if (gap === "unlinked" && !item.models.some((model) => model.rows.some((row) => row.fan?.form === "unlinked"))) return false;
      if (gap !== "unlinked" && !gaps.includes(gap as "retrieval")) return false;
    }
    if (splitsOnly && !item.models.some((model) => model.name === "Model 2")) return false;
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
          <select value={gap} onChange={(e) => setGap(e.target.value)} className="border border-line bg-card px-3 py-2 text-sm">
            <option value="all">All gap types</option>
            <option value="retrieval">Retrieval</option>
            <option value="synthesis">Synthesis</option>
            <option value="unlinked">Unlinked</option>
            <option value="cited">Cited</option>
          </select>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={splitsOnly} onChange={(e) => setSplitsOnly(e.target.checked)} /> Splits only</label>
          <button type="button" className="border border-navy px-3 py-2 text-sm font-semibold text-navy" onClick={onCsv}>Download audit CSV</button>
          <span className="text-sm text-muted">Showing {shown.length} of {audits.length}</span>
        </div>
      )}
      <div className={mode === "detailed" ? "h-[65vh] overflow-auto rounded-2xl border border-line bg-card" : "overflow-x-auto border border-line bg-card"}>
        <table className="w-full min-w-[46rem] border-separate border-spacing-0 text-left text-sm">
          <thead className="text-xs text-faint">
            <tr>
              {["Question", "Status", "Result across models", "Plain-English reason"].map((label) => (
                <th key={label} className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-3 font-semibold">{label}</th>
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
                        <ResponseDrawer item={item} pass={pass} setPass={setPass} deep={mode === "detailed"} stability={stability.find((row) => row.text === item.question)} />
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

function ResponseDrawer({ item, pass, setPass, deep, stability }: { item: QuestionAudit; pass: number; setPass: (n: number) => void; deep: boolean; stability?: { n: number; cited: number; named: number; first: number } }) {
  const count = Math.max(...item.models.map((model) => model.n), 1);
  const [turn, setTurn] = useState<1 | 2>(1);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: count }, (_, index) => (
          <button key={index} className={index === pass && turn === 1 ? "bg-navy px-3 py-1 text-sm text-white" : "border border-line bg-card px-3 py-1 text-sm"} onClick={() => { setTurn(1); setPass(index); }}>
            Pass {index + 1}
          </button>
        ))}
        {deep && item.follows.length > 0 && (
          <button className={turn === 2 ? "bg-navy px-3 py-1 text-sm text-white" : "border border-line bg-card px-3 py-1 text-sm"} onClick={() => setTurn(2)}>Turn 2 follow-up</button>
        )}
      </div>
      {stability && stability.n > 1 && <p className="text-xs text-muted">Cited {stability.cited}/{stability.n} · Named {stability.named}/{stability.n} · Top pick {stability.first}/{stability.n}</p>}
      {turn === 2 ? (
        <div className="space-y-2">
          {item.follows.map((row, index) => (
            <article key={`${row.promptId}-t2-${index}`} className="border border-line bg-card p-3">
              <p className="text-xs font-semibold text-faint">{row.engine || "Follow-up"}</p>
              <div className="mt-2"><AnswerProse text={row.answer || ""} /></div>
            </article>
          ))}
        </div>
      ) : (
        <div className={item.models.length > 1 ? "grid gap-3 lg:grid-cols-2" : "grid gap-3"}>
          {item.models.map((model) => {
            const row = model.rows[Math.min(pass, Math.max(model.rows.length - 1, 0))];
            if (!row) return null;
            return (
              <article key={model.name} className="border border-line bg-card p-3">
                <p className="text-xs font-semibold text-faint">{model.name} · Turn 1 · pass {Math.min(pass, model.rows.length - 1) + 1}</p>
                <div className="mt-2"><AnswerProse text={row.answer || ""} /></div>
                {deep && <FanPills row={row} />}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FanPills({ row }: { row: QuestionAudit["models"][number]["rows"][number] }) {
  return (
    <div className="mt-3 space-y-2 text-xs">
      <p><span className="font-semibold text-navy">Searches. </span>{row.fan?.queries?.length ? row.fan.queries.join(" · ") : "None recorded"}</p>
      <p className="break-all"><span className="font-semibold text-navy">Opened. </span>{row.fan?.read?.length ? row.fan.read.map(cleanUrl).join(" · ") : "None"}</p>
      <p className="break-all"><span className="font-semibold text-navy">Cited. </span>{(row.fan?.cites?.length ? row.fan.cites.map((cite) => `${cite.role ?? "background"} ${cleanUrl(cite.url)}`) : (row.sources ?? []).map(cleanUrl)).join(" · ") || "None"}</p>
      {row.judge && (
        <p className="text-muted">Rank {row.judge.recommendationRank ?? "—"} · {polarityWord(row.judge.polarity)}{row.judge.differentiatorsPresent?.length ? ` · ${row.judge.differentiatorsPresent.join(", ")}` : ""}{row.judge.truthCardViolations?.length ? ` · Truth card: ${row.judge.truthCardViolations.join(", ")}` : " · Truth card clear"}{row.judge.rivalWinner ? ` · Winner: ${row.judge.rivalWinner}` : ""}</p>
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

function Kpi({ title, value, fraction, note, tone }: { title: string; value: string; fraction: string; note: string; tone: "navy" | "blue" | "pine" | "danger" }) {
  const bar = tone === "pine" ? "bg-pine" : tone === "blue" ? "bg-[#629CCD]" : tone === "danger" ? "bg-danger" : "bg-navy";
  return (
    <article className="border border-line bg-card p-4">
      <div className={`mb-3 h-1 w-10 ${bar}`} />
      <p className="text-xs font-semibold tracking-wide text-faint">{title}</p>
      <p className="mt-2 font-serif text-3xl text-navy">{value}</p>
      <p className="text-sm text-navy">{fraction}</p>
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

function HBars({ data, keys }: { data: Record<string, string | number>[]; keys: { key: string; fill: string }[] }) {
  if (!data.length) return <p className="text-sm text-muted">Nothing to chart.</p>;
  return (
    <div style={{ height: Math.max(180, data.length * 42) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 12, top: 8, bottom: 8 }}>
          <CartesianGrid horizontal={false} stroke="#e1e5ea" />
          <XAxis type="number" allowDecimals={false} stroke="#6b7785" fontSize={11} />
          <YAxis type="category" dataKey="name" width={160} stroke="#6b7785" fontSize={11} />
          <Tooltip cursor={{ fill: "#F2F5F9" }} />
          <Legend />
          {keys.map((item) => <Bar key={item.key} dataKey={item.key} fill={item.fill} barSize={12} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Bucket({ title, note, n }: { title: string; note: string; n: number }) {
  return (
    <article className="border border-line p-3">
      <p className="text-xs font-semibold tracking-wide text-faint">{title}</p>
      <p className="mt-1 font-serif text-2xl text-navy">{n}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </article>
  );
}

function jobWord(result: string) {
  if (result === "win") return "Win";
  if (result === "shared") return "Co-Recommended";
  if (result === "partial") return "Partial";
  if (result === "loss") return "Loss";
  return "Not Asked";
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

function SiteReadiness() {
  const [access, setAccess] = useState<Awaited<ReturnType<typeof probeAccess>> | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    let on = true;
    probeAccess().then((res) => { if (on) setAccess(res); }).catch(() => { if (on) setNote("The live site check did not run."); });
    return () => { on = false; };
  }, []);
  return (
    <div className="mt-3 border border-line bg-paper p-3">
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold text-navy">Site technical readiness</p>
        <GuideButton topic="siteaccess" label="How the site checks work" />
      </div>
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
      {!access && !note && <p className="mt-2 text-sm text-muted">Checking jetsupport.com…</p>}
      {access && (
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <Pill ok={access.llms} label="llms.txt" />
          <Pill ok={access.sitemap} label="sitemap.xml" />
          <Pill ok={access.robots} label="robots.txt" />
          {access.bots.filter((bot) => bot.name !== "CCBot").map((bot) => (
            <span key={bot.name} className="border border-line bg-card px-2 py-1">{bot.name}: {bot.state}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function Pill({ ok, label }: { ok: boolean; label: string }) {
  return <span className={`px-2 py-1 font-semibold ${ok ? "bg-[#e7f4ee] text-success" : "bg-[#fbeceb] text-danger"}`}>{label} {ok ? "live" : "missing"}</span>;
}

function VerifyButton({ url, needle }: { url: string; needle: string }) {
  const [note, setNote] = useState("");
  if (!url) return null;
  return (
    <div className="mt-3 text-sm">
      <button
        type="button"
        className="border border-line px-3 py-1.5 text-sm font-semibold"
        onClick={() => {
          setNote("Checking…");
          probePages({ data: { pages: [{ url, needle }] } }).then((res) => {
            const hit = res.checks[0];
            if (!hit) setNote("No check came back.");
            else if (!hit.live) setNote(`The page did not answer (${hit.status}).`);
            else setNote(hit.says ? "The live page already states that proof." : "The page is live, and the proof sentence is not on it yet.");
          }).catch(() => setNote("The live check did not run."));
        }}
      >
        Verify live page
      </button>
      {note && <p className="mt-2 text-muted">{note}</p>}
    </div>
  );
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
            <VerifyButton url={card.url} needle={card.questions[0]?.why ?? ""} />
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
            <VerifyButton url={card.url} needle={card.proof} />
          </article>
        ))}
        {queues.hubs.length === 0 && <p className="text-sm text-muted">Every commercial gap already has a live page to update.</p>}
      </QueueBlock>
      <QueueBlock title="Trade press, brokers, and OEM counter-positioning" note="Outreach and positioning. Do not try to outrank an OEM fact sheet on the maker's own name.">
        <OutreachList title="Trade press" rows={queues.trade} />
        <OutreachList title="Brokers and valuation" rows={queues.brokers} />
        <OutreachList title="OEM fact sheets" rows={queues.oems} />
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
        Compare with the winning page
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
    ["Word count", String(signal.words)],
    ["Direct 100w answer", signal.direct ? "Yes" : "No"],
    ["Comparison table", signal.table ? "Yes" : "No"],
    ["Bullet list", signal.list ? "Yes" : "No"],
    ["FAQ schema", signal.schema ? "Yes" : "No"],
    ["Visible date", signal.dated ? "Yes" : "No"],
    ["Tip-to-Tail", signal.tip ? "Yes" : "No"],
    ["Transferability", signal.transfer ? "Yes" : "No"],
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
