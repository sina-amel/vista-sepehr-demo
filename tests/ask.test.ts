import { describe, expect, it, vi, afterEach } from 'vitest';
import '@/components/technician-v4/demo';
import { buildIndex, extractCodes, search } from '@/lib/ask/retrieve';
import { answer, retrievalAnswer } from '@/lib/ask/answer';

afterEach(() => { vi.unstubAllEnvs(); });

describe('Ask the manual — retrieval', () => {
  it('extracts fault codes from free text, including Persian digits', () => {
    expect(extractCodes('jam 82-002-00 and ۳۰۳-۳۰۸')).toEqual(['82-002', '303-308']);
  });

  it('indexes RAPs, status codes and shop notes', () => {
    const kinds = new Set(buildIndex().map((p) => p.kind));
    expect(kinds).toEqual(new Set(['rap', 'status', 'tip']));
  });

  it('ranks an exact fault-code match first', () => {
    const hits = search('303-308 flash failure');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].code?.startsWith('303-308')).toBe(true);
  });

  it('returns nothing for an unrelated question', () => {
    expect(search('zzqx unrelated')).toEqual([]);
  });
});

describe('Ask the manual — answer', () => {
  it('works offline without an API key', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const hits = search('303-308');
    const res = await answer('303-308', hits);
    expect(res.mode).toBe('retrieval');
    expect(res.answer).toContain('303-308');
  });

  it('sends only the retrieved sources to the LLM and returns its text', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    const hits = search('303-308');
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ content: [{ type: 'text', text: 'Check the flash [x]' }] }), { status: 200 }));
    const res = await answer('303-308', hits, fetchMock as unknown as typeof fetch);
    expect(res.mode).toBe('llm');
    expect(res.answer).toBe('Check the flash [x]');
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.messages[0].content).toContain(hits[0].id);
  });

  it('falls back to retrieval when the API fails', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key');
    const hits = search('303-308');
    const res = await answer('303-308', hits, (async () => new Response('err', { status: 500 })) as unknown as typeof fetch);
    expect(res.mode).toBe('retrieval');
  });

  it('explains when nothing matched', () => {
    expect(retrievalAnswer('x', [])).toMatch(/No matching/);
  });
});
