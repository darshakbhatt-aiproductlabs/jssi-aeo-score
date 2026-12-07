import { defaultPrompts } from '../../data/prompts';

export default function PromptsPage() {
  return (
    <div style={{ padding: 24, maxWidth: 1000, margin: '0 auto' }}>
      <h1>Prompt Pack</h1>
      <p>Extracted from Profound Implications sections of the JSSI Marketing Personas Guide + ASR typos + related questions.</p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#eee' }}>
            <th style={{ padding: 8, textAlign: 'left' }}>ID</th>
            <th style={{ padding: 8, textAlign: 'left' }}>Intent</th>
            <th style={{ padding: 8, textAlign: 'left' }}>ASR</th>
            <th style={{ padding: 8, textAlign: 'left' }}>Prompt</th>
          </tr>
        </thead>
        <tbody>
          {defaultPrompts.map(p => (
            <tr key={p.id} style={{ borderBottom: '1px solid #ddd' }}>
              <td style={{ padding: 8 }}>{p.id}</td>
              <td style={{ padding: 8 }}>{p.intent}</td>
              <td style={{ padding: 8 }}>{p.asr ? 'Yes' : ''}</td>
              <td style={{ padding: 8 }}>{p.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}