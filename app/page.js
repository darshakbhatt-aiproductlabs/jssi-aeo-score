import { defaultPrompts } from '../data/prompts';

export default function Home() {
  const compareCount = defaultPrompts.filter(p => p.intent === 'compare').length;
  const asrCount = defaultPrompts.filter(p => p.asr).length;

  return (
    <div className="container">
      <div className="hero">
        <h1>Is JSSI in the answer?</h1>
        <p>
          When DOMs, owners, brokers, and MROs ask ChatGPT about business jet maintenance programs,
          does JSSI get cited, named, or recommended? This tool runs the exact questions from the
          marketing personas guide and scores the responses.
        </p>
        <div style={{ display: 'flex', gap: 12 }}>
          <a href="/runs" className="btn">Start a Run</a>
          <a href="/prompts" className="btn btn-secondary">View Prompt Pack</a>
        </div>
      </div>

      <div className="grid">
        <div className="card">
          <h2>Prompt Pack</h2>
          <p><strong>{defaultPrompts.length}</strong> questions extracted from Profound Implications clusters across all five personas, plus ASR typos and related queries.</p>
          <p style={{ marginTop: 12 }}>
            <span className="intent">Compare {compareCount}</span>
            <span className="asr">{asrCount} ASR</span>
          </p>
        </div>
        <div className="card">
          <h2>Scoring</h2>
          <p>Cited with URL · Named on shortlist · First-pick recommendation · Missing. Weighted by intent (compare 4×, best-of 3×, trust 2×, cost 1×).</p>
        </div>
        <div className="card">
          <h2>US Location</h2>
          <p>Every LLM call includes US user context so answers reflect the primary market (65% of the global business jet fleet).</p>
        </div>
        <div className="card">
          <h2>Models</h2>
          <p>Glance uses OpenAI (live with your key). Pulse and Dossier modes are ready for Gemini, Claude, Grok, and Perplexity the same way Pramaan does.</p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h2>Context from the personas</h2>
        <p>
          Built from the JSSI internal explainer and Marketing Personas Guide (July 2026). 
          Target is mid-to-large cabin business jets. JSSI is the largest independent HCM provider 
          with Tip-to-Tail coverage across any OEM. Competitors include GE OnPoint, Rolls-Royce CorporateCare, 
          Honeywell MSP, Pratt & Whitney ESP, EAP, CAMP, Veryon, and the airframe programs.
        </p>
      </div>
    </div>
  );
}
