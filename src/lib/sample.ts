import type { Scope } from "@/data/bus";

export const sampleVoice: Record<Scope, { engine: string; share: number }[]> = {
  hcm: [
    { engine: "ChatGPT", share: 88 },
    { engine: "Gemini", share: 64 },
    { engine: "Claude", share: 22 },
    { engine: "Grok", share: 51 },
    { engine: "Perplexity", share: 93 },
  ],
  parts: [
    { engine: "ChatGPT", share: 46 },
    { engine: "Gemini", share: 31 },
    { engine: "Claude", share: 12 },
    { engine: "Grok", share: 28 },
    { engine: "Perplexity", share: 57 },
  ],
  mts: [
    { engine: "ChatGPT", share: 72 },
    { engine: "Gemini", share: 48 },
    { engine: "Claude", share: 35 },
    { engine: "Grok", share: 41 },
    { engine: "Perplexity", share: 66 },
  ],
  capital: [
    { engine: "ChatGPT", share: 18 },
    { engine: "Gemini", share: 11 },
    { engine: "Claude", share: 6 },
    { engine: "Grok", share: 9 },
    { engine: "Perplexity", share: 22 },
  ],
  conklin: [
    { engine: "ChatGPT", share: 81 },
    { engine: "Gemini", share: 58 },
    { engine: "Claude", share: 44 },
    { engine: "Grok", share: 39 },
    { engine: "Perplexity", share: 86 },
  ],
  advisory: [
    { engine: "ChatGPT", share: 27 },
    { engine: "Gemini", share: 19 },
    { engine: "Claude", share: 14 },
    { engine: "Grok", share: 16 },
    { engine: "Perplexity", share: 33 },
  ],
  all: [
    { engine: "ChatGPT", share: 61 },
    { engine: "Gemini", share: 42 },
    { engine: "Claude", share: 24 },
    { engine: "Grok", share: 34 },
    { engine: "Perplexity", share: 65 },
  ],
};

export const sampleWhen = "07 Dec 2026, 08:30 am";
