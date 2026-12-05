'use client';
import Link from 'next/link';
import { useState } from 'react';
import '@/components/technician-v4/demo';
import { search, type Hit } from '@/lib/ask/retrieve';
import { retrievalAnswer } from '@/lib/ask/answer';

type Result = { answer: string; mode: 'llm' | 'retrieval'; sources: Hit[] };

const EXAMPLES = ['82-002-00 paper jam but no paper in the duplex', '303-308 flash failure', 'Tray 1 is empty 07-544', 'fuser error after power cut'];

// Retrieval always runs in the browser, so the page works on static hosting.
// When a server with ANTHROPIC_API_KEY is available, /api/ask adds an LLM answer grounded in the same sources.
async function llmAnswer(question: string): Promise<Result | null> {
  if (process.env.NEXT_PUBLIC_STATIC_EXPORT === '1') return null;
  try {
    const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) });
    if (!r.ok) return null;
    const data = (await r.json()) as Result;
    return data.mode === 'llm' ? data : null;
  } catch {
    return null;
  }
}

export default function AskPage() {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);

  async function ask(question: string) {
    setQ(question);
    setBusy(true);
    const hits = search(question);
    setRes({ answer: retrievalAnswer(question, hits), mode: 'retrieval', sources: hits });
    const llm = hits.length ? await llmAnswer(question) : null;
    if (llm) setRes(llm);
    setBusy(false);
  }

  return (
    <main className="ask">
      <p><Link href="/">← Back</Link></p>
      <h1>Ask the manual</h1>
      <p className="src">Type a fault code or a symptom. The assistant retrieves matching repair procedures (RAP), status codes and shop notes. With an API key on a server, an LLM then answers only from those sources; otherwise you see the retrieved entries.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) ask(q.trim()); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. 82-002-00 jam, no paper visible" aria-label="Question" />
        <button disabled={busy}>{busy ? 'Thinking…' : 'Ask'}</button>
      </form>
      <div className="chips">{EXAMPLES.map((e) => <button key={e} type="button" onClick={() => ask(e)}>{e}</button>)}</div>
      {res && (
        <section style={{ marginTop: 20 }}>
          <div className="answer">{res.answer}</div>
          <p className="src">Mode: {res.mode === 'llm' ? 'LLM answer grounded in sources' : 'retrieval only'}</p>
          <ul className="src">
            {res.sources.map((s) => (
              <li key={s.id}>
                <code>{s.id}</code> {s.title}
                {s.pages.length > 0 && s.series && <> — manual {s.series}, page {s.pages.join(', ')}</>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
