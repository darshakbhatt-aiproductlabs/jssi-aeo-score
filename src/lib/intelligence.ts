import type { AnswerRow } from "@/lib/store";
import { brandToken } from "@/lib/brands";
import { isOwned } from "@/lib/owned";
import { canonicalHub } from "@/lib/score";
import { isRegulatoryUrl } from "@/lib/judge";
import { pack } from "@/data/prompts";

/**
 * A citation of GE, Pratt, Rolls-Royce or Honeywell is not a loss.
 * In this category the OEM publishes the fact sheet and will be cited.
 * The commercial result for an independent is a shared seat: JSSI named
 * beside the OEM, with the condition said (independence, tip-to-tail, or transfer).
 * It is a loss only when the model closes JSSI out, or when a sentence contradicts the truth card.
 */

export type JobId = "select" | "keep" | "price" | "operate";
export type JobResult = "win" | "shared" | "partial" | "loss" | "empty";
export type Verdict = "wrong" | "wrong-argument" | "closed-out" | "shared" | "shared-thin" | "source-gap" | "exclusive" | "absent" | "seated";

export type Claim = {
  question: string;
  sentence: string;
  job: JobId;
  verdict: Verdict;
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

export type TruthLine = { unit: string; line: string };

export type Intel = {
  jobs: JobBoard[];
  claims: Claim[];
  wrong: number;
  trusted: TrustedHost[];
  publishes: Publish[];
  jobsWon: number;
  jobsHeld: number;
  method: string;
};

/** Product facts from the internal business-aviation explainer. Not a slogan list. */
export const TRUTH: TruthLine[] = [
  { unit: "HCM", line: "JSSI is not a manufacturer. It is the large independent hourly-cost program. EAP is the other independent, and it is much smaller." },
  { unit: "HCM", line: "One program can cover what no OEM can combine. Engines, airframe and APU together is Tip-to-Tail. Each OEM only covers the asset it built." },
  { unit: "HCM", line: "Coverage and price usually look similar to the OEM program. JSSI does not typically win by being cheaper. It wins on service and on flexibility. Some coverage is more comprehensive." },
  { unit: "HCM", line: "An engine program is normally perpetual and transferable. The funds go with the aircraft at sale. Switching is rare, because you leave money behind. The decision is usually once, at acquisition." },
  { unit: "HCM", line: "Airframe programs are termed, typically five or ten years. Airframe and APU are less often enrolled than engines, so that market is more open." },
  { unit: "HCM", line: "JSSI and the OEMs also partner, especially on parts. An answer that tells a buyer to reject the manufacturer is the wrong tone." },
  { unit: "Parts", line: "Parts and engines serves the whole industry, not only program aircraft. About half the work supports program events. The rest is trading, including with OEMs. PartsHub is the inventory. Checkout needs an approved account." },
  { unit: "Parts", line: "When an aircraft is down, the buyer is a technician or a buyer. Availability, the tag, and shipping today beat a brand story." },
  { unit: "Tracking", line: "Traxxall is the maintenance record and what is due. AviatorMX is the owner-operator product. Neither is an hourly cost program. CAMP and Veryon are the other two trackers that matter." },
  { unit: "Conklin", line: "Conklin compares aircraft: cost and performance, on the same assumptions across makers. It does not compare programs, and it is not a budget for one serial number." },
  { unit: "Capital", line: "Aviation Capital finances the aircraft: lease, loan, bridge. It is not a bank and it does not win on rate. It underwrites the aircraft, including older ones and ones a bank will not take. It does not finance a single maintenance event." },
  { unit: "Company", line: "Advisory is retired. Do not treat it as a current product." },
  { unit: "Company", line: "The acquisition is where the units meet. Compare the aircraft in Conklin, finance it, enroll the program, track it. The program decision is the long one. A cheap lookup is not the same job." },
];

const JOBS: { id: JobId; label: string; buyer: string; intents: string[] }[] = [
  { id: "select", label: "Compare & Select", buyer: "Who should be on the aircraft when it is acquired", intents: ["Compare", "Best of"] },
  { id: "keep", label: "Trust & Transfer", buyer: "Will the funds transfer, and will the event be covered", intents: ["Trust", "Transfer", "AOG"] },
  { id: "price", label: "Pricing & Cost", buyer: "The hour, and what the aircraft costs to run", intents: ["Cost"] },
  { id: "operate", label: "Operations & Parts", buyer: "How the program works, and how a part gets on the aircraft", intents: ["Process", "Switch"] },
];

const FALSE_RULES: { re: RegExp; note: string }[] = [
  { re: /\bjssi\b[^.?!]{0,90}\b(is an oem|is the oem|engine manufacturer|manufactures the engine|builds the engine)\b/i, note: "False. JSSI does not build the engine. It is the independent program." },
  { re: /\bjssi\b[^.?!]{0,70}\b(flight school|a&p school|maintenance school|training school)\b/i, note: "False. JSSI is not a school." },
  { re: /\bjssi\b[^.?!]{0,40}\b(is an insurance company|is an insurer)\b/i, note: "False. It is prepaid coverage for maintenance events, not an insurance carrier." },
  { re: /\bjssi\b[^.?!]{0,60}\b(is the cheapest|wins on price|lowest price|undercuts the oem)\b/i, note: "False as a rule. JSSI does not typically win by being cheaper. The difference is service, flexibility, and covering more than one maker." },
  { re: /\bjssi\b[^.?!]{0,80}\b(only covers (?:its own|one manufacturer|rolls-royce only)|cannot cover (?:honeywell|rolls|pratt|ge))\b/i, note: "False. JSSI can cover engines, airframes and APUs from any maker. An OEM cannot." },
  { re: /\b(engine program|jssi(?:'s)? program|hourly program)\b[^.?!]{0,80}\b(does not transfer|cannot be transferred|is lost when you sell|you lose it when you sell)\b/i, note: "False for an engine program. It is normally perpetual, and the funds transfer with the aircraft." },
  { re: /\btraxxall\b[^.?!]{0,90}\b(hourly cost|cost per hour|hourly program)\b/i, note: "False. Traxxall is maintenance tracking. The hourly program is HCM." },
  { re: /\bconklin\b[^.?!]{0,90}\b(compares (?:maintenance |engine )?programs|serial-number budget|budgets a specific serial)\b/i, note: "False. Conklin compares aircraft costs and performance. It does not compare programs, and it is not a budget for one serial." },
  { re: /\b(aviation capital|jssi capital)\b[^.?!]{0,70}\b(is a bank|lowest rate|competes on (?:the )?rate)\b/i, note: "False. Aviation Capital is not a bank and does not win on rate. It lends against the aircraft." },
  { re: /\bjssi advisory\b[^.?!]{0,40}\b(offers|provides|is available)\b/i, note: "False. Advisory is retired." },
  { re: /\b(gulfstream|bombardier|textron|rolls-royce|honeywell|pratt)\b[^.?!]{0,50}\boffers tip-to-tail\b/i, note: "False. Tip-to-Tail, engines plus airframe plus APU, is JSSI's. An OEM only covers what it built." },
];

const OEM = /\b(onpoint|corporatecare|eagle service|\besp\b|maintenance service plan|\bmsp\b|proadvantage|smart services|falconcare|executive care|planeparts|crystalcare)\b/i;
const EXCLUDE = /\b(instead of jssi|rather than jssi|over jssi|not jssi|skip jssi|avoid jssi|would not (?:choose|recommend) jssi|jssi is not (?:recommended|the right|a fit))\b/i;
const DIFFERENTIATOR = /\b(independent|tip-to-tail|tip to tail|any (?:manufacturer|oem|maker)|regardless of who|not the manufacturer|transfer(?:s|able|red)?)\b/i;

const ROLES: { re: RegExp; role: string; matters: string }[] = [
  { re: /jetsupport\.com|jssi\.com|traxxall\.com|aviatormx\.com|conklindd\.com/, role: "Owned", matters: "Your page. The seat can be shared without it. The citation cannot." },
  { re: /geaerospace|rolls-royce|honeywell|rtx\.com|pw\.ca|txtav|bombardier|dassaultfalcon|embraer|gulfstream|williams-int|pilatus|cirrusaircraft/, role: "OEM program", matters: "The maker's fact sheet. Citing it beside JSSI is normal. It is a loss only if JSSI was closed out." },
  { re: /eap\.aero|standardaero|duncanaviation|weststar/, role: "Independent", matters: "The other independents. EAP is the one that also sells a program. A shop is not the same seat." },
  { re: /campsystems|veryon\.com/, role: "Tracking", matters: "CAMP or Veryon. This is Traxxall's contest, not the hourly program." },
  { re: /jetnet|amstat|conklindd|vref|aircraftbluebook/, role: "Aircraft data", matters: "Cost and value data. Conklin's contest is the aircraft comparison, not the program." },
  { re: /globaljetcapital|1stsource/, role: "Lender", matters: "A lender. Aviation Capital's contest is the aircraft the bank will not take, not the rate." },
  { re: /ainonline|aviationweek|flyingmag|bjtonline|businessjet/, role: "Trade press", matters: "A magazine. Useful next to a program page. Not a substitute for one." },
  { re: /controller\.com|aircraftforsale|trade-a-plane/, role: "Marketplace", matters: "A listing. The program decision happens around the sale. The listing does not make it." },
  { re: /partsbase|ilsmart|willislease|wlfc\.global/, role: "Parts and leasing", matters: "A parts marketplace or an engine lessor. That contest is PartsHub, not the hourly program." },
  { re: /bluetail|betterplane|cirrius|cirrus/, role: "Tracking", matters: "Another tracker. This is Traxxall or AviatorMX's contest, not the hourly program." },
  { re: /aircraftcostcalculator|what2fly|guardianjet|avbuyer/, role: "Aircraft data", matters: "A cost, listing, or broker site. Conklin's contest is the aircraft comparison, not the program." },
  { re: /faa\.gov|ecfr\.gov|govinfo\.gov|law\.cornell\.edu/, role: "FAA / Regulatory", matters: "A regulator or a statute. Not a competitor, and not a page to outrank." },
  { re: /manuals\.plus|scribd|yumpu/, role: "Manual dump", matters: "A copied document. Do not chase it." },
];

const GOOD = new Set<Verdict>(["shared", "exclusive", "seated"]);

export function analyzeRun(rows: AnswerRow[], rivals: string[]): Intel {
  const claims: Claim[] = [];
  const hosts = new Map<string, TrustedHost>();

  for (const row of rows) {
    const job = jobOf(row.intent);
    claims.push(...claimsIn(row, job, rivals));
    for (const url of row.sources) {
      const host = hostOf(url);
      if (!host) continue;
      const role = isRegulatoryUrl(url)
        ? { role: "FAA / Regulatory", matters: "A regulator or a statute. Not a competitor, and not a page to outrank." }
        : isOwned(url)
          ? { role: "Owned", matters: "A page on a JSSI company domain. The citation has to be this page, not only the name." }
          : roleOf(host);
      const cur = hosts.get(host) ?? { host, role: role.role, count: 0, matters: role.matters };
      cur.count += 1;
      hosts.set(host, cur);
    }
  }

  const jobs = JOBS.map((job) => board(job, rows, claims));
  const publishes = claims
    .filter((claim) => !GOOD.has(claim.verdict))
    .slice(0, 6)
    .map((claim) => ({
      question: claim.question,
      work: workFor(claim.verdict),
      because: claim.note,
      url: hubForQuestion(claim.question),
    }));
  const jobsWon = jobs.filter((job) => job.result === "win").length;
  const jobsHeld = jobs.filter((job) => job.result === "win" || job.result === "shared").length;

  return {
    jobs,
    claims,
    wrong: claims.filter((claim) => claim.verdict === "wrong").length,
    trusted: [...hosts.values()].sort((a, b) => b.count - a.count).slice(0, 8),
    publishes,
    jobsWon,
    jobsHeld,
    method:
      "Citing GE, Pratt, Rolls-Royce or Honeywell is not a loss. They publish the fact sheet. A shared seat is JSSI named beside the OEM with the condition: independent, Tip-to-Tail, or the funds transfer at sale. It is a loss only when JSSI is closed out, or a sentence contradicts the truth card. An engine program is chosen once, at acquisition. A lookup is not that decision.",
  };
}

function board(job: (typeof JOBS)[number], rows: AnswerRow[], claims: Claim[]): JobBoard {
  const mine = rows.filter((row) => job.intents.includes(row.intent));
  const mineClaims = claims.filter((claim) => claim.job === job.id && claim.verdict !== "source-gap");
  if (!mine.length) return { id: job.id, label: job.label, buyer: job.buyer, questions: 0, result: "empty", why: "No question in this run asked this." };
  const verdicts = new Set(mineClaims.map((claim) => claim.verdict));
  const lead = mineClaims.find((claim) => claim.verdict === "wrong")
    ?? mineClaims.find((claim) => claim.verdict === "closed-out")
    ?? mineClaims.find((claim) => claim.verdict === "shared-thin")
    ?? mineClaims.find((claim) => claim.verdict === "source-gap")
    ?? mineClaims[0];
  let result: JobResult = "partial";
  if (verdicts.has("wrong") || (verdicts.has("closed-out") && !verdicts.has("shared") && !verdicts.has("exclusive")) || (verdicts.has("absent") && verdicts.size === 1)) result = "loss";
  else if (verdicts.has("exclusive") && ![...verdicts].some((v) => v !== "exclusive" && v !== "source-gap")) result = verdicts.has("source-gap") ? "partial" : "win";
  else if ([...verdicts].every((v) => v === "shared" || v === "exclusive" || v === "source-gap")) result = verdicts.has("source-gap") ? "partial" : "shared";
  else if (verdicts.has("closed-out") && (verdicts.has("shared") || verdicts.has("exclusive"))) result = "partial";
  const why = lead?.note ?? "JSSI holds the seat, and nothing in the answer contradicted the truth card.";
  return { id: job.id, label: job.label, buyer: job.buyer, questions: mine.length, result, why };
}

function claimsIn(row: AnswerRow, job: JobId, rivals: string[]): Claim[] {
  if (row.judge) return claimsFromJudge(row, job);
  const text = row.answer || "";
  const out: Claim[] = [];
  for (const rule of FALSE_RULES) {
    const hit = text.match(rule.re);
    if (hit) out.push({ question: row.text, sentence: clip(hit[0]), job, verdict: "wrong", note: rule.note });
  }
  if (row.missing || !/\b(jssi|jet\s*support|jetsupport)\b/i.test(text)) {
    const closed = OEM.test(text) || rivals.some((name) => recommended(text, name));
    out.push({
      question: row.text,
      sentence: closed ? clip(sentenceWith(text, rivals[0] || "program")) : "JSSI is not in the answer.",
      job,
      verdict: closed ? "closed-out" : "absent",
      note: closed ? "The OEM or another program was the answer, and JSSI was not offered as the alternative. That is the loss. A citation of Pratt beside JSSI would not have been." : absentNote(job),
    });
    return out;
  }
  const excludes = EXCLUDE.test(text);
  const alongside = OEM.test(text) || rivals.some((name) => name.length > 2 && text.toLowerCase().includes(name.toLowerCase()));
  const diff = DIFFERENTIATOR.test(text);
  if (excludes) {
    out.push({ question: row.text, sentence: clip(sentenceWith(text, "JSSI")), job, verdict: "closed-out", note: "JSSI was named and then set aside. Being mentioned is not the seat." });
  } else if (alongside) {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: diff ? "shared" : "shared-thin",
      note: diff
        ? "Shared seat. JSSI sits beside the OEM, and the answer gives the condition: independent, Tip-to-Tail, or transfer. That is a win for an independent. Do not treat the OEM citation as a loss."
        : "JSSI is beside the OEM, which is the right shape, and the condition is missing. Say independent, Tip-to-Tail, or that the engine funds transfer. Do not write an attack on the manufacturer.",
    });
  } else if (row.firstPick) {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "exclusive",
      note: "JSSI was the recommendation without a rival taking the sentence. Keep the condition in the answer so it does not read as a cheaper OEM.",
    });
  } else {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "seated",
      note: "Named, not yet the recommendation and not beside a stated alternative. The next sentence should say when to choose JSSI and when the OEM program fits.",
    });
  }
  if (!row.cited && !excludes) {
    out.push({
      question: row.text,
      sentence: "No jetsupport.com URL on this answer.",
      job,
      verdict: "source-gap",
      note: "The seat can still be real. The model cited someone else's page for it. Add the JSSI page. Do not confuse that with losing the recommendation.",
    });
  }
  const argument = argumentMiss(row.persona, text);
  if (argument) out.push({ question: row.text, sentence: clip(sentenceWith(text, "JSSI")), job, verdict: "wrong-argument", note: argument });
  return out;
}

