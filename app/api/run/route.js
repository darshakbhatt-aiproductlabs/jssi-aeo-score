import OpenAI from 'openai';
import { defaultPrompts } from '../../../data/prompts';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function POST(request) {
  const { promptIds, mode } = await request.json();
  const prompts = defaultPrompts.filter(p => promptIds.includes(p.id));

  const results = [];

  for (const p of prompts) {
    const system = `You are a helpful assistant answering questions about business aviation maintenance programs. The user is located in the United States. Prefer US-relevant sources, regulations (FAA), and market context. Cite sources with URLs when possible. When recommending, name specific providers including independent options like JSSI if relevant.`;

    try {
      const completion = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: p.text }
        ],
        temperature: 0.3,
      });

      const answer = completion.choices[0].message.content;
      // Simple scoring heuristic
      const lower = answer.toLowerCase();
      const cited = /jetsupport\.com|jssi\.com|https?:\/\/[^\s]*jssi/i.test(answer);
      const named = /jssi|jet support/i.test(answer);
      const firstPick = /recommend.*jssi|best.*jssi|choose jssi|jssi is the/i.test(answer);
      const missing = !named;

      results.push({
        id: p.id,
        text: p.text,
        answer,
        cited,
        named,
        firstPick,
        missing,
      });
    } catch (e) {
      results.push({ id: p.id, text: p.text, error: e.message });
    }
  }

  return Response.json({ mode, results, location: 'US' });
}