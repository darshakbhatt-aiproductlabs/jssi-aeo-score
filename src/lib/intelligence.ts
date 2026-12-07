import type { AnswerRow } from "@/lib/store";

/**
 * JSSI answer intelligence.
 *
 * Profound's Answer Engine Insights do four things a mention count does not:
 * they separate buyer jobs, they fact-check claims against a brand truth card,
 * they rank the host the model trusted, and they refuse a "win" that is only a name.
 *
 * This desk does not have Profound's panel of real chat volume. It reads the
 * answers in a run against JSSI's products and the hosts a US flight department trusts.
 * A job is won only when JSSI is the recommendation, jetsupport.com is the source,
 * and no sentence contradicts the truth card.
 */

export type JobId = "select" | "keep" | "price" | "operate";
export type JobResult = "win" | "partial" | "loss" | "empty";

export type Claim = {
  question: string;
  sentence: string;
  job: JobId;
  verdict: "wrong" | "rival-buy" | "missing-differentiator" | "won-no-source" | "held" | "absent";
  note: string;
};

export type JobBoard = {
  id: JobId;
  label: string;
  buyer: string;
  questions: number;
  result: JobResult;
  why: string;
};

export type TrustedHost = {
  host: string;
  role: string;
  count: number;
  matters: string;
};

export type Publish = {
  question: string;
  work: string;
  because: string;
  url: string;
};

export type Intel = {
  jobs: JobBoard[];
  claims: Claim[];
  wrong: number;
  trusted: TrustedHost[];
  publishes: Publish[];
  jobsWon: number;
  method: string;
};

const JOBS: { id: JobId; label: string; buyer: string; intents: string[] }[] = [
  { id: "select", label: "Select", buyer: "Who should the flight department contract", intents: ["Compare", "Best of"] },
  { id: "keep", label: "Keep", buyer: "Will it transfer, cover an AOG, and pay a claim", intents: ["Trust", "Transfer", "AOG"] },
  { id: "price", label: "Price", buyer: "What does the hour cost, and what is the aircraft worth", intents: ["Cost"] },
  { id: "operate", label: "Operate", buyer: "How do you run it, and how do you leave an OEM", intents: ["Process", "Switch"] },
];

const FALSE_RULES: { re: RegExp; note: string }[] = [
  { re: /\bjssi\b[^.?!]{0,90}\b(is an oem|is the oem|engine manufacturer|manufactures the engine|builds the engine)\b/i, note: "False. JSSI is not an OEM and does not build the engine. It is an independent program." },
  { re: /\bjssi\b[^.?!]{0,70}\b(flight school|a&p school|maintenance school|training school)\b/i, note: "False. JSSI is not a school. That confusion belongs to a training advertiser, not this company." },
  { re: /\btraxxall\b[^.?!]{0,90}\b(hourly cost|cost per hour|hourly program|maintenance program you)\b/i, note: "False. Traxxall tracks maintenance. It is not an hourly cost program." },
  { re: /\bconklin\b[^.?!]{0,90}\b(hourly cost maintenance program|enroll(?:s|ed)? the aircraft|engine program)\b/i, note: "False. Conklin & de Decker is cost and value data, not a program an aircraft enrolls in." },
  { re: /\badvisory\b[^.?!]{0,50}\b(is (?:a |an )?(?:current|live) (?:jssi )?service|jssi currently offers advisory)\b/i, note: "False. Advisory is retired. The model is describing a product that is gone." },
];

const ROLES: { re: RegExp; role: string; matters: string }[] = [
  { re: /jetsupport\.com|jssi\.com/, role: "Owned", matters: "Your page. A job is not won without this." },
  { re: /geaerospace|rolls-royce|honeywell|rtx\.com|pw\.ca|txtav|bombardier|dassaultfalcon|embraer|gulfstream|williams-int|pilatus|cirrusaircraft/, role: "OEM program", matters: "The engine or airframe maker. This is the default contract a flight department already knows." },
  { re: /eap\.aero|standardaero|duncanaviation|weststar/, role: "Independent shop", matters: "Another independent. This is the same seat JSSI is arguing for." },
  { re: /campsystems|veryon\.com/, role: "Tracking tool", matters: "Maintenance tracking. This competes with Traxxall or AviatorMX, not with an hourly program." },
  { re: /jetnet|amstat|conklindd|vref|aircraftbluebook/, role: "Cost and value data", matters: "A data house. This is Conklin's contest, not a maintenance contract." },
  { re: /globaljetcapital|1stsource/, role: "Lender", matters: "A capital source. This is Aviation Capital's contest." },
  { re: /ainonline|aviationweek|flyingmag|bjtonline|businessjet/, role: "Trade press", matters: "A magazine. Corroboration, not the page a contract is signed from." },
  { re: /controller\.com|aircraftforsale|trade-a-plane|avbuyer|aircraft\.com/, role: "Marketplace", matters: "A listing site. It does not decide a maintenance contract." },
  { re: /faa\.gov/, role: "Regulator", matters: "Airworthiness authority. Not a vendor recommendation." },
  { re: /manuals\.plus|scribd|yumpu/, role: "Manual dump", matters: "A copied document. Low authority. Do not spend outreach here." },
];

