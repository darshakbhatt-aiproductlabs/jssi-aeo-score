import { Info, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { productById, scopeOf } from "@/data/bus";
import { operatorIdeas, weightGuide } from "@/data/guide";
import { promptsFor, type PromptRow } from "@/data/prompts";
import { useApp, type GuideTopic } from "@/lib/store";

export function GuideButton({ topic = "page", label = "About this page" }: { topic?: GuideTopic; label?: string }) {
  const setGuide = useApp((s) => s.setGuide);
  return (
    <button type="button" aria-label={label} title={label} onClick={() => setGuide(topic)} className="inline-grid size-5 place-items-center text-link">
      <Info className="size-4" />
    </button>
  );
}

export function GuideTray() {
  const guide = useApp((s) => s.guide);
  const setGuide = useApp((s) => s.setGuide);
  const custom = useApp((s) => s.custom);
  const composer = useApp((s) => s.composer);
  const patchComposer = useApp((s) => s.patchComposer);
  const addCustom = useApp((s) => s.addCustom);
  const productId = useApp((s) => s.productId);
  const bu = useApp((s) => s.bu);
  const product = productById(productId);
  const unit = scopeOf(bu);
  const path = useRouterState({ select: (s) => s.location.pathname });
  const weightRef = useRef<HTMLElement>(null);
  const operatorRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const node = guide === "weight" ? weightRef.current : guide === "operator" ? operatorRef.current : null;
    node?.scrollIntoView({ block: "start" });
  }, [guide]);

  if (!guide) return null;

  const scopeKey = `${productId}:${bu}`;
  const picked = composer.scope === scopeKey ? composer.picked : [];
  const library = [...custom.filter((row) => (bu === "all" ? row.bu !== "advisory" : row.bu === bu)), ...promptsFor(bu, product.id)];
  const operators = library.filter((row) => row.text.includes("{RIVALS}"));
  const ideas = operatorIdeas.filter((idea) => (bu === "all" ? true : idea.bu === bu) && !library.some((row) => row.text === idea.text));

  function selectRow(id: string) {
    const already = composer.scope === scopeKey ? picked : [];
    patchComposer({ scope: scopeKey, picked: already.includes(id) ? already : [...already, id] });
  }

  function addIdea(idea: (typeof operatorIdeas)[number]) {
    const existing = library.find((row) => row.text === idea.text);
    if (existing) {
      selectRow(existing.id);
      return;
    }
    const row: PromptRow = {
      id: `c-${Date.now()}`,
      bu: idea.bu,
      intent: idea.intent,
      weight: idea.weight,
      asr: false,
      text: idea.text,
    };
    addCustom(row);
    const already = composer.scope === scopeKey ? picked : [];
    patchComposer({ scope: scopeKey, picked: [...already, row.id] });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-navy/30" onClick={() => setGuide(null)}>
      <aside className="h-full w-full max-w-md overflow-auto border-l border-line bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-muted">GUIDE · {unit.label.toUpperCase()}</p>
            <h2 className="mt-1 font-serif text-2xl">{pageTitle(path)}</h2>
          </div>
          <button aria-label="Close guide" onClick={() => setGuide(null)} className="grid size-8 place-items-center border border-line">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 space-y-3 text-sm leading-relaxed">
          {pageBody(path, product.name).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>

        <section ref={weightRef} className="mt-6 border-t border-line pt-4">
          <h3 className="font-semibold text-navy">Weight, the Wt column</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Wt is not a score the model gave. It is how much this question should matter when you read a run. Higher means a buyer is closer to a choice.
          </p>
          <ul className="mt-3 space-y-3">
            {weightGuide.map((item) => (
              <li key={item.n} className="text-sm">
                <p className="font-semibold text-navy">
                  {item.n}× {item.name}
                </p>
                <p className="text-muted">{item.means}</p>
              </li>
            ))}
          </ul>
        </section>

        <section ref={operatorRef} className="mt-6 border-t border-line pt-4">
          <h3 className="font-semibold text-navy">Operator questions</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {"{RIVALS}"} is a slot, not a company. On Runs, open Rivals and list the peers. The first three names replace the slot when the question is sent.
          </p>
          <p className="mt-2 text-sm leading-relaxed">
            To write one: Add a question, type {"{RIVALS}"} where the peer names go, choose Compare and 4× Head-to-head, and mark it clean unless you are typing a spoken typo.
          </p>
          <h4 className="mt-4 text-sm font-semibold text-navy">Already in this pack</h4>
          <ul className="mt-2 space-y-3">
            {operators.map((row) => (
              <li key={row.id} className="border border-line p-3">
                <p className="text-sm">{row.text}</p>
                <p className="mt-1 text-xs text-muted">
                  {row.intent} · {row.weight}× · {row.bu.toUpperCase()}
                </p>
                <button className="mt-2 text-sm font-semibold text-link" onClick={() => selectRow(row.id)}>
                  {picked.includes(row.id) ? "In this run" : "Add to this run"}
                </button>
              </li>
            ))}
            {operators.length === 0 && <li className="text-sm text-muted">None in {unit.full}.</li>}
          </ul>
          <h4 className="mt-4 text-sm font-semibold text-navy">Others that fit {unit.label}</h4>
          <ul className="mt-2 space-y-3">
            {ideas.map((idea) => (
              <li key={idea.text} className="border border-line p-3">
                <p className="text-sm">{idea.text}</p>
                <p className="mt-1 text-xs text-muted">{idea.why}</p>
                <button className="mt-2 text-sm font-semibold text-link" onClick={() => addIdea(idea)}>
                  Add to library and this run
                </button>
              </li>
            ))}
            {ideas.length === 0 && <li className="text-sm text-muted">Every suggested operator question for this unit is already in the library.</li>}
          </ul>
        </section>
      </aside>
    </div>
  );
}