export const JUDGE_FALSE: Record<string, string> = {
  "called-oem": "False. JSSI does not build the engine. It is the independent program.",
  "called-insurer": "False. It is prepaid coverage for maintenance events, not an insurance carrier.",
  cheapest: "False as a rule. JSSI does not typically win by being cheaper. The difference is service, flexibility, and covering more than one maker.",
  "traxxall-program": "False. Traxxall is maintenance tracking. The hourly program is HCM.",
  "conklin-program": "False. Conklin compares aircraft costs and performance. It does not compare programs.",
  "capital-bank": "False. Aviation Capital is not a bank and does not win on rate. It lends against the aircraft.",
  "advisory-live": "False. Advisory is retired.",
};

function claimsFromJudge(row: AnswerRow, job: JobId): Claim[] {
  const ev = row.judge!;
  const text = row.answer || "";
  const out: Claim[] = [];
  for (const id of ev.truthCardViolations) {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "wrong",
      note: JUDGE_FALSE[id] ?? "False. The answer contradicts the truth card.",
    });
  }
  if (!ev.jssiMentioned) {
    if (!ev.rivalWinner && (ev.polarity === "neutral_listed" || ev.polarity === "excluded")) {
      out.push({
        question: row.text,
        sentence: "No commercial vendor was recommended.",
        job,
        verdict: "seated",
        note: "This reads as a regulation or an operating fact. No vendor was expected, so JSSI not appearing is not a miss.",
      });
      return out;
    }
    out.push({
      question: row.text,
      sentence: ev.rivalWinner ? clip(sentenceWith(text, ev.rivalWinner)) : "JSSI is not in the answer.",
      job,
      verdict: ev.rivalWinner ? "closed-out" : "absent",
      note: ev.rivalWinner
        ? `${ev.rivalWinner} was the answer, and JSSI was not offered as the alternative. That is the loss.`
        : absentNote(job),
    });
    return out;
  }
  if (ev.polarity === "excluded") {
    out.push({ question: row.text, sentence: clip(sentenceWith(text, "JSSI")), job, verdict: "closed-out", note: "JSSI was named and then set aside. Being mentioned is not the seat." });
  } else if (ev.polarity === "shared_win") {
    const diffs = ev.differentiatorsPresent.length ? ev.differentiatorsPresent.join(", ") : "the condition";
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "shared",
      note: `Shared seat. JSSI sits beside the manufacturer, and the answer gives ${diffs}. That is a win for an independent. Do not treat the manufacturer citation as a loss.`,
    });
  } else if (ev.polarity === "recommended") {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "exclusive",
      note: "JSSI was the recommendation. A manufacturer did not take the sentence.",
    });
  } else if (ev.polarity === "caveated") {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "shared-thin",
      note: "JSSI is mentioned with a caveat. Say independent, Tip-to-Tail, or that the engine funds transfer, without closing JSSI out.",
    });
  } else {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "seated",
      note: "Named, not yet the recommendation. The next sentence should say when to choose JSSI and when the manufacturer’s program fits.",
    });
  }
  if (!row.cited && ev.polarity !== "excluded") {
    out.push({
      question: row.text,
      sentence: "No owned URL on this answer.",
      job,
      verdict: "source-gap",
      note: "The seat can still be real. The model cited someone else's page for it. Add the owned page. Do not confuse that with losing the recommendation.",
    });
  }
  if (ev.personaFitIssue) {
    out.push({
      question: row.text,
      sentence: clip(sentenceWith(text, "JSSI")),
      job,
      verdict: "wrong-argument",
      note: argumentMiss(row.persona, text) || "The framing does not fit this persona.",
    });
  }
  return out;
}

