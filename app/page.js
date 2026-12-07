import { defaultPrompts } from '../data/prompts';

export default function Home() {
  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 1200, margin: '0 auto', padding: 20 }}>
      <h1>JSSI AEO Score</h1>
      <p style={{ fontSize: 18, color: '#555' }}>
        When operators, DOMs, brokers, and owners ask ChatGPT or other LLMs about business jet maintenance programs, is JSSI in the answer?
      </p>
      <p>
        Modeled after the Pramaan app for health insurance AEO. Runs buyer questions extracted from JSSI marketing personas (Profound Implications prompt clusters) plus ASR typos and related queries. LLM calls use US location context.
      </p>

      <div style={{ display: 'flex', gap: 20, marginTop: 30 }}>
        <div style={{ flex: 1, border: '1px solid #ddd', padding: 16, borderRadius: 8 }}>
          <h2>Default Question Pack</h2>
          <p>{defaultPrompts.length} prompts covering compare, cost, transfer, AOG, parts, reputation, and ASR variants.</p>
          <ul style={{ maxHeight: 400, overflow: 'auto' }}>
            {defaultPrompts.map(p => (
              <li key={p.id} style={{ marginBottom: 8 }}>
                <strong>{p.intent}</strong> {p.asr && <span style={{ color: 'orange' }}>(ASR)</span>}: {p.text}
              </li>
            ))}
          </ul>
        </div>
        <div style={{ flex: 1, border: '1px solid #ddd', padding: 16, borderRadius: 8 }}>
          <h2>How to Run</h2>
          <ol>
            <li>Set API keys in Vercel environment variables (OPENAI_API_KEY, ANTHROPIC_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, XAI_API_KEY, PERPLEXITY_API_KEY).</li>
            <li>Calls include US user location in system prompt so answers reflect US market perspective.</li>
            <li>Scoring: cited (with URL), named on shortlist, first-pick recommendation, or missing. Weighted by intent (compare 4x, best-of 3x, etc.).</li>
            <li>Sources categorized: owned (jetsupport.com), competitor, aggregator, regulator, news.</li>
          </ol>
          <p><a href="/runs">Go to Runs →</a></p>
          <p><a href="/results">View Sample Results →</a></p>
        </div>
      </div>

      <div style={{ marginTop: 40 }}>
        <h2>Context</h2>
        <p>Built from JSSI internal explainer and Marketing Personas Guide (July 2026). Target: mid to large cabin business jets. JSSI is the largest independent HCM provider (Tip-to-Tail, any OEM). Competitors: OEM programs (OnPoint, CorporateCare, MSP, ESP), EAP, tracking (CAMP, Veryon), etc.</p>
        <p>Location for LLM API calls: US (to match primary market concentration).</p>
      </div>
    </div>
  );
}