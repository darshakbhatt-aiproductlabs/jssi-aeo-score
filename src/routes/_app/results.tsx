import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { productById, scopeOf } from "@/data/bus";
import { confirmDesk } from "@/lib/desk.functions";
import { sampleGlance } from "@/lib/sample";
import { gapWord, roleWord, stabilityOf } from "@/lib/fan";
import { buildAudits, responseLine, responseMath } from "@/lib/report";
import { sourceLabel } from "@/lib/score";
import { GuideButton } from "@/components/guide";
import { ReportView } from "@/components/report-view";
import { useApp, type Analysis } from "@/lib/store";
import { cn, stamp } from "@/lib/utils";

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
  const importRuns = useApp((s) => s.importRuns);
  const record = useApp((s) => s.record);
  const [showSample, setShowSample] = useState(true);
  const showingSample = runs.length === 0 && showSample;
  const active = showingSample ? sampleGlance : (runs.find((r) => r.id === openRunId) ?? runs[0] ?? null);
  const [tab, setTab] = useState<Tab>("executive");
  const [password, setPassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [fileNote, setFileNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function exportRuns() {
    const payload = { kind: "jssi-aeo-runs", version: 1, runs };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "jssi-aeo-runs.json";
    link.click();
    URL.revokeObjectURL(url);
    setFileNote(runs.length ? `Exported ${runs.length} run${runs.length === 1 ? "" : "s"}.` : "Nothing stored yet. The sample is not exported.");
  }

  async function onImport(file: File) {
    setFileNote("");
    if (file.size > 2_000_000) {
      setFileNote("That file is too large.");
      return;
    }
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as { runs?: unknown }).runs)
          ? (parsed as { runs: unknown[] }).runs
          : parsed && typeof parsed === "object" && "rows" in parsed
            ? [parsed]
            : null;
      if (!list) {
        setFileNote("That file is not a run export.");
        return;
      }
      const clean = list.filter(isRun).slice(0, 24);
      if (!clean.length) {
        setFileNote("No runs in that file.");
        return;
      }
      const added = importRuns(clean);
      setFileNote(added ? `Imported ${added} run${added === 1 ? "" : "s"}.` : "Those runs are already on this desk.");
      if (added && deskEmail) record(deskEmail, "run", `Imported ${added} runs`);
    } catch {
      setFileNote("That file could not be read.");
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">RESULTS</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        Results
        <GuideButton topic="results" label="How to read a result" />
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed">
        Each Glance is a row. It opens on the work: the questions to publish, then the score. Matrix, answers, and sources are the raw record.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={exportRuns}>
          Export JSON
        </button>
        <button type="button" className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={() => fileRef.current?.click()}>
          Import JSON
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void onImport(file);
          }}
        />
        {fileNote && <p className="text-sm text-muted">{fileNote}</p>}
      </div>

      {runs.length === 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted">{showSample ? "Sample Glance is read-only. It is not a live run." : "The sample is hidden."}</p>
          <button className="border border-line px-3 py-2 text-sm font-semibold" onClick={() => setShowSample((value) => !value)}>
            {showSample ? "Hide sample" : "Load sample run"}
          </button>
          <Link to="/runs" className="bg-cta px-4 py-2 text-sm font-semibold text-navy">Start a Glance</Link>
        </div>
      )}

      {active && (
        <>
          {showingSample && <p className="mt-4 text-xs font-semibold tracking-wide text-brass">Sample · Read-only</p>}
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-card">
            <table className="w-full text-left text-sm">
              <thead className="text-xs tracking-wide text-faint">
                <tr>
                  <th className="px-4 py-3 font-semibold">Run</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Engine</th>
                  <th className="px-4 py-3 font-semibold">Questions</th>
                  <th className="px-4 py-3 font-semibold">When</th>
                </tr>
              </thead>
              <tbody>
                {(showingSample ? [sampleGlance] : runs).map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => setOpenRun(run.id)}
                    className={cn("cursor-pointer border-t border-line", active?.id === run.id && "bg-pine-soft")}
                  >
                    <td className="px-4 py-3 font-medium">{run.name || productById(run.productId).name}</td>
                    <td className="px-4 py-3">{scopeOf(run.bu).label}</td>
                    <td className="px-4 py-3 capitalize">{run.mode}</td>
                    <td className="px-4 py-3">{run.model || run.rows[0]?.engine || "ChatGPT"}</td>
                    <td className="px-4 py-3">{responseLine(responseMath(run))}</td>
                    <td className="px-4 py-3 text-muted">
                      {stamp(run.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {active && !showingSample && deskEmail && (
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
  const math = responseMath(run);
  const pct = math.expected ? Math.min(100, Math.round((math.responses / math.expected) * 100)) : 0;
  const label = run.status === "running" ? `Running · ${responseLine(math)}` : run.status === "error" ? run.error || "This run stopped." : responseLine(math);
  return (
    <div>
      <div className="flex items-center justify-between gap-3 text-sm">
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
  const [flagsOnly, setFlagsOnly] = useState(false);
  const flagged = useMemo(() => new Set(buildAudits(run).filter((item) => item.severity > 0).map((item) => item.promptId)), [run]);
  const rows = flagsOnly ? run.rows.filter((row) => flagged.has(row.promptId)) : run.rows;
  const sources = rows.flatMap((r) => {
    const cites = r.fan?.cites?.length ? r.fan.cites : r.sources.map((url) => ({ url, title: "", role: undefined as string | undefined }));
    return cites.map((cite) => ({ url: cite.url, role: cite.role, prompt: r.text, engine: r.engine }));
  });
  const tabs: { id: Tab; label: string }[] = [
    { id: "executive", label: "Executive" },
    { id: "detailed", label: "Detailed" },
    { id: "matrix", label: "Matrix" },
    { id: "answers", label: "Answers" },
    { id: "sources", label: "Sources" },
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
      {(tab === "matrix" || tab === "answers" || tab === "sources") && (
        <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-navy">
          <input type="checkbox" checked={flagsOnly} onChange={(e) => setFlagsOnly(e.target.checked)} />
          Flags only
        </label>
      )}

      {tab === "matrix" && (
        <div className="mt-4 space-y-3">
          {stabilityOf(run.rows).length > 0 && (
            <ul className="border border-line bg-card p-4 text-sm">
              {stabilityOf(run.rows).map((row) => (
                <li key={row.text}>Cited {row.cited}/{row.n} · Named {row.named}/{row.n} · First pick {row.first}/{row.n} — {row.text}</li>
              ))}
            </ul>
          )}
          <div className="overflow-x-auto rounded-2xl border border-line bg-card">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="text-xs tracking-wide text-faint">
              <tr>
                <th className="px-4 py-3 font-semibold">Prompt</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Cited</th>
                <th className="px-4 py-3 font-semibold">Named</th>
                <th className="px-4 py-3 font-semibold">Top pick</th>
                <th className="px-4 py-3 font-semibold">Not mentioned</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.promptId}-${r.read ?? "primary"}-${r.pass ?? 1}-${r.turn ?? 1}`} className="border-t border-line">
                  <td className="px-4 py-3">
                    {r.text}
                    <span className="mt-1 block text-xs text-muted">
                      {r.engine}
                      {(r.pass ?? 1) > 1 ? ` · pass ${r.pass}` : ""}
                      {r.turn === 2 ? " · turn 2" : ""}
                    </span>
                    {r.asr && <span className="text-xs text-brass">ASR</span>}
                  </td>
                  <td className="px-4 py-3">{r.fan ? gapWord(r.fan.gap) : r.missing ? "Missing" : r.cited ? "Cited" : r.named ? "Named" : "—"}{r.fan?.form === "inline" ? " · inline" : r.fan?.form === "unlinked" ? " · unlinked" : ""}{r.turn === 2 ? " · turn 2" : ""}</td>
                  <td className="px-4 py-3">{mark(r.cited)}</td>
                  <td className="px-4 py-3">{mark(r.named)}</td>
                  <td className="px-4 py-3">{mark(r.firstPick)}</td>
                  <td className="px-4 py-3 text-danger">{r.missing ? "Not mentioned" : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {tab === "answers" && (
        <div className="mt-4 space-y-3">
          {rows.map((r) => (
            <article key={`${r.promptId}-${r.read ?? "primary"}-${r.pass ?? 1}-${r.turn ?? 1}`} className="rounded-2xl border border-line bg-card p-5">
              <p className="text-xs font-semibold tracking-wide text-faint">
                {r.intent} · {r.engine}
                {r.fan ? ` · ${gapWord(r.fan.gap)}` : ""}
              </p>
              <h3 className="mt-1 font-medium">{r.text}</h3>
              {r.fan && r.fan.queries.length > 0 && (
                <p className="mt-2 text-sm text-muted">Searches it ran: {r.fan.queries.join(" · ")}</p>
              )}
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">{r.answer}</p>
            </article>
          ))}
        </div>
      )}

      {tab === "sources" && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-card">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm">
            <span className="font-semibold text-navy">Owned, Competitor, Trade press, FAA / Regulatory</span>
            <GuideButton topic="sources" label="What the source labels mean" />
          </div>
          {sources.length === 0 ? (
            <p className="px-4 py-6 text-sm text-muted">This run did not cite a URL. Named-but-uncited still counts as named, not as owned.</p>
          ) : (
            <ul>
              {sources.map((s, i) => (
                <li key={`${s.url}-${i}`} className="border-b border-line px-4 py-3 last:border-0">
                  <div className="text-xs font-semibold text-link">{sourceLabel(s.url)}{s.role ? ` · ${roleWord(s.role)}` : ""}</div>
                  <div className="text-sm break-all">{s.url}</div>
                  <div className="text-xs text-muted">{s.engine} · {s.prompt}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "executive" && <ReportView run={run} unit={scopeOf(run.bu).full} mode="executive" />}

      {tab === "detailed" && <ReportView run={run} unit={scopeOf(run.bu).full} mode="detailed" />}
    </section>
  );
}

function mark(on: boolean) {
  return <span className={on ? "font-semibold text-pine" : "text-faint"}>{on ? "Yes" : "—"}</span>;
}

function isRun(value: unknown): value is Analysis {
  if (!value || typeof value !== "object") return false;
  const row = value as Analysis;
  return typeof row.id === "string" && typeof row.createdAt === "string" && Array.isArray(row.rows);
}
