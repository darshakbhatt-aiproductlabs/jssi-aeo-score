import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { activeUnits, productById, scopeOf, type Bu } from "@/data/bus";
import { defaultRivals, peersInScope } from "@/data/peers";
import { promptsFor, type Intent, type PromptRow } from "@/data/prompts";
import { personaLabel, type Persona } from "@/data/market";
import { QuestionForm } from "@/components/question-form";
import { GuideButton } from "@/components/guide";
import { useFocus } from "@/components/shell";
import { engineStatus, unlockDesk } from "@/lib/desk.functions";
import { estimateUsd, engineLine, GLANCE_BATCH, money, modelById, openaiModels, planBadge, plans, secondModel, type EngineStatus, type PlanId } from "@/lib/engines";
import { seatFor } from "@/data/market";
import { runGlance } from "@/lib/run.functions";
import { fanFrom } from "@/lib/fan";
import type { Evaluation } from "@/lib/judge";
import { isOwned } from "@/lib/owned";
import { scoreAnswer } from "@/lib/score";
import { emptyFilters, useApp, type SavedSetup } from "@/lib/store";
import { cn, stamp } from "@/lib/utils";

export const Route = createFileRoute("/_app/runs")({
  component: RunsPage,
});

const intents: Intent[] = ["Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"];
const personas: { id: "all" | Persona; label: string }[] = [
  { id: "all", label: "All personas" },
  { id: "dom", label: "DOM" },
  { id: "owner", label: "Owner" },
  { id: "broker", label: "Broker" },
  { id: "technician", label: "Technician" },
  { id: "pilot", label: "Chief Pilot" },
];
const presets: { label: string; ids: string[] }[] = [
  { label: "Core Benchmark (12)", ids: ["h01", "h07", "h23", "h34", "p01", "p12", "m01", "m12", "c05", "c07", "k01", "k10"] },
  { label: "OEM Head-to-Head (15)", ids: ["h01", "h02", "h03", "h04", "h05", "h06", "h07", "h08", "h09", "h10", "h11", "h12", "h13", "h14", "h15"] },
  { label: "Parts & AOG (8)", ids: ["p11", "p12", "p13", "p14", "p15", "p16", "p25", "p27"] },
  { label: "Traxxall & AviatorMX (8)", ids: ["m01", "m02", "m03", "m08", "m12", "m13", "m15", "m24"] },
  { label: "Pre-Buy, Conklin & Finance (8)", ids: ["k01", "k02", "k10", "k16", "c01", "c07", "c09", "k18"] },
];

