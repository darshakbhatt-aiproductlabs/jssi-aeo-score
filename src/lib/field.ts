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

export function fieldSplit(rows: AnswerRow[]) {
  const primary = rows.filter((row) => row.read !== "second");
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
  const earlier = before.rows.filter((row) => row.read !== "second");
  const later = after.rows.filter((row) => row.read !== "second");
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

function seat(row: AnswerRow) {
  if (row.cited && row.named) return "Named, owned URL";
  if (row.cited) return "Owned URL";
  if (row.named) return "Named, no URL";
  return "Absent";
}

export function chainCoverage(prompts: PromptRow[], rows: AnswerRow[]) {
  const asked = new Set(rows.filter((row) => row.read !== "second").map((row) => row.promptId));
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