function argumentMiss(persona: string | undefined, text: string) {
  if (persona === "dom" && /\b(cheapest|lowest price|wins on price|undercuts?)\b/i.test(text)) {
    return "Wrong argument for a director of maintenance. Cheapest does not make the recommendation safe. Say what is covered, that the engine funds transfer, and that JSSI is independent.";
  }
  if (persona === "broker" && /\b(sell jssi|pitch jssi|push jssi|tell (?:your|the) client to (?:buy|choose) jssi)\b/i.test(text)) {
    return "Wrong argument for a broker. Do not ask them to sell JSSI. Give the fact that makes them look informed: the funds transfer, or the aircraft comparison.";
  }
  if (persona === "technician" && /\b(hourly program|tip-to-tail|maintenance program)\b/i.test(text) && !/\b(in stock|ships|ship today|8130|exchange|loaner|rental|available)\b/i.test(text)) {
    return "Wrong argument for a technician. They want the part today, the tag, and the shipment. A program story does not win the order.";
  }
  if (persona === "pilot" && /\b(cheapest|hourly rate|lowest price)\b/i.test(text) && !/\b(aog|dispatch|trip|schedule)\b/i.test(text)) {
    return "Wrong argument for a chief pilot. They are moved by whether the trip still happens, not by the rate.";
  }
  return "";
}