function RunsPage() {
  const { product, unit, bu, productId } = useFocus();
  const custom = useApp((s) => s.custom);
  const addRun = useApp((s) => s.addRun);
  const appendRunRows = useApp((s) => s.appendRunRows);
  const patchRun = useApp((s) => s.patchRun);
  const deskToken = useApp((s) => s.deskToken);
  const deskEmail = useApp((s) => s.deskEmail);
  const model = useApp((s) => s.model);
  const record = useApp((s) => s.record);
  const hydrated = useApp((s) => s.hydrated);
  const composer = useApp((s) => s.composer);
  const patchComposer = useApp((s) => s.patchComposer);
  const setups = useApp((s) => s.setups);
  const saveSetup = useApp((s) => s.saveSetup);
  const deleteSetup = useApp((s) => s.deleteSetup);
  const setProduct = useApp((s) => s.setProduct);
  const navigate = useNavigate();
  const scopeKey = `${productId}:${bu}`;
  const library = useMemo(
    () => [...custom.filter((c) => (bu === "all" ? c.bu !== "advisory" : c.bu === bu)), ...promptsFor(bu, product.id)],
    [custom, bu, product.id],
  );
  const rivals = useMemo(() => defaultRivals(bu, 6), [bu]);
  const peerChoices = useMemo(
    () => peersInScope(bu).slice().sort((a, b) => a.name.localeCompare(b.name)),
    [bu],
  );
  const [draftRival, setDraftRival] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedNote, setSavedNote] = useState("");
  const [keys, setKeys] = useState<EngineStatus | null>(null);
  const [panel, setPanel] = useState<"build" | "peers" | "saved">("build");
  const [addOpen, setAddOpen] = useState(false);
  const [inspect, setInspect] = useState<PromptRow | "run" | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);

  const filters = composer.filters;
  const picked = composer.scope === scopeKey ? composer.picked : [];
  const pickedRivals = composer.scope === scopeKey && composer.rivals.length ? composer.rivals : rivals.slice(0, 3).map((r) => r.name);
  const runName = composer.name;
  const plan = composer.plan;

  useEffect(() => {
    if (!hydrated || composer.scope === scopeKey) return;
    patchComposer({
      scope: scopeKey,
      picked: [],
      rivals: rivals.slice(0, 3).map((r) => r.name),
      filters: emptyFilters,
    });
  }, [hydrated, composer.scope, scopeKey, patchComposer, rivals]);

  useEffect(() => {
    let live = true;
    engineStatus().then((status) => {
      if (live) setKeys(status);
    });
    return () => {
      live = false;
    };
  }, []);

  const visible = useMemo(() => {
    const query = (filters.search ?? "").trim().toLowerCase();
    const persona = filters.persona ?? "all";
    return library.filter((row) => {
      if (filters.source === "pack" && row.id.startsWith("c-")) return false;
      if (filters.source === "custom" && !row.id.startsWith("c-")) return false;
      if (query && !`${row.text} ${row.id} ${row.intent} ${row.bu} ${row.persona}`.toLowerCase().includes(query)) return false;
      if (filters.intent !== "all" && row.intent !== filters.intent) return false;
      if (persona !== "all" && row.persona !== persona) return false;
      if (filters.voice === "clean" && row.asr) return false;
      if (filters.voice === "asr" && !row.asr) return false;
      if (filters.rivalFilter === "yes" && !row.text.includes("{RIVALS}")) return false;
      if (filters.rivalFilter === "no" && row.text.includes("{RIVALS}")) return false;
      if (bu === "all" && filters.unitFilter !== "all" && row.bu !== filters.unitFilter) return false;
      if (filters.weight !== "any" && String(row.weight) !== filters.weight) return false;
      return true;
    });
  }, [library, filters, bu]);

  const selected = picked.map((id) => library.find((row) => row.id === id)).filter((row): row is PromptRow => Boolean(row));
  const modelA = modelById(composer.modelA || model).id;
  const modelB = modelById(composer.modelB && composer.modelB !== modelA ? composer.modelB : secondModel(modelA)).id;
  const passes = composer.repeat ? 3 : 1;
  const followCount = composer.follow ? selected.filter((row) => ["Compare", "Transfer", "Trust"].includes(row.intent)).length : 0;
  const secondOn = Boolean(composer.second && plan === "glance");
  const calls = selected.length * passes * (secondOn ? 2 : 1) + followCount;
  const cost = estimateUsd(selected.length * passes + followCount, modelA) + (secondOn ? estimateUsd(selected.length * passes, modelB) : 0);
  const glanceReady = Boolean(keys?.openai && deskToken);
  const filtersDirty = Boolean(
    (filters.search ?? "") ||
      (filters.persona ?? "all") !== "all" ||
      filters.intent !== "all" ||
      filters.voice !== "all" ||
      filters.weight !== "any" ||
      filters.unitFilter !== "all" ||
      filters.source !== "all" ||
      filters.rivalFilter !== "any",
  );

  const fill = (text: string, names = pickedRivals) =>
    text.replace("{RIVALS}", names.map((r) => r.trim()).filter(Boolean).slice(0, 3).join(" vs ") || "the usual OEM programs");

  function patchFilters(partial: Partial<typeof filters>) {
    patchComposer({ filters: { ...filters, ...partial }, scope: scopeKey });
  }

  function setPicked(next: string[]) {
    patchComposer({ picked: next, scope: scopeKey, rivals: pickedRivals });
  }

  function toggle(id: string) {
    setPicked(picked.includes(id) ? picked.filter((item) => item !== id) : [...picked, id]);
  }

  function applyPreset(ids: string[]) {
    const have = new Set(library.map((row) => row.id));
    setPicked(ids.filter((id) => have.has(id)));
    patchFilters({ ...emptyFilters });
    setPanel("build");
  }

  function questionsFor(setup: SavedSetup) {
    const pack = [...custom, ...promptsFor(setup.bu, setup.productId)];
    return setup.promptIds.map((id) => pack.find((row) => row.id === id)).filter((row): row is PromptRow => Boolean(row));
  }

  async function execute(
    name: string,
    rows: PromptRow[],
    rivalNames: string[],
    mode: PlanId,
    scope: { bu: typeof bu; productId: string } = { bu, productId },
    models: { primary?: string; second?: string | null } = {},
  ) {
    setError("");
    if (!deskToken) {
      setError("Unlock the desk in Settings. Your questions stay selected.");
      return;
    }
    if (mode !== "glance") {
      setError(`Only Glance calls a model today. ${keys ? engineLine(keys) : "Pulse needs OpenAI and Gemini. Dossier adds Perplexity and Claude."}`);
      return;
    }
    const batch = rows;
    if (!batch.length) {
      setError("Select at least one question.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Name this run before you start it.");
      return;
    }
    const primary = modelById(models.primary || modelA).id;
    const also = models.second === null ? false : models.second ? true : composer.second === true;
    const other = modelById(models.second || modelB).id;
    if (also && other === primary) {
      setError("Model 2 has to be a different model from model 1.");
      return;
    }
    const focus = productById(scope.productId);
    const focusUnit = scopeOf(scope.bu);
    const id = `run-${Date.now()}`;
    const rivals = rivalNames.map((r) => r.trim()).filter(Boolean);
    setBusy(true);
    addRun({
      id,
      createdAt: new Date().toISOString(),
      mode: "glance",
      bu: scope.bu,
      productId: scope.productId,
      rivals,
      live: true,
      name: name.trim(),
      model: primary,
      note: deskEmail ?? undefined,
      expected: batch.length * (composer.repeat ? 3 : 1) * (also ? 2 : 1) + (composer.follow ? batch.filter((row) => ["Compare", "Transfer", "Trust"].includes(row.intent)).length : 0),
      status: "running",
      rows: [],
    });
    if (deskEmail) record(deskEmail, "run", `Started “${name.trim()}” on ${primary}${also ? ` and ${other}` : ""}, ${batch.length} questions`);
    navigate({ to: "/results" });
    const scoredRow = (
      row: PromptRow,
      pack: { answer: string; queries?: string[]; read?: string[]; cites?: { url: string; title: string; start?: number; end?: number; role?: "jssi-claim" | "rival-claim" | "background" }[]; pass?: number; turn?: 1 | 2; evaluation?: Evaluation },
      read: "primary" | "second",
    ) => {
      const seat = row.moment && row.persona ? { moment: row.moment, persona: row.persona } : seatFor(row.id, row.bu, row.intent, row.product);
      const scored = scoreAnswer(pack.answer);
      const citedUrls = (pack.cites ?? []).map((item) => item.url);
      const sources = Array.from(new Set([...scored.sources, ...citedUrls]));
      const cited = sources.some((url) => isOwned(url));
      const named = pack.evaluation ? pack.evaluation.jssiMentioned : scored.named;
      const firstPick = pack.evaluation
        ? pack.evaluation.polarity === "recommended" || (pack.evaluation.polarity === "shared_win" && pack.evaluation.recommendationRank === 1)
        : scored.firstPick;
      return {
        promptId: row.id,
        text: fill(row.text, rivalNames),
        intent: row.intent,
        weight: row.weight,
        asr: row.asr,
        moment: seat.moment,
        persona: seat.persona,
        read,
        pass: pack.pass ?? 1,
        turn: pack.turn ?? 1,
        judge: pack.evaluation,
        engine: read === "second" ? modelById(other).label : modelById(primary).label,
        answer: pack.answer,
        live: true,
        ...scored,
        named,
        firstPick,
        sources,
        cited,
        missing: !named && !cited,
        fan: fanFrom({ named, cited, queries: pack.queries, read: pack.read, cites: pack.cites }),
      };
    };
    const batchSize = composer.repeat || composer.follow ? 1 : GLANCE_BATCH;
    const ask = (slice: PromptRow[], modelId: string, follow: boolean) => runGlance({
      data: {
        prompts: slice.map((row) => ({ id: row.id, text: fill(row.text, rivalNames), persona: row.persona, intent: row.intent })),
        token: deskToken,
        model: modelId,
        passes: composer.repeat ? 3 : 1,
        follow,
      },
    });
    try {
      for (let i = 0; i < batch.length; i += batchSize) {
        const slice = batch.slice(i, i + batchSize);
        const res = await ask(slice, primary, composer.follow === true);
        if (!res.ok) {
          patchRun(id, { status: "error", error: res.error });
          return;
        }
        appendRunRows(id, slice.flatMap((row) => {
          const packs = res.answers.filter((item) => item.id === row.id);
          return (packs.length ? packs : [{ answer: "" }]).map((pack) => scoredRow(row, pack, "primary"));
        }));
        patchRun(id, { model: res.model });
      }
      if (also) {
        for (let i = 0; i < batch.length; i += batchSize) {
          const slice = batch.slice(i, i + batchSize);
          const res = await ask(slice, other, false);
          if (!res.ok) {
            patchRun(id, { status: "error", error: res.error });
            return;
          }
          appendRunRows(id, slice.flatMap((row) => {
            const packs = res.answers.filter((item) => item.id === row.id && item.turn !== 2);
            return (packs.length ? packs : [{ answer: "" }]).map((pack) => scoredRow(row, pack, "second"));
          }));
        }
      }
      patchRun(id, { status: "done", error: undefined });
    } catch (err) {
      patchRun(id, { status: "error", error: err instanceof Error ? err.message : "The run failed." });
    } finally {
      setBusy(false);
    }
  }

  function saveCurrent() {
    setError("");
    setSavedNote("");
    if (runName.trim().length < 2) {
      setError("Name this run before you save it.");
      return;
    }
    if (!selected.length) {
      setError("Select at least one question to save.");
      return;
    }
    saveSetup({
      id: `setup-${Date.now()}`,
      name: runName.trim(),
      createdAt: new Date().toISOString(),
      bu,
      productId,
      promptIds: selected.map((row) => row.id),
      rivals: pickedRivals,
      plan,
      second: composer.second === true,
      modelA,
      modelB,
    });
    if (deskEmail) record(deskEmail, "run", `Saved “${runName.trim()}” for later`);
    setSavedNote("Saved. Open it any time from Saved runs. Nothing was sent.");
    setPanel("saved");
  }

  function openSetup(setup: SavedSetup) {
    setProduct(setup.productId, setup.bu);
    patchComposer({
      scope: `${setup.productId}:${setup.bu}`,
      picked: setup.promptIds,
      rivals: setup.rivals,
      name: setup.name,
      plan: setup.plan,
      second: setup.second === true,
      modelA: setup.modelA ?? "",
      modelB: setup.modelB ?? "",
      filters: emptyFilters,
    });
    setSavedNote(`Opened “${setup.name}”. Run it now, or leave it for later.`);
    setError("");
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-muted">RUNS · {unit.full.toUpperCase()}</p>
          <h1 className="mt-1 flex items-center gap-2 font-serif text-3xl font-medium tracking-tight">
            Runs
            <GuideButton topic="runs" label="About a run" />
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {plans.map((item) => {
            const state = planBadge(item.id, keys);
            const ready = state === "Live";
            return (
              <button
                key={item.id}
                onClick={() => patchComposer({ plan: item.id })}
                className={cn("border px-3 py-1.5 text-sm font-semibold", plan === item.id ? "border-navy bg-pine text-pine-ink" : "border-line bg-card text-navy")}
              >
                {item.title}
                <span className={cn("ml-2 text-xs font-semibold", plan === item.id ? "text-pine-ink" : ready ? "text-success" : "text-muted")}>{state}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(["build", "peers", "saved"] as const).map((id) => (
          <button
            key={id}
            onClick={() => setPanel(id)}
            className={cn("glass-pill px-3 py-2 text-sm font-semibold", panel === id ? "glass-pill-on" : "text-navy")}
          >
            {id === "build" ? "Build Run" : id === "peers" ? "Peer slot" : "Saved Setups"}
          </button>
        ))}
        <button className="glass-pill ml-auto px-3 py-1.5 text-sm font-semibold text-navy" onClick={() => setAddOpen(true)}>
          + Add custom question
        </button>
      </div>
      {panel === "peers" && <p className="mt-2 text-xs text-muted">Peer slot · {pickedRivals.filter(Boolean).slice(0, 3).join(" · ") || "None yet"}</p>}

      {panel === "build" && (
        <>
          <div className="mt-3 space-y-2 border border-line bg-card p-3">
            <input
              value={filters.search ?? ""}
              onChange={(e) => patchFilters({ search: e.target.value })}
              placeholder="Search aircraft, engine, competitor, or wording"
              className="w-full border border-line bg-paper px-3 py-2 text-sm"
            />
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <Mini label="Unit" value={bu === "all" ? filters.unitFilter : bu} disabled={bu !== "all"} onChange={(value) => patchFilters({ unitFilter: value as Bu | "all" })} options={[["all", "All units"], ...activeUnits.map((item) => [item.id, item.label] as [string, string])]} />
              <Mini label="Intent" value={filters.intent} onChange={(value) => patchFilters({ intent: value as Intent | "all" })} options={[["all", "All intents"], ...intents.map((item) => [item, item] as [string, string])]} />
              <Mini label="Persona" value={filters.persona ?? "all"} onChange={(value) => patchFilters({ persona: value as typeof filters.persona })} options={personas.map((item) => [item.id, item.label])} />
              <Mini label="Wording" value={filters.voice} onChange={(value) => patchFilters({ voice: value as typeof filters.voice })} options={[["all", "All"], ["clean", "Clean"], ["asr", "ASR Spoken"]]} />
              <Mini label="Weight" value={filters.weight} onChange={(value) => patchFilters({ weight: value })} options={[["any", "Any"], ["4", "4×"], ["3", "3×"], ["2", "2×"], ["1", "1×"]]} />
            </div>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button key={preset.label} className="border border-line bg-paper px-2 py-1 text-xs font-semibold text-navy" onClick={() => applyPreset(preset.ids)}>
                  {preset.label}
                </button>
              ))}
            </div>
            {filtersDirty && (
              <div className="flex flex-wrap items-center gap-2">
                {(filters.search ?? "") && <Pill label={filters.search} onClear={() => patchFilters({ search: "" })} />}
                {filters.intent !== "all" && <Pill label={filters.intent} onClear={() => patchFilters({ intent: "all" })} />}
                {(filters.persona ?? "all") !== "all" && <Pill label={personas.find((item) => item.id === filters.persona)?.label ?? filters.persona} onClear={() => patchFilters({ persona: "all" })} />}
                {filters.voice !== "all" && <Pill label={filters.voice === "asr" ? "ASR Spoken" : "Clean"} onClear={() => patchFilters({ voice: "all" })} />}
                {filters.weight !== "any" && <Pill label={`${filters.weight}×`} onClear={() => patchFilters({ weight: "any" })} />}
                {filters.unitFilter !== "all" && <Pill label={filters.unitFilter.toUpperCase()} onClear={() => patchFilters({ unitFilter: "all" })} />}
                <button className="text-xs font-semibold text-link" onClick={() => patchFilters({ ...emptyFilters })}>Clear filters</button>
              </div>
            )}
          </div>

          <div className="mt-3 grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,1fr)_17.5rem]">
            <section className="min-w-0 border border-line bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2 text-sm">
                <span className="font-semibold text-navy">Showing {visible.length} of {library.length} · {picked.length} selected</span>
                <span className="flex gap-3">
                  <button className="font-semibold text-link" onClick={() => setPicked(Array.from(new Set([...picked, ...visible.map((row) => row.id)])))}>Select all filtered</button>
                  <button className="font-semibold text-link" onClick={() => setPicked([])}>Clear selected</button>
                </span>
              </div>
              <ul className="max-h-[28rem] overflow-auto">
                {visible.map((row) => {
                  const on = picked.includes(row.id);
                  return (
                    <li key={row.id} className="border-b border-line last:border-0">
                      <label className="flex cursor-pointer gap-3 px-3 py-2 hover:bg-rail">
                        <input type="checkbox" checked={on} onChange={() => toggle(row.id)} className="mt-1" />
                        <span className="min-w-0">
                          <span className="text-xs text-faint">
                            {row.intent} · {row.bu.toUpperCase()} · {personaLabel(row.persona)} · {row.weight}×
                            {row.asr && <span className="ml-2 bg-chip px-1.5 py-0.5 text-brass">ASR</span>}
                            {row.text.includes("{RIVALS}") && <span className="tone-sky ml-2 px-1.5 py-0.5 text-[11px] font-semibold">Peer slot</span>}
                          </span>
                          <span className="mt-0.5 block text-sm">{fill(row.text)}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
                {visible.length === 0 && <li className="px-4 py-6 text-sm text-muted">Nothing matches. Clear a filter or search a shorter word.</li>}
              </ul>
            </section>
            <RunBuilder
              selected={selected}
              fill={fill}
              secondOn={secondOn}
              passes={passes}
              followCount={followCount}
              calls={calls}
              cost={cost}
              runName={runName}
              modelA={modelA}
              modelB={modelB}
              composer={composer}
              patchComposer={patchComposer}
              keys={keys}
              error={error}
              savedNote={savedNote}
              busy={busy}
              glanceReady={glanceReady}
              deskToken={deskToken}
              deskEmail={deskEmail}
              plan={plan}
              onSave={saveCurrent}
              onRun={() => void execute(runName, selected, pickedRivals, plan)}
              onInspect={setInspect}
              onRemove={toggle}
            />
          </div>
        </>
      )}

      {panel === "peers" && (
        <section className="mt-3 border border-line bg-card p-4">
          <h2 className="font-serif text-2xl">Peers in the slot</h2>
          <p className="mt-1 text-sm text-muted">The first three names fill the peer slot in a question. Pick from this unit, or type a name that is not on the list.</p>
          <ul className="mt-3 space-y-2">
            {pickedRivals.map((name, i) => (
              <li key={`${name}-${i}`} className="flex gap-2">
                <input value={name} onChange={(e) => patchComposer({ rivals: pickedRivals.map((item, idx) => (idx === i ? e.target.value : item)), scope: scopeKey })} className="flex-1 border border-line bg-paper px-3 py-2 text-sm" />
                <button className="border border-line px-3 text-sm" onClick={() => patchComposer({ rivals: pickedRivals.filter((_, idx) => idx !== i), scope: scopeKey })}>Remove</button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <select value={peerChoices.some((peer) => peer.name === draftRival) ? draftRival : ""} onChange={(e) => setDraftRival(e.target.value)} className="min-w-0 flex-1 border border-line bg-paper px-3 py-2 text-sm">
              <option value="">Choose a peer</option>
              {peerChoices.filter((peer) => !pickedRivals.includes(peer.name)).map((peer) => (
                <option key={peer.id} value={peer.name}>{peer.name}</option>
              ))}
            </select>
            <button
              className="bg-cta px-3 py-2 text-sm font-semibold text-navy"
              onClick={() => {
                const name = draftRival.trim();
                if (!name || pickedRivals.includes(name)) return;
                patchComposer({ rivals: [...pickedRivals, name], scope: scopeKey });
                setDraftRival("");
              }}
            >
              Add
            </button>
          </div>
          <form
            className="mt-2 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = draftRival.trim();
              if (!name || pickedRivals.includes(name)) return;
              patchComposer({ rivals: [...pickedRivals, name], scope: scopeKey });
              setDraftRival("");
            }}
          >
            <input value={peerChoices.some((peer) => peer.name === draftRival) ? "" : draftRival} onChange={(e) => setDraftRival(e.target.value)} placeholder="Name not on the list" className="flex-1 border border-line bg-paper px-3 py-2 text-sm" />
            <button className="border border-navy px-3 py-2 text-sm font-semibold text-navy">Add typed name</button>
          </form>
        </section>
      )}

      {panel === "saved" && (
        <section className="mt-3 border border-line bg-card p-4">
          <h2 className="font-serif text-2xl">Saved setups</h2>
          {setups.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Save the current selection from Build Run. Saving does not call a model.</p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {setups.map((setup) => (
                <li key={setup.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-semibold text-navy">{setup.name}</p>
                    <p className="text-xs text-muted">{qty(setup.promptIds.length, "question")} · {setup.bu === "all" ? "All" : setup.bu.toUpperCase()} · {stamp(setup.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    <button className="border border-line px-3 py-1.5 text-sm font-semibold" onClick={() => { openSetup(setup); setPanel("build"); }}>Open</button>
                    <button
                      className="bg-cta px-3 py-1.5 text-sm font-semibold text-navy disabled:opacity-50"
                      disabled={busy}
                      onClick={() => {
                        openSetup(setup);
                        void execute(setup.name, questionsFor(setup), setup.rivals, setup.plan, { bu: setup.bu, productId: setup.productId }, {
                          primary: setup.modelA,
                          second: setup.second ? setup.modelB : null,
                        });
                      }}
                    >
                      Run now
                    </button>
                    {dropId === setup.id ? (
                      <>
                        <button className="border border-danger px-3 py-1.5 text-sm font-semibold text-danger" onClick={() => { deleteSetup(setup.id); setDropId(null); }}>Confirm delete</button>
                        <button className="border border-line px-3 py-1.5 text-sm" onClick={() => setDropId(null)}>Cancel</button>
                      </>
                    ) : (
                      <button className="text-sm text-danger" onClick={() => setDropId(setup.id)}>Delete</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4" onClick={() => setAddOpen(false)}>
          <div className="mt-8 max-h-[80vh] w-full max-w-xl overflow-auto border border-line bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-2xl">Add a custom question</h2>
              <button className="text-sm font-semibold text-link" onClick={() => setAddOpen(false)}>Close</button>
            </div>
            <QuestionForm
              bu={bu}
              onAdded={(row) => {
                setPicked([row.id, ...picked]);
                setAddOpen(false);
                setPanel("build");
              }}
            />
          </div>
        </div>
      )}

      {inspect && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-4" onClick={() => setInspect(null)}>
          <div className="mt-10 max-h-[80vh] w-full max-w-2xl overflow-auto border border-line bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-serif text-2xl">{inspect === "run" ? runName || "This run" : inspect.intent}</h2>
              <button className="text-sm font-semibold text-link" onClick={() => setInspect(null)}>Close</button>
            </div>
            {inspect === "run" ? (
              <ul className="mt-4 space-y-4">
                {selected.map((row) => (
                  <li key={row.id} className="border-t border-line pt-3">
                    <QuestionFacts row={row} filled={fill(row.text)} />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4">
                <QuestionFacts row={inspect} filled={fill(inspect.text)} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


function QuestionFacts({ row, filled }: { row: PromptRow; filled: string }) {
  return (
    <div className="text-sm">
      <p className="leading-relaxed text-navy">{filled}</p>
      <p className="mt-2 text-muted">
        {row.intent} · {row.bu.toUpperCase()} · {row.weight}× · {row.asr ? "Spoken typo" : "Clean wording"}
      </p>
      {row.text.includes("{RIVALS}") && <p className="mt-1 text-muted">Uses the peer slot. The first three names fill that slot.</p>}
    </div>
  );
}

function RunBuilder({
  selected,
  fill,
  secondOn,
  passes,
  followCount,
  calls,
  cost,
  runName,
  modelA,
  modelB,
  composer,
  patchComposer,
  keys,
  error,
  savedNote,
  busy,
  glanceReady,
  deskToken,
  deskEmail,
  plan,
  onSave,
  onRun,
  onInspect,
  onRemove,
}: {
  selected: PromptRow[];
  fill: (text: string) => string;
  secondOn: boolean;
  passes: number;
  followCount: number;
  calls: number;
  cost: number;
  runName: string;
  modelA: string;
  modelB: string;
  composer: { second?: boolean; repeat?: boolean; follow?: boolean; name: string };
  patchComposer: (partial: { name?: string; modelA?: string; modelB?: string; second?: boolean; repeat?: boolean; follow?: boolean }) => void;
  keys: EngineStatus | null;
  error: string;
  savedNote: string;
  busy: boolean;
  glanceReady: boolean;
  deskToken: string | null;
  deskEmail: string | null;
  plan: PlanId;
  onSave: () => void;
  onRun: () => void;
  onInspect: (row: PromptRow | "run") => void;
  onRemove: (id: string) => void;
}) {
  const models = secondOn ? 2 : 1;
  const [unlockOpen, setUnlockOpen] = useState(false);
  return (
    <aside className="min-w-0 border border-line bg-card p-3 md:sticky md:top-3 md:max-h-[calc(100vh-1.5rem)] md:overflow-auto">
      <h2 className="flex items-center gap-2 font-serif text-xl">
        In this run
        <GuideButton topic="in-run" label="What this panel counts" />
      </h2>
      <p className="mt-2 border border-line bg-chip px-2 py-1.5 text-xs font-semibold leading-relaxed text-navy">
        {qty(selected.length, "question")} × {qty(models, "model")} × {qty(passes, "pass", "passes")} (+ {qty(followCount, "follow-up")}) = {qty(calls, "API call")} (~{money(cost)})
      </p>
      <ul className="mt-3 max-h-36 space-y-2 overflow-auto">
        {selected.map((row) => (
          <li key={row.id} className="border-b border-line pb-2">
            <p className="truncate text-sm text-navy">{fill(row.text)}</p>
            <div className="mt-1 flex items-center justify-between text-xs">
              <span className="text-muted">{row.intent}</span>
              <span className="flex gap-3">
                <button className="text-link" onClick={() => onInspect(row)}>view</button>
                <button className="text-link" onClick={() => onRemove(row.id)}>remove</button>
              </span>
            </div>
          </li>
        ))}
        {selected.length === 0 && <li className="text-sm text-muted">Nothing selected yet.</li>}
      </ul>
      {selected.length > 0 && (
        <button className="mt-2 text-sm font-semibold text-link" onClick={() => onInspect("run")}>View full run</button>
      )}
      <label className="mt-3 block text-sm font-semibold text-navy">
        Run name
        <input value={runName} onChange={(e) => patchComposer({ name: e.target.value })} placeholder="Challenger 650 vs OnPoint" className="mt-1 w-full border border-line bg-paper px-3 py-2 font-normal" />
      </label>
      <label className="mt-3 block text-sm font-semibold text-navy">
        Model 1
        <select value={modelA} onChange={(e) => patchComposer({ modelA: e.target.value, modelB: e.target.value === modelB ? secondModel(e.target.value) : modelB })} className="mt-1 w-full border border-line bg-paper px-3 py-2 font-normal">
          {openaiModels.map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
      </label>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={composer.second === true} onChange={(e) => patchComposer({ second: e.target.checked, modelB })} />
        <span>Model 2 <span className="bg-chip px-1.5 py-0.5 text-xs font-semibold">×2 calls</span>{keys && !keys.gemini ? " Pulse still needs a Gemini key." : ""}</span>
      </label>
      {composer.second && (
        <select className="mt-2 w-full border border-line bg-card px-3 py-2 text-sm" value={modelB} onChange={(e) => patchComposer({ modelB: e.target.value })}>
          {openaiModels.filter((item) => item.id !== modelA).map((item) => (
            <option key={item.id} value={item.id}>{item.label}</option>
          ))}
        </select>
      )}
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={composer.repeat === true} onChange={(e) => patchComposer({ repeat: e.target.checked })} />
        <span>Stability check, 3× <span className="bg-chip px-1.5 py-0.5 text-xs font-semibold">×3 calls</span></span>
      </label>
      <label className="mt-3 flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={composer.follow === true} onChange={(e) => patchComposer({ follow: e.target.checked })} />
        <span>Follow-up turn <span className="bg-chip px-1.5 py-0.5 text-xs font-semibold">+1 per Compare/Transfer/Trust</span></span>
      </label>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      {savedNote && <p className="mt-3 text-sm text-navy">{savedNote}</p>}
      <button onClick={onSave} className="mt-3 w-full border border-navy px-4 py-2.5 text-sm font-semibold text-navy">Save run</button>
      {deskToken ? (
        <button onClick={onRun} disabled={busy || !glanceReady || plan !== "glance"} className="mt-2 w-full bg-cta px-4 py-2.5 text-sm font-semibold text-navy disabled:opacity-50">
          {busy ? "Running Glance…" : `Run now · ${money(cost)}`}
        </button>
      ) : (
        <button type="button" onClick={() => setUnlockOpen(true)} className="mt-2 w-full bg-cta px-4 py-2.5 text-sm font-semibold text-navy">Unlock to run</button>
      )}
      {unlockOpen && <UnlockModal onClose={() => setUnlockOpen(false)} />}
      <p className="mt-2 text-xs text-muted">{deskEmail ? `Desk open for ${deskEmail}` : "You can save without unlocking. A live run needs the desk."}</p>
    </aside>
  );
}

function qty(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function UnlockModal({ onClose }: { onClose: () => void }) {
  const setDesk = useApp((s) => s.setDesk);
  const record = useApp((s) => s.record);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4 backdrop-blur-sm" onClick={onClose}>
      <form
        className="glass-panel relative w-full max-w-md p-5"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            const res = await unlockDesk({ data: { email, password } });
            if (!res.ok) {
              setError(res.error);
              return;
            }
            setDesk(res.email, res.token);
            record(res.email, "unlock", "Unlocked the desk");
            onClose();
          } catch (err) {
            setError(err instanceof Error ? err.message : "Could not unlock.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <button type="button" className="glass-orb absolute top-3 right-3 size-8 text-sm" onClick={onClose} aria-label="Close">×</button>
        <h2 className="pr-10 font-serif text-2xl">Unlock the desk</h2>
        <p className="mt-2 text-sm text-muted">A live Glance needs the desk. The questions you already picked stay on this page.</p>
        <label className="mt-4 block text-sm">
          Email
          <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required autoComplete="username" className="mt-1 w-full border border-line px-3 py-2" />
        </label>
        <label className="mt-3 block text-sm">
          Password
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required autoComplete="current-password" className="mt-1 w-full border border-line px-3 py-2" />
        </label>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        <button disabled={busy} className="mt-4 bg-cta px-4 py-2 text-sm font-semibold text-navy disabled:opacity-60">
          {busy ? "Checking…" : "Unlock live Glance"}
        </button>
      </form>
    </div>
  );
}

function Pill({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button className="border border-line bg-chip px-2 py-1 text-xs font-semibold text-navy" onClick={onClear}>
      {label} ×
    </button>
  );
}

function Mini({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="block text-xs font-semibold text-faint">
      {label}
      <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full border border-line bg-paper px-2 py-1.5 text-sm font-normal text-navy disabled:text-muted">
        {options.map(([id, name]) => (
          <option key={id} value={id}>{name}</option>
        ))}
      </select>
    </label>
  );
}
