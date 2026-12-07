import type { Bu } from "@/data/bus";
import type { Intent } from "@/data/prompts";

export const weightGuide = [
  { n: 4, name: "Head-to-head", means: "The buyer names providers and asks which to choose. A miss here is the one to publish for first." },
  { n: 3, name: "Shortlist", means: "A best-of question. No rival is named yet. The model is building a list." },
  { n: 2, name: "Judgment", means: "Trust, resale, an AOG, how it works, or leaving an OEM. It matters, and it is not a bake-off." },
  { n: 1, name: "Lookup", means: "A cost or a fact. Useful, and the lightest when you decide what to fix first." },
];

export type OperatorIdea = {
  bu: Bu;
  intent: Intent;
  weight: number;
  text: string;
  why: string;
};

/** Extra {RIVALS} questions that are not already in the default pack. */
export const operatorIdeas: OperatorIdea[] = [
  { bu: "hcm", intent: "Compare", weight: 4, text: "{RIVALS} vs JSSI, who pays for an unscheduled engine event on a US-based jet", why: "Turns the rivals you picked into a who-pays comparison." },
  { bu: "hcm", intent: "Trust", weight: 2, text: "If the OEM drops support, is {RIVALS} or JSSI the safer hourly program", why: "Uses the same peers on a trust question, not only a bake-off." },
  { bu: "parts", intent: "AOG", weight: 2, text: "{RIVALS} vs JSSI PartsHub when I need a loaner engine this week", why: "Asks the pool question with your peers in the sentence." },
  { bu: "mts", intent: "Compare", weight: 4, text: "{RIVALS} vs Traxxall for a Part 91 flight department", why: "Puts the tracker peers you care about against Traxxall." },
  { bu: "capital", intent: "Compare", weight: 4, text: "{RIVALS} vs JSSI Aviation Capital on a 10-year-old large-cabin jet", why: "A lender comparison that fills in the peers you set on Runs." },
  { bu: "conklin", intent: "Compare", weight: 4, text: "{RIVALS} vs Conklin & de Decker before a pre-buy", why: "Asks value and cost sources against Conklin." },
];
