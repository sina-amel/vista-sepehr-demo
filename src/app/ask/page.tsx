'use client';
import { useState } from 'react';

type Source = { id: string; title: string; series: string | null; pages: number[] };
type Result = { answer: string; mode: 'llm' | 'retrieval'; sources: Source[] };

const EXAMPLES = ['82-002-00 paper jam but no paper in the duplex', '303-308 flash failure', 'Tray 1 is empty 07-544', 'fuser error after power cut'];

export default function AskPage() {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);

  async function ask(question: string) {
    setQ(question);
    setBusy(true);
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question }) });
      setRes(await r.json());
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="ask">
      <p><a href="/">← Back</a></p>
      <h1>Ask the manual</h1>
      <p className="src">Type a fault code or a symptom. The assistant retrieves matching repair procedures (RAP), status codes and shop notes, then answers only from them (LLM mode needs an API key; otherwise you see the retrieved entries).</p>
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
                {s.pages.length > 0 && s.series && <> — <a href={`/manual-pages/${s.series}/${s.pages[0]}.jpg`} target="_blank">page {s.pages[0]}</a></>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
