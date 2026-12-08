import { Info, X } from "lucide-react";
import { productById, scopeOf } from "@/data/bus";
import { operatorIdeas, weightGuide } from "@/data/guide";
import { seatFor } from "@/data/market";
import { promptsFor, type PromptRow } from "@/data/prompts";
import { useApp, type GuideTopic } from "@/lib/store";

const sections: Record<GuideTopic, { title: string; body: string[] }> = {
  home: {
    title: "Home",
    body: [
      "This is the front door. It says what the desk measures, and where to go next.",
      "Run a Glance when you want a live answer. The dashboard is the picture. Companies is the peer map.",
    ],
  },
  aeo: {
    title: "AEO and GEO",
    body: [
      "AEO is the score. Did the model cite JSSI, name it, pick it first, or leave it out?",
      "GEO is the page on jetsupport.com that the answer should have cited. Results turns a gap into that page. Publish it, then run the same questions again.",
    ],
  },
  dashboard: {
    title: "Dashboard",
    body: [
      "The cards and the chart read the same report as the Executive tab. Pick one run, or every finished run in this unit.",
      "The engine name is the model that answered. A sample chart appears only when this unit has no run yet.",
    ],
  },
  voice: {
    title: "Share of voice",
    body: [
      "Share of voice is the percent of answers in the latest run where JSSI is named, cited with a URL, or the first pick.",
      "Each engine is one bar. A sample chart stays until a live Glance for this unit exists. Open the result to see which questions were misses.",
    ],
  },
  companies: {
    title: "Companies",
    body: [
      "Each row is a peer a buyer might name instead of JSSI. The list follows the unit you picked. All means the whole company, Advisory excluded.",
      "Search and the threat chips narrow the list. Main and strong keeps the peers a buyer would actually put on a shortlist.",
    ],
  },
  strength: {
    title: "How strong a peer is here",
    body: [
      "Main means this is the unit where that peer competes most.",
      "Strong means they sell a named product here. Partial is real but narrower. Weak is indirect. Claim only is a marketing line with no product behind it.",
      "On All, the column counts how many active units that peer reaches.",
    ],
  },
  prompts: {
    title: "Prompts",
    body: [
      "Each row is a question a US buyer might ask. Intent is the job of the question. Unit is the business it belongs to.",
      "A spoken row is the same kind of question with the typos a voice search makes. Custom rows you add sit at the top.",
    ],
  },
  "add-question": {
    title: "Add a question",
    body: [
      "Every field is required. The question, the intent, the weight, and whether it is a spoken typo.",
      "If you are on All, you also pick the business unit. Advisory is retired and is not a choice.",
      "Put {RIVALS} in the sentence where the peer names should go. The icon on that word explains the slot.",
    ],
  },
  weight: {
    title: "Weight",
    body: [
      "Weight is not a score the model gave. It is how much a miss on this question should matter when you decide what to publish first.",
      "A 4× miss is a buyer choosing between named providers. A 1× miss is a cost lookup.",
    ],
  },
  operator: {
    title: "Operator questions",
    body: [
      "{RIVALS} is a slot, not a company. On Runs, open Peers and choose names from the list. The first three replace the slot when the question is sent.",
      "To write one: Add a question, type {RIVALS} where the names go, choose Compare and 4× Head-to-head, and mark it clean unless you are typing a spoken typo.",
    ],
  },
  runs: {
    title: "Runs",
    body: [
      "This is where a Glance is built. The selection, the peers, and the name stay if you leave the page.",
      "Save keeps the set and sends nothing. Run now sends every selected question, four at a time, after the desk is unlocked.",
    ],
  },
  groups: {
    title: "Groups",
    body: [
      "A group is a ready-made slice of the pack: head-to-head, spoken, shortlist, trust, money, and the rest.",
      "Open one group to see only those questions. The number on the chip is how many are in it for this unit.",
    ],
  },
  filters: {
    title: "Filters",
    body: [
      "Filters narrow the library further: pack or custom, intent, clean or spoken, whether the question has a peer slot, the unit, and the weight.",
      "They do not change what is already selected. Select filtered adds whatever is still on screen.",
    ],
  },
  rivals: {
    title: "Peers",
    body: [
      "These names fill {RIVALS}. The first three are the ones that go into the sentence.",
      "Choose a peer from this business unit. The list is the same 96. A name that is not on the list can still be typed.",
    ],
  },
  saved: {
    title: "Saved runs",
    body: [
      "A saved run is the question set, the peers, and the name. Nothing is sent until you choose Run now.",
      "Open puts that set back into the page. Remove asks you to confirm, so a stray click does not delete it.",
    ],
  },
  "in-run": {
    title: "In this run",
    body: [
      "The count is every question you selected, not a cap. The cost is an estimate for all of them.",
      "Run now sends them four at a time. Results opens immediately and the bar fills as each batch comes back.",
    ],
  },
  results: {
    title: "Results",
    body: [
      "Each row is one Glance. Open it for the jobs, the two-model compare, and the pages to write.",
      "Delete asks for the desk password again, and the box is hidden until the desk is unlocked.",
    ],
  },
  reading: {
    title: "Buyer jobs",
    body: [
      "A buyer job is the decision the question is really asking. The words on the card are the result. The chart is the same result as a height: 3 is held alone, 2 is beside the manufacturer, 1 is mentioned but not clean, 0 is missed.",
      "Select is the acquisition. Who should be on the aircraft. These are the compare and best-of questions.",
      "Keep is after the aircraft is bought. Will the funds transfer at sale, and will the program pay when something breaks. Trust, transfer, and an aircraft-on-ground question sit here.",
      "Price is the hourly rate and what the aircraft costs to run. That is a lookup. It is not the program decision.",
      "Operate is how the program works, and how a part gets onto the aircraft.",
      "Held alone means the model recommended JSSI, and a manufacturer did not take that sentence.",
      "Beside the OEM means JSSI is named next to GE, Pratt, Rolls-Royce, or Honeywell, and the answer says what is different: independent, Tip-to-Tail, or that the engine funds transfer. That is a win for an independent. The manufacturer publishes the fact sheet and will be cited. Do not call that citation a loss.",
      "Not clean means JSSI is in the answer, but the difference is missing, or jetsupport.com was not the page attached.",
      "Missed means JSSI was left out while another program was the answer, or a sentence is false. False means the model called JSSI a manufacturer, an insurer, or the cheapest, or it mixed up Traxxall, Conklin, or Aviation Capital.",
      "A job with no question in the run is not shown. Two models that disagree are not the market. Brief neither until they agree.",
    ],
  },
  progress: {
    title: "Run progress",
    body: [
      "The bar is how many selected questions have an answer back. A run of 18 moves 4, then 8, then 12, and so on.",
      "If a batch fails, the bar stops and the error is written here. Answers that already came back stay.",
    ],
  },
  sources: {
    title: "What the source labels mean",
    body: [
      "Owned is a URL on jetsupport.com or jssi.com. That is the citation you want. The model used your page.",
      "Rival is an OEM, a tracker, a lender, or another peer site. They took the source slot a buyer will trust.",
      "Trade is a magazine or news site, such as AIN, Aviation Week, Flying, or BJT. Useful, and not your page.",
      "Other is everything else: a manual, a marketplace, a forum, a PDF host. If the same host keeps winning, that question needs a page on your domain.",
    ],
  },
  desk: {
    title: "Desk lock",
    body: [
      "Anyone can read the library. Only an allowed account can start a live Glance or delete a finished run.",
      "The check happens on the server. This page never shows the password.",
    ],
  },
  model: {
    title: "Glance model",
    body: [
      "The default is GPT-6 Luna, the model on the free ChatGPT plan in the United States. The list is the current API set: Luna, Terra, Sol, and Astra. GPT-4.1 and GPT-4o are not in it.",
      "On a run you pick model 1, and model 2 if you ask the question twice. Settings only sets the default. The API still meters every call. Pulse and Dossier stay closed until their keys exist.",
    ],
  },
  log: {
    title: "Desk log",
    body: [
      "The log is for the desk admin. It records unlocks, model changes, runs started, and runs deleted on this browser.",
      "One person is on the desk today. Adding another login is not open yet. When it is, the count and the log will show it.",
    ],
  },
  plans: {
    title: "Plans",
    body: [
      "Glance is ChatGPT, and it is the only plan that can run.",
      "Pulse adds Gemini and Grok. Dossier adds Perplexity and Claude on top of Pulse. Both wait until those keys are on the server.",
    ],
  },
  phase2: {
    title: "Phase 2",
    body: [
      "Decision questions are the ones that enroll a program, compare an aircraft, or finance it. Operate questions are cost, an AOG, a process, tracking, and the part. Do not average them.",
      "What moved compares the last two runs in this business unit. It is not a week of history. That needs a database and a schedule.",
      "The service list is not built. A row there names the key or the vendor that is still missing.",
    ],
  },
};

