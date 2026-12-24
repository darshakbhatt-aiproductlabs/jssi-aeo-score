import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { productById, scopeOf, type Bu } from "@/data/bus";
import { pack, type Intent, type PromptRow } from "@/data/prompts";
import { seatFor } from "@/data/market";
import { unitOfPrompt } from "@/lib/field";
import { confirmDesk } from "@/lib/desk.functions";
import { sampleGlance } from "@/lib/sample";
import { gapWord, roleWord } from "@/lib/fan";
import { buildReport, responseLine, responseMath } from "@/lib/report";
import { cleanUrl, sourceLabel } from "@/lib/score";
import { downloadCsv } from "@/lib/csv";
import { GuideButton } from "@/components/guide";
import { AnswerProse } from "@/components/answer-prose";
import { ReportPanel } from "@/components/report-panel";
import { ReportView } from "@/components/report-view";
import { useApp, type Analysis, type AnswerRow } from "@/lib/store";
import { cn, stamp } from "@/lib/utils";

export const Route = createFileRoute("/_app/results")({
  component: ResultsPage,
});

type Tab = "matrix" | "answers" | "sources" | "executive" | "detailed" | "history";

function ResultsPage() {
  const runs = useApp((s) => s.runs);
  const openRunId = useApp((s) => s.openRunId);
  const setOpenRun = useApp((s) => s.setOpenRun);
  const deskEmail = useApp((s) => s.deskEmail);
  const deskToken = useApp((s) => s.deskToken);
  const deleteRun = useApp((s) => s.deleteRun);
  const importRuns = useApp((s) => s.importRuns);
  const patchRun = useApp((s) => s.patchRun);
  const patchComposer = useApp((s) => s.patchComposer);
  const addMany = useApp((s) => s.addMany);
  const setProduct = useApp((s) => s.setProduct);
  const record = useApp((s) => s.record);
  const navigate = useNavigate();
  const [view, setView] = useState<"active" | "all">("active");
  const [showSample, setShowSample] = useState(true);
  const showingSample = runs.length === 0 && showSample;
  const active = showingSample ? sampleGlance : (runs.find((r) => r.id === openRunId) ?? runs[0] ?? null);
  const [tab, setTab] = useState<Tab>("executive");
  const [fileNote, setFileNote] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Analysis | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const list = showingSample ? [sampleGlance] : runs;

  function exportOne(run: Analysis) {
    const payload = { kind: "jssi-aeo-runs", version: 1, runs: [run] };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(run.name || "run").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "run"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportAll() {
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
      const incoming = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object" && Array.isArray((parsed as { runs?: unknown }).runs)
          ? (parsed as { runs: unknown[] }).runs
          : parsed && typeof parsed === "object" && "rows" in parsed
            ? [parsed]
            : null;
      if (!incoming) {
        setFileNote("That file is not a run export.");
        return;
      }
      const clean = incoming.filter(isRun).slice(0, 24);
      if (!clean.length) {
        setFileNote("No runs in that file.");
        return;
      }
      const added = importRuns(clean);
      setFileNote(added ? `Imported ${added} run${added === 1 ? "" : "s"}.` : "Those runs are already on this desk.");
      if (added && deskEmail) record(deskEmail, "run", `Imported ${added} runs`);
      if (added) setTab("executive");
    } catch {
      setFileNote("That file could not be read.");
    }
  }

  function rerun(run: Analysis) {
    const ids = [...new Set((run.rows ?? []).map((row) => row.promptId).filter(Boolean))];
    const known = new Set([...useApp.getState().custom.map((item) => item.id), ...pack.map((item) => item.id)]);
    const fresh: PromptRow[] = [];
    const seen = new Set<string>();
    for (const row of run.rows ?? []) {
      const id = row.promptId;
      if (!id || known.has(id) || seen.has(id)) continue;
      seen.add(id);
      const intent = (["Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"] as const).includes(row.intent as Intent)
        ? (row.intent as Intent)
        : "Compare";
      const inferred = unitOfPrompt(id, row.text, row.moment, intent);
      const bu: Bu = run.bu !== "all" && run.bu !== "advisory" ? run.bu : inferred === "advisory" ? "hcm" : inferred;
      const seat = seatFor(id, bu, intent);
      fresh.push({
        id,
        bu,
        intent,
        weight: Number(row.weight) || 2,
        asr: Boolean(row.asr),
        text: row.text,
        moment: seat.moment,
        persona: seat.persona,
      });
    }
    if (fresh.length) addMany(fresh);
    setProduct(run.productId, run.bu);
    patchComposer({ picked: ids, rivals: run.rivals ?? [], name: run.name ?? "", scope: `${run.productId}:${run.bu}` });
    void navigate({ to: "/runs" });
  }

  function saveName() {
    if (!active || showingSample) return;
    const name = draftName.trim();
    if (name && name !== active.name) patchRun(active.id, { name });
    setRenaming(false);
  }

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">RESULTS</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        Results
        <GuideButton topic="results" label="How to read a result" />
      </h1>
      <p className="mt-3 max-w-2xl leading-relaxed">The latest run opens first. All Runs is every saved Glance. History inside a report only compares the same questions.</p>
      <div className="glass-well mt-4">
        <button type="button" className={cn("glass-pill px-3 py-2 text-sm font-semibold", view === "active" && "glass-thumb")} onClick={() => setView("active")}>Active Report</button>
        <button type="button" className={cn("glass-pill px-3 py-2 text-sm font-semibold", view === "all" && "glass-thumb")} onClick={() => setView("all")}>All Runs ({runs.length || (showingSample ? 1 : 0)})</button>
      </div>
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

      {runs.length === 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted">{showSample ? "Sample Glance is read-only. It is not a live run." : "The sample is hidden."}</p>
          <button className="border border-line px-3 py-2 text-sm font-semibold" onClick={() => setShowSample((value) => !value)}>
            {showSample ? "Hide sample" : "Load sample run"}
          </button>
          <Link to="/runs" className="bg-cta px-4 py-2 text-sm font-semibold text-navy">Start a Glance</Link>
        </div>
      )}

      {active && view === "all" && (
        <HistoryTable
          runs={list}
          activeId={active.id}
          sample={showingSample}
          onOpen={(id) => { setOpenRun(id); setView("active"); setTab("executive"); }}
          onRename={(run, name) => patchRun(run.id, { name })}
          onExport={exportOne}
          onExportAll={exportAll}
          onDelete={setDeleteTarget}
          onImport={() => fileRef.current?.click()}
        />
      )}

      {active && view === "active" && (
        <>
          <section className="glass-panel mt-6 p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-wide text-faint">{showingSample ? "SAMPLE · READ-ONLY" : "ACTIVE RUN"}</p>
                {renaming && !showingSample ? (
                  <input
                    autoFocus
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={saveName}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveName();
                      if (e.key === "Escape") setRenaming(false);
                    }}
                    className="mt-1 w-full max-w-xl border border-line bg-paper px-3 py-2 font-serif text-2xl text-navy"
                  />
                ) : (
                  <h2 className="mt-1 font-serif text-2xl text-navy">{active.name || productById(active.productId).name}</h2>
                )}
                <p className="mt-1 text-sm text-muted">{stamp(active.createdAt)} · {scopeOf(active.bu).label} · {enginesOf(active)}</p>
                <p className="mt-2 inline-block bg-chip px-2 py-1 text-xs font-semibold text-navy">{responseLine(responseMath(active))}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!showingSample && (
                  <button type="button" className="border border-line bg-paper px-3 py-2 text-sm font-semibold" onClick={() => { setDraftName(active.name || ""); setRenaming(true); }}>
                    Rename
                  </button>
                )}
                <button type="button" className="border border-line bg-paper px-3 py-2 text-sm font-semibold" onClick={() => showingSample ? setFileNote("The sample is not exported.") : exportOne(active)}>
                  Export JSON
                </button>
                <button type="button" className="border border-line bg-paper px-3 py-2 text-sm font-semibold" onClick={() => fileRef.current?.click()}>
                  Import JSON
                </button>
                {!showingSample && (
                  <button type="button" className="border border-danger px-3 py-2 text-sm font-semibold text-danger" onClick={() => setDeleteTarget(active)}>
                    Delete run
                  </button>
                )}
              </div>
            </div>
            <label className="mt-4 block text-sm font-semibold text-navy">
              Switch run
              <select
                value={active.id}
                onChange={(e) => {
                  setOpenRun(e.target.value);
                  setRenaming(false);
                  if (tab === "history") setTab("executive");
                }}
                className="select-trunc mt-1 block w-full max-w-2xl rounded-lg border border-line bg-paper px-3 font-normal"
                title={runOption(active)}
              >
                {list.map((run) => (
                  <option key={run.id} value={run.id}>{runOption(run)}</option>
                ))}
              </select>
            </label>
            {fileNote && <p className="mt-2 text-sm text-muted">{fileNote}</p>}
          </section>
          <RunDetail
            run={active}
            runs={list}
            tab={tab}
            setTab={setTab}
            sample={showingSample}
            onOpen={(id) => { setOpenRun(id); setTab("executive"); }}
            onRename={(run, name) => patchRun(run.id, { name })}
            onExport={exportOne}
            onExportAll={exportAll}
            onDelete={setDeleteTarget}
            onBrowse={() => setView("all")}
            onRerun={() => rerun(active)}
          />
        </>
      )}

      {deleteTarget && (
        <DeleteDialog
          run={deleteTarget}
          deskEmail={deskEmail}
          deskToken={deskToken}
          onClose={() => setDeleteTarget(null)}
          onDeleted={() => {
            const label = deleteTarget.name || productById(deleteTarget.productId).name;
            deleteRun(deleteTarget.id);
            if (deskEmail) record(deskEmail, "delete", `Deleted run “${label}”`);
            setDeleteTarget(null);
          }}
        />
      )}
    </div>
  );
}

