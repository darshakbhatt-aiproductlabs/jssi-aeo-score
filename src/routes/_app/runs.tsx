import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { activeUnits, productById, scopeOf, type Bu } from "@/data/bus";
import { promptGroups } from "@/data/groups";
import { defaultRivals, peersInScope } from "@/data/peers";
import { promptsFor, type Intent, type PromptRow } from "@/data/prompts";
import { QuestionForm } from "@/components/question-form";
import { GuideButton } from "@/components/guide";
import { useFocus } from "@/components/shell";
import { engineStatus } from "@/lib/desk.functions";
import { engines, estimateUsd, engineLine, GLANCE_BATCH, money, modelById, openaiModels, planBadge, plans, secondModel, type EngineStatus, type PlanId } from "@/lib/engines";
import { seatFor } from "@/data/market";
import { runGlance } from "@/lib/run.functions";
import { fanFrom } from "@/lib/fan";
import type { Evaluation } from "@/lib/judge";
import { isOwned } from "@/lib/owned";
import { scoreAnswer } from "@/lib/score";
import { emptyFilters, useApp, type GuideTopic, type SavedSetup } from "@/lib/store";
import { cn, stamp } from "@/lib/utils";

export const Route = createFileRoute("/_app/runs")({
  component: RunsPage,
});