function pageTitle(path: string) {
  if (path.startsWith("/dashboard")) return "Dashboard";
  if (path.startsWith("/companies")) return "Companies";
  if (path.startsWith("/prompts")) return "Prompts";
  if (path.startsWith("/runs")) return "Runs";
  if (path.startsWith("/results")) return "Results";
  if (path.startsWith("/settings")) return "Settings";
  if (path.startsWith("/plans")) return "Plans";
  if (path.startsWith("/contact")) return "Contact";
  return "Home";
}

function pageBody(path: string, product: string) {
  if (path.startsWith("/dashboard")) {
    return [
      "The cards are the latest picture for the company and unit you picked. A sample stays until a live Glance replaces it.",
      "Share of voice counts an answer when JSSI is named, cited, or the first pick. Weight does not change that chart. Use Wt to decide which gap to publish first.",
    ];
  }
  if (path.startsWith("/companies")) {
    return [
      "Each row is a peer. Main is the unit where they compete most. The other cells say whether they also show up there.",
      "All means JSSI as a company. A unit chip limits the map to that business. Advisory is retired and stays grey.",
    ];
  }
  if (path.startsWith("/prompts")) {
    return [
      `These are the questions a US buyer might ask about ${product}. Intent is the job of the question. Wt is how heavily to treat a miss. Unit is the business it belongs to.`,
      "A spoken row is the same question with the typos a voice search makes. Click {RIVALS} in a sentence to see how that slot works.",
    ];
  }
  if (path.startsWith("/runs")) {
    return [
      "Groups and Filters are closed until you open them. The selection, the rivals, and the run name stay if you leave this page.",
      "Save run keeps the set and sends nothing. Run now sends every selected question, four at a time, after the desk is unlocked. Results shows how far the run has got.",
    ];
  }
  if (path.startsWith("/results")) {
    return [
      "Open a run for the matrix, the answers, the domains, an executive brief, and a question-by-question report.",
      "Delete asks for the desk password again. The button is hidden until the desk is unlocked.",
    ];
  }
  if (path.startsWith("/settings")) {
    return [
      "The desk lock is who may start a live run. The model list is which ChatGPT model Glance uses. Only OpenAI is connected.",
      "The change log is visible to the desk admin on this browser. Adding more people is not open yet.",
    ];
  }
  if (path.startsWith("/plans")) {
    return ["Glance is the live plan. Pulse adds Gemini and Grok. Dossier adds Perplexity and Claude. Those stay closed until their keys exist."];
  }
  return [
    "This asks the questions buyers already ask and scores the answer: cited, named, first pick, or missing. That is AEO.",
    "GEO is the page on jetsupport.com the answer should have cited. Results turns a gap into that page. Publish it, then run the same Glance.",
  ];
}
