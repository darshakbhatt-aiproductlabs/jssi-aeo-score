export type EngineId = "openai" | "gemini" | "claude" | "perplexity";
export type PlanId = "glance" | "pulse" | "dossier";
export type EngineStatus = Record<EngineId, boolean>;

export type EngineDef = {
  id: EngineId;
  name: string;
  model: string;
  vendor: string;
  plans: PlanId[];
};

export const engines: EngineDef[] = [
  { id: "openai", name: "ChatGPT", model: "gpt-6-luna", vendor: "OpenAI", plans: ["glance", "pulse", "dossier"] },
  { id: "gemini", name: "Gemini", model: "gemini-2.5-flash", vendor: "Google", plans: ["pulse", "dossier"] },
  { id: "claude", name: "Claude", model: "claude-sonnet", vendor: "Anthropic", plans: ["dossier"] },
  { id: "perplexity", name: "Perplexity", model: "sonar-pro", vendor: "Perplexity", plans: ["dossier"] },
];

export const plans: { id: PlanId; title: string; engines: EngineId[] }[] = [
  { id: "glance", title: "Glance", engines: ["openai"] },
  { id: "pulse", title: "Pulse", engines: ["openai", "gemini"] },
  { id: "dossier", title: "Dossier", engines: ["openai", "gemini", "perplexity", "claude"] },
];

export function planBadge(id: PlanId, keys: EngineStatus | null) {
  if (!keys) return "Checking";
  if (id === "glance") return keys.openai ? "Live" : "OpenAI key missing";
  if (id === "pulse") {
    if (keys.openai && keys.gemini) return "Live";
    if (!keys.openai && !keys.gemini) return "OpenAI and Gemini keys missing";
    return keys.gemini ? "OpenAI key missing" : "Gemini key missing";
  }
  return keys.openai && keys.gemini && keys.claude && keys.perplexity ? "Live" : "Not connected";
}

export function engineLine(keys: EngineStatus | null) {
  if (!keys) return "Checking which keys are on this server.";
  return `Glance: ${planBadge("glance", keys)}. Pulse: ${planBadge("pulse", keys)}. Dossier: ${planBadge("dossier", keys)}.`;
}

/** Current OpenAI text models, from the API models page. Prices are USD per 1M tokens. Not a full catalog. */
export const openaiModels: { id: string; label: string; input: number; output: number }[] = [
  { id: "gpt-6-luna", label: "GPT-6 Luna — free-plan match", input: 0.1, output: 0.5 },
  { id: "gpt-6.1-terra", label: "GPT-6.1 Terra — fast", input: 1, output: 5 },
  { id: "gpt-6.2-sol", label: "GPT-6.2 Sol — everyday", input: 2, output: 10 },
  { id: "gpt-6.2-astra", label: "GPT-6.2 Astra — hardest", input: 8, output: 40 },
];

export const DEFAULT_MODEL = "gpt-6-luna";

const INPUT_TOKENS = 900;
const OUTPUT_TOKENS = 500;
const SEARCH_USD = 0.01;

export function secondModel(id: string) {
  return id === DEFAULT_MODEL ? "gpt-6.2-sol" : DEFAULT_MODEL;
}

export function modelById(id: string) {
  return openaiModels.find((model) => model.id === id) ?? openaiModels[0];
}

export function estimateUsd(jobs: number, modelId = DEFAULT_MODEL) {
  const model = modelById(modelId);
  const each = INPUT_TOKENS * (model.input / 1_000_000) + OUTPUT_TOKENS * (model.output / 1_000_000) + SEARCH_USD;
  return Math.round(jobs * each * 100) / 100;
}

export function money(usd: number) {
  return usd < 0.01 ? "< $0.01" : `$${usd.toFixed(2)}`;
}

export const GLANCE_BATCH = 4;
