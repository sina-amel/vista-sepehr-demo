// "Ask the manual" — generation step.
// With ANTHROPIC_API_KEY set, the retrieved passages are sent to Claude with an instruction to answer
// only from them and cite their ids. Without a key, a deterministic answer is built from the passages,
// so the demo always works offline.
import type { Hit } from './retrieve';

export type AskResult = { answer: string; mode: 'llm' | 'retrieval'; sources: Hit[] };

export function formatContext(hits: Hit[]): string {
  return hits
    .map((h) => `[${h.id}] ${h.title}${h.pages.length ? ` (manual ${h.series} p.${h.pages.join(',')})` : ''}\n${h.text}`)
    .join('\n\n');
}

export function retrievalAnswer(question: string, hits: Hit[]): string {
  if (!hits.length) return 'No matching fault code, repair procedure or shop note was found. Try a fault code such as 82-002-00 or a short symptom in English.';
  const lines = hits.slice(0, 4).map((h) => {
    const page = h.pages.length ? ` — manual ${h.series}, page ${h.pages.join(', ')}` : '';
    return `• ${h.title}${page}\n  ${h.text.split('\n')[0]}`;
  });
  return `Most relevant entries for “${question}”:\n\n${lines.join('\n\n')}`;
}

export async function answer(question: string, hits: Hit[], fetchImpl: typeof fetch = fetch): Promise<AskResult> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || !hits.length) return { answer: retrievalAnswer(question, hits), mode: 'retrieval', sources: hits };

  const system =
    'You are a service assistant for Xerox printer technicians. Answer ONLY from the provided sources. ' +
    'Cite the source ids in square brackets, e.g. [rap:B8090:303-308-00]. Give the most likely cause, the first check to do on site, ' +
    'and the manual pages to open. If the sources do not contain the answer, say so. Keep it under 150 words. ' +
    'Answer in the language of the question.';
  const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
      max_tokens: 600,
      system,
      messages: [{ role: 'user', content: `Sources:\n${formatContext(hits)}\n\nQuestion: ${question}` }],
    }),
  });
  if (!res.ok) return { answer: retrievalAnswer(question, hits), mode: 'retrieval', sources: hits };
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
  return { answer: text || retrievalAnswer(question, hits), mode: text ? 'llm' : 'retrieval', sources: hits };
}
