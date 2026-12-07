'use client';

import { useState } from 'react';
import { defaultPrompts } from '../../data/prompts';

export default function RunsPage() {
  const [selected, setSelected] = useState(defaultPrompts.slice(0, 8).map(p => p.id));
  const [mode, setMode] = useState('glance');
  const [status, setStatus] = useState('');
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);

  const toggle = (id) => {
    setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);
  };

  const selectAll = () => setSelected(defaultPrompts.map(p => p.id));
  const selectNone = () => setSelected([]);
  const selectHigh = () => setSelected(defaultPrompts.filter(p => p.weight >= 3).map(p => p.id));

  const run = async () => {
    if (selected.length === 0) {
      setStatus('Select at least one prompt.');
      return;
    }
    setRunning(true);
    setStatus(`Running ${selected.length} questions in ${mode} mode (US location)...`);
    setResults(null);

    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promptIds: selected, mode }),
      });
      const data = await res.json();
      setResults(data);
      setStatus(data.error ? data.error : `Done. ${data.results?.length || 0} answers scored.`);
    } catch (e) {
      setStatus('Request failed: ' + e.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="container">
      <div className="hero" style={{ padding: 28 }}>
        <h1 style={{ fontSize: 28 }}>Runs</h1>
        <p>Glance calls OpenAI with US location context. Pulse and Dossier are ready for multi-model comparison.</p>
      </div>

      <div className="mode-grid">
        {[
          { id: 'glance', title: 'Glance', desc: '1 model · OpenAI (live)' },
          { id: 'pulse', title: 'Pulse', desc: '2 models · DEMO' },
          { id: 'dossier', title: 'Dossier', desc: '5 models · DEMO' },
        ].map(m => (
          <div key={m.id} className={`mode-card ${mode === m.id ? 'selected' : ''}`} onClick={() => setMode(m.id)}>
            <h3>{m.title}</h3>
            <p>{m.desc}</p>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <button className="btn btn-secondary" onClick={selectAll}>Select all</button>
        <button className="btn btn-secondary" onClick={selectHigh}>High-weight only</button>
        <button className="btn btn-secondary" onClick={selectNone}>Clear</button>
        <span style={{ alignSelf: 'center', color: '#4a5568' }}>{selected.length} selected</span>
      </div>

      <div className="prompt-list">
        {defaultPrompts.map(p => (
          <div key={p.id} className="prompt-item">
            <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
            <label>
              <span className="intent">{p.intent}</span>
              {p.asr && <span className="asr">ASR</span>}
              {p.text}
            </label>
          </div>
        ))}
      </div>

      <button className="btn" onClick={run} disabled={running} style={{ marginTop: 20, opacity: running ? 0.6 : 1 }}>
        {running ? 'Running…' : `Fire ${mode}`}
      </button>

      {status && <div className="status">{status}</div>}

      {results?.results && (
        <div style={{ marginTop: 24 }}>
          <h2>This run</h2>
          <table>
            <thead>
              <tr>
                <th>Prompt</th>
                <th>Cited</th>
                <th>Named</th>
                <th>First Pick</th>
                <th>Missing</th>
              </tr>
            </thead>
            <tbody>
              {results.results.map(r => (
                <tr key={r.id}>
                  <td>{r.text}</td>
                  <td className={r.cited ? 'yes' : ''}>{r.cited ? '✓' : ''}</td>
                  <td className={r.named ? 'yes' : ''}>{r.named ? '✓' : ''}</td>
                  <td className={r.firstPick ? 'yes' : ''}>{r.firstPick ? '✓' : ''}</td>
                  <td className={r.missing ? 'no' : ''}>{r.missing ? '✗' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {results.results.some(r => r.answer) && (
            <div style={{ marginTop: 16 }}>
              <h3>Sample answers</h3>
              {results.results.filter(r => r.answer).slice(0, 3).map(r => (
                <div key={r.id} className="card" style={{ marginTop: 12 }}>
                  <strong>{r.text}</strong>
                  <p style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{r.answer.slice(0, 800)}{r.answer.length > 800 ? '…' : ''}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
