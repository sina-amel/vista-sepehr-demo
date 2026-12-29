import { buildFaultReport, type ReportInput } from './fault-report';
import type { Observation } from './fault-observations';
import { alertPriority } from './alert-priority';

// Values here are a wholly synthetic replay, not an actual customer or device record.
const now = new Date('2026-07-20T12:00:00Z');
const fixture: ReportInput = {
  device: { model: 'Xerox WorkCentre 5855', serial: 'SYNTHETIC-DEMO' },
  triggerAlerts: [], activeAlerts: [
    { code: '82-002-00', message: 'Paper jam in Area 2. Print and copy services are disabled.', severity: 'info', category: 'user_action' },
  ],
  ewsAlerts: [], supplies: [], diag: {
    dc120: [{ code: '341-371-00', count: 40 }],
    dc122: Array.from({ length: 8 }, (_, i) => ({ code: '341-371-00', at: '2026-07-20T10:' + String(50-i) + ':00Z', copyCount: 12345 })),
  },
  diagImages: {}, diagError: null, diagSkipped: null, ewsMissing: false, triggerNote: null,
  knowledge: {
    '341-371-00': { code: '341-371-00', titleEn: 'CRUM communication fault', titleFa: null, solutionEn: null, manualRef: null },
    '82-002-00': { code: '82-002-00', titleEn: 'Area 2 paper jam', titleFa: null, solutionEn: null, manualRef: null, paperHigh: true, components: [
      { code: '083-160', name: 'duplex sensor', ref: null, kind: 'sensor', connectors: [], replace: null },
    ] },
  }, pastFixes: [],
};
export const observationOptions = ['none', 'noPaper', 'sensorHigh'] as const;
export type ObservationOption = typeof observationOptions[number];
export function portfolioReport(option: ObservationOption) {
  const observations: Observation[] = [];
  if (option !== 'none') observations.push({ at: now.toISOString(), by: 'Demo technician', channel: 'panel', text: 'No paper visible in area 2A' });
  if (option === 'sensorHigh') observations.push({ at: now.toISOString(), by: 'Demo technician', channel: 'panel', text: '083-160 always High' });
  return buildFaultReport({ ...fixture, observations }, now);
}
// This is the saved, historical readout of Sina's workshop B8155 pilot,
// separate from the synthetic case above. It is not live alerting or dispatch evidence.
export const pilot = { model: 'Xerox AltaLink B8155', meter: 182, toner: 36, drum: 100, trayWarnings: 5, cloudWarnings: 1 } as const;
export const pilotTriage = [
  ...Array.from({ length: pilot.trayWarnings }, (_, i) => alertPriority({ message: 'Tray ' + (i + 1) + ' is empty', severity: 'info' })),
  alertPriority({ message: 'Unable to contact Xerox remote services communication server', severity: 'warning' }),
];
