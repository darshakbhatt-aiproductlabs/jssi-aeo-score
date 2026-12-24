import type { Bu } from "@/data/bus";
import { pack } from "@/data/prompts";
import type { PromptRow } from "@/data/prompts";
import { moments, type Moment } from "@/data/market";
import { useApp, type Analysis, type AnswerRow } from "@/lib/store";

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
  { id: "conklin", subject: "Conklin (Aircraft Value & Cost)", bu: "conklin" },
  { id: "capital", subject: "Capital (Financing)", bu: "capital" },
  { id: "hcm-select", subject: "HCM (Program Select)", bu: "hcm" },
  { id: "hcm-trust", subject: "HCM (Trust & Transfer)", bu: "hcm" },
  { id: "mts", subject: "Traxxall / Aviator (Tracking)", bu: "mts" },
  { id: "parts", subject: "PartsHub (Parts & AOG)", bu: "parts" },
];

const PACK_BY_ID = new Map(pack.map((row) => [row.id, row]));

function isBu(value: string | undefined): value is Bu {
  return value === "hcm" || value === "parts" || value === "mts" || value === "capital" || value === "conklin";
}

function storedCustomBu(id: string): string | undefined {
  try {
    return useApp.getState().custom.find((row) => row.id === id)?.bu;
  } catch {
    return undefined;
  }
}

/** Pack id wins. Only /^c\d{1,3}$/ is Capital. A custom `c-<timestamp>` is never Capital from the prefix. */
export function unitOfPrompt(id: string, text: string, moment?: string, _intent?: string, customBu?: string): Bu {
  const known = PACK_BY_ID.get(id);
  if (known) return known.bu === "advisory" ? "hcm" : known.bu;
  if (/^c\d{1,3}$/.test(id)) return "capital";
  const inferred = inferUnit(text);
  if (inferred) return inferred;
  const stored = isBu(customBu) ? customBu : storedCustomBu(id);
  if (isBu(stored)) return stored;
  if (moment === "finance") return "capital";
  if (moment === "acquire") return "conklin";
  if (moment === "track") return "mts";
  if (moment === "part") return "parts";
  if (moment === "enroll") return "hcm";
  return "hcm";
}

function inferUnit(text: string): Bu | null {
  const t = text.toLowerCase();
  if (/\b(loans?|financ(?:e|es|ed|ing|ial)|lenders?|aviation capital|ltv|loan-to-value|interest rate)\b/.test(t)) return "capital";
  if (/\b(residuals?|values?|appraisals?|operating costs?|conklin|bluebook|vref)\b/.test(t) || /fair market value/.test(t)) return "conklin";
  if (/\b(logbooks?|tracks?|tracking|tracked|traxxall|traxall|aviator(?:mx)?|aviatormx|maintenance tracking)\b/.test(t)) return "mts";
  if (/\b(parts|aog|exchange|rentals?|partshub|parts hub)\b/.test(t)) return "parts";
  if (/\b(maintenance programs?|engine programs?|hourly programs?|hourly cost maintenance|tip-to-tail|tip to tail|tip-to-tale|independent programs?|company'?s maintenance|oem programs?)\b/.test(t)) return "hcm";
  return null;
}

const TRUST_TEXT = /tip-to-tail|tip to tail|time and material|company'?s maintenance|should i take|transfer at (sale|resale)|safe if the oem|stops supporting/i;

export function chainIdOf(item: { promptId: string; question: string; intent: string; moment?: string }, customBu?: string): ChainId {
  const bu = unitOfPrompt(item.promptId, item.question, item.moment, item.intent, customBu);
  if (bu === "conklin") return "conklin";
  if (bu === "capital") return "capital";
  if (bu === "mts") return "mts";
  if (bu === "parts") return "parts";
  if (item.intent === "Trust" || item.intent === "Transfer" || item.intent === "Cost" || item.intent === "Switch" || item.intent === "AOG" || TRUST_TEXT.test(item.question)) return "hcm-trust";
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
