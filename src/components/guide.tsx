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
      "The count is every question you selected, not a cap. The cost is an estimate for all of them, including a stability repeat and a follow-up turn.",
      "Run now sends them four at a time. Stability (3×) and the follow-up turn send one question at a time, because each call is longer. Results opens immediately and the bar fills as each batch comes back.",
      "Stability check. The same question, three times. The report shows Cited, Named, and First pick as a count out of three. Leave it off unless the question is Compare or Best of. It costs three calls.",
      "Follow-up. On Compare, Transfer, and Trust only, one extra turn asks whether the money transfers and whether the APU and airframe are covered. Turn 2 is shown apart from the score.",
    ],
  },
  results: {
    title: "Results",
    body: [
      "Each row is one Glance. Open it for the jobs, the two-model compare, and the pages to write.",
      "With no saved run, Results opens on a Sample Glance. It is read-only. Hide it, or load it again. It cannot be deleted.",
      "Export JSON downloads the runs on this browser. Import JSON adds them on another desk. The sample is not a run and is not in the file.",
      "Delete asks for the desk password again, and the box is hidden until the desk is unlocked.",
    ],
  },
  reading: {
    title: "Buyer decision stages",
    body: [
      "Pass — Top Pick. The model recommended JSSI.",
      "Pass — Co-Recommended. JSSI is recommended beside the manufacturer, and the answer says how JSSI is different.",
      "Flag — Missing Differentiator. JSSI is named beside the manufacturer without that difference.",
      "Flag — Mentioned, No Link. JSSI is named and no JSSI website is linked.",
      "Flag — Read & Dropped. The model opened a JSSI page and still left JSSI out.",
      "Flag — Missed. JSSI is absent, or another program was chosen.",
      "Flag — Fact Error / Wrong Pitch. The answer contradicts a product fact, or it pitches the wrong buyer.",
      "Compare & Select, Trust & Transfer, Pricing & Cost, and Operations & Parts are the four stages. A regulation question with no vendor is not a miss.",
    ],
  },
  models: {
    title: "Model against model",
    body: [
      "Navy is model 1. Blue is model 2. The same question was sent to both.",
      "First pick. That model recommended JSSI as the one to choose.",
      "Named. JSSI appears in the answer. It was not necessarily the recommendation.",
      "Owned URL. The answer attached a page on jetsupport.com or jssi.com. A mention without this is not a citation.",
      "Absent. JSSI is not in the answer at all.",
      "Agree. Both models give JSSI the same seat and the same citation.",
      "Split. They disagree. Do not brief a split question as the market.",
    ],
  },
  claims: {
    title: "Claims",
    body: [
      "Not in the answer. JSSI was not named.",
      "Shared seat. JSSI sits beside the manufacturer, and the answer says independent, Tip-to-Tail, or that the funds transfer.",
      "Seat, condition missing. JSSI is beside the manufacturer, but that difference was not said.",
      "No owned URL. JSSI is in the answer and jetsupport.com was not attached.",
      "Closed out. Another program was the answer, and JSSI was not offered. Being mentioned and then set aside is the same.",
      "False. The sentence contradicts a product fact. JSSI is not a manufacturer, not an insurer, and does not win by being cheaper. Traxxall is tracking. Conklin compares aircraft, not programs. Aviation Capital is not a bank. Advisory is retired.",
      "Wrong argument. The facts may be nearby, but the reason to choose JSSI is the wrong one, usually price.",
      "Named only. JSSI is in the answer, not yet the recommendation, and not beside a stated alternative.",
    ],
  },
  trusted: {
    title: "Who the model trusted",
    body: [
      "Times. How many answers attached that host. A host is the site, not the whole article.",
      "Owned. jetsupport.com or jssi.com. This is the citation you want.",
      "OEM program. The manufacturer’s fact sheet. Citing it beside JSSI is normal. It is a loss only if JSSI was closed out.",
      "Independent. Another non-manufacturer, such as EAP or a shop. EAP is the other program. A shop is not the same seat.",
      "Tracking. CAMP or Veryon. That contest is Traxxall, not the hourly program.",
      "Aircraft data. Cost and value sites. That contest is Conklin, not the program.",
      "Lender. A company that finances the aircraft. Aviation Capital’s contest is the aircraft a bank will not take, not the rate.",
      "Trade press. A magazine. Useful next to your page. Not a substitute for it.",
      "Marketplace. A listing site. The program decision happens around the sale. The listing does not make it.",
      "Regulator. The FAA. Not a vendor.",
      "Manual dump. A copied document. Do not chase it.",
    ],
  },
  publish: {
    title: "What to publish",
    body: [
      "Correct the claim. The answer is false. The page has to say the true fact in plain words.",
      "Change the argument. The model is selling JSSI for the wrong reason, usually as cheaper.",
      "Put JSSI back in the comparison. The model closed JSSI out. The page has to put JSSI next to the manufacturer and say the difference.",
      "Add the condition. JSSI is already beside the manufacturer. The missing line is independent, Tip-to-Tail, or that the engine funds transfer.",
      "Cite jetsupport.com. JSSI is in the answer and your URL is not. The gap is the page, not the mention.",
      "Answer the question. JSSI was not in the answer. Publish the answer in the wording of the question.",
      "Say when to choose JSSI. JSSI was named and not recommended. The next sentence should say when JSSI fits and when the manufacturer’s program fits.",
    ],
  },
  scoreboard: {
    title: "Scoreboard",
    body: [
      "These bars are the first model only. The second model is in Model against model.",
      "First pick. Answers where JSSI was the recommendation.",
      "Named. Answers where JSSI appears. Same thing as In the answer. It is not a recommendation and not a citation.",
      "Owned URL. Answers that attached a JSSI domain: jetsupport.com, jssi.com, traxxall.com, aviatormx.com, or conklindd.com. The exact domain is still shown. Same thing as Cited when the page is yours.",
      "Voice. Answers where JSSI was named, cited, or the first pick. Share of voice is that count as a percent of the run.",
      "Citation role. JSSI claim is attached to a sentence about JSSI or a JSSI company. Rival claim is attached to a competitor. Background was read and does not anchor a brand.",
      "Stability. When a question was asked three times, Cited, Named, and First pick are shown as a count out of three. One run is not a trend.",
      "Weighted score. Points, not a percent. A compare is 4×, a best-of is 3×, a judgment is 2×, a lookup is 1×. A win on a lookup cannot cover a loss on a compare.",
    ],
  },
  mention: {
    title: "Competitor leaderboard",
    body: [
      "This chart is who was named. It is not the buyer job. A shared seat with the manufacturer is not shown here as a loss.",
      "First pick. The model recommended that name. Navy.",
      "Shortlisted. The name appears in the answer and was not the recommendation. Gray.",
      "Average rank. Where the name sat when the answer listed several. 1 is first.",
      "Score. Weighted points from first picks and shortlists. Compare counts more than a lookup.",
      "You. The JSSI bar.",
    ],
  },
  intents: {
    title: "By question type",
    body: [
      "Compare. Who should I choose. Weight 4×. This is the acquisition.",
      "Best of. A shortlist, no peer named yet. Weight 3×.",
      "Judgment. Trust, resale, an aircraft on the ground, how it works, or switching. Weight 2×.",
      "Lookup. Cost and facts. Weight 1×. A perfect lookup is not the program decision.",
      "First pick. JSSI was the recommendation in that group. Navy.",
      "Shortlisted. JSSI was named and not the recommendation. Blue.",
      "Owned URL. jetsupport.com was attached. Gray.",
    ],
  },
  actions: {
    title: "What to fix next",
    body: [
      "Fixes are ordered by buyer weight times how far the question is from a citation. A 4× compare outranks a 1× lookup.",
      "Why it matters is the buyer and deal risk: who is asking, which unit, and the page AI cited instead.",
      "Retrieval Gap lists the exact queries the model ran and did not find you on.",
      "Proof Gap is the missing differentiator: independent MRO network, Tip-to-Tail, perpetual transfer, or the Conklin figure.",
      "Structure Gap is the 40–60 word opening, an HTML comparison table, FAQPage JSON-LD, and a dated update.",
      "Recommended content outline expands the H2, a ready opening paragraph, and a verification checklist.",
      "Copy Action Brief (Markdown) copies that outline for the person who will publish the page. PNG saves this panel.",
    ],
  },
  peersat: {
    title: "How peers sat next to you",
    body: [
      "Named with you. Answers where that peer and JSSI both appear. Blue. Sitting together is not a loss.",
      "Took the buy. Answers where that peer was the recommendation. Navy. That is the contest.",
      "The list is only peers the answers named often enough to rank. It is not the full peer list on Companies.",
    ],
  },
  domains: {
    title: "Domain analysis",
    body: [
      "Owned. jetsupport.com, jssi.com, traxxall.com, aviatormx.com, or conklindd.com. Emerald. Grow this share.",
      "OEM / Competitor. A manufacturer or peer site. Coral. Counter it on a comparison hub. Do not call it Other.",
      "Trade Press. AIN, Aviation Week, Flying, AviationPros, and the other magazines. Sky blue. Pitch them; do not try to replace them.",
      "Broker / Valuation. Appraisal and sales guides. Amber. Align the page with Conklin and transfer at sale.",
      "FAA / Regulatory. faa.gov, ecfr.gov, govinfo.gov, faasafety.gov. Indigo. Never file these as Other or as a competitor. Do not try to outrank them. Co-cite with a compliance guide.",
      "Other. A host that is none of the above. Slate.",
      "Click a color or a host to see the URL, the question, and whether the link was a JSSI claim, a rival claim, or background.",
    ],
  },
  owned: {
    title: "Your URLs",
    body: [
      "Cited you. Answers that attached jetsupport.com, jssi.com, traxxall.com, aviatormx.com, or conklindd.com.",
      "Did not. Answers with no page of yours. The model may still have named JSSI. Named is not cited.",
      "llms.txt. The map at https://jetsupport.com/llms.txt. Models look for that file. llm.txt is not it. The file does not answer the question. The page does.",
    ],
  },
  optimize: {
    title: "Questions you can optimize",
    body: [
      "Article. Someone else was the buy, or JSSI was missing. Write the answer in the wording of the question.",
      "Citation. JSSI was named or recommended, and jetsupport.com was not the source. The gap is the URL.",
      "Page. A spoken question, with the typos a voice search makes, and JSSI was absent. The clean page has to match the messy wording too.",
      "Spoken. The row is an ASR typo, not a different question.",
      "Weight. 4× compare, 3× shortlist, 2× judgment, 1× lookup. Do the 4× first.",
    ],
  },
  articles: {
    title: "Articles and backlinks",
    body: [
      "Pages to write. Articles on jetsupport.com that do not exist yet. Navy.",
      "Hosts already cited. Outside sites the model is using instead. Gray. Do not ask them for a link before your page exists.",
      "Backlink. A link from their site to yours. The model cites a page it can open. A request for a link is not a citation.",
    ],
  },
  brief: {
    title: "Copy this brief",
    body: [
      "Pages to write. How many questions still need a page, in the order to write them.",
      "Model splits. Questions where the two models disagree. Do not paste a split as the finding.",
      "Detail is the note to paste. The title of each page is the question.",
    ],
  },
  progress: {
    title: "Run progress",
    body: [
      "The bar is how many selected questions have an answer back. A run of 18 moves 4, then 8, then 12, and so on.",
      "If a batch fails, the bar stops and the error is written here. Answers that already came back stay.",
    ],
  },
  fanout: {
    title: "Retrieved or cited",
    body: [
      "The funnel reads top to bottom: Web searches, Retrieval, Synthesis, Citation, Recommendation. Citation is a subset of Synthesis. A step never prints a percent over 100.",
      "Click a bar, Never found, Opened and dropped, Named without a link, or a missed-search chip to see the model, the queries, the pages opened, and the pages cited.",
      "The business-unit chips under the funnel follow the buyer chain, top to bottom: Conklin (Aircraft Value & Cost), Capital (Financing), HCM (Program Select), HCM (Trust & Transfer), Traxxall / Aviator (Tracking), PartsHub (Parts & AOG). A custom id like c-1796714914479 is never Capital. Only pack ids c01–c20 are Capital. Compare and Best of sit on Program Select. Trust, Transfer, Cost, and Switch sit on Trust & Transfer.",
      "Read, not cited. The model opened an owned page and then left it out. The page was found. The writing did not earn the sentence. Put the direct answer in the first paragraph.",
      "Never found. An owned page was not in the pages it read. The searches it actually ran are listed under the question. Those are the wordings a page has to rank for.",
      "Named from memory. JSSI is in the answer, no owned page was opened, and no link was attached. The model is remembering, not citing.",
      "No search. This answer did not record a web search. A failed search is an error on the run and is not scored. Older runs saved before the search was recorded can still look like this.",
      "Inline. The link sits inside the answer. Unlinked. The name is there and the link is not.",
      "JSSI claim. The citation is attached to a sentence about JSSI or a JSSI company. Rival claim is attached to a competitor. Background does not anchor a brand.",
      "Hit list. The exact third-party URL cited when you were not, labeled Trade outreach, Community, OEM fact sheet, or Peer page. Do not try to outrank an OEM fact sheet on the OEM’s own name. This is OpenAI’s search list, not Google AI Overviews.",
    ],
  },
  sources: {
    title: "Where the sources came from",
    body: [
      "Source. A page the model searched and chose to attach. It is not a backlink on your site.",
      "Rank. The order it kept those pages. Rank 1 is the first host. It is not a Google rank.",
      "Owned. A URL on jetsupport.com, jssi.com, traxxall.com, aviatormx.com, or conklindd.com.",
      "Rival. An OEM, a tracker, a lender, or another peer site.",
      "Trade. A magazine or news site.",
      "Other. A manual, a marketplace, a forum, or a PDF host. FAA and eCFR hosts are FAA / Regulatory, not Other and not a rival.",
      "JSSI claim, Rival claim, Background. Where that URL sat in the answer. Claim means it was attached to that sentence. Background was listed without anchoring a brand.",
      "Navy is your site, or the tallest host if yours is missing. Blue is the one other host to notice. Gray is the rest.",
    ],
  },
  takeaway: {
    title: "Key verdict",
    body: [
      "Two sentences. How often JSSI was named, linked, and recommended, which other name showed up most, and the highest-weight gap.",
      "It is the board line. The tables under it are the evidence.",
    ],
  },
  history: {
    title: "Run history",
    body: [
      "Inside a report, history is only runs that asked the exact same question set. A different pack is a different measurement.",
      "All Runs, above the report, is every saved Glance on this desk, across units.",
      "Movement compares this run with the previous one of the same questions. Green is better. Red is worse. One run cannot show a trend.",
    ],
  },
  matrix: {
    title: "Response matrix",
    body: [
      "Each row is one API response, not one question. A 5-question run with two models and three repeats is 30 rows.",
      "Status is the gap on that response: cited, read and dropped, never found, or named from memory.",
      "Flags only keeps responses whose question failed the question-level score.",
    ],
  },
  answers: {
    title: "Answers",
    body: [
      "The prose is the model's answer, with the markdown cleaned up. Links drop the tracking query the API adds.",
      "Searches ran, pages opened, and pages cited are the web-search record for that response. Older runs may not have it.",
    ],
  },
  siteaccess: {
    title: "Site readiness",
    body: [
      "llms.txt, sitemap.xml, and robots.txt are live checks on jetsupport.com. A missing file is a site task, not a question to rewrite.",
      "GPTBot, OAI-SearchBot, Google-Extended, PerplexityBot, and ClaudeBot are named in robots.txt or they are not. Not named means the default rule applies. Blocked means that crawler is told to stay out.",
      "Verify live page reads the target URL and checks whether the proof sentence is already on it.",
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
      "Pulse adds Gemini. Dossier adds Perplexity and Claude. Both wait until those keys are on the server. A configured key is not yet a second live call.",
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
      className="glass-orb grid size-6 shrink-0 place-items-center text-link"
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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-2xl" onClick={() => setGuide(null)}>
      <aside className="glass-panel h-full w-full max-w-md overflow-auto rounded-none border-y-0 border-r-0 p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-muted">GUIDE · {unit.label.toUpperCase()}</p>
            <h2 className="mt-1 font-serif text-2xl">{section.title}</h2>
          </div>
          <button aria-label="Close guide" onClick={() => setGuide(null)} className="glass-orb grid size-8 place-items-center">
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
