'use client';

import { useState } from 'react';
import { defaultPrompts } from '../../data/prompts';

export default function RunsPage() {
  const [selected, setSelected] = useState(defaultPrompts.map(p => p.id));
  const [mode, setMode] = useState('glance');
  const [status, setStatus] = useState('');

  const toggle = (id) => {
    setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);
  };

  const run = async () => {
    setStatus('Running (DEMO mode - set API keys for live)...');
    // In production this would call /api/run
    setTimeout(() => setStatus('DEMO complete. See Results for sample matrix. Live requires env keys.'), 1500);
  };

  return (
    <div style={{ padding: 24, maxWidth: 1000, margin: '0 auto' }}>
      <h1>Runs</h1>
      <p>Glance: OpenAI (ChatGPT with web search). Pulse/Dossier: multi-model DEMO.</p>
      <label>
        Mode:
        <select value={mode} onChange={e => setMode(e.target.value)} style={{ marginLeft: 8 }}>
          <option value="glance">Glance (1 model - OpenAI)</option>
          <option value="pulse">Pulse (2 models - DEMO)</option>
          <option value="dossier">Dossier (5 models - DEMO)</option>
        </select>
      </label>
      <div style={{ margin: '16px 0' }}>
        <button onClick={() => setSelected(defaultPrompts.map(p => p.id))}>Select all</button>
        <button onClick={() => setSelected([])} style={{ marginLeft: 8 }}>Clear</button>
        <span style={{ marginLeft: 16 }}>{selected.length} selected</span>
      </div>
      <ul>
        {defaultPrompts.map(p => (
          <li key={p.id}>
            <label>
              <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
              {p.text} {p.asr && '(ASR)'}
            </label>
          </li>
        ))}
      </ul>
      <button onClick={run} style={{ marginTop: 16, padding: '8px 16px', background: '#1a365d', color: 'white', border: 'none', borderRadius: 4 }}>
        Fire {mode}
      </button>
      {status && <p style={{ marginTop: 12 }}>{status}</p>}
      <p style={{ marginTop: 20, color: '#666' }}>
        LLM system prompt forces US location: "Answer as a US-based business aviation expert. User is in the United States."
      </p>
    </div>
  );
}