import { describe, expect, it } from 'vitest';
import { normalizeFaultCode, shortFaultCode } from '@/lib/fault-report';

describe('fault code normalization', () => {
  it('treats dots, spaces and dashes the same', () => {
    expect(normalizeFaultCode('303.450.00')).toBe('303-450-00');
    expect(normalizeFaultCode(' 303 450 00 ')).toBe('303-450-00');
  });

  it('converts Persian digits typed on a phone keyboard', () => {
    expect(normalizeFaultCode('۸۲-۰۰۲-۰۰')).toBe('82-002-00');
  });

  it('groups full and short codes under the same key', () => {
    expect(shortFaultCode('82-002-00')).toBe('82-002');
    expect(shortFaultCode('82-002-09')).toBe('82-002');
    expect(shortFaultCode('310-330')).toBe('310-330');
  });
});
