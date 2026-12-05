// The fault engine re-ranks a report from what the technician sees on site.
// These tests replay the real WorkCentre 5855 case (sample data) observation by observation.
import { describe, expect, it } from 'vitest';
import { demo, liveReport, newObservation } from '@/components/technician-v4/demo';

const c5855 = () => {
  const c = demo.cases.find((x) => x.id === 'case-5855');
  if (!c) throw new Error('sample case missing');
  return c;
};
const report = (...texts: string[]) => liveReport(c5855(), texts.map((t) => newObservation(t)));

describe('fault engine — WorkCentre 5855 sample case', () => {
  it('without observations, ranks the chronic CRUM communication fault first', () => {
    const r = report();
    expect(r.findings[0].code).toContain('341-371-00');
    expect(r.checklist.length).toBeGreaterThan(0);
  });

  it('"no paper visible in area 2A" promotes the jam to a false jam and asks the shop Q&A question', () => {
    const r = report('کاغذی توی 2A نمی‌بینم');
    expect(r.findings[0].code).toBe('82-002-00');
    expect(r.headline).toContain('کاذب');
    expect(r.checklist[0].startsWith('❓')).toBe(true);
  });

  it('a sensor reading stuck High points the first step at that sensor', () => {
    const r = report('083-160 همیشه High است');
    expect(r.findings[0].code).toBe('82-002-00');
    expect(r.checklist[0].startsWith('083-160')).toBe(true);
  });

  it('a fix reported by the technician confirms the workshop lesson as the root cause', () => {
    const r = report('دوبلکس ۵۸۷۵ گذاشته بودم؛ یه دوبلکس سالم ۵۸۵۵ گذاشتم درست شد');
    expect(r.headline.startsWith('✅')).toBe(true);
    expect(r.tips?.some((t) => t.id === 'wc58-duplex-speed-class-45-55' && t.confirmed)).toBe(true);
  });

  it('is deterministic for the same input', () => {
    const a = report('کاغذی توی 2A نمی‌بینم');
    const b = report('کاغذی توی 2A نمی‌بینم');
    expect(a.findings.map((f) => f.code)).toEqual(b.findings.map((f) => f.code));
  });
});
