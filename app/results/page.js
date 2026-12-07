'use client';

import { useState } from 'react';

const sample = [
  { prompt: 'GE OnPoint vs JSSI', cited: true, named: true, firstPick: false, missing: false, answer: 'JSSI is the largest independent provider and is frequently compared with GE OnPoint...' },
  { prompt: 'is an independent engine program safe', cited: true, named: true, firstPick: true, missing: false, answer: 'Independent programs such as JSSI are widely used and transfer with the aircraft...' },
  { prompt: 'Traxxall vs CAMP', cited: false, named: true, firstPick: false, missing: false, answer: 'CAMP is the incumbent; Traxxall is a strong alternative for mixed fleets...' },
  { prompt: 'jessy vs ge onpoint (ASR)', cited: false, named: false, firstPick: false, missing: true, answer: 'No clear match for the misspelling.' },
  { prompt: 'best AOG support business aviation', cited: true, named: true, firstPick: true, missing: false, answer: 'JSSI is frequently mentioned for 24/7 AOG response across 120+ countries...' },
];

export default function ResultsPage() {
  const [tab, setTab] = useState('matrix');

  const cited = sample.filter(s => s.cited).length;
  const named = sample.filter(s => s.named).length;
  const first = sample.filter(s => s.firstPick).length;

  return (
    <div className="container">
      <div className="hero" style={{ padding: 28 }}>
        <h1 style={{ fontSize: 28 }}>Results</h1>
        <p>Matrix of cited / named / first-pick / missing. Live runs from the Runs page populate this view; sample data is shown below.</p>
      </div>

      <div className="grid" style={{ marginBottom: 24 }}>
        <div className="card"><h2>Cited</h2><p style={{ fontSize: 28, margin: 0 }}>{cited}/{sample.length}</p></div>
        <div className="card"><h2>Named</h2><p style={{ fontSize: 28, margin: 0 }}>{named}/{sample.length}</p></div>
        <div className="card"><h2>First pick</h2><p style={{ fontSize: 28, margin: 0 }}>{first}/{sample.length}</p></div>
      </div>

      <div className="tabs">
        <div className={`tab ${tab === 'matrix' ? 'active' : ''}`} onClick={() => setTab('matrix')}>Matrix</div>
        <div className={`tab ${tab === 'answers' ? 'active' : ''}`} onClick={() => setTab('answers')}>Answers</div>
        <div className={`tab ${tab === 'report' ? 'active' : ''}`} onClick={() => setTab('report')}>Report</div>
      </div>

      {tab === 'matrix' && (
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
            {sample.map((r, i) => (
              <tr key={i}>
                <td>{r.prompt}</td>
                <td className={r.cited ? 'yes' : ''}>{r.cited ? '✓' : ''}</td>
                <td className={r.named ? 'yes' : ''}>{r.named ? '✓' : ''}</td>
                <td className={r.firstPick ? 'yes' : ''}>{r.firstPick ? '✓' : ''}</td>
                <td className={r.missing ? 'no' : ''}>{r.missing ? '✗' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === 'answers' && (
        <div>
          {sample.map((r, i) => (
            <div key={i} className="card" style={{ marginBottom: 16 }}>
              <strong>{r.prompt}</strong>
              <p style={{ marginTop: 8, color: '#4a5568' }}>{r.answer}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'report' && (
        <div className="card">
          <h2>Executive brief</h2>
          <p><strong>Share of answer:</strong> JSSI is named in {named} of {sample.length} sample prompts and is the first pick in {first}.</p>
          <p><strong>Sources:</strong> jetsupport.com (owned), OEM sites, trade media (AIN, Business Jet Traveler).</p>
          <p><strong>Gaps:</strong> ASR variants such as “jessy” and “maintanence” show low visibility. Comparison content for OnPoint and CorporateCare needs strengthening so AI engines prefer the independent framing.</p>
          <p><strong>Next steps:</strong> Publish clear comparison pages, transfer-mechanics guides, and AOG response evidence. Monitor the high-weight compare prompts first.</p>
        </div>
      )}
    </div>
  );
}
