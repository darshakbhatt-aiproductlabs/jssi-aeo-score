import { useEffect, useRef, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { buildReport, type Report } from "@/lib/report";
import type { JobBoard } from "@/lib/intelligence";
import { downloadPdf, downloadPpt, downloadShot } from "@/lib/export-report";
import { probeSite } from "@/lib/site.functions";
import { GuideButton } from "@/components/guide";
import type { Analysis } from "@/lib/store";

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

      <section className="bg-card p-5">
        <h2 className="flex items-center gap-2 font-serif text-3xl">
          Buyer jobs
          <GuideButton topic="reading" label="How buyer jobs are read" />
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed">{jobHeadline(report.intel.jobs)}</p>
        <div className="mt-5 grid items-start gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <JobChart jobs={report.intel.jobs} />
          <div className="grid gap-3 md:grid-cols-2">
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
        </div>
      </section>

      {report.secondRead.length > 0 && (
        <section className="bg-card p-5">
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            Model against model
            <GuideButton topic="reading" label="How a disagreement is read" />
          </h2>
          <p className="mt-1 text-sm text-muted">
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
        </section>
      )}

      <section className="bg-card p-5">
        <h2 className="font-serif text-2xl">Claims</h2>
        <div className="mt-3 space-y-3">
          {groupedClaims(report.intel.claims.filter((claim) => claim.verdict !== "exclusive")).slice(0, mode === "executive" ? 4 : 10).map((group) => (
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
      </section>

      <section className="bg-card p-5">
        <h2 className="flex items-center gap-2 font-serif text-2xl">
          Who the model trusted
          <GuideButton topic="sources" label="What the source labels mean" />
        </h2>
        <table className="mt-3 w-full text-left text-sm">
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
      </section>

      <section className="bg-card p-5">
        <h2 className="font-serif text-2xl">What to publish</h2>
        <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm">
          {report.intel.publishes.slice(0, mode === "executive" ? 3 : 6).map((item) => (
            <li key={`${item.question}-${item.work}`}>
              <span className="font-semibold text-navy">{item.work}.</span> {item.because}
              <span className="mt-1 block text-muted">{item.question}</span>
              <span className="mt-1 block break-all text-link">{item.url}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-card p-5">
        <h2 className="font-serif text-3xl">{report.narrative}</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Kpi label="Share of voice" value={`${report.share}%`} />
          <Kpi label="First pick" value={`${report.first}/${report.n}`} />
          <Kpi label="In the answer" value={`${report.named}/${report.n}`} />
          <Kpi label="Owned URL" value={`${report.cited}/${report.n}`} />
          <Kpi label="Weighted score" value={String(report.you.score)} />
        </div>
      </section>

      <section className="bg-card p-5">
        <h2 className="font-serif text-2xl">Mention math</h2>
        <p className="mt-2 text-sm text-muted">
          This is who was named. It is not the decision. A shared seat with the OEM counts above. A missing URL is a citation gap, not the loss of that seat. Compare is weighted 4×, best-of 3×, judgment 2×, a lookup 1×.
        </p>
        <RankChart report={report} />
        <ol className="mt-4 space-y-2 text-sm">
          {report.standings.slice(0, mode === "executive" ? 4 : 8).map((row, i) => (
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
      </section>

      {mode === "detailed" && (
        <section className="bg-card p-5">
          <h2 className="font-serif text-2xl">By question type</h2>
          <p className="mt-1 text-sm text-muted">First pick, shortlist, and an owned URL in each band. Compare sits at the top because it is weighted 4×.</p>
          <div className="mt-3 overflow-x-auto">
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
        </section>
      )}

      <section className="bg-card p-5">
        <h2 className="font-serif text-2xl">What to do next</h2>
        <p className="mt-1 text-sm text-muted">Each item is one question. The test is that question, not the average.</p>
        <p className="mt-2 text-sm leading-relaxed">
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
                  Trumps you here: {play.ahead.map((seat) => `${seat.host} (source rank ${seat.rank}, ${seat.kind})`).join("; ")}.
                </p>
              )}
              <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
                {play.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </article>
          ))}
          {report.plays.length === 0 && <p className="text-sm text-muted">No question in this run needs a page. jetsupport.com was source rank 1 where it was the answer.</p>}
        </div>
      </section>

      <section className="bg-card p-5">
        <h2 className="font-serif text-2xl">Where the sources came from</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          A source is a page the model searched and chose to attach. Rank 1 is the first host it kept. It is not a backlink on your site. A host trumps you on a question when it is attached and jetsupport.com is missing or later in that list.
        </p>
        <SourceChart report={report} />
        <QuestionChart report={report} />
      </section>

      {(mode === "detailed" || report.peers.length > 0) && (
        <section className="bg-card p-5">
          <h2 className="font-serif text-2xl">How peers sat next to you</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
            {report.peers.length === 0 && <li className="text-muted">No peer was named often enough to rank against you.</li>}
            {report.peers.slice(0, mode === "executive" ? 3 : 5).map((peer) => (
              <li key={peer.name}>{peer.line}</li>
            ))}
          </ul>
        </section>
      )}

      {mode === "detailed" && (
        <>
          <section className="bg-card p-5">
            <h2 className="font-serif text-2xl">Domain analysis</h2>
            <p className="mt-1 text-sm text-muted">Whose hosts the model attached, and what to do about it.</p>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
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
                <li>Rival sites cited: {report.domains.filter((d) => d.kind === "Rival").map((d) => d.host).join(", ")}. Those pages are winning the source slot you want.</li>
              )}
              {report.domains.filter((d) => d.kind === "Trade").length > 0 && (
                <li>Trade press cited: {report.domains.filter((d) => d.kind === "Trade").map((d) => d.host).join(", ")}. Useful, and not your page.</li>
              )}
              {!report.domains.length && <li>This run attached no URL. A mention with no source cannot be improved by a backlink. It needs a page.</li>}
            </ol>
          </section>

          <section className="bg-card p-5">
            <h2 className="font-serif text-2xl">Your URLs, and the file that is missing</h2>
            {report.ownedUrls.length === 0 ? (
              <p className="mt-2 text-sm">No jetsupport.com URL was used. There is no owned backlink in this run.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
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
          </section>

          <section className="bg-card p-5">
            <h2 className="font-serif text-2xl">Questions you can optimize</h2>
            <p className="mt-1 text-sm text-muted">Each line says whether you lost the question type, or whether a page would fill it.</p>
            <ul className="mt-3 space-y-3">
              {report.losses.map((loss) => (
                <li key={loss.text} className="border-t border-line pt-3 text-sm">
                  <p className="font-semibold text-navy">{loss.text}</p>
                  <p className="mt-1 text-muted">
                    {loss.kind} · {loss.intent} · {loss.weight}×{loss.asr ? " · spoken" : ""}
                  </p>
                  <p className="mt-1">{loss.reason}</p>
                  <p className="mt-1 break-all text-link">{loss.url}</p>
                </li>
              ))}
              {report.losses.length === 0 && <li className="text-sm text-muted">Nothing to optimize. You were the buy and the source on every answer in hand.</li>}
            </ul>
          </section>

          <section className="bg-card p-5">
            <h2 className="font-serif text-2xl">Articles and backlinks</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {report.articles.map((item) => (
                <li key={item.url}>
                  <span className="font-semibold text-navy">{item.title}</span>
                  <span className="mt-0.5 block break-all text-link">{item.url}</span>
                </li>
              ))}
            </ul>
            <ul className="mt-4 space-y-2 text-sm">
              {report.backlinks.map((item) => (
                <li key={item.host}>
                  <span className="font-semibold text-navy">{item.host}</span> · cited on {item.count}. {item.note}
                </li>
              ))}
              {report.backlinks.length === 0 && <li className="text-muted">No rival or trade host to chase. The work is a page on your domain.</li>}
            </ul>
          </section>
        </>
      )}

      <section className="bg-card p-5">
        <h2 className="font-serif text-2xl">Copy this brief</h2>
        <p className="mt-1 text-sm text-muted">The pages to write, and where the two models split. Paste it as it is.</p>
        <pre className="mt-3 whitespace-pre-wrap border border-line bg-rail p-4 text-sm leading-relaxed">{report.brief}</pre>
      </section>
    </div>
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
