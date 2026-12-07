import type { PromptRow } from "./prompts";

export type PromptGroup = {
  id: string;
  label: string;
  hint: string;
  match: (row: PromptRow) => boolean;
};

const stock = (row: PromptRow) => !row.id.startsWith("c-");

export const promptGroups: PromptGroup[] = [
  { id: "head", label: "Head-to-head", hint: "Written comparisons", match: (p) => stock(p) && p.intent === "Compare" && !p.asr },
  { id: "spoken", label: "Spoken", hint: "ASR typos and how people say it", match: (p) => stock(p) && p.asr },
  { id: "shortlist", label: "Shortlist", hint: "Best of", match: (p) => stock(p) && p.intent === "Best of" },
  { id: "trust", label: "Trust", hint: "Will it hold up", match: (p) => stock(p) && p.intent === "Trust" },
  { id: "money", label: "Money", hint: "Cost", match: (p) => stock(p) && p.intent === "Cost" },
  { id: "resale", label: "Resale", hint: "Transfer at sale", match: (p) => stock(p) && p.intent === "Transfer" },
  { id: "aog", label: "AOG", hint: "Aircraft on the ground", match: (p) => stock(p) && p.intent === "AOG" },
  { id: "process", label: "Process", hint: "How it works", match: (p) => stock(p) && p.intent === "Process" },
  { id: "switch", label: "Switch", hint: "Leaving an OEM", match: (p) => stock(p) && p.intent === "Switch" },
  { id: "custom", label: "Custom", hint: "Added on this desk", match: (p) => p.id.startsWith("c-") },
];
