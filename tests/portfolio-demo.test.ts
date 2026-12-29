import { describe, expect, it } from 'vitest';
import { portfolioReport, pilot, pilotTriage } from '@/lib/portfolio-demo';

describe('international portfolio — isolated synthetic replay', () => {
  it('initial historical fault outranks the active jam', () => {
    expect(portfolioReport('none').findings[0].code).toBe('341-371-00');
  });
  it('an empty-path observation promotes the active jam', () => {
    expect(portfolioReport('noPaper').findings[0].code).toBe('82-002-00');
  });
  it('sensor report adds evidence and keeps the jam first', () => {
    const report = portfolioReport('sensorHigh');
    expect(report.findings[0].code).toBe('82-002-00');
    expect(report.findings[0].evidence.join(' ')).toContain('083-160');
  });
  it('the historical pilot snapshot is separate and informational', () => {
    expect(pilot.meter).toBe(182);
    expect(pilotTriage).toEqual(Array(6).fill('info'));
  });
});