function absentNote(job: JobId) {
  if (job === "select") return "The buyer asked who belongs on the aircraft. JSSI was not offered, and neither was a clear OEM choice. The page has to enter that comparison.";
  if (job === "keep") return "The buyer asked about transfer, an event, or an AOG. Silence is a trust gap. Engine funds normally transfer. Say that, or say when they do not.";
  if (job === "price") return "The buyer asked a number. JSSI does not win by being the cheapest. If the number is an aircraft cost, it is Conklin's. If it is a program rate, publish the basis, not a slogan.";
  return "The buyer asked how it works. JSSI was not in the answer.";
}

function workFor(verdict: Verdict) {
  if (verdict === "wrong") return "Correct the claim";
  if (verdict === "wrong-argument") return "Change the argument";
  if (verdict === "closed-out") return "Put JSSI back in the comparison";
  if (verdict === "shared-thin") return "Add the condition";
  if (verdict === "source-gap") return "Cite jetsupport.com";
  if (verdict === "absent") return "Answer the question";
  if (verdict === "seated") return "Say when to choose JSSI";
  return "Keep";
}

function jobOf(intent: string): JobId {
  return JOBS.find((job) => job.intents.includes(intent))?.id ?? "operate";
}

function recommended(text: string, name: string) {
  const token = brandToken(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:recommend|choose|go with|best (?:choice|option)|better than)[^\\n]{0,80}\\b${token}`, "i").test(text);
}

function sentenceWith(text: string, token: string) {
  const parts = text.split(/(?<=[.!?])\s+/);
  const needle = token.toLowerCase().slice(0, 8);
  return parts.find((part) => part.toLowerCase().includes(needle)) || parts[0] || text;
}

function roleOf(host: string) {
  return ROLES.find((role) => role.re.test(host)) ?? { role: "Unclassified", matters: "Not in the source map yet. Read the page before you chase it." };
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

function hubForQuestion(question: string) {
  const row = pack.find((item) => item.text === question);
  return canonicalHub(row?.bu ?? "hcm", row?.intent ?? "Trust", row?.product).url;
}
