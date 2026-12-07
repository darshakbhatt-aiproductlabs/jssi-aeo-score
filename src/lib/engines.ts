export type EngineId = "openai" | "gemini" | "grok" | "claude" | "perplexity";
export type PlanId = "glance" | "pulse" | "dossier";

export type EngineDef = {
  id: EngineId;
  name: string;
  model: string;
  vendor: string;
  plans: PlanId[];
};

export const engines: EngineDef[] = [
  { id: "openai", name: "ChatGPT", model: "gpt-4.1", vendor: "OpenAI", plans: ["glance", "pulse", "dossier"] },
  { id: "gemini", name: "Gemini", model: "gemini-2.5-flash", vendor: "Google", plans: ["pulse", "dossier"] },
  { id: "grok", name: "Grok", model: "grok-4.5", vendor: "xAI", plans: ["pulse", "dossier"] },
  { id: "claude", name: "Claude", model: "claude-sonnet", vendor: "Anthropic", plans: ["dossier"] },
  { id: "perplexity", name: "Perplexity", model: "sonar-pro", vendor: "Perplexity", plans: ["dossier"] },
];

export const plans: { id: PlanId; title: string; engines: EngineId[] }[] = [
  { id: "glance", title: "Glance", engines: ["openai"] },
  { id: "pulse", title: "Pulse", engines: ["openai", "gemini", "grok"] },
  { id: "dossier", title: "Dossier", engines: ["openai", "gemini", "grok", "claude", "perplexity"] },
];

/** OpenAI gpt-4.1 list price plus one web-search call. Shown before a run, not a bill. */
const INPUT_PER_M = 2;
const OUTPUT_PER_M = 8;
const INPUT_TOKENS = 900;
const OUTPUT_TOKENS = 500;
const SEARCH_USD = 0.01;

export const USD_PER_JOB = INPUT_TOKENS * (INPUT_PER_M / 1_000_000) + OUTPUT_TOKENS * (OUTPUT_PER_M / 1_000_000) + SEARCH_USD;

export function estimateUsd(jobs: number) {
  return Math.round(jobs * USD_PER_JOB * 100) / 100;
}

export function money(usd: number) {
  return usd < 0.01 ? "< $0.01" : `$${usd.toFixed(2)}`;
}

export const GLANCE_MAX = 8;
