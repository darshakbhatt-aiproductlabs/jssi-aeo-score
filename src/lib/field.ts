import type { Bu } from "@/data/bus";
import { pack } from "@/data/prompts";
import type { PromptRow } from "@/data/prompts";
import { moments, type Moment } from "@/data/market";
import type { Analysis, AnswerRow } from "@/lib/store";

const OPERATE = new Set(["AOG", "Process", "Cost"]);

export type FieldKind = "decision" | "operate";

export function fieldKind(row: Pick<AnswerRow, "intent" | "moment">): FieldKind {
  if (row.moment === "track" || row.moment === "part") return "operate";
  if (OPERATE.has(row.intent)) return "operate";
  return "decision";
}

function scoredOnce(rows: AnswerRow[]) {
  return rows.filter((row) => row.read !== "second" && (row.pass ?? 1) === 1 && (row.turn ?? 1) === 1);
}

export function fieldSplit(rows: AnswerRow[]) {
  const primary = scoredOnce(rows);
  const decision = primary.filter((row) => fieldKind(row) === "decision");
  const operate = primary.filter((row) => fieldKind(row) === "operate");
  return { decision: tally(decision), operate: tally(operate) };
}

function tally(rows: AnswerRow[]) {
  return {
    n: rows.length,
    named: rows.filter((row) => row.named).length,
    cited: rows.filter((row) => row.cited).length,
  };
}

export type Move = {
  question: string;
  change: "citation gained" | "citation lost" | "entered" | "left" | "same" | "new";
  before: string;
  after: string;
};

export function movement(before: Analysis, after: Analysis): Move[] {
  const earlier = scoredOnce(before.rows);
  const later = scoredOnce(after.rows);
  return later.map((row) => {
    const prev = earlier.find((item) => item.promptId === row.promptId) ?? earlier.find((item) => item.text === row.text);
    if (!prev) return { question: row.text, change: "new", before: "Not in that run", after: seat(row) };
    let change: Move["change"] = "same";
    if (!prev.cited && row.cited) change = "citation gained";
    else if (prev.cited && !row.cited) change = "citation lost";
    else if (!prev.named && row.named) change = "entered";
    else if (prev.named && !row.named) change = "left";
    return { question: row.text, change, before: seat(prev), after: seat(row) };
  });
}

export type ChainId = "conklin" | "capital" | "hcm-select" | "hcm-trust" | "mts" | "parts";

export const CHAIN: { id: ChainId; subject: string; bu: Bu }[] = [
  { id: "conklin", subject: "1. Conklin · Aircraft Value & Cost", bu: "conklin" },
  { id: "capital", subject: "2. Aviation Capital · Financing", bu: "capital" },
  { id: "hcm-select", subject: "3. HCM · Program Selection", bu: "hcm" },
  { id: "hcm-trust", subject: "4. HCM · Trust & Transfer", bu: "hcm" },
  { id: "mts", subject: "5. Traxxall / Aviator · Tracking", bu: "mts" },
  { id: "parts", subject: "6. PartsHub · Parts & Leasing", bu: "parts" },
];

const PACK_BY_ID = new Map(pack.map((row) => [row.id, row]));

function isBu(value: string | undefined): value is Bu {
  return value === "hcm" || value === "parts" || value === "mts" || value === "capital" || value === "conklin";
}

/** Pack id wins. A custom `c-<timestamp>` id is never Capital or Conklin just because it starts with c. */
export function unitOfPrompt(id: string, text: string, moment?: string, intent?: string, customBu?: string): Bu {
  const known = PACK_BY_ID.get(id);
  if (known) return known.bu === "advisory" ? "hcm" : known.bu;
  const inferred = inferUnit(text);
  if (inferred) return inferred;
  if (isBu(customBu)) return customBu;
  if (moment === "finance" || intent === "Cost" && /loan|financ/i.test(text)) return "capital";
  if (moment === "acquire") return "conklin";
  if (moment === "track") return "mts";
  if (moment === "part") return "parts";
  if (moment === "enroll") return "hcm";
  return "hcm";
}

function inferUnit(text: string): Bu | null {
  const t = text.toLowerCase();
  if (/\b(interest rate|loan-to-value|\bltv\b|aircraft loan|jet loan|financ\w*|aviation capital|amortization|down payment|bridge loan|non-recourse)\b/.test(t)) return "capital";
  if (/\b(residual|appraisal|operating cost|conklin|bluebook|vref|fair market value)\b/.test(t)) return "conklin";
  if (/\b(traxxall|traxall|aviatormx|aviator\s*mx|logbook|maintenance tracking|compliance software|veryon|flightdocs|camp systems)\b/.test(t)) return "mts";
  if (/\b(partshub|parts hub|8130|engine rental|loaner engine|aog part|exchange component|rotable)\b/.test(t) || (/\bparts?\b/.test(t) && /\b(exchange|aog|rental|leasing)\b/.test(t))) return "parts";
  if (/\b(maintenance program|engine program|hourly program|hourly cost maintenance|tip-to-tail|tip to tail|tip-to-tale|independent program|company'?s maintenance|oem program)\b/.test(t)) return "hcm";
  return null;
}

export function chainIdOf(item: { promptId: string; question: string; intent: string; moment?: string }, customBu?: string): ChainId {
  const bu = unitOfPrompt(item.promptId, item.question, item.moment, item.intent, customBu);
  if (bu === "conklin") return "conklin";
  if (bu === "capital") return "capital";
  if (bu === "mts") return "mts";
  if (bu === "parts") return "parts";
  if (item.intent === "Trust" || item.intent === "Transfer" || item.intent === "AOG") return "hcm-trust";
  if (item.intent !== "Compare" && item.intent !== "Best of" && /transfer at (sale|resale)|safe if the oem|stops supporting/i.test(item.question)) return "hcm-trust";
  return "hcm-select";
}

export function chainLabel(id: ChainId) {
  return CHAIN.find((step) => step.id === id)?.subject ?? id;
}

function seat(row: AnswerRow) {
  if (row.cited && row.named) return "Named, owned URL";
  if (row.cited) return "Owned URL";
  if (row.named) return "Named, no URL";
  return "Absent";
}

export function chainCoverage(prompts: PromptRow[], rows: AnswerRow[]) {
  const asked = new Set(scoredOnce(rows).map((row) => row.promptId));
  return moments.map((step) => {
    const mine = prompts.filter((row) => row.moment === step.id && !row.asr);
    return {
      id: step.id as Moment,
      label: step.label,
      unit: step.unit,
      bu: step.bu,
      library: mine.length,
      asked: mine.filter((row) => asked.has(row.id)).length,
    };
  });
}