export function GuideButton({ topic, label }: { topic: GuideTopic; label: string }) {
  const setGuide = useApp((s) => s.setGuide);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setGuide(topic);
      }}
      className="inline-grid size-5 shrink-0 place-items-center text-link"
    >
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

  if (!guide) return null;
  const section = sections[guide];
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
    const seat = seatFor(idea.bu, idea.bu, idea.intent);
    const row: PromptRow = {
      id: `c-${Date.now()}`,
      bu: idea.bu,
      intent: idea.intent,
      weight: idea.weight,
      asr: false,
      text: idea.text,
      moment: seat.moment,
      persona: seat.persona,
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
            <h2 className="mt-1 font-serif text-2xl">{section.title}</h2>
          </div>
          <button aria-label="Close guide" onClick={() => setGuide(null)} className="grid size-8 place-items-center border border-line">
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-4 space-y-3 text-sm leading-relaxed">
          {section.body.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        {guide === "weight" && (
          <ul className="mt-4 space-y-3">
            {weightGuide.map((item) => (
              <li key={item.n} className="text-sm">
                <p className="font-semibold text-navy">
                  {item.n}× {item.name}
                </p>
                <p className="text-muted">{item.means}</p>
              </li>
            ))}
          </ul>
        )}
        {guide === "operator" && (
          <>
            <h3 className="mt-6 text-sm font-semibold text-navy">Already in this pack</h3>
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
            <h3 className="mt-4 text-sm font-semibold text-navy">Others that fit {unit.label}</h3>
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
          </>
        )}
      </aside>
    </div>
  );
}