function DeleteDialog({ run, deskEmail, deskToken, onClose, onDeleted }: { run: Analysis; deskEmail: string | null; deskToken: string | null; onClose: () => void; onDeleted: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const label = run.name || productById(run.productId).name;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-2xl" onClick={onClose}>
      <form
        className="glass-panel w-full max-w-md p-5"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!deskEmail) return;
          setBusy(true);
          setError("");
          try {
            const res = await confirmDesk({ data: { token: deskToken ?? "", password } });
            if (!res.ok) {
              setError(res.error);
              return;
            }
            onDeleted();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not delete.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-serif text-2xl text-navy">Delete this run</h2>
          <button type="button" aria-label="Close" className="glass-orb size-8" onClick={onClose}>×</button>
        </div>
        <p className="mt-2 text-sm text-muted">“{label}” leaves this desk. The export you already downloaded is not affected.</p>
        {deskEmail ? (
          <label className="mt-4 block text-sm">
            Desk password
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 block w-full border border-line bg-paper px-3 py-2" />
          </label>
        ) : (
          <p className="mt-4 text-sm text-muted">Sign in on this desk before a run can be deleted.</p>
        )}
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" className="border border-line px-3 py-2 text-sm font-semibold" onClick={onClose}>Cancel</button>
          {deskEmail && <button disabled={busy} className="border border-danger px-3 py-2 text-sm font-semibold text-danger disabled:opacity-60">{busy ? "Checking…" : "Delete"}</button>}
        </div>
      </form>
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

function RunDetail({
  run,
  runs,
  tab,
  setTab,
  sample,
  onOpen,
  onRename,
  onExport,
  onExportAll,
  onDelete,
  onBrowse,
  onRerun,
}: {
  run: Analysis;
  runs: Analysis[];
  tab: Tab;
  setTab: (t: Tab) => void;
  sample: boolean;
  onOpen: (id: string) => void;
  onRename: (run: Analysis, name: string) => void;
  onExport: (run: Analysis) => void;
  onExportAll: () => void;
  onDelete: (run: Analysis) => void;
  onBrowse: () => void;
  onRerun: () => void;
}) {
  const tabs: { id: Tab; label: string }[] = [
    { id: "executive", label: "Executive" },
    { id: "detailed", label: "Detailed" },
    { id: "matrix", label: "Matrix" },
    { id: "answers", label: "Answers" },
    { id: "sources", label: "Sources" },
    { id: "history", label: "Run History" },
  ];

  return (
    <section className="mt-6">
      {tab !== "history" && <Progress run={run} />}
      <div className="glass-well mt-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn("glass-pill px-3 py-1.5 text-sm font-semibold", tab === t.id && "glass-thumb")}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "matrix" && <MatrixTable run={run} />}
      {tab === "answers" && <AnswersTable run={run} />}
      {tab === "sources" && <SourcesTable run={run} />}
      {tab === "executive" && <ReportView run={run} unit={scopeOf(run.bu).full} mode="executive" onOpenDetailed={() => setTab("detailed")} />}
      {tab === "detailed" && <ReportView run={run} unit={scopeOf(run.bu).full} mode="detailed" />}
      {tab === "history" && (
        <SameSetHistory run={run} runs={runs} sample={sample} onOpen={onOpen} onRename={onRename} onExport={onExport} onDelete={onDelete} onBrowse={onBrowse} onRerun={onRerun} />
      )}
    </section>
  );
}

function MatrixTable({ run }: { run: Analysis }) {
  const rows = run.rows ?? [];
  const flagged = useMemo(() => new Set(safeAudits(run).filter((item) => item.severity > 0).map((item) => item.promptId)), [run]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [engine, setEngine] = useState("all");
  const [flagsOnly, setFlagsOnly] = useState(false);
  const [gap, setGap] = useState("all");
  const engines = [...new Set(rows.map((row) => row.engine || "ChatGPT"))];
  const shown = rows.filter((row) => {
    if (flagsOnly && !flagged.has(row.promptId)) return false;
    if (engine !== "all" && (row.engine || "ChatGPT") !== engine) return false;
    if (query && !`${row.text ?? ""} ${row.engine ?? ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (status === "top" && !row.firstPick) return false;
    if (status === "named" && !row.named) return false;
    if (status === "cited" && !row.cited) return false;
    if (status === "missing" && !row.missing) return false;
    if (status === "inline" && row.fan?.form !== "inline") return false;
    if (status === "unlinked" && row.fan?.form !== "unlinked") return false;
    if (gap !== "all" && row.fan?.gap !== gap) return false;
    return true;
  });

  function download() {
    downloadCsv(
      "matrix.csv",
      ["Prompt ID", "Question", "Intent", "Persona", "Weight", "Engine", "Pass", "Turn", "Status", "Gap Type", "Cited (Yes/No)", "Named (Yes/No)", "Top Pick (Yes/No)", "Not Mentioned (Yes/No)", "Citations Count", "Cited URLs", "Search Queries"],
      shown.map((row) => {
        const cites = row.fan?.cites?.map((cite) => cite.url) ?? row.sources ?? [];
        return [
          row.promptId,
          row.text,
          row.intent,
          row.persona ?? "",
          row.weight,
          row.engine,
          row.pass ?? 1,
          row.turn ?? 1,
          statusWord(row),
          row.fan?.gap ?? "",
          yesNo(row.cited),
          yesNo(row.named),
          yesNo(row.firstPick),
          yesNo(row.missing),
          cites.length,
          cites.join(" "),
          (row.fan?.queries ?? []).join(" | "),
        ];
      }),
    );
  }

  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by question or engine..." className="min-w-52 border border-line bg-card px-3 py-2 text-sm" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="border border-line bg-card px-3 py-2 text-sm">
          <option value="all">All statuses</option>
          <option value="top">Top pick</option>
          <option value="named">Named</option>
          <option value="cited">Cited</option>
          <option value="missing">Missing</option>
          <option value="inline">Inline</option>
          <option value="unlinked">Unlinked</option>
        </select>
        <select value={gap} onChange={(e) => setGap(e.target.value)} className="border border-line bg-card px-3 py-2 text-sm">
          <option value="all">All gap types</option>
          <option value="retrieval">Retrieval</option>
          <option value="synthesis">Synthesis</option>
          <option value="memory">Unlinked / memory</option>
          <option value="cited">Cited</option>
        </select>
        <select value={engine} onChange={(e) => setEngine(e.target.value)} className="border border-line bg-card px-3 py-2 text-sm">
          <option value="all">All engines</option>
          {engines.map((item) => <option key={item}>{item}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">
          <input type="checkbox" checked={flagsOnly} onChange={(e) => setFlagsOnly(e.target.checked)} />
          Flags only
        </label>
        <span className="text-sm text-muted">Showing {shown.length} of {rows.length} responses</span>
        <button type="button" className="glass-pill ml-auto px-3 py-2 text-sm font-semibold text-navy" onClick={download}>Download CSV (Excel)</button>
      </div>
      <div className="h-[65vh] overflow-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[52rem] border-separate border-spacing-0 text-left text-sm">
          <thead className="text-xs tracking-wide text-faint">
            <tr>
              {["Prompt", "Status", "Cited", "Named", "Top pick", "Not mentioned"].map((label) => (
                <th key={label} className="sticky top-0 z-20 border-b border-line bg-card px-4 py-3 font-semibold">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={rowKey(row)} className="border-t border-line">
                <td className="px-4 py-3">
                  {row.text}
                  <span className="mt-1 block text-xs text-muted">
                    {row.engine || "ChatGPT"}
                    {(row.pass ?? 1) > 1 ? ` · pass ${row.pass}` : ""}
                    {row.turn === 2 ? " · turn 2" : ""}
                  </span>
                  {row.asr && <span className="text-xs text-brass">ASR</span>}
                </td>
                <td className="px-4 py-3">{statusWord(row)}</td>
                <td className="px-4 py-3">{mark(Boolean(row.cited))}</td>
                <td className="px-4 py-3">{mark(Boolean(row.named))}</td>
                <td className="px-4 py-3">{mark(Boolean(row.firstPick))}</td>
                <td className="px-4 py-3 text-danger">{row.missing ? "Not mentioned" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AnswersTable({ run }: { run: Analysis }) {
  const rows = run.rows ?? [];
  const flagged = useMemo(() => new Set(safeAudits(run).filter((item) => item.severity > 0).map((item) => item.promptId)), [run]);
  const [query, setQuery] = useState("");
  const [engine, setEngine] = useState("all");
  const [question, setQuestion] = useState("all");
  const [flagsOnly, setFlagsOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const engines = [...new Set(rows.map((row) => row.engine || "ChatGPT"))];
  const questions = [...new Set(rows.map((row) => row.text).filter(Boolean))];
  const passTotal = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of rows) map.set(row.promptId, Math.max(map.get(row.promptId) ?? 0, row.pass ?? 1));
    return map;
  }, [rows]);
  const shown = rows.filter((row) => {
    if (flagsOnly && !flagged.has(row.promptId)) return false;
    if (engine !== "all" && (row.engine || "ChatGPT") !== engine) return false;
    if (question !== "all" && row.text !== question) return false;
    if (query && !`${row.text ?? ""} ${row.answer ?? ""}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search answers..." className="min-w-48 border border-line bg-card px-3 py-2 text-sm" />
        <select value={engine} onChange={(e) => setEngine(e.target.value)} className="select-trunc max-w-xs border border-line bg-card px-3 py-2 text-sm">
          <option value="all">All engines</option>
          {engines.map((item) => <option key={item}>{item}</option>)}
        </select>
        <select value={question} onChange={(e) => setQuestion(e.target.value)} className="select-trunc max-w-md border border-line bg-card px-3 py-2 text-sm">
          <option value="all">All questions</option>
          {questions.map((item) => <option key={item}>{item}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">
          <input type="checkbox" checked={flagsOnly} onChange={(e) => setFlagsOnly(e.target.checked)} />
          Flags only
        </label>
        <span className="text-sm text-muted">{shown.length} of {rows.length}</span>
      </div>
      <div className="space-y-3">
        {shown.map((row) => {
          const key = rowKey(row);
          const expanded = open === key;
          return (
            <article key={key} className="glass-sub p-5">
              <p className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-faint">
                <span>{row.intent || "Question"} · {row.engine || "ChatGPT"}{row.fan?.gap ? ` · ${gapWord(row.fan.gap)}` : ""}</span>
                <span className="tone-sky px-2 py-0.5">Pass {row.pass ?? 1}/{passTotal.get(row.promptId) ?? row.pass ?? 1} · {row.read === "second" ? "Model 2" : "Model 1"}</span>
              </p>
              <h3 className="mt-1 font-medium">{row.text}</h3>
              <button type="button" className="mt-2 text-sm font-semibold text-link" onClick={() => setOpen(expanded ? null : key)}>
                {expanded ? "Hide answer" : "Show answer"}
              </button>
              {expanded && (
                <>
                  {(row.fan?.queries?.length ?? 0) > 0 && <p className="mt-2 text-sm text-muted">Searches it ran: {row.fan?.queries?.join(" · ")}</p>}
                  <p className="mt-3"><AnswerProse text={row.answer || ""} /></p>
                </>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

const SOURCE_DOT: Record<string, string> = {
  Owned: "#10b981",
  "OEM / Competitor": "#ef4444",
  "Trade Press": "#38bdf8",
  "Broker / Valuation": "#f59e0b",
  "FAA / Regulatory": "#6366f1",
  Other: "#64748b",
};

function SourcesTable({ run }: { run: Analysis }) {
  const rows = run.rows ?? [];
  const events = rows.flatMap((row) => citesOf(row).map((cite) => ({ ...cite, prompt: row.text ?? "", engine: row.engine || "ChatGPT", promptId: row.promptId })));
  const [view, setView] = useState<"url" | "domain" | "flat">("url");
  const [pill, setPill] = useState("All");
  const [query, setQuery] = useState("");
  const pills = ["All", "Owned", "OEM / Competitor", "Trade Press", "Broker / Valuation", "FAA / Regulatory", "Other"];
  const filtered = events.filter((item) => {
    if (pill !== "All" && sourceLabel(item.url) !== pill) return false;
    if (query && !`${item.url} ${hostOf(item.url)}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
  const grouped = groupCites(filtered);

  function download() {
    const rowsForCsv = view === "flat"
      ? filtered.map((item) => [sourceLabel(item.url), hostOf(item.url), roleWord(item.role), cleanUrl(item.url), 1, item.prompt, item.engine])
      : view === "domain"
        ? groupByDomain(filtered).map((item) => [item.label, item.host, item.role, item.host, item.times, String(item.questions), [...item.engines].join(" | ")])
        : grouped.map((item) => [item.label, item.host, item.role, cleanUrl(item.url), item.times, [...item.questions].join(" | "), [...item.engines].join(" | ")]);
    downloadCsv("sources.csv", ["Category", "Domain", "Role", "URL", "Times Cited", "Questions", "Engines"], rowsForCsv);
  }

  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="glass-well">
          {([["url", "Grouped by URL"], ["domain", "Grouped by domain"], ["flat", "All citation events"]] as const).map(([id, label]) => (
            <button key={id} type="button" className={cn("glass-pill px-3 py-2 text-sm font-semibold", view === id && "glass-thumb")} onClick={() => setView(id)}>{label}</button>
          ))}
        </div>
        <div className="glass-well">
          {pills.map((item) => (
            <button key={item} type="button" className={cn("glass-pill inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold", pill === item && "glass-thumb")} onClick={() => setPill(item)}>
              {SOURCE_DOT[item] && <span className="size-2 shrink-0 rounded-full" style={{ background: SOURCE_DOT[item] }} />}
              {item}
            </button>
          ))}
        </div>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search URL or domain..." className="min-w-48 border border-line bg-card px-3 py-2 text-sm" />
        <button type="button" className="glass-pill ml-auto px-3 py-2 text-sm font-semibold text-navy" onClick={download}>Download Sources CSV (Excel)</button>
      </div>
      <div className="h-[65vh] overflow-auto rounded-2xl border border-line bg-card">
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted">No citation matches that filter.</p>
        ) : view !== "flat" ? (
          <table className="w-full min-w-[44rem] border-separate border-spacing-0 text-left text-sm">
            <thead className="text-xs text-faint">
              <tr>
                {["Category", "Domain", "Role", "URL", "Times cited", "Questions"].map((label) => (
                  <th key={label} className="glass-sticky-th sticky top-0 z-20 border-b border-line px-3 py-3 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(view === "domain" ? groupByDomain(filtered) : grouped).map((item) => (
                <tr key={item.url} className="align-top">
                  <td className="border-b border-line px-3 py-3">{item.label}</td>
                  <td className="border-b border-line px-3 py-3">{item.host}</td>
                  <td className="border-b border-line px-3 py-3">{item.role}</td>
                  <td className="border-b border-line px-3 py-3 break-all">{view === "domain" ? item.host : <a className="text-link" href={cleanUrl(item.url)} target="_blank" rel="noreferrer">{cleanUrl(item.url)}</a>}</td>
                  <td className="border-b border-line px-3 py-3">{item.times}</td>
                  <td className="border-b border-line px-3 py-3">{typeof item.questions === "number" ? item.questions : item.questions.size}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="text-xs text-faint">
              <tr>
                {["Category", "Role", "URL", "Question", "Engine"].map((label) => (
                  <th key={label} className="glass-sticky-th sticky top-0 z-10 px-3 py-3 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, index) => (
                <tr key={`${item.url}-${index}`} className="border-t border-line align-top">
                  <td className="px-3 py-3">{sourceLabel(item.url)}</td>
                  <td className="px-3 py-3">{item.role ? roleWord(item.role) : "—"}</td>
                  <td className="px-3 py-3 break-all"><a className="text-link" href={item.url} target="_blank" rel="noreferrer">{item.url}</a></td>
                  <td className="px-3 py-3">{item.prompt}</td>
                  <td className="px-3 py-3">{item.engine}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

type SortKey = "name" | "when" | "unit" | "mention" | "cited" | "recommended" | "flagged";

function HistoryTable({
  runs,
  activeId,
  sample,
  onOpen,
  onRename,
  onExport,
  onExportAll,
  onDelete,
  onImport,
}: {
  runs: Analysis[];
  activeId: string;
  sample: boolean;
  onOpen: (id: string) => void;
  onRename: (run: Analysis, name: string) => void;
  onExport: (run: Analysis) => void;
  onExportAll: () => void;
  onDelete: (run: Analysis) => void;
  onImport?: () => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "when", dir: -1 });
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const metrics = useMemo(() => {
    const map = new Map<string, ReturnType<typeof summarize>>();
    for (const run of runs) map.set(run.id, summarize(run));
    return map;
  }, [runs]);
  const ordered = [...runs].sort((a, b) => compareRuns(a, b, metrics, sort));

  function toggle(key: SortKey) {
    setSort((current) => current.key === key ? { key, dir: current.dir === 1 ? -1 : 1 } : { key, dir: key === "name" || key === "unit" ? 1 : -1 });
  }

  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">{runs.length} saved run{runs.length === 1 ? "" : "s"}. Same names are separated by time, unit, and question count.</p>
        {!sample && onImport && <button type="button" className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={onImport}>Import JSON</button>}
        {!sample && <button type="button" className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={onExportAll}>Export all JSON</button>}
      </div>
      <div className="h-[65vh] overflow-auto rounded-2xl border border-line bg-card">
        <table className="w-full border-separate border-spacing-0 text-left text-xs">
          <thead className="text-xs text-faint">
            <tr>
              <SortHead label="Run name" k="name" sort={sort} onSort={toggle} />
              <SortHead label="When" k="when" sort={sort} onSort={toggle} />
              <SortHead label="Unit" k="unit" sort={sort} onSort={toggle} />
              <th className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-3 font-semibold">Engine(s)</th>
              <th className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-3 font-semibold">Questions</th>
              <th className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-3 font-semibold">Responses</th>
              <SortHead label="Mention %" k="mention" sort={sort} onSort={toggle} />
              <SortHead label="Cited %" k="cited" sort={sort} onSort={toggle} />
              <SortHead label="Recommended %" k="recommended" sort={sort} onSort={toggle} />
              <SortHead label="Flagged" k="flagged" sort={sort} onSort={toggle} />
              <th className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {ordered.map((item) => {
              const metric = metrics.get(item.id);
              return (
                <tr key={item.id} className={cn("border-t border-line align-top", item.id === activeId && "bg-pine-soft")}>
                  <td className="px-3 py-3">
                    {editId === item.id ? (
                      <input
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => { if (draft.trim()) onRename(item, draft.trim()); setEditId(null); }}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                        className="w-full border border-line bg-paper px-2 py-1"
                      />
                    ) : (
                      <span className="font-medium text-navy">{item.name || productById(item.productId).name}</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-muted">{stamp(item.createdAt)}</td>
                  <td className="px-3 py-3">{scopeOf(item.bu).label}</td>
                  <td className="px-3 py-3">{enginesOf(item)}</td>
                  <td className="px-3 py-3">{metric?.questions ?? 0}</td>
                  <td className="px-3 py-3">{metric?.responses ?? 0}</td>
                  <td className="px-3 py-3">{metric?.mention ?? 0}%</td>
                  <td className="px-3 py-3">{metric?.cited ?? 0}%</td>
                  <td className="px-3 py-3">{metric?.recommended ?? 0}%</td>
                  <td className="px-3 py-3">{metric?.flagged ?? 0}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="font-semibold text-link" onClick={() => onOpen(item.id)}>Open</button>
                      {!sample && <button type="button" className="font-semibold text-navy" onClick={() => { setDraft(item.name || ""); setEditId(item.id); }}>Rename</button>}
                      {!sample && <button type="button" className="font-semibold text-navy" onClick={() => onExport(item)}>JSON</button>}
                      {!sample && <button type="button" className="font-semibold text-danger" onClick={() => onDelete(item)}>Delete</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortHead({ label, k, sort, onSort }: { label: string; k: SortKey; sort: { key: SortKey; dir: 1 | -1 }; onSort: (key: SortKey) => void }) {
  return (
    <th className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-3 font-semibold">
      <button type="button" className="font-semibold" onClick={() => onSort(k)}>
        {label}{sort.key === k ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );
}

function summarize(run: Analysis) {
  try {
    const report = buildReport(run, scopeOf(run.bu).full);
    const n = report.n || 0;
    return {
      questions: n,
      responses: report.responses,
      mention: n ? Math.round((report.named / n) * 100) : 0,
      cited: n ? Math.round((report.cited / n) * 100) : 0,
      recommended: n ? Math.round((report.first / n) * 100) : 0,
      flagged: report.flagged,
    };
  } catch {
    const math = responseMath(run);
    return { questions: math.questions, responses: math.responses, mention: 0, cited: 0, recommended: 0, flagged: 0 };
  }
}

function compareRuns(a: Analysis, b: Analysis, metrics: Map<string, ReturnType<typeof summarize>>, sort: { key: SortKey; dir: 1 | -1 }) {
  const left = metrics.get(a.id);
  const right = metrics.get(b.id);
  const value = (run: Analysis, metric: ReturnType<typeof summarize> | undefined) => {
    if (sort.key === "name") return (run.name || "").toLowerCase();
    if (sort.key === "when") return run.createdAt || "";
    if (sort.key === "unit") return scopeOf(run.bu).label;
    if (sort.key === "mention") return metric?.mention ?? 0;
    if (sort.key === "cited") return metric?.cited ?? 0;
    if (sort.key === "recommended") return metric?.recommended ?? 0;
    return metric?.flagged ?? 0;
  };
  const av = value(a, left);
  const bv = value(b, right);
  if (av < bv) return -1 * sort.dir;
  if (av > bv) return 1 * sort.dir;
  return 0;
}

function safeAudits(run: Analysis) {
  try {
    return buildReport(run, scopeOf(run.bu).full).audits;
  } catch {
    return [];
  }
}

function enginesOf(run: Analysis) {
  const names = [...new Set((run.rows ?? []).map((row) => (row.engine || run.model || "ChatGPT").split("—")[0].trim()).filter(Boolean))];
  return names.join(" + ") || run.model || "ChatGPT";
}

function runOption(run: Analysis) {
  const math = responseMath(run);
  const name = run.name || productById(run.productId).name;
  return `${name} · ${stamp(run.createdAt)} · ${scopeOf(run.bu).label} · ${math.questions}q`;
}

function rowKey(row: AnswerRow) {
  return `${row.promptId}-${row.read ?? "primary"}-${row.pass ?? 1}-${row.turn ?? 1}-${row.engine ?? ""}`;
}

function statusWord(row: AnswerRow) {
  const gap = row.fan?.gap ? gapWord(row.fan.gap) : row.missing ? "Missing" : row.cited ? "Cited" : row.named ? "Named" : "—";
  const form = row.fan?.form === "inline" ? " · inline" : row.fan?.form === "unlinked" ? " · unlinked" : "";
  return `${gap}${form}${row.turn === 2 ? " · turn 2" : ""}`;
}

function citesOf(row: AnswerRow) {
  if (row.fan?.cites?.length) return row.fan.cites.map((cite) => ({ url: cite.url, role: cite.role }));
  return (row.sources ?? []).filter(Boolean).map((url) => ({ url, role: undefined as string | undefined }));
}

function groupByDomain(events: { url: string; role?: string; prompt: string; engine: string }[]) {
  const map = new Map<string, { url: string; host: string; label: string; role: string; times: number; questions: number; engines: Set<string>; seen: Set<string> }>();
  for (const event of events) {
    const host = hostOf(event.url);
    const current = map.get(host) ?? { url: host, host, label: sourceLabel(event.url), role: event.role ? roleWord(event.role) : "—", times: 0, questions: 0, engines: new Set<string>(), seen: new Set<string>() };
    current.times += 1;
    if (event.prompt && !current.seen.has(event.prompt)) {
      current.seen.add(event.prompt);
      current.questions += 1;
    }
    if (event.engine) current.engines.add(event.engine);
    map.set(host, current);
  }
  return [...map.values()].sort((a, b) => b.times - a.times);
}

function questionSet(run: Analysis) {
  return [...new Set((run.rows ?? []).map((row) => row.promptId).filter(Boolean))].sort().join("|");
}

function SameSetHistory({
  run,
  runs,
  sample,
  onOpen,
  onRename,
  onExport,
  onDelete,
  onBrowse,
  onRerun,
}: {
  run: Analysis;
  runs: Analysis[];
  sample: boolean;
  onOpen: (id: string) => void;
  onRename: (run: Analysis, name: string) => void;
  onExport: (run: Analysis) => void;
  onDelete: (run: Analysis) => void;
  onBrowse: () => void;
  onRerun: () => void;
}) {
  const sig = questionSet(run);
  const matches = runs.filter((item) => questionSet(item) === sig).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const n = new Set((run.rows ?? []).map((row) => row.promptId)).size;
  if (matches.length < 2) {
    return (
      <div className="mt-4 border border-line bg-card p-5">
        <p className="text-sm text-navy">First run of this exact question set ({n} questions). Re-run these same questions after publishing GEO updates to track movement over time.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {!sample && <button type="button" className="bg-cta px-3 py-2 text-sm font-semibold text-navy" onClick={onRerun}>Re-run these questions</button>}
          <button type="button" className="border border-line px-3 py-2 text-sm font-semibold" onClick={onBrowse}>Browse All Runs ({runs.length})</button>
        </div>
      </div>
    );
  }
  const previous = [...matches].reverse().find((item) => item.id !== run.id && item.createdAt <= run.createdAt) ?? matches.find((item) => item.id !== run.id);
  const now = summarize(run);
  const then = previous ? summarize(previous) : null;
  const currentAudits = safeAudits(run);
  const previousAudits = previous ? safeAudits(previous) : [];
  const previousById = new Map(previousAudits.map((item) => [item.promptId, item.status]));
  return (
    <div className="mt-4 space-y-4">
      {then && (
        <div className="grid gap-2 sm:grid-cols-4">
          <Delta label="Mention %" now={now.mention} then={then.mention} />
          <Delta label="Cited %" now={now.cited} then={then.cited} />
          <Delta label="Recommended %" now={now.recommended} then={then.recommended} />
          <Delta label="Flagged" now={now.flagged} then={then.flagged} downIsGood />
        </div>
      )}
      <div className="h-[40vh] overflow-auto rounded-2xl border border-line bg-card">
        <table className="w-full border-separate border-spacing-0 text-left text-sm">
          <thead>
            <tr>{["Question", "Previous", "Current", "Movement"].map((label) => <th key={label} className="sticky top-0 z-20 border-b border-line bg-paper px-3 py-2 font-semibold">{label}</th>)}</tr>
          </thead>
          <tbody>
            {currentAudits.map((item) => {
              const before = previousById.get(item.promptId);
              const movement = !before ? "New" : before === item.status ? "Unchanged" : severityRank(item.status) < severityRank(before) ? "Improved" : "Regressed";
              return (
                <tr key={item.promptId}>
                  <td className="border-b border-line px-3 py-2">{item.question}</td>
                  <td className="border-b border-line px-3 py-2">{before ?? "—"}</td>
                  <td className="border-b border-line px-3 py-2">{item.status}</td>
                  <td className="border-b border-line px-3 py-2">{movement}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 text-sm">
        {matches.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 border border-line bg-card px-3 py-2">
            <span>{item.name || "Glance"} · {stamp(item.createdAt)} · {scopeOf(item.bu).label}</span>
            <span className="flex gap-2">
              <button type="button" className="font-semibold text-link" onClick={() => onOpen(item.id)}>Open</button>
              {!sample && <button type="button" className="font-semibold" onClick={() => { const name = window.prompt("Rename run", item.name || ""); if (name) onRename(item, name); }}>Rename</button>}
              {!sample && <button type="button" className="font-semibold" onClick={() => onExport(item)}>JSON</button>}
              {!sample && <button type="button" className="font-semibold text-danger" onClick={() => onDelete(item)}>Delete</button>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Delta({ label, now, then, downIsGood = false }: { label: string; now: number; then: number; downIsGood?: boolean }) {
  const delta = now - then;
  const good = downIsGood ? delta < 0 : delta > 0;
  const bad = downIsGood ? delta > 0 : delta < 0;
  return (
    <div className="border border-line bg-card px-3 py-2">
      <p className="text-xs text-faint">{label}</p>
      <p className={cn("mt-1 text-sm font-semibold", good && "text-success", bad && "text-danger")}>{delta > 0 ? "↑" : delta < 0 ? "↓" : "·"} {delta > 0 ? "+" : ""}{delta}</p>
    </div>
  );
}

function severityRank(status: string) {
  const order = ["top", "co", "listed", "diff", "nolink", "regulatory", "dropped", "missed", "error"];
  const index = order.indexOf(status);
  return index === -1 ? 5 : index;
}

function groupCites(events: { url: string; role?: string; prompt: string; engine: string }[]) {
  const map = new Map<string, { url: string; host: string; label: string; role: string; times: number; questions: Set<string>; engines: Set<string> }>();
  for (const event of events) {
    if (!event.url) continue;
    const current = map.get(event.url) ?? { url: event.url, host: hostOf(event.url), label: sourceLabel(event.url), role: event.role ? roleWord(event.role) : "—", times: 0, questions: new Set<string>(), engines: new Set<string>() };
    current.times += 1;
    if (event.prompt) current.questions.add(event.prompt);
    if (event.engine) current.engines.add(event.engine);
    if (event.role) current.role = roleWord(event.role);
    map.set(event.url, current);
  }
  return [...map.values()].sort((a, b) => b.times - a.times);
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function yesNo(on: boolean | undefined) {
  return on ? "Yes" : "No";
}

function mark(on: boolean) {
  return <span className={on ? "font-semibold text-pine" : "text-faint"}>{on ? "Yes" : "—"}</span>;
}

function isRun(value: unknown): value is Analysis {
  if (!value || typeof value !== "object") return false;
  const row = value as Analysis;
  return typeof row.id === "string" && typeof row.createdAt === "string" && Array.isArray(row.rows);
}
