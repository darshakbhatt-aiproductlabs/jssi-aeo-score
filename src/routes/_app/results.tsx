import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { productById, scopeOf } from "@/data/bus";
import { confirmDesk } from "@/lib/desk.functions";
import { briefFor, sourceKind } from "@/lib/score";
import { GuideButton } from "@/components/guide";
import { useApp, type Analysis } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/results")({
  component: ResultsPage,
});

type Tab = "matrix" | "answers" | "sources" | "executive" | "detailed";

function ResultsPage() {
  const runs = useApp((s) => s.runs);
  const openRunId = useApp((s) => s.openRunId);
  const setOpenRun = useApp((s) => s.setOpenRun);
  const deskEmail = useApp((s) => s.deskEmail);
  const deskToken = useApp((s) => s.deskToken);
  const deleteRun = useApp((s) => s.deleteRun);
  const record = useApp((s) => s.record);
  const active = runs.find((r) => r.id === openRunId) ?? runs[0] ?? null;
  const [tab, setTab] = useState<Tab>("matrix");
  const [password, setPassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">RESULTS</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        Results
        <GuideButton topic="results" label="How to read a result" />
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed">
        Each Glance is a row. Open it for the matrix, the answers, the domains, an executive brief, and a question-by-question report.
      </p>

      {runs.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-card p-6">
          <h2 className="font-serif text-2xl">No live run yet</h2>
          <p className="mt-2 text-sm text-muted">The dashboard is still showing the sample picture. A Glance writes the first row here.</p>
          <Link to="/runs" className="mt-4 inline-block bg-cta px-4 py-2 text-sm font-semibold text-navy">
            Start a Glance
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-card">
            <table className="w-full text-left text-sm">
              <thead className="text-xs tracking-wide text-faint">
                <tr>
                  <th className="px-4 py-3 font-semibold">Run</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Engine</th>
                  <th className="px-4 py-3 font-semibold">Done</th>
                  <th className="px-4 py-3 font-semibold">When</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => setOpenRun(run.id)}
                    className={cn("cursor-pointer border-t border-line", active?.id === run.id && "bg-pine-soft")}
                  >
                    <td className="px-4 py-3 font-medium">{run.name || productById(run.productId).name}</td>
                    <td className="px-4 py-3">{scopeOf(run.bu).label}</td>
                    <td className="px-4 py-3 capitalize">{run.mode}</td>
                    <td className="px-4 py-3">{run.model || run.rows[0]?.engine || "ChatGPT"}</td>
                    <td className="px-4 py-3">{run.rows.length}/{run.expected ?? run.rows.length}</td>
                    <td className="px-4 py-3 text-muted">
                      {new Date(run.createdAt).toLocaleString("en-US", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {active && deskEmail && (
            <form
              className="mt-3 flex flex-wrap items-end gap-2 border border-line bg-card p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setDeleteError("");
                setDeleting(true);
                try {
                  const res = await confirmDesk({ data: { token: deskToken ?? "", password } });
                  if (!res.ok) {
                    setDeleteError(res.error);
                    return;
                  }
                  const label = active.name || productById(active.productId).name;
                  deleteRun(active.id);
                  record(deskEmail, "delete", `Deleted run “${label}”`);
                  setPassword("");
                } catch (err) {
                  setDeleteError(err instanceof Error ? err.message : "Could not delete.");
                } finally {
                  setDeleting(false);
                }
              }}
            >
              <label className="text-sm">
                Desk password to delete “{active.name || productById(active.productId).name}”
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="mt-1 block w-64 border border-line bg-paper px-3 py-2"
                />
              </label>
              <button disabled={deleting} className="border border-danger px-3 py-2 text-sm font-semibold text-danger disabled:opacity-60">
                {deleting ? "Checking…" : "Delete this run"}
              </button>
              {deleteError && <p className="text-sm text-danger">{deleteError}</p>}
            </form>
          )}
          {active && <RunDetail run={active} tab={tab} setTab={setTab} />}
        </>
      )}
    </div>
  );
}

