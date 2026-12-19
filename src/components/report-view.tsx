import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { buildReport, type Report } from "@/lib/report";
import { fanBoard, gapWord, stabilityOf } from "@/lib/fan";
import type { JobBoard } from "@/lib/intelligence";
import { downloadPdf, downloadPpt, downloadShot } from "@/lib/export-report";
import { comparePages, matchPages, probeSite } from "@/lib/site.functions";
import { GuideButton } from "@/components/guide";
import type { Analysis, GuideTopic } from "@/lib/store";

export function ReportView({ run, unit, mode }: { run: Analysis; unit: string; mode: "executive" | "detailed" }) {
  const report = buildReport(run, unit);
  const panel = useRef<HTMLDivElement>(null);
  const [fileNote, setFileNote] = useState("");
  const [site, setSite] = useState<"checking" | "yes" | "no">("checking");

  useEffect(() => {
    let live = true;
    probeSite()
      .then((res) => {
        if (live) setSite(res.present ? "yes" : "no");
      })
      .catch(() => {
        if (live) setSite("no");
      });
    return () => {
      live = false;
    };
  }, [run.id]);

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

  return (
    <div className="mt-4 space-y-4" ref={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold tracking-[0.18em] text-muted">
          {mode === "executive" ? "EXECUTIVE" : "DETAILED"} · {report.engine} · UNITED STATES
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="border border-line bg-card px-3 py-1.5 text-sm font-semibold" onClick={() => void save("pdf")}>
            PDF
          </button>
          <button className="border border-line bg-card px-3 py-1.5 text-sm font-semibold" onClick={() => void save("ppt")}>
            PowerPoint
          </button>
          <button className="border border-line bg-card px-3 py-1.5 text-sm font-semibold" onClick={() => void save("png")}>
            Screenshot
          </button>
        </div>
      </div>
      {fileNote && <p className="text-sm text-muted">{fileNote}</p>}
      {report.partial && (
        <p className="border border-brass bg-card px-4 py-3 text-sm text-brass">
          Partial picture: {report.done} of {report.expected} answers are in. Do not brief the team until the bar finishes.
        </p>
      )}

      <Panel title="What to do next" topic="actions" startOpen chart={<PlayChart report={report} />}>
        <p className="text-sm leading-relaxed">
          {site === "checking" && "Checking https://jetsupport.com/llms.txt."}
          {site === "yes" && "llms.txt is on jetsupport.com. The model did not need to cite the file. It needs the file to list the page for each question below. llm.txt is not the file models look for."}
          {site === "no" && "llms.txt is not on jetsupport.com, and llm.txt is not either. Models look for https://jetsupport.com/llms.txt. Publish it with one line per page below. The file does not answer the question. The page does."}
        </p>
        <div className="mt-4 space-y-4">
          {report.plays.slice(0, mode === "executive" ? 3 : 8).map((play) => (
            <article key={play.question} className="border border-line p-4">
              <p className="text-xs font-semibold tracking-wide text-faint">{play.intent} · {play.weight}× · {play.yourRank ? `your source rank ${play.yourRank}` : "not a source"}</p>
              <h3 className="mt-1 font-serif text-xl text-navy">{play.question}</h3>
              <p className="mt-2 text-sm leading-relaxed">{play.reason}</p>
              {play.ahead.length > 0 && (
                <p className="mt-2 text-sm">
                  Trumps you here: {play.ahead.map((seat) => `${seat.rank}. ${seat.host} (${seat.kind}) ${seat.url}`).join("; ")}.
                </p>
              )}
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
                {play.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <PageDiff theirs={play.ahead[0]?.url} question={play.question} fallback={play.url} />
            </article>
          ))}
          {report.plays.length === 0 && <p className="text-sm text-muted">No question in this run needs a page. jetsupport.com was source rank 1 where it was the answer.</p>}
        </div>
      </Panel>

      {stabilityOf(run.rows).length > 0 && (
        <section className="border border-line bg-card p-5">
          <h2 className="font-serif text-2xl">Stability</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {stabilityOf(run.rows).map((row) => (
              <li key={row.text}>Cited {row.cited}/{row.n} · Named {row.named}/{row.n} · First pick {row.first}/{row.n}. {row.text}</li>
            ))}
          </ul>
        </section>
      )}

      <Panel
        title="Buyer jobs"
        topic="reading"
        chart={<JobChart jobs={report.intel.jobs} />}
      >
        <p className="text-sm leading-relaxed">{jobHeadline(report.intel.jobs)}</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {report.intel.jobs.filter((job) => job.result !== "empty").map((job) => (
            <article key={job.id} className="border border-line p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-xl">{job.label}</h3>
                <span className={jobTone(job.result)}>{jobWord(job.result)}</span>
              </div>
              <p className="mt-1 text-xs text-muted">{job.questions} question{job.questions === 1 ? "" : "s"} · {job.buyer}</p>
              <p className="mt-2 text-sm leading-relaxed">{jobLine(job)}</p>
            </article>
          ))}
        </div>
      </Panel>

      {report.secondRead.length > 0 && (
        <Panel title="Model against model" topic="models" chart={<ModelChart rows={report.secondRead} />}>
          <p className="text-sm text-muted">
            {report.secondRead.filter((row) => !row.same).length} of {report.secondRead.length} questions split. A split is not the market.
          </p>
          <div className="mt-4 space-y-4">
            {[...report.secondRead].sort((a, b) => Number(a.same) - Number(b.same)).slice(0, mode === "executive" ? 4 : 12).map((row) => (
              <article key={row.question} className="border border-line p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold text-navy">{row.question}</h3>
                  <span className={row.same ? "text-sm text-success" : "text-sm text-brass"}>{row.same ? "Agree" : "Split"}</span>
                </div>
                <p className="mt-2 text-sm">{row.insight}</p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <AnswerPane label={row.primaryModel} seat={row.primary} text={row.primaryAnswer} />
                  <AnswerPane label={row.otherModel} seat={row.other} text={row.otherAnswer} />
                </div>
              </article>
            ))}
          </div>
        </Panel>
      )}

      {mode === "detailed" && (
      <>
      <Panel title="Claims" topic="claims" chart={<ClaimChart report={report} />}>
        <div className="space-y-3">
          {groupedClaims(report.intel.claims.filter((claim) => claim.verdict !== "exclusive")).slice(0, 10).map((group) => (
            <article key={group.question} className="border border-line p-4">
              <h3 className="font-semibold text-navy">{group.question}</h3>
              <ul className="mt-3 space-y-3">
                {group.items.map((claim) => (
                  <li key={`${claim.verdict}-${claim.sentence}`}>
                    <span className="text-xs font-semibold tracking-wide text-faint">{verdictLabel(claim.verdict)}</span>
                    <p className="mt-1 text-sm">{claim.note}</p>
                    {claim.sentence && claim.sentence !== "JSSI is not in the answer." && (
                      <p className="mt-1 border-l-2 border-line pl-3 text-sm text-muted">{claim.sentence}</p>
                    )}
                  </li>
                ))}
              </ul>
            </article>
          ))}
          {report.intel.claims.filter((claim) => claim.verdict !== "exclusive").length === 0 && (
            <p className="text-sm text-muted">No contradicted claim and no missing source in the answers in hand.</p>
          )}
        </div>
      </Panel>

      <Panel title="Who the model trusted" topic="trusted" chart={<TrustChart report={report} />}>
        <table className="w-full text-left text-sm">
          <thead className="text-xs tracking-wide text-faint">
            <tr>
              <th className="py-2 font-semibold">Host</th>
              <th className="py-2 font-semibold">Role</th>
              <th className="py-2 font-semibold">Times</th>
            </tr>
          </thead>
          <tbody>
            {report.intel.trusted.length === 0 && (
              <tr>
                <td colSpan={3} className="py-2 text-muted">No URL was attached.</td>
              </tr>
            )}
            {report.intel.trusted.map((host) => (
              <tr key={host.host} className="border-t border-line">
                <td className="py-2 pr-3 font-semibold text-navy">{host.host}</td>
                <td className="py-2 pr-3">{host.role}</td>
                <td className="py-2">{host.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>

      <Panel title="What to publish" topic="publish" chart={<PublishChart report={report} />}>
        <ol className="list-decimal space-y-3 pl-5 text-sm">
          {report.intel.publishes.slice(0, 6).map((item) => (
            <li key={`${item.question}-${item.work}`}>
              <span className="font-semibold text-navy">{item.work}.</span> {item.because}
              <span className="mt-1 block text-muted">{item.question}</span>
              <UrlLine url={item.url} />
            </li>
          ))}
          {report.intel.publishes.length === 0 && <li className="list-none text-muted">Nothing in these answers needs a new page.</li>}
        </ol>
      </Panel>
      </>
      )}

      <Panel title="Scoreboard" topic="scoreboard" chart={<><ScoreChart report={report} /><RoleLine run={run} /></>}>
        <p className="font-serif text-2xl text-navy">{report.narrative}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi label="Share of voice" value={`${report.share}%`} />
          <Kpi label="First pick" value={`${report.first}/${report.n}`} />
          <Kpi label="In the answer" value={`${report.named}/${report.n}`} />
          <Kpi label="Owned URL" value={`${report.cited}/${report.n}`} />
          <Kpi label="Weighted score" value={String(report.you.score)} />
        </div>
      </Panel>

      <Panel title="Retrieved or cited" topic="fanout" chart={<FanChart run={run} />}>
        <FanDetail run={run} limit={mode === "executive" ? 4 : 12} />
      </Panel>

      {mode === "detailed" && (
      <Panel title="Mention math" topic="mention" chart={<RankChart report={report} />}>
        <ol className="space-y-2 text-sm">
          {report.standings.slice(0, 8).map((row, i) => (
            <li key={row.name} className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-2">
              <span>
                {i + 1}. {row.name} {row.you && <span className="text-link">you</span>}
              </span>
              <span className="text-muted">
                {row.firstPicks} first pick · {row.shortlisted} shortlisted · avg rank {row.avgRank ?? "—"} · score {row.score}
              </span>
            </li>
          ))}
        </ol>
      </Panel>
      )}

      {mode === "detailed" && (
        <Panel title="By question type" topic="intents" chart={<IntentChart report={report} />}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="text-xs tracking-wide text-faint">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Intent</th>
                  <th className="py-2 pr-3 font-semibold">Questions</th>
                  <th className="py-2 pr-3 font-semibold">First pick</th>
                  <th className="py-2 pr-3 font-semibold">Shortlisted</th>
                  <th className="py-2 pr-3 font-semibold">Owned URL</th>
                  <th className="py-2 font-semibold">What to do</th>
                </tr>
              </thead>
              <tbody>
                {report.bands.map((band) => (
                  <tr key={band.label} className="border-t border-line align-top">
                    <td className="py-3 pr-3 font-semibold text-navy">{band.label}</td>
                    <td className="py-3 pr-3">{band.questions}</td>
                    <td className="py-3 pr-3">{band.firstPick}/{band.questions}</td>
                    <td className="py-3 pr-3">{band.shortlisted}/{band.questions}</td>
                    <td className="py-3 pr-3">{band.cited}/{band.questions}</td>
                    <td className="py-3">{band.what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Panel title="Where the sources came from" topic="sources" chart={<><SourceChart report={report} /><QuestionChart report={report} /></>}>
        <p className="text-sm leading-relaxed text-muted">
          A source is a page the model searched and chose to attach. Rank 1 is the first host it kept. It is not a backlink on your site.
        </p>
      </Panel>

      {(mode === "detailed" || report.peers.length > 0) && (
        <Panel title="How peers sat next to you" topic="peersat" chart={<PeerChart report={report} />}>
          <ul className="space-y-2 text-sm leading-relaxed">
            {report.peers.length === 0 && <li className="text-muted">No peer was named often enough to rank against you.</li>}
            {report.peers.slice(0, mode === "executive" ? 3 : 5).map((peer) => (
              <li key={peer.name}>{peer.line}</li>
            ))}
          </ul>
        </Panel>
      )}

      {mode === "detailed" && (
        <>
          <Panel title="Domain analysis" topic="domains" chart={<SourceChart report={report} />}>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed">
              {report.domains[0] && (
                <li>
                  Most-cited host: {report.domains[0].host} ({report.domains[0].kind}, {report.domains[0].count}). Put the comparison on jetsupport.com so the model does not have to rent that host.
                </li>
              )}
              <li>
                Your site is in the source mix on {report.cited} of {report.n} answers.
                {report.ownedUrls.length ? ` URLs used: ${report.ownedUrls.map((u) => u.url).join(", ")}.` : " No jetsupport.com URL was attached."}
              </li>
              {report.domains.filter((d) => d.kind === "Rival").length > 0 && (
                <li>Peer sites cited: {report.domains.filter((d) => d.kind === "Rival").map((d) => d.host).join(", ")}. Those pages are winning the source slot you want.</li>
              )}
              {report.domains.filter((d) => d.kind === "Trade").length > 0 && (
                <li>Trade press cited: {report.domains.filter((d) => d.kind === "Trade").map((d) => d.host).join(", ")}. Useful, and not your page.</li>
              )}
              {!report.domains.length && <li>This run attached no URL. A mention with no source cannot be improved by a backlink. It needs a page.</li>}
            </ol>
          </Panel>

          <Panel title="Your URLs" topic="owned" chart={<OwnedChart report={report} />}>
            {report.ownedUrls.length === 0 ? (
              <p className="text-sm">No jetsupport.com URL was used. There is no owned backlink in this run.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {report.ownedUrls.map((item) => (
                  <li key={`${item.url}-${item.question}`} className="break-all">
                    {item.url}
                    <span className="mt-0.5 block text-muted">{item.question}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-sm leading-relaxed">
              {site === "checking" && "Checking jetsupport.com/llms.txt."}
              {site === "yes" && "llms.txt is on jetsupport.com. None of these answers cited it. Point it at the comparison pages, then run again."}
              {site === "no" && "llms.txt is not on jetsupport.com (llm.txt is not either). Publish https://jetsupport.com/llms.txt with the comparison URLs. The model had no map of your pages."}
            </p>
          </Panel>

          <Panel title="Questions you can optimize" topic="optimize" chart={<LossChart report={report} />}>
            <ul className="space-y-3">
              {report.losses.map((loss) => (
                <li key={loss.text} className="border-t border-line pt-3 text-sm">
                  <p className="font-semibold text-navy">{loss.text}</p>
                  <p className="mt-1 text-muted">
                    {loss.kind} · {loss.intent} · {loss.weight}×{loss.asr ? " · spoken" : ""}
                  </p>
                  <p className="mt-1">{loss.reason}</p>
                  <UrlLine url={loss.url} />
                </li>
              ))}
              {report.losses.length === 0 && <li className="text-sm text-muted">Nothing to optimize. You were the buy and the source on every answer in hand.</li>}
            </ul>
          </Panel>

          <Panel title="Articles and backlinks" topic="articles" chart={<ArticleChart report={report} />}>
            <ul className="space-y-2 text-sm">
              {report.articles.map((item) => (
                <li key={item.url}>
                  <span className="font-semibold text-navy">{item.title}</span>
                  <UrlLine url={item.url} />
                </li>
              ))}
            </ul>
            <ul className="mt-4 space-y-2 text-sm">
              {report.backlinks.map((item) => (
                <li key={item.host}>
                  <span className="font-semibold text-navy">{item.host}</span> · cited on {item.count}. {item.note}
                </li>
              ))}
              {report.backlinks.length === 0 && <li className="text-muted">No peer or trade host to chase. The work is a page on your domain.</li>}
            </ul>
          </Panel>
        </>
      )}

      <Panel title="Copy this brief" topic="brief" chart={<BriefChart report={report} />}>
        <pre className="whitespace-pre-wrap border border-line bg-rail p-4 text-sm leading-relaxed">{report.brief}</pre>
      </Panel>
    </div>
  );
}

const tip = { border: "1px solid #E1E5EA", borderRadius: 0, boxShadow: "none", fontSize: 12, color: "#162852" };

function Panel({ title, topic, chart, children, startOpen = false }: { title: string; topic: GuideTopic; chart?: ReactNode; children?: ReactNode; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className="border border-line bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 font-serif text-2xl">
          {title}
          <GuideButton topic={topic} label={`About ${title}`} />
        </h2>
        {children && (
          <button type="button" className="shrink-0 text-sm font-semibold text-link" onClick={() => setOpen((value) => !value)}>
            {open ? "Hide detail" : "Detail"}
          </button>
        )}
      </div>
      {chart}
      {open && children && <div className="mt-4 border-t border-line pt-4">{children}</div>}
    </section>
  );
}

function Bars({
  data,
  bars,
}: {
  data: Record<string, string | number>[];
  bars: { key: string; fill: string; name: string }[];
}) {
  if (!data.length) return <p className="mt-3 text-sm text-muted">Nothing to chart in this run.</p>;
  return (
    <div className="mt-4 h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 8 }}>
          <CartesianGrid vertical={false} stroke="#e1e5ea" />
          <XAxis dataKey="name" stroke="#6b7785" fontSize={11} interval={0} angle={-18} textAnchor="end" height={56} />
          <YAxis allowDecimals={false} stroke="#6b7785" fontSize={12} width={28} />
          <Tooltip cursor={{ fill: "#F2F5F9" }} contentStyle={tip} />
          {bars.map((bar) => (
            <Bar key={bar.key} dataKey={bar.key} name={bar.name} fill={bar.fill} barSize={14} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function ModelChart({ rows }: { rows: Report["secondRead"] }) {
  const a = rows[0]?.primaryModel || "Model 1";
  const b = rows[0]?.otherModel || "Model 2";
  const data = [
    { name: "First pick", one: rows.filter((row) => row.primaryFirst).length, two: rows.filter((row) => row.otherFirst).length },
    { name: "Named", one: rows.filter((row) => row.primaryNamed).length, two: rows.filter((row) => row.otherNamed).length },
    { name: "Owned URL", one: rows.filter((row) => row.primaryCited).length, two: rows.filter((row) => row.otherCited).length },
    { name: "Absent", one: rows.filter((row) => !row.primaryNamed).length, two: rows.filter((row) => !row.otherNamed).length },
  ];
  return (
    <>
      <Bars data={data} bars={[{ key: "one", fill: "#162852", name: a }, { key: "two", fill: "#629CCD", name: b }]} />
      <p className="text-xs text-muted">
        <span className="mr-2 inline-block h-2 w-3 bg-navy align-middle" /> {a}
        <span className="ml-4 mr-2 inline-block h-2 w-3 bg-[#629CCD] align-middle" /> {b}
      </p>
    </>
  );
}

function ClaimChart({ report }: { report: Report }) {
  const counts = new Map<string, number>();
  for (const claim of report.intel.claims) {
    if (claim.verdict === "exclusive") continue;
    const label = verdictLabel(claim.verdict);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const data = [...counts.entries()].map(([name, value]) => ({ name, value }));
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Answers" }]} />;
}

function TrustChart({ report }: { report: Report }) {
  const data = report.intel.trusted.slice(0, 6).map((host) => ({ name: host.host.replace(/^www\./, ""), value: host.count }));
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Times cited" }]} />;
}

function PublishChart({ report }: { report: Report }) {
  const counts = new Map<string, number>();
  for (const item of report.intel.publishes) counts.set(item.work, (counts.get(item.work) ?? 0) + 1);
  const data = [...counts.entries()].map(([name, value]) => ({ name, value }));
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Pages" }]} />;
}

function ScoreChart({ report }: { report: Report }) {
  const voice = report.n ? Math.round((report.share / 100) * report.n) : 0;
  const data = [
    { name: "First pick", value: report.first },
    { name: "Named", value: report.named },
    { name: "Owned URL", value: report.cited },
    { name: "Voice", value: voice },
  ];
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Answers" }]} />;
}

function IntentChart({ report }: { report: Report }) {
  const data = report.bands.map((band) => ({
    name: band.label.split("—")[0].trim(),
    first: band.firstPick,
    short: band.shortlisted,
    cited: band.cited,
  }));
  return (
    <Bars
      data={data}
      bars={[
        { key: "first", fill: "#162852", name: "First pick" },
        { key: "short", fill: "#629CCD", name: "Shortlisted" },
        { key: "cited", fill: "#9aa5b2", name: "Owned URL" },
      ]}
    />
  );
}

function PlayChart({ report }: { report: Report }) {
  const data = report.plays.slice(0, 6).map((play, index) => ({
    name: `Q${index + 1}`,
    ahead: play.ahead.length || (play.yourRank ? 0 : report.n ? 1 : 0),
  }));
  return (
    <>
      <Bars data={data} bars={[{ key: "ahead", fill: "#162852", name: "Sources ahead of you" }]} />
      {data.length > 0 && <p className="text-xs text-muted">Q1 is the first question in Detail. Height is how many sources sit ahead of jetsupport.com.</p>}
    </>
  );
}

function PeerChart({ report }: { report: Report }) {
  const data = report.peers.slice(0, 6).map((peer) => ({ name: peer.name, withYou: peer.withYou, tookBuy: peer.tookBuy }));
  return (
    <Bars
      data={data}
      bars={[
        { key: "withYou", fill: "#629CCD", name: "Named with you" },
        { key: "tookBuy", fill: "#162852", name: "Took the buy" },
      ]}
    />
  );
}

function OwnedChart({ report }: { report: Report }) {
  const data = [
    { name: "Cited you", value: report.cited },
    { name: "Did not", value: Math.max(0, report.n - report.cited) },
  ];
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Answers" }]} />;
}

function LossChart({ report }: { report: Report }) {
  const counts = new Map<string, number>();
  for (const loss of report.losses) counts.set(loss.kind, (counts.get(loss.kind) ?? 0) + 1);
  const data = [...counts.entries()].map(([name, value]) => ({ name, value }));
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Questions" }]} />;
}

function ArticleChart({ report }: { report: Report }) {
  const data = [
    { name: "Pages to write", value: report.articles.length },
    { name: "Hosts already cited", value: report.backlinks.length },
  ];
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Count" }]} />;
}

function BriefChart({ report }: { report: Report }) {
  const data = [
    { name: "Pages to write", value: report.plays.length },
    { name: "Model splits", value: report.secondRead.filter((row) => !row.same).length },
  ];
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Count" }]} />;
}

function FanChart({ run }: { run: Analysis }) {
  const board = fanBoard(run.rows.filter((row) => row.read !== "second"));
  if (!board.recorded) return <p className="mt-3 text-sm text-muted">This run did not record the searches. Run it again to see what was read and what was cited.</p>;
  const data = [
    { name: "Cited", value: board.cited },
    { name: "Read, dropped", value: board.synthesis },
    { name: "Never found", value: board.retrieval },
    { name: "From memory", value: board.memory },
  ].filter((row) => row.value > 0);
  return <Bars data={data} bars={[{ key: "value", fill: "#162852", name: "Questions" }]} />;
}

function FanDetail({ run, limit }: { run: Analysis; limit: number }) {
  const board = fanBoard(run.rows.filter((row) => row.read !== "second"));
  if (!board.recorded) return <p className="text-sm text-muted">Nothing was recorded.</p>;
  return (
    <div className="space-y-4 text-sm">
      {board.hitlist.length > 0 && (
        <p>
          Cited instead of you: {board.hitlist.map((item) => `${item.kind}: ${item.url}`).join("; ")}.
        </p>
      )}
      <ul className="space-y-3">
        {board.questions.slice(0, limit).map((row) => (
          <li key={row.question} className="border-t border-line pt-3">
            <p className="font-semibold text-navy">{row.question}</p>
            <p className="mt-1 text-muted">{gapWord(row.gap)} · {row.form === "inline" ? "Inline link" : row.form === "unlinked" ? "Unlinked mention" : "No mention"}</p>
            {row.cites.length > 0 && (
              <ul className="mt-1 space-y-1">
                {row.cites.map((cite) => (
                  <li key={cite.url} className="break-all">{cite.role || "Source"}: {cite.url}</li>
                ))}
              </ul>
            )}
            {row.queries.length > 0 && <p className="mt-1">Searches: {row.queries.join(" · ")}</p>}
            {row.dropped.length > 0 && <p className="mt-1 break-all">Opened and dropped: {row.dropped.join(", ")}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PageDiff({ theirs, question, fallback }: { theirs?: string; question: string; fallback: string }) {
  const [ours, setOurs] = useState("");
  const [matched, setMatched] = useState<"pending" | "yes" | "no">("pending");
  const [note, setNote] = useState("");
  const [diff, setDiff] = useState<{ theirs: Signal | null; ours: Signal | null } | null>(null);
  useEffect(() => {
    let live = true;
    matchPages({ data: { questions: [question] } }).then((res) => {
      if (!live) return;
      const hit = res.matches[0];
      if (hit?.url) {
        setOurs(hit.url);
        setMatched("yes");
      } else {
        setOurs("");
        setMatched("no");
      }
      if (hit) setNote(hit.label);
    }).catch(() => {
      if (!live) return;
      setMatched("no");
      setNote("Create new page");
    });
    return () => {
      live = false;
    };
  }, [question]);
  return (
    <div className="mt-3 text-sm">
      <p className="text-muted">{note || "Matching a page on the sitemap."}</p>
      {matched === "yes" && ours && <p className="mt-1 break-all text-link">{ours}</p>}
      {matched === "no" && <UrlLine url={fallback} />}
      {theirs && (
        <button
          type="button"
          className="mt-2 border border-navy px-3 py-1.5 text-sm font-semibold text-navy"
          onClick={() => {
            setDiff(null);
            comparePages({ data: ours ? { theirs, ours } : { theirs } }).then((res) => {
              if (!res.ok) setNote(res.error);
              else {
                setDiff({ theirs: res.theirs, ours: res.ours });
                if (res.note) setNote(res.note);
              }
            }).catch(() => setNote("The page comparison did not run."));
          }}
        >
          Compare with the page that won
        </button>
      )}
      {diff && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {diff.theirs ? <SignalCard title="Winning page" signal={diff.theirs} /> : <p className="border border-line p-3">{note}</p>}
          {diff.ours ? <SignalCard title="Your page" signal={diff.ours} /> : <p className="border border-line p-3">{note}</p>}
        </div>
      )}
    </div>
  );
}

function UrlLine({ url }: { url: string }) {
  const proposed = url.includes("/answers/");
  return (
    <span className="mt-1 block break-all text-link">
      {proposed && <span className="font-semibold text-navy">Proposed new URL </span>}
      {url}
    </span>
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
    <div className="border border-line p-3">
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

function RoleLine({ run }: { run: Analysis }) {
  const rows = run.rows.filter((row) => row.read !== "second" && (row.pass ?? 1) === 1 && (row.turn ?? 1) === 1);
  let jssi = 0;
  let rival = 0;
  let background = 0;
  for (const row of rows) {
    for (const cite of row.fan?.cites ?? []) {
      if (cite.role === "jssi-claim") jssi += 1;
      else if (cite.role === "rival-claim") rival += 1;
      else if (cite.role === "background") background += 1;
    }
  }
  if (!jssi && !rival && !background) return null;
  return (
    <p className="mt-2 text-xs text-muted">
      Citation role · JSSI claim {jssi} · Rival claim {rival} · Background {background}. A claim citation is attached to that sentence. Background was read and does not anchor a brand.
    </p>
  );
}

function jobWord(result: JobBoard["result"]) {
  if (result === "win") return "Held alone";
  if (result === "shared") return "Beside the OEM";
  if (result === "partial") return "Not clean";
  if (result === "loss") return "Missed";
  return "Not asked";
}

function jobTone(result: JobBoard["result"]) {
  if (result === "win") return "text-sm font-semibold text-success";
  if (result === "shared") return "text-sm font-semibold text-link";
  if (result === "loss") return "text-sm font-semibold text-danger";
  return "text-sm font-semibold text-brass";
}

function jobLine(job: JobBoard) {
  if (job.result === "loss" && job.why.startsWith("False")) return job.why;
  if (job.result === "win") return "JSSI was the recommendation. A manufacturer did not take the sentence.";
  if (job.result === "shared") return "JSSI is named next to the manufacturer, and the answer says what is different.";
  if (job.result === "partial") return "JSSI is mentioned, but the difference is missing or jetsupport.com was not cited.";
  if (job.result === "loss") return "JSSI was left out, or another program was the answer on its own.";
  return "No question in this run asked this.";
}

function jobHeadline(jobs: JobBoard[]) {
  const live = jobs.filter((job) => job.result !== "empty");
  if (!live.length) return "This run did not ask a buyer job.";
  const bits = live.map((job) => `${job.label} is ${jobWord(job.result).toLowerCase()}`);
  return bits.join(". ") + ".";
}

function JobChart({ jobs }: { jobs: JobBoard[] }) {
  const score: Record<JobBoard["result"], number> = { win: 3, shared: 2, partial: 1, loss: 0, empty: 0 };
  const fill: Record<JobBoard["result"], string> = { win: "#2E7D5B", shared: "#162852", partial: "#B7791F", loss: "#B4322B", empty: "#9aa5b2" };
  const data = jobs.filter((job) => job.result !== "empty").map((job) => ({ name: job.label, score: score[job.result], fill: fill[job.result] }));
  if (!data.length) return null;
  return (
    <div>
      <div className="h-44">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e1e5ea" />
            <XAxis dataKey="name" stroke="#6b7785" fontSize={12} />
            <YAxis domain={[0, 3]} ticks={[0, 1, 2, 3]} width={28} stroke="#6b7785" fontSize={12} />
            <Tooltip cursor={{ fill: "#F2F5F9" }} contentStyle={tip} />
            <Bar dataKey="score" barSize={18}>
              {data.map((row) => (
                <Cell key={row.name} fill={row.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted">3 held alone · 2 beside the OEM · 1 not clean · 0 missed</p>
    </div>
  );
}

function SourceChart({ report }: { report: Report }) {
  const topOther = report.domains.find((row) => row.kind !== "Owned")?.host;
  const data = report.domains.slice(0, 8).map((row) => ({
    name: row.host,
    count: row.count,
    fill: row.kind === "Owned" ? "#162852" : row.host === topOther ? "#629CCD" : "#9aa5b2",
  }));
  if (!data.length) return <p className="mt-3 text-sm text-muted">This run attached no URL, so there is no source rank yet.</p>;
  return (
    <div className="mt-4 h-64">
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke="#e1e5ea" />
            <XAxis type="number" allowDecimals={false} stroke="#6b7785" fontSize={12} />
            <YAxis type="category" dataKey="name" width={150} stroke="#6b7785" fontSize={12} />
            <Tooltip cursor={{ fill: "#F2F5F9" }} contentStyle={tip} />
            <Bar dataKey="count" barSize={10}>
              {data.map((row) => (
                <Cell key={row.name} fill={row.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted">
        <span className="mr-3 inline-block h-2 w-3 bg-navy align-middle" /> Your domain
        <span className="mr-3 ml-4 inline-block h-2 w-3 bg-[#629CCD] align-middle" /> Host cited most often besides you
        <span className="ml-4 inline-block h-2 w-3 bg-[#9aa5b2] align-middle" /> Other hosts
        <span className="ml-3">Times the model attached the host.</span>
      </p>
    </div>
  );
}

function QuestionChart({ report }: { report: Report }) {
  const data = report.plays.slice(0, 6).map((play) => ({
    name: play.question.length > 36 ? `${play.question.slice(0, 34)}…` : play.question,
    ahead: play.ahead.length,
  }));
  if (!data.length) return null;
  return (
    <div className="mt-6 h-64">
      <p className="text-sm font-semibold text-navy">Hosts ahead of you, by question</p>
      <div className="mt-2 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 40 }}>
            <CartesianGrid vertical={false} stroke="#e1e5ea" />
            <XAxis dataKey="name" interval={0} angle={-25} textAnchor="end" height={70} stroke="#6b7785" fontSize={11} />
            <YAxis allowDecimals={false} stroke="#6b7785" fontSize={12} />
            <Tooltip cursor={{ fill: "#F2F5F9" }} contentStyle={tip} />
            <Bar dataKey="ahead" fill="#162852" barSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function AnswerPane({ label, seat, text }: { label: string; seat: string; text: string }) {
  const short = text.length > 320 ? `${text.slice(0, 318)}…` : text;
  return (
    <div className="bg-rail p-3">
      <p className="text-xs font-semibold tracking-wide text-faint">{label} · {seat}</p>
      <p className="mt-2 text-sm leading-relaxed">{short || "No answer."}</p>
    </div>
  );
}

function verdictLabel(verdict: string) {
  const labels: Record<string, string> = {
    absent: "Not in the answer",
    shared: "Shared seat",
    "shared-thin": "Seat, condition missing",
    "source-gap": "No owned URL",
    "closed-out": "Closed out",
    wrong: "False",
    "wrong-argument": "Wrong argument",
    seated: "Named only",
  };
  return labels[verdict] ?? verdict;
}

function groupedClaims<T extends { question: string }>(claims: T[]) {
  const groups: { question: string; items: T[] }[] = [];
  for (const claim of claims) {
    const found = groups.find((group) => group.question === claim.question);
    if (found) found.items.push(claim);
    else groups.push({ question: claim.question, items: [claim] });
  }
  return groups;
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-line bg-rail p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 font-serif text-3xl text-navy">{value}</div>
    </div>
  );
}

function RankChart({ report }: { report: Report }) {
  const data = report.standings.slice(0, 6).map((row) => ({
    name: row.you ? `${row.name} (you)` : row.name,
    first: row.firstPicks,
    short: row.shortlisted,
  }));
  if (!data.length) return null;
  return (
    <div className="mt-4 h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="#e1e5ea" />
          <XAxis type="number" allowDecimals={false} stroke="#6b7785" fontSize={12} />
          <YAxis type="category" dataKey="name" width={140} stroke="#6b7785" fontSize={12} />
          <Tooltip cursor={{ fill: "#F2F5F9" }} contentStyle={tip} />
          <Bar dataKey="first" name="First pick" fill="#162852" barSize={8} />
          <Bar dataKey="short" name="Shortlisted" fill="#9aa5b2" barSize={8} />
        </BarChart>
      </ResponsiveContainer>
      <p className="mt-1 text-xs text-muted">
        <span className="mr-3 inline-block h-2 w-3 bg-navy align-middle" /> First pick (the buy)
        <span className="mr-3 ml-4 inline-block h-2 w-3 bg-[#9aa5b2] align-middle" /> Shortlisted
      </p>
    </div>
  );
}
