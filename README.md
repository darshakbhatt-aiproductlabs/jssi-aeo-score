# JSSI AEO Score

AEO / GEO scoring application for jetsupport.com (JSSI) against peers in LLM search.

Inspired by the Pramaan app for Indian health insurance providers.

## Features

- Default question pack extracted from JSSI Marketing Personas Guide (Profound Implications prompt clusters)
- ASR typos (e.g. "jessy", "maintanence") and related questions
- Scoring: cited with URL, named on shortlist, first-pick recommendation, or missing
- Weighted ranking by intent (compare 4×, etc.)
- LLM API calls forced to US location context
- Same model family as Pramaan: OpenAI (primary), with stubs for Gemini, Claude, Grok, Perplexity

## Setup

1. Clone repo
2. `npm install`
3. Set environment variables in Vercel or `.env.local`:
   - `OPENAI_API_KEY` (required for live Glance)
   - Optional: `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `XAI_API_KEY`, `PERPLEXITY_API_KEY`
4. Deploy to Vercel or `npm run dev`

## Usage

- Home: overview
- /prompts: full pack
- /runs: select questions and fire (DEMO without keys)
- /results: matrix and report

Location note: All system prompts include "The user is located in the United States." to bias answers toward the US business aviation market (65% of fleet).