function Progress({ run }: { run: Analysis }) {
  const total = run.expected ?? run.rows.length;
  const done = run.rows.length;
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const label =
    run.status === "running"
      ? `Running ${done} of ${total}`
      : run.status === "error"
        ? run.error || "This run stopped."
        : `${done} of ${total} complete`;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className={cn("inline-flex items-center gap-2", run.status === "error" ? "text-danger" : "text-navy")}>
          {label}
          <GuideButton topic="progress" label="How the progress bar works" />
        </span>
        <span className="text-muted">{pct}%</span>
      </div>
      <div className="mt-2 h-2 bg-chip">
        <div className="h-2 bg-navy" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function RunDetail({ run, tab, setTab }: { run: Analysis; tab: Tab; setTab: (t: Tab) => void }) {
  const brief = briefFor(run.bu, run.rows);
  const sources = run.rows.flatMap((r) => r.sources.map((url) => ({ url, prompt: r.text })));
  const tabs: { id: Tab; label: string }[] = [
    { id: "matrix", label: "Matrix" },
    { id: "answers", label: "Answers" },
    { id: "sources", label: "Sources" },
    { id: "executive", label: "Executive" },
    { id: "detailed", label: "Detailed" },
  ];

  return (
    <section className="mt-6">
      <Progress run={run} />
      <div className="mt-4 flex flex-wrap gap-2 border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn("border-b-2 px-3 py-2 text-sm font-semibold", tab === t.id ? "border-pine text-pine" : "border-transparent text-muted")}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "matrix" && (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-card">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs tracking-wide text-faint">
              <tr>
                <th className="px-4 py-3 font-semibold">Prompt</th>
                <th className="px-4 py-3 font-semibold">Cited</th>
                <th className="px-4 py-3 font-semibold">Named</th>
                <th className="px-4 py-3 font-semibold">First pick</th>
                <th className="px-4 py-3 font-semibold">Missing</th>
              </tr>
            </thead>
            <tbody>
              {run.rows.map((r) => (
                <tr key={r.promptId} className="border-t border-line">
                  <td className="px-4 py-3">
                    {r.text}
                    {r.asr && <span className="ml-2 text-xs text-brass">ASR</span>}
                  </td>
                  <td className="px-4 py-3">{mark(r.cited)}</td>
                  <td className="px-4 py-3">{mark(r.named)}</td>
                  <td className="px-4 py-3">{mark(r.firstPick)}</td>
                  <td className="px-4 py-3 text-danger">{r.missing ? "Missing" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "answers" && (
        <div className="mt-4 space-y-3">
          {run.rows.map((r) => (
            <article key={r.promptId} className="rounded-2xl border border-line bg-card p-5">
              <p className="text-xs font-semibold tracking-wide text-faint">{r.intent} · {r.engine}</p>
              <h3 className="mt-1 font-medium">{r.text}</h3>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">{r.answer}</p>
            </article>
          ))}
        </div>
      )}

      {tab === "sources" && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-card">
          {sources.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">This run did not cite a URL. Named-but-uncited still counts as named, not as owned.</p>
          ) : (
            <ul>
              {sources.map((s, i) => (
                <li key={`${s.url}-${i}`} className="border-b border-line px-4 py-3 last:border-0">
                  <div className="text-xs font-semibold text-link">{sourceKind(s.url)}</div>
                  <div className="text-sm break-all">{s.url}</div>
                  <div className="text-xs text-muted">{s.prompt}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "executive" && (
        <article className="mt-4 border border-line bg-card p-6">
          <p className="text-xs font-semibold tracking-[0.18em] text-muted">EXECUTIVE · {run.rows[0]?.engine ?? "ChatGPT"} · UNITED STATES</p>
          <h2 className="mt-2 font-serif text-3xl">{brief.share}% share of voice</h2>
          <p className="mt-3 max-w-2xl leading-relaxed">{brief.summary}</p>
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Named", brief.named],
              ["Cited", brief.cited],
              ["First pick", brief.first],
              ["Missing", run.rows.filter((row) => row.missing).length],
            ].map(([label, value]) => (
              <div key={String(label)} className="border border-line bg-rail p-3">
                <div className="text-xs text-muted">{label}</div>
                <div className="mt-1 font-serif text-3xl text-navy">{value}</div>
              </div>
            ))}
          </div>
          <h3 className="mt-6 font-serif text-xl">Do this week</h3>
          <p className="mt-2 text-sm leading-relaxed">{brief.next}</p>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
            {brief.actions.slice(0, 3).map((action) => (
              <li key={action.question}>
                {action.gap}. {action.question}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted">
            {run.note ? `Run by ${run.note}. ` : ""}
            {run.rivals.length ? `Rivals in the wording: ${run.rivals.join(", ")}.` : "No rivals were written into the questions."}
          </p>
        </article>
      )}

      {tab === "detailed" && (
        <div className="mt-4 space-y-4">
          <article className="border border-line bg-card p-5">
            <h2 className="font-serif text-2xl">How to read a row</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Cited means a jetsupport.com URL. Named means JSSI, Traxxall, AviatorMX or Conklin appeared. First pick means the answer recommended one of those. Missing means none of that. The page under each gap is the GEO job: publish it, then run the same question again.
            </p>
          </article>
          {run.rows.map((row) => {
            const action = brief.actions.find((item) => item.question === row.text);
            return (
              <article key={row.promptId} className="border border-line bg-card p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="text-faint">{row.promptId}</span>
                  <span className="bg-chip px-2 py-0.5">{row.intent}</span>
                  <span className="bg-chip px-2 py-0.5">{row.weight}×</span>
                  {row.asr && <span className="bg-chip px-2 py-0.5 text-brass">ASR</span>}
                  <span className={row.cited ? "text-success" : "text-muted"}>{row.cited ? "Cited" : "Not cited"}</span>
                  <span className={row.named ? "text-navy" : "text-muted"}>{row.named ? "Named" : "Not named"}</span>
                  <span className={row.firstPick ? "text-navy" : "text-muted"}>{row.firstPick ? "First pick" : "Not first"}</span>
                  {row.missing && <span className="text-danger">Missing</span>}
                </div>
                <h3 className="mt-2 font-medium text-navy">{row.text}</h3>
                <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">{row.answer}</p>
                {row.sources.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm">
                    {row.sources.map((url) => (
                      <li key={url} className="break-all">
                        <span className="mr-2 text-xs font-semibold text-link">{sourceKind(url)}</span>
                        {url}
                      </li>
                    ))}
                  </ul>
                )}
                {action && (
                  <p className="mt-3 border border-line bg-rail p-3 text-sm">
                    <span className="font-semibold text-navy">{action.gap}. </span>
                    Publish {action.page}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function mark(on: boolean) {
  return <span className={on ? "font-semibold text-pine" : "text-faint"}>{on ? "Yes" : "—"}</span>;
}
