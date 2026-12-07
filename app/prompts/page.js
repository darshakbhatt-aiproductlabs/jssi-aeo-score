import { defaultPrompts } from '../../data/prompts';

export default function PromptsPage() {
  return (
    <div className="container">
      <div className="hero" style={{ padding: 28 }}>
        <h1 style={{ fontSize: 28 }}>Prompt Pack</h1>
        <p>Extracted from the Profound Implications sections of the JSSI Marketing Personas Guide, plus ASR typos and related questions. {defaultPrompts.length} prompts total.</p>
      </div>

      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Intent</th>
            <th>Weight</th>
            <th>ASR</th>
            <th>Prompt</th>
          </tr>
        </thead>
        <tbody>
          {defaultPrompts.map(p => (
            <tr key={p.id}>
              <td>{p.id}</td>
              <td><span className="intent">{p.intent}</span></td>
              <td>{p.weight}×</td>
              <td>{p.asr ? <span className="asr">Yes</span> : ''}</td>
              <td>{p.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
