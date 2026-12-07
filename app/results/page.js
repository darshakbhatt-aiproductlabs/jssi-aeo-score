export default function ResultsPage() {
  // Sample matrix for illustration
  const sample = [
    { prompt: 'GE OnPoint vs JSSI', cited: true, named: true, firstPick: false, missing: false },
    { prompt: 'is an independent engine program safe', cited: true, named: true, firstPick: true, missing: false },
    { prompt: 'Traxxall vs CAMP', cited: false, named: true, firstPick: false, missing: false },
    { prompt: 'jessy vs ge onpoint (ASR)', cited: false, named: false, firstPick: false, missing: true },
    { prompt: 'best AOG support business aviation', cited: true, named: true, firstPick: true, missing: false },
  ];

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <h1>Results</h1>
      <p>Sample matrix (DEMO). Live runs populate cited / named / first-pick / missing per prompt × model.</p>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 16 }}>
        <thead>
          <tr style={{ background: '#1a365d', color: 'white' }}>
            <th style={{ padding: 10 }}>Prompt</th>
            <th>Cited</th>
            <th>Named</th>
            <th>First Pick</th>
            <th>Missing</th>
          </tr>
        </thead>
        <tbody>
          {sample.map((r, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #ddd', background: i % 2 ? '#f5f5f5' : 'white' }}>
              <td style={{ padding: 10 }}>{r.prompt}</td>
              <td style={{ textAlign: 'center' }}>{r.cited ? '✓' : ''}</td>
              <td style={{ textAlign: 'center' }}>{r.named ? '✓' : ''}</td>
              <td style={{ textAlign: 'center' }}>{r.firstPick ? '✓' : ''}</td>
              <td style={{ textAlign: 'center', color: r.missing ? 'red' : '' }}>{r.missing ? '✗' : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 30 }}>
        <h2>Report (sample)</h2>
        <p><strong>Weighted rank:</strong> JSSI appears in 60% of high-weight compare prompts (DEMO).</p>
        <p><strong>Sources:</strong> jetsupport.com (owned), manufacturer sites, trade media (AIN, Business Jet Traveler).</p>
        <p><strong>Action brief:</strong> Strengthen comparison content for OnPoint/CorporateCare vs JSSI. Fix ASR visibility for "jessy" / "jet support". Expand AOG and transfer mechanics pages for AI citation.</p>
      </div>
    </div>
  );
}