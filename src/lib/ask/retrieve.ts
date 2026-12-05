// "Ask the manual" — retrieval step.
// Builds a small searchable index from the same knowledge the technician workspace uses:
//   - RAP library (repair procedures from the service manuals: code, title, manual pages)
//   - status-code table (machine message, reason, linked RAPs)
//   - the shop's Q&A library (field lessons the manual does not cover)
// Scoring is a lightweight keyword score with a strong boost for exact fault-code matches,
// which is what technicians type most often ("82-002-00", "310-330").
import { demo, type RapEntry, type StatusCode } from '@/components/technician-v4/demo-core';
import { FIELD_TIPS } from '@/lib/field-knowledge';
import { normalizeFaultCode, shortFaultCode } from '@/lib/fault-report';

export type Passage = {
  id: string;
  kind: 'rap' | 'status' | 'tip';
  code: string | null;
  series: string | null;
  title: string;
  text: string;
  pages: number[];
};

export type Hit = Passage & { score: number };

const STOP = new Set(['the', 'a', 'an', 'is', 'are', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'my', 'it', 'what', 'how', 'why', 'does', 'do', 'i', 'me', 'this', 'that', 'be', 'when', 'there', 'no']);

/** Fault codes in free text: "82-002-00", "310-330", "۰۷-۵۴۴" (Persian digits are normalized). */
export function extractCodes(text: string): string[] {
  const norm = normalizeFaultCode(text.replace(/\s+/g, ' ')).replace(/-/g, '-');
  const found = norm.match(/\b\d{2,3}[A-Z]?-\d{3}(?:-\d{2})?\b/g) || [];
  return Array.from(new Set(found.map(shortFaultCode)));
}

export function tokenize(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

export function buildIndex(raps: RapEntry[] = demo.rapLibrary, statuses: StatusCode[] = demo.statusCodes): Passage[] {
  const out: Passage[] = [];
  for (const r of raps) {
    out.push({
      id: `rap:${r.series}:${r.code}`,
      kind: 'rap',
      code: r.code,
      series: r.imageSeries || r.series,
      title: `${r.code} RAP — ${r.titleEn}`,
      text: [r.titleEn, r.titleFa].filter(Boolean).join(' / '),
      pages: r.pages?.length ? r.pages : [r.page],
    });
  }
  for (const s of statuses) {
    out.push({
      id: `status:${s.series}:${s.code}`,
      kind: 'status',
      code: s.code,
      series: s.series,
      title: `${s.code} status code (${s.series})`,
      text: `${s.message} Reason: ${s.reason}${s.raps.length ? ` Related RAPs: ${s.raps.join(', ')}` : ''}`,
      pages: [],
    });
  }
  for (const t of FIELD_TIPS) {
    out.push({
      id: `tip:${t.id}`,
      kind: 'tip',
      code: t.codes[0] ?? null,
      series: null,
      title: `Shop Q&A: ${t.id}`,
      text: `Q: ${t.question}\nA: ${t.answer}${t.fix ? `\nFix: ${t.fix}` : ''}\nCodes: ${t.codes.join(', ')}`,
      pages: [],
    });
  }
  return out;
}

export function search(query: string, index: Passage[] = buildIndex(), k = 6): Hit[] {
  const codes = extractCodes(query);
  const terms = tokenize(query);
  const hits: Hit[] = [];
  for (const p of index) {
    let score = 0;
    const pCodes = p.kind === 'tip' ? p.text.match(/\d{2,3}[A-Z]?-\d{3}(?:-\d{2})?/g) || [] : p.code ? [p.code] : [];
    const pShort = pCodes.map(shortFaultCode);
    for (const c of codes) if (pShort.includes(c)) score += 10;
    const hay = `${p.title} ${p.text}`.toLowerCase();
    for (const t of terms) if (hay.includes(t)) score += t.length > 4 ? 1.5 : 1;
    if (score > 0) hits.push({ ...p, score });
  }
  hits.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return hits.slice(0, k);
}