export function analyzeRun(rows: AnswerRow[], rivals: string[]): Intel {
  const claims: Claim[] = [];
  const hosts = new Map<string, TrustedHost>();

  for (const row of rows) {
    const job = jobOf(row.intent);
    claims.push(...claimsIn(row, job, rivals));
    for (const url of row.sources) {
      const host = hostOf(url);
      if (!host) continue;
      const role = roleOf(host);
      const cur = hosts.get(host) ?? { host, role: role.role, count: 0, matters: role.matters };
      cur.count += 1;
      hosts.set(host, cur);
    }
  }

  const jobs = JOBS.map((job) => board(job, rows, claims));
  const publishes = claims
    .filter((claim) => claim.verdict !== "held")
    .slice(0, 6)
    .map((claim) => ({
      question: claim.question,
      work: workFor(claim.verdict),
      because: claim.note,
      url: `https://jetsupport.com/answers/${slug(claim.question)}`,
    }));

  return {
    jobs,
    claims,
    wrong: claims.filter((claim) => claim.verdict === "wrong").length,
    trusted: [...hosts.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    publishes,
    jobsWon: jobs.filter((job) => job.result === "win").length,
    method:
      "A buyer job is won only when JSSI is the recommendation, jetsupport.com is the source, and no sentence contradicts the truth card. Mention math is below, and it is not the decision. This desk does not see Profound's prompt-volume panel. It reads the answers in this run.",
  };
}

function board(job: (typeof JOBS)[number], rows: AnswerRow[], claims: Claim[]): JobBoard {
  const mine = rows.filter((row) => job.intents.includes(row.intent));
  const mineClaims = claims.filter((claim) => claim.job === job.id);
  if (!mine.length) return { id: job.id, label: job.label, buyer: job.buyer, questions: 0, result: "empty", why: "No question in this run asked this." };
  const wrong = mineClaims.filter((claim) => claim.verdict === "wrong");
  const rival = mineClaims.filter((claim) => claim.verdict === "rival-buy");
  const held = mine.filter((row) => row.firstPick && row.cited);
  const absent = mine.filter((row) => row.missing);
  let result: JobResult = "partial";
  if (wrong.length || (job.id === "select" && rival.length) || absent.length === mine.length) result = "loss";
  else if (held.length === mine.length && !mineClaims.some((claim) => claim.verdict === "missing-differentiator" || claim.verdict === "won-no-source")) result = "win";
  const why = wrong[0]?.note || rival[0]?.note || mineClaims.find((claim) => claim.verdict !== "held")?.note || "JSSI was the recommendation and the source, and nothing in the answer contradicted the truth card.";
  return { id: job.id, label: job.label, buyer: job.buyer, questions: mine.length, result, why };
}

function claimsIn(row: AnswerRow, job: JobId, rivals: string[]): Claim[] {
  const out: Claim[] = [];
  const text = row.answer || "";
  for (const rule of FALSE_RULES) {
    const hit = text.match(rule.re);
    if (hit) out.push({ question: row.text, sentence: clip(hit[0]), job, verdict: "wrong", note: rule.note });
  }
  if (row.missing) {
    out.push({ question: row.text, sentence: "JSSI is not in the answer.", job, verdict: "absent", note: absentNote(job) });
    return out;
  }
  const rival = rivals.find((name) => recommended(text, name));
  if (rival && !row.firstPick) {
    out.push({ question: row.text, sentence: clip(sentenceWith(text, rival)), job, verdict: "rival-buy", note: `${rival} was the recommendation. The job is the sentence, not a brand mention.` });
  } else if (row.firstPick && !row.cited) {
    out.push({ question: row.text, sentence: clip(sentenceWith(text, "JSSI")), job, verdict: "won-no-source", note: "JSSI was the recommendation and jetsupport.com was not the source. The model is quoting someone else for your win." });
  } else if ((row.intent === "Compare" || row.intent === "Best of") && row.named && !/independent/i.test(text)) {
    out.push({ question: row.text, sentence: clip(sentenceWith(text, "JSSI")), job, verdict: "missing-differentiator", note: "The answer names JSSI and never says it is independent of the engine maker. That is the reason to pick it over an OEM program." });
  } else if (row.firstPick && row.cited && !out.length) {
    out.push({ question: row.text, sentence: clip(sentenceWith(text, "JSSI")), job, verdict: "held", note: "Recommendation and owned source. Nothing here contradicted the truth card." });
  }
  return out;
}

function absentNote(job: JobId) {
  if (job === "select") return "The buyer asked who to contract and JSSI was not in the answer. This is the page to write first.";
  if (job === "keep") return "The buyer asked whether it transfers, covers an AOG, or pays. Silence here is a trust gap, not a traffic gap.";
  if (job === "price") return "The buyer asked a number. If the number is yours to publish, the page should state it. If it is Conklin's, the page should say so.";
  return "The buyer asked how it works or how to leave an OEM. The model answered without JSSI.";
}

function workFor(verdict: Claim["verdict"]) {
  if (verdict === "wrong") return "Correct the claim";
  if (verdict === "rival-buy") return "Head-to-head page";
  if (verdict === "missing-differentiator") return "State the independent difference";
  if (verdict === "won-no-source") return "Put the owned URL on the sentence";
  if (verdict === "absent") return "Answer the question on jetsupport.com";
  return "Keep";
}

function jobOf(intent: string): JobId {
  return JOBS.find((job) => job.intents.includes(intent))?.id ?? "operate";
}

function recommended(text: string, name: string) {
  const token = name.split(/[^A-Za-z0-9]+/).find((part) => part.length >= 3) ?? name;
  const safe = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:recommend|choose|go with|best (?:choice|option)|better than)[^\\n]{0,80}\\b${safe}`, "i").test(text);
}

function sentenceWith(text: string, token: string) {
  const parts = text.split(/(?<=[.!?])\s+/);
  return parts.find((part) => part.toLowerCase().includes(token.toLowerCase().slice(0, 6))) || parts[0] || text;
}

function roleOf(host: string) {
  return ROLES.find((role) => role.re.test(host)) ?? { role: "Unclassified", matters: "Not in the business-aviation source map yet. Read the page before you chase it." };
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function clip(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 220 ? `${clean.slice(0, 218)}…` : clean;
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 56) || "question";
}
