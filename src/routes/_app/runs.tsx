import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { activeUnits, type Bu } from "@/data/bus";
import { promptGroups } from "@/data/groups";
import { defaultRivals } from "@/data/peers";
import { promptsFor, type Intent, type PromptRow } from "@/data/prompts";
import { useFocus } from "@/components/shell";
import { engineStatus } from "@/lib/desk.functions";
import { engines, estimateUsd, GLANCE_MAX, money, modelById, plans, type EngineId, type PlanId } from "@/lib/engines";
import { runGlance } from "@/lib/run.functions";
import { scoreAnswer } from "@/lib/score";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/runs")({
  component: RunsPage,
});

const intents: Intent[] = ["Compare", "Best of", "Trust", "Cost", "Transfer", "AOG", "Process", "Switch"];

function RunsPage() {
  const { product, unit, bu, productId } = useFocus();
  const custom = useApp((s) => s.custom);
  const addCustom = useApp((s) => s.addCustom);
  const addRun = useApp((s) => s.addRun);
  const deskToken = useApp((s) => s.deskToken);
  const deskEmail = useApp((s) => s.deskEmail);
  const model = useApp((s) => s.model);
  const record = useApp((s) => s.record);
  const navigate = useNavigate();
  const library = useMemo(
    () => [...custom.filter((c) => (bu === "all" ? c.bu !== "advisory" : c.bu === bu)), ...promptsFor(bu, product.id)],
    [custom, bu, product.id],
  );
  const rivals = useMemo(() => defaultRivals(bu, 6), [bu]);
  const [pickedRivals, setPickedRivals] = useState<string[]>(() => rivals.slice(0, 3).map((r) => r.name));
  const [draftRival, setDraftRival] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [plan, setPlan] = useState<PlanId>("glance");
  const [group, setGroup] = useState("all");
  const [source, setSource] = useState<"all" | "pack" | "custom">("all");
  const [intent, setIntent] = useState<"all" | Intent>("all");
  const [voice, setVoice] = useState<"all" | "clean" | "asr">("all");
  const [rivalFilter, setRivalFilter] = useState<"any" | "yes" | "no">("any");
  const [unitFilter, setUnitFilter] = useState<"all" | Bu>("all");
  const [weight, setWeight] = useState("any");
  const [more, setMore] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [runName, setRunName] = useState("");
  const [error, setError] = useState("");
  const [keys, setKeys] = useState<Record<EngineId, boolean> | null>(null);

  const rivalKey = `${bu}:${rivals.map((r) => r.id).join()}`;
  const [seen, setSeen] = useState(rivalKey);
  if (seen !== rivalKey) {
    setSeen(rivalKey);
    setPickedRivals(rivals.slice(0, 3).map((r) => r.name));
    setPicked([]);
    setGroup("all");
  }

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
    const chosen = promptGroups.find((g) => g.id === group);
    return library.filter((row) => {
      if (source === "pack" && row.id.startsWith("c-")) return false;
      if (source === "custom" && !row.id.startsWith("c-")) return false;
      if (chosen && !chosen.match(row)) return false;
      if (intent !== "all" && row.intent !== intent) return false;
      if (voice === "clean" && row.asr) return false;
      if (voice === "asr" && !row.asr) return false;
      if (rivalFilter === "yes" && !row.text.includes("{RIVALS}")) return false;
      if (rivalFilter === "no" && row.text.includes("{RIVALS}")) return false;
      if (bu === "all" && unitFilter !== "all" && row.bu !== unitFilter) return false;
      if (weight !== "any" && String(row.weight) !== weight) return false;
      return true;
    });
  }, [library, source, group, intent, voice, rivalFilter, unitFilter, weight, bu]);

  const selected = library.filter((row) => picked.includes(row.id));
  const sending = selected.slice(0, GLANCE_MAX);
  const jobs = plan === "glance" ? sending.length : selected.length * (plans.find((p) => p.id === plan)?.engines.length ?? 1);
  const cost = estimateUsd(plan === "glance" ? sending.length : jobs, model);
  const chosenModel = modelById(model);
  const planEngines = engines.filter((engine) => engine.plans.includes(plan));
  const glanceReady = Boolean(keys?.openai && deskToken);

  const fill = (text: string) =>
    text.replace(
      "{RIVALS}",
      pickedRivals
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 3)
        .join(" vs ") || "the usual OEM programs",
    );

  function toggle(id: string) {
    setPicked((cur) => (cur.includes(id) ? cur.filter((item) => item !== id) : [...cur, id]));
  }

  function addVisible() {
    setPicked((cur) => Array.from(new Set([...cur, ...visible.map((row) => row.id)])));
  }

  async function fire() {
    setError("");
    if (!deskToken) {
      setError("Unlock the desk in Settings. Only an allowed account can start a run.");
      return;
    }
    if (plan !== "glance") {
      setError("Pulse needs OpenAI, Gemini and Grok. Dossier adds Perplexity and Claude. Only the OpenAI key is connected, so Glance is the live plan.");
      return;
    }
    if (!sending.length) {
      setError("Select at least one question.");
      return;
    }
    const name = runName.trim();
    if (name.length < 2) {
      setError("Name this run before you start it.");
      return;
    }
    setBusy(true);
    try {
      const res = await runGlance({
        data: {
          prompts: sending.map((row) => ({ id: row.id, text: fill(row.text) })),
          rivals: pickedRivals.map((r) => r.trim()).filter(Boolean),
          unit: `${product.name} · ${unit.full}`,
          token: deskToken,
          model,
        },
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      addRun({
        id: `run-${Date.now()}`,
        createdAt: new Date().toISOString(),
        mode: "glance",
        bu,
        productId,
        rivals: pickedRivals.map((r) => r.trim()).filter(Boolean),
        live: true,
        name,
        model: res.model,
        note: deskEmail ?? undefined,
        rows: sending.map((row) => {
          const answer = res.answers.find((item) => item.id === row.id)?.answer ?? "";
          return {
            promptId: row.id,
            text: fill(row.text),
            intent: row.intent,
            weight: row.weight,
            asr: row.asr,
            engine: "ChatGPT",
            answer,
            live: true,
            ...scoreAnswer(answer),
          };
        }),
      });
      if (deskEmail) record(deskEmail, "run", `Started “${name}” on ${res.model}`);
      navigate({ to: "/results" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "The run failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold tracking-[0.18em] text-muted">RUNS · {unit.full.toUpperCase()}</p>
      <h1 className="mt-2 font-serif text-4xl font-medium tracking-tight">Runs</h1>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted">
        Glance uses the OpenAI key only. Pulse will add Gemini and Grok. Dossier adds Perplexity and Claude on top of Pulse. A question can sit in one default group.
      </p>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {plans.map((item) => {
          const ready = item.id === "glance" && Boolean(keys?.openai);
          return (
            <button
              key={item.id}
              onClick={() => setPlan(item.id)}
              className={cn("border bg-card p-4 text-left", plan === item.id ? "border-navy" : "border-line")}
            >
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl">{item.title}</h2>
                <span className={cn("px-2 py-0.5 text-xs font-semibold", ready ? "bg-pine text-pine-ink" : "bg-chip text-muted")}>
                  {ready ? "Live" : "Key missing"}
                </span>
              </div>
              <p className="mt-2 text-sm text-muted">{engines.filter((e) => item.engines.includes(e.id)).map((e) => e.name).join(" · ")}</p>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {promptGroups.map((item) => (
          <button
            key={item.id}
            onClick={() => setGroup((cur) => (cur === item.id ? "all" : item.id))}
            className={cn("border px-3 py-2 text-left text-sm", group === item.id ? "border-navy bg-pine text-pine-ink" : "border-line bg-card")}
          >
            <span className="font-semibold">{item.label}</span>
            <span className="ml-2">{groupCounts[item.id] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-2 md:grid-cols-3 xl:grid-cols-6">
        <Select label="Source" value={source} onChange={(value) => setSource(value as typeof source)} options={[["all", "Pack + custom"], ["pack", "Pack only"], ["custom", "Custom only"]]} />
        <Select label="Intent" value={intent} onChange={(value) => setIntent(value as typeof intent)} options={[["all", "All intents"], ...intents.map((item) => [item, item] as [string, string])]} />
        <Select label="Voice" value={voice} onChange={(value) => setVoice(value as typeof voice)} options={[["all", "Clean and ASR"], ["clean", "Clean only"], ["asr", "ASR only"]]} />
        <Select label="Rivals" value={rivalFilter} onChange={(value) => setRivalFilter(value as typeof rivalFilter)} options={[["any", "Rivals: any"], ["yes", "Uses {RIVALS}"], ["no", "No rival slot"]]} />
        <Select
          label="Unit"
          value={bu === "all" ? unitFilter : bu}
          onChange={(value) => setUnitFilter(value as typeof unitFilter)}
          disabled={bu !== "all"}
          options={[["all", "All units"], ...activeUnits.map((item) => [item.id, item.label] as [string, string])]}
        />
        <Select label="Weight" value={weight} onChange={setWeight} options={[["any", "Any weight"], ["4", "4× compare"], ["3", "3×"], ["2", "2×"], ["1", "1× cost"]]} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={addVisible}>
          Select filtered · {visible.length}
        </button>
        <button className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={() => setPicked([])}>
          Select none
        </button>
        <button
          className="border border-line bg-card px-3 py-2 text-sm font-semibold"
          onClick={() => setPicked(library.filter((row) => !row.id.startsWith("c-")).map((row) => row.id))}
        >
          Add all {library.filter((row) => !row.id.startsWith("c-")).length} templates
        </button>
        <button className="border border-line bg-card px-3 py-2 text-sm font-semibold" onClick={() => setMore((v) => !v)}>
          {more ? "Hide filters" : "More filters"}
        </button>
      </div>

      {more && (
        <div className="mt-3 grid gap-4 border border-line bg-rail p-4 lg:grid-cols-2">
          <div>
            <h2 className="font-semibold text-navy">Rivals in the wording</h2>
            <p className="mt-1 text-sm text-muted">Edit, remove, or add. {"{RIVALS}"} uses the first three.</p>
            <ul className="mt-2 space-y-2">
              {pickedRivals.map((name, i) => (
                <li key={`${i}`} className="flex gap-2">
                  <input
                    value={name}
                    onChange={(e) => setPickedRivals((cur) => cur.map((item, idx) => (idx === i ? e.target.value : item)))}
                    className="flex-1 border border-line bg-card px-3 py-2 text-sm"
                  />
                  <button className="border border-line px-3 text-sm" onClick={() => setPickedRivals((cur) => cur.filter((_, idx) => idx !== i))}>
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
                if (!name) return;
                setPickedRivals((cur) => (cur.includes(name) ? cur : [...cur, name]));
                setDraftRival("");
              }}
            >
              <input value={draftRival} onChange={(e) => setDraftRival(e.target.value)} placeholder="Add a rival" className="flex-1 border border-line bg-card px-3 py-2 text-sm" />
              <button className="bg-cta px-3 py-2 text-sm font-semibold text-navy">Add</button>
            </form>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const text = draft.trim();
              if (text.length < 8 || bu === "advisory") return;
              const row: PromptRow = {
                id: `c-${Date.now()}`,
                bu: bu === "all" ? "hcm" : bu,
                intent: "Compare",
                weight: 4,
                asr: false,
                text,
              };
              addCustom(row);
              setPicked((cur) => [row.id, ...cur]);
              setGroup("custom");
              setDraft("");
            }}
          >
            <h2 className="font-semibold text-navy">Custom question</h2>
            <p className="mt-1 text-sm text-muted">It joins the Custom group and is selected for this run.</p>
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={4} placeholder="Ask it the way a US buyer would" className="mt-2 w-full border border-line bg-card px-3 py-2 text-sm" />
            <button className="mt-2 bg-cta px-3 py-2 text-sm font-semibold text-navy">Add to library</button>
          </form>
        </div>
      )}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="border border-line bg-card">
          <div className="border-b border-line px-4 py-3 text-sm font-semibold text-navy">
            Library · {visible.length} of {library.length}
          </div>
          <ul className="max-h-[34rem] overflow-auto">
            {visible.map((row) => {
              const on = picked.includes(row.id);
              return (
                <li key={row.id} className="border-b border-line last:border-0">
                  <label className="flex cursor-pointer gap-3 px-4 py-3 hover:bg-rail">
                    <input type="checkbox" checked={on} onChange={() => toggle(row.id)} className="mt-1" />
                    <span>
                      <span className="text-xs text-faint">
                        {row.id} · {row.intent} · {row.bu.toUpperCase()} · {row.weight}×
                        {row.text.includes("{RIVALS}") && <span className="ml-2 bg-pine-soft px-1.5 py-0.5 text-navy">Rivals</span>}
                        {row.asr && <span className="ml-2 bg-chip px-1.5 py-0.5 text-brass">ASR</span>}
                      </span>
                      <span className="mt-1 block text-sm">{fill(row.text)}</span>
                    </span>
                  </label>
                </li>
              );
            })}
            {visible.length === 0 && <li className="px-4 py-6 text-sm text-muted">Nothing in this filter. Clear a group or add a custom question.</li>}
          </ul>
        </section>

        <aside className="border border-line bg-card p-4">
          <h2 className="font-serif text-2xl">In this run</h2>
          <p className="mt-2 text-sm">
            <span className="font-semibold text-navy">
              {plan === "glance" ? sending.length : selected.length} questions · {planEngines.length} {planEngines.length === 1 ? "engine" : "engines"} = {plan === "glance" ? sending.length : jobs} jobs
            </span>
          </p>
          <p className="mt-1 text-sm text-muted">About {money(cost)}. {chosenModel.label} list price plus one web search per job. Not a bill.</p>
          {selected.length > GLANCE_MAX && plan === "glance" && (
            <p className="mt-2 text-sm text-brass">Glance sends the first {GLANCE_MAX}. The rest stay selected and are not sent.</p>
          )}
          <ul className="mt-4 space-y-2">
            {planEngines.map((engine) => {
              const on = Boolean(keys?.[engine.id]);
              return (
                <li key={engine.id} className="text-sm">
                  <span className={cn("mr-2 inline-block size-3 border align-middle", on && plan === "glance" ? "bg-pine" : "bg-card")} />
                  {engine.name} · {engine.id === "openai" ? chosenModel.id : engine.model}
                  <span className="mt-0.5 block text-xs text-muted">{on ? "Key connected" : "Missing key"} · {engine.vendor}</span>
                </li>
              );
            })}
          </ul>
          <ul className="mt-4 max-h-48 space-y-1 overflow-auto text-sm">
            {selected.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-faint">{row.id}</span>
                <button className="text-link" onClick={() => toggle(row.id)}>
                  remove
                </button>
              </li>
            ))}
          </ul>
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          {deskToken ? (
            <>
              <label className="mt-4 block text-sm font-semibold text-navy">
                Run name
                <input
                  value={runName}
                  onChange={(e) => setRunName(e.target.value)}
                  placeholder="Challenger 650 vs OnPoint"
                  className="mt-1 w-full border border-line bg-paper px-3 py-2 font-normal"
                />
              </label>
              <button onClick={fire} disabled={busy || !glanceReady || plan !== "glance"} className="mt-3 w-full bg-cta px-4 py-3 text-sm font-semibold text-navy disabled:opacity-50">
                {busy ? "Running Glance…" : `Start Glance · ${money(estimateUsd(sending.length, model))}`}
              </button>
            </>
          ) : (
            <Link to="/settings" className="mt-4 block bg-cta px-4 py-3 text-center text-sm font-semibold text-navy">
              Unlock to run
            </Link>
          )}
          <p className="mt-2 text-xs text-muted">{deskEmail ? `Desk open for ${deskEmail}` : "A live run needs the desk unlocked."}</p>
        </aside>
      </div>
    </div>
  );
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
    <label className="block">
      <span className="sr-only">{label}</span>
      <select
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-line bg-card px-3 py-2 text-sm disabled:text-muted"
      >
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