const intents: Intent[] = ["Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"];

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
  const [openFold, setOpenFold] = useState<"groups" | "filters" | "rivals" | "add" | "saved" | null>(null);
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

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of promptGroups) counts[item.id] = library.filter(item.match).length;
    return counts;
  }, [library]);

  const visible = useMemo(() => {
    const chosen = promptGroups.find((g) => g.id === filters.group);
    return library.filter((row) => {
      if (filters.source === "pack" && row.id.startsWith("c-")) return false;
      if (filters.source === "custom" && !row.id.startsWith("c-")) return false;
      if (chosen && !chosen.match(row)) return false;
      if (filters.intent !== "all" && row.intent !== filters.intent) return false;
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
  const chosenModel = modelById(modelA);
  const glanceReady = Boolean(keys?.openai && deskToken);
  const activeGroup = promptGroups.find((item) => item.id === filters.group);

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
    setOpenFold("saved");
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
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">RUNS · {unit.full.toUpperCase()}</p>
      <h1 className="mt-2 flex items-center gap-2 font-serif text-4xl font-medium tracking-tight">
        Runs
        <GuideButton topic="runs" label="About a run" />
      </h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">
        Your selection stays when you leave this page. Save a run to keep it, or start Glance now. A schedule can come later.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {plans.map((item) => {
          const state = planBadge(item.id, keys);
          const ready = state === "Live";
          return (
            <button
              key={item.id}
              onClick={() => patchComposer({ plan: item.id })}
              className={cn("min-w-0 border bg-card p-4 text-left", plan === item.id ? "border-navy" : "border-line")}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-2xl">{item.title}</h2>
                <span className={cn("shrink-0 whitespace-nowrap px-2 py-0.5 text-xs font-semibold", ready ? "bg-pine text-pine-ink" : "bg-chip text-muted")}>
                  {state}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted">{engines.filter((e) => item.engines.includes(e.id)).map((e) => e.name).join(" · ")}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid min-w-0 gap-2">
        <Fold
          title="Groups"
          topic="groups"
          summary={activeGroup ? `${activeGroup.label} · ${groupCounts[activeGroup.id] ?? 0}` : `All groups · ${library.length}`}
          open={openFold === "groups"}
          onToggle={() => setOpenFold((cur) => (cur === "groups" ? null : "groups"))}
        >
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => patchFilters({ group: "all" })}
              className={cn("border px-3 py-2 text-sm", filters.group === "all" ? "border-navy bg-pine text-pine-ink" : "border-line bg-card")}
            >
              All
            </button>
            {promptGroups.map((item) => (
              <button
                key={item.id}
                onClick={() => patchFilters({ group: filters.group === item.id ? "all" : item.id })}
                className={cn("border px-3 py-2 text-left text-sm", filters.group === item.id ? "border-navy bg-pine text-pine-ink" : "border-line bg-card")}
              >
                <span className="font-semibold">{item.label}</span>
                <span className="ml-2">{groupCounts[item.id] ?? 0}</span>
              </button>
            ))}
          </div>
        </Fold>

        <Fold
          title="Filters"
          topic="filters"
          summary={filterSummary(filters)}
          open={openFold === "filters"}
          onToggle={() => setOpenFold((cur) => (cur === "filters" ? null : "filters"))}
        >
          <div className="grid gap-2 md:grid-cols-3">
            <Select label="Source" value={filters.source} onChange={(value) => patchFilters({ source: value as typeof filters.source })} options={[["all", "Pack + custom"], ["pack", "Pack only"], ["custom", "Custom only"]]} />
            <Select label="Intent" value={filters.intent} onChange={(value) => patchFilters({ intent: value as typeof filters.intent })} options={[["all", "All intents"], ...intents.map((item) => [item, item] as [string, string])]} />
            <Select label="Voice" value={filters.voice} onChange={(value) => patchFilters({ voice: value as typeof filters.voice })} options={[["all", "Clean and ASR"], ["clean", "Clean only"], ["asr", "ASR only"]]} />
            <Select label="Peers" value={filters.rivalFilter} onChange={(value) => patchFilters({ rivalFilter: value as typeof filters.rivalFilter })} options={[["any", "Peers: any"], ["yes", "Uses a peer slot"], ["no", "No peer slot"]]} />
            <Select label="Unit" value={bu === "all" ? filters.unitFilter : bu} onChange={(value) => patchFilters({ unitFilter: value as typeof filters.unitFilter })} disabled={bu !== "all"} options={[["all", "All units"], ...activeUnits.map((item) => [item.id, item.label] as [string, string])]} />
            <Select label="Weight" value={filters.weight} onChange={(value) => patchFilters({ weight: value })} options={[["any", "Any weight"], ["4", "4× Head-to-head"], ["3", "3× Shortlist"], ["2", "2× Judgment"], ["1", "1× Lookup"]]} />
          </div>
        </Fold>

        <Fold
          title="Peers"
          topic="rivals"
          summary={pickedRivals.filter(Boolean).slice(0, 3).join(", ") || "None"}
          open={openFold === "rivals"}
          onToggle={() => setOpenFold((cur) => (cur === "rivals" ? null : "rivals"))}
        >
          <p className="text-sm text-muted">The first three names fill {"{RIVALS}"} in a question. Pick from this unit’s list, or type a name that is not on it.</p>
          <ul className="mt-2 space-y-2">
            {pickedRivals.map((name, i) => (
              <li key={`${name}-${i}`} className="flex gap-2">
                <input
                  value={name}
                  onChange={(e) => patchComposer({ rivals: pickedRivals.map((item, idx) => (idx === i ? e.target.value : item)), scope: scopeKey })}
                  className="flex-1 border border-line bg-paper px-3 py-2 text-sm"
                />
                <button className="border border-line px-3 text-sm" onClick={() => patchComposer({ rivals: pickedRivals.filter((_, idx) => idx !== i), scope: scopeKey })}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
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
            <select value={peerChoices.some((peer) => peer.name === draftRival) ? draftRival : ""} onChange={(e) => setDraftRival(e.target.value)} className="min-w-0 flex-1 border border-line bg-paper px-3 py-2 text-sm">
              <option value="">Choose a peer</option>
              {peerChoices
                .filter((peer) => !pickedRivals.includes(peer.name))
                .map((peer) => (
                  <option key={peer.id} value={peer.name}>
                    {peer.name}
                  </option>
                ))}
            </select>
            <button className="bg-cta px-3 py-2 text-sm font-semibold text-navy">Add</button>
          </form>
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
            <button className="border border-navy px-3 py-2 text-sm font-semibold text-navy">Add</button>
          </form>
        </Fold>

        <Fold title="Add a question" topic="add-question" summary="Intent, weight, and spoken typo are required" open={openFold === "add"} onToggle={() => setOpenFold((cur) => (cur === "add" ? null : "add"))}>
          <QuestionForm
            bu={bu}
            onAdded={(row) => {
              setPicked([row.id, ...picked]);
              patchFilters({ group: "custom" });
            }}
          />
        </Fold>

        <Fold
          title="Saved runs"
          topic="saved"
          summary={setups.length ? `${setups.length} saved` : "None yet"}
          open={openFold === "saved"}
          onToggle={() => setOpenFold((cur) => (cur === "saved" ? null : "saved"))}
        >
          {setups.length === 0 ? (
            <p className="text-sm text-muted">Save the current selection to open it later. Saving does not call a model.</p>
          ) : (
            <ul className="divide-y divide-line">
              {setups.map((setup) => (
                <li key={setup.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-semibold text-navy">{setup.name}</p>
                    <p className="text-xs text-muted">
                      {setup.promptIds.length} questions · {setup.bu === "all" ? "All" : setup.bu.toUpperCase()} ·{" "}
                      {stamp(setup.createdAt)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button className="border border-line px-3 py-1.5 text-sm font-semibold" onClick={() => openSetup(setup)}>
                      Open
                    </button>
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
                        <button
                          className="border border-danger px-3 py-1.5 text-sm font-semibold text-danger"
                          onClick={() => {
                            deleteSetup(setup.id);
                            setDropId(null);
                          }}
                        >
                          Confirm delete
                        </button>
                        <button className="border border-line px-3 py-1.5 text-sm" onClick={() => setDropId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button className="text-sm text-danger" onClick={() => setDropId(setup.id)}>
                        Remove
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Fold>
      </div>

      <p className="mt-4 text-sm text-muted">
        Showing {visible.length} of {library.length}. {picked.length} selected for this run.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={() => setPicked(Array.from(new Set([...picked, ...visible.map((row) => row.id)])))}>
          Select filtered · {visible.length}
        </button>
        <button className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={() => setPicked([])}>
          Select none
        </button>
      </div>

      <div className="mt-4 grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0 border border-line bg-card">
          <div className="border-b border-line px-4 py-3 text-sm font-semibold text-navy">Library · {visible.length}</div>
          <ul className="max-h-[34rem] overflow-auto">
            {visible.map((row) => {
              const on = picked.includes(row.id);
              return (
                <li key={row.id} className="border-b border-line last:border-0">
                  <label className="flex cursor-pointer gap-3 px-4 py-3 hover:bg-rail">
                    <input type="checkbox" checked={on} onChange={() => toggle(row.id)} className="mt-1" />
                    <span className="min-w-0">
                      <span className="text-xs text-faint">
                        {row.intent} · {row.bu.toUpperCase()} · {row.weight}×
                        {row.asr && <span className="ml-2 bg-chip px-1.5 py-0.5 text-brass">ASR</span>}
                        {row.text.includes("{RIVALS}") && <span className="ml-2 bg-pine-soft px-1.5 py-0.5 text-navy">Peers</span>}
                      </span>
                      <span className="mt-1 block text-sm">{fill(row.text)}</span>
                    </span>
                  </label>
                </li>
              );
            })}
            {visible.length === 0 && <li className="px-4 py-6 text-sm text-muted">Nothing in this filter. Open Groups or Filters and clear one.</li>}
          </ul>
        </section>

        <aside className="min-w-0 border border-line bg-card p-4">
          <h2 className="flex items-center gap-2 font-serif text-2xl">
            In this run
            <GuideButton topic="in-run" label="What this panel counts" />
          </h2>
          <p className="mt-2 inline-flex max-w-full flex-wrap border border-line bg-chip px-3 py-1.5 text-sm font-semibold text-navy">
            {selected.length} questions × {secondOn ? 2 : 1} {secondOn ? "models" : "model"} × {passes} {passes === 1 ? "repeat" : "repeats"} = {selected.length * passes * (secondOn ? 2 : 1)} API calls
            {followCount > 0 ? ` + ${followCount} follow-up${followCount === 1 ? "" : "s"}` : ""}
          </p>
          <p className="mt-1 text-sm text-muted">About {money(cost)}. List price plus one web search per call. {composer.repeat || composer.follow ? "Sent one question at a time." : `Sent ${GLANCE_BATCH} at a time.`} Not a bill.</p>
          <ul className="mt-4 max-h-64 space-y-3 overflow-auto">
            {selected.map((row) => (
              <li key={row.id} className="border-b border-line pb-2">
                <p className="truncate text-sm text-navy">{fill(row.text)}</p>
                <div className="mt-1 flex items-center justify-between text-xs">
                  <span className="text-muted">{row.intent}</span>
                  <span className="flex gap-3">
                    <button className="text-link" onClick={() => setInspect(row)}>
                      view
                    </button>
                    <button className="text-link" onClick={() => toggle(row.id)}>
                      remove
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
          {selected.length > 0 && (
            <button className="mt-3 text-sm font-semibold text-link" onClick={() => setInspect("run")}>
              View full run
            </button>
          )}
          <label className="mt-4 block text-sm font-semibold text-navy">
            Run name
            <input
              value={runName}
              onChange={(e) => patchComposer({ name: e.target.value })}
              placeholder="Challenger 650 vs OnPoint"
              className="mt-1 w-full border border-line bg-paper px-3 py-2 font-normal"
            />
          </label>
          <label className="mt-4 block text-sm font-semibold text-navy">
            Model 1
            <select
              value={modelA}
              onChange={(e) => patchComposer({ modelA: e.target.value, modelB: e.target.value === modelB ? secondModel(e.target.value) : modelB })}
              className="mt-1 w-full border border-line bg-paper px-3 py-2 font-normal"
            >
              {openaiModels.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={composer.second === true} onChange={(e) => patchComposer({ second: e.target.checked, modelB: modelB })} />
            <span>Also ask a second ChatGPT model. That stays inside Glance.{keys && !keys.gemini ? " Pulse still needs a Gemini key." : ""}</span>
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
            <span>Stability check, 3× per question. Use it on Compare and Best of. The report shows how often the result repeats.</span>
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={composer.follow === true} onChange={(e) => patchComposer({ follow: e.target.checked })} />
            <span>Ask a second turn on Compare, Transfer, and Trust: whether the money transfers, and whether the APU and airframe are covered.</span>
          </label>
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          {savedNote && <p className="mt-3 text-sm text-navy">{savedNote}</p>}
          <button onClick={saveCurrent} className="mt-3 w-full border border-navy px-4 py-3 text-sm font-semibold text-navy">
            Save run
          </button>
          {deskToken ? (
            <button onClick={() => void execute(runName, selected, pickedRivals, plan)} disabled={busy || !glanceReady || plan !== "glance"} className="mt-2 w-full bg-cta px-4 py-3 text-sm font-semibold text-navy disabled:opacity-50">
              {busy ? "Running Glance…" : `Run now · ${money(cost)}`}
            </button>
          ) : (
            <Link to="/settings" className="mt-2 block bg-cta px-4 py-3 text-center text-sm font-semibold text-navy">
              Unlock to run
            </Link>
          )}
          <p className="mt-2 text-xs text-muted">{deskEmail ? `Desk open for ${deskEmail}` : "You can save without unlocking. A live run needs the desk."}</p>
        </aside>
      </div>

      {inspect && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-navy/40 p-4" onClick={() => setInspect(null)}>
          <div className="mt-10 max-h-[80vh] w-full max-w-2xl overflow-auto border border-line bg-card p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-serif text-2xl">{inspect === "run" ? runName || "This run" : inspect.intent}</h2>
              <button className="text-sm font-semibold text-link" onClick={() => setInspect(null)}>
                Close
              </button>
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
      {row.text.includes("{RIVALS}") && <p className="mt-1 text-muted">Template: {row.text}</p>}
    </div>
  );
}

function Fold({ title, summary, open, onToggle, children, topic }: { title: string; summary: string; open: boolean; onToggle: () => void; children: ReactNode; topic?: GuideTopic }) {
  return (
    <div className="min-w-0 border border-line bg-card">
      <div className="flex items-center gap-2 pr-3">
        <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-3 text-left">
          <span className="font-semibold text-navy">{title}</span>
          <span className="truncate text-sm text-muted">{open ? "Hide" : summary}</span>
        </button>
        {topic && <GuideButton topic={topic} label={`About ${title}`} />}
      </div>
      {open && <div className="min-w-0 overflow-x-auto border-t border-line px-4 py-3">{children}</div>}
    </div>
  );
}

function filterSummary(filters: typeof emptyFilters) {
  const parts: string[] = [];
  if (filters.source !== "all") parts.push(filters.source);
  if (filters.intent !== "all") parts.push(filters.intent);
  if (filters.voice !== "all") parts.push(filters.voice);
  if (filters.rivalFilter !== "any") parts.push("peers");
  if (filters.unitFilter !== "all") parts.push(filters.unitFilter.toUpperCase());
  if (filters.weight !== "any") parts.push(`${filters.weight}×`);
  return parts.length ? parts.join(" · ") : "No extra filters";
}

function Select({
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
    <label className="block text-sm">
      {label}
      <select disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full border border-line bg-paper px-3 py-2 disabled:text-muted">
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
