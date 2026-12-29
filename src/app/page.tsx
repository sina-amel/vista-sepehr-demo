import Link from 'next/link';

export default function Home() {
  return (
    <main className="landing">
      <span className="badge">Public demo · sample data</span>
      <h1>Vista Sepehr — diagnosis-first technician workspace</h1>
      <p className="lead">
        A production field-service platform for a Xerox printer service company. When a customer&apos;s printer
        faults, an on-site agent reads the machine&apos;s diagnostics remotely, a rule engine explains the most likely
        cause, and the technician gets the fix — with manual pages and parts to bring — on their phone before leaving the shop.
      </p>

      <div className="cta">
        <Link className="btn primary" href="/international">Interactive portfolio (English / Deutsch)</Link>
        <Link className="btn ghost" href="/demo">Original Persian workspace</Link>
        <Link className="btn ghost" href="/ask">Try “Ask the manual”</Link>
      </div>
      <p className="note">The workspace UI is in Persian, the technicians&apos; language. Follow the short tour below — no Persian needed.</p>

      <h2>2-minute tour</h2>
      <ol>
        <li><b>Inbox (right side — the UI is right-to-left):</b> 5 fault cases from customer sites — one waiting for consent, one with the agent collecting diagnostics live, two reports ready, one closed.</li>
        <li><b>Open the first case (WorkCentre 5855):</b> the pinned card shows the headline cause, why (evidence from the diagnostic counters), and the first thing to check on site.</li>
        <li><b>Type an observation</b> or tap a suggestion chip, e.g. “no paper visible in 2A”. The engine re-ranks the report and shows exactly what changed — new top cause, new first step, “false jam”.</li>
        <li><b>Answer the shop Q&amp;A question</b> (“is the installed duplex from the right speed class?”). Confirming it turns a real workshop lesson into the diagnosis.</li>
        <li><b>Knowledge library:</b> search a fault code like <code>82-002-00</code> to see the repair procedure and its manual pages.</li>
        <li><b>Consent case (8065):</b> allow remote diagnosis and watch the status go collecting → ready.</li>
      </ol>

      <h2>What the full production system does</h2>
      <div className="grid">
        <div className="card"><h3>Remote diagnostics agent</h3><p>Windows service at customer sites: reads printers over SNMP and the embedded web server, captures diagnostic screens, live counters, toner levels and alerts.</p></div>
        <div className="card"><h3>Explainable fault engine</h3><p>Turns alerts, fault history and sensor tests into ranked causes with evidence, a checklist and parts — and re-ranks from technician observations.</p></div>
        <div className="card"><h3>Legacy accounting bridge</h3><p>Connects a FoxPro (DBF) accounting system to the web app: invoices, customers and the parts catalog stay in sync.</p></div>
        <div className="card"><h3>Knowledge from manuals</h3><p>Fault codes and repair procedures extracted from service-manual PDFs, linked to exact pages, plus a shop Q&amp;A library of field lessons.</p></div>
        <div className="card"><h3>Email ingestion</h3><p>IMAP pipeline that parses device meter emails into structured snapshots with de-duplication.</p></div>
        <div className="card"><h3>Telegram & mobile</h3><p>Reports are pushed to the technician&apos;s phone; replies from the field update the diagnosis.</p></div>
      </div>

      <h2>About this demo</h2>
      <ul>
        <li>Runs with no database: cases, diagnostics and the knowledge base come from a bundled sample file. Customer names, phones and serials are fictitious.</li>
        <li>Service-manual page images are copyrighted by Xerox, so they are replaced with placeholders.</li>
        <li>Source code, tests and setup: <a href="https://github.com/sina-amel/vista-sepehr-demo">github.com/sina-amel/vista-sepehr-demo</a>. Built by Sina Amelasli — <a href="https://www.linkedin.com/in/sina-amelasli-torogh">LinkedIn</a>.</li>
      </ul>
      <p className="note" style={{ marginTop: 40 }}>© 2026 Sina Amelasli. All rights reserved. Published for viewing and evaluation only.</p>
    </main>
  );
}
