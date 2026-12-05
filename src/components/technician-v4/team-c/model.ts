// مدلِ «رشتهٔ گفتگو»ی هر پرونده: رویدادها (پیام‌ها) + نسخه‌های گزارش.
// در نسخهٔ واقعی همین ساختار از پاسخِ /api/staff/fault-cases (action: get) ساخته می‌شود:
// created_at/trigger → opened، consent_at/consent_by → consent، diag_command → agent، report → report، observations → obs، closed_at → closed.
import { demo, type CaseStatus, type DemoCase, type FaultReport, type Observation } from '@/components/technician-v4/demo';

export type Resolution = { codes: string[]; rootCause: string; partsReplaced: string[]; notes: string; by: string };
export type AgentRun = {
  id: string; startedAt: number; duration: number; doneAt: number | null;
  reason: 'seed' | 'consent' | 'rerun';
  /** پرونده‌هایی که در دادهٔ نمایشی تصویرِ دیاگ ندارند: گزارش از هشدارها/EWS ساخته می‌شود */
  simulated: boolean;
};
export type ReportVersion = {
  v: number; report: FaultReport; at: string;
  reason: 'preliminary' | 'diag' | 'observation' | 'rerun' | 'final';
};

type Base = { id: string; at: string };
export type Ev =
  | (Base & { t: 'opened' })
  | (Base & { t: 'history'; caseId: string })
  | (Base & { t: 'consent-ask' })
  | (Base & { t: 'consent'; by: string })
  | (Base & { t: 'agent'; run: AgentRun })
  | (Base & { t: 'report'; v: number })
  | (Base & { t: 'obs'; obs: Observation })
  | (Base & { t: 'rerank'; from: number; to: number; trigger: 'observation' | 'diag' | 'rerun' })
  | (Base & { t: 'lookup'; query: string })
  | (Base & { t: 'note'; text: string; icon: 'phone' | 'info' })
  | (Base & { t: 'closed'; resolution: Resolution });
export type EvType = Ev['t'];

export type CaseState = {
  id: string;
  status: CaseStatus;
  consentBy: string | null;
  observations: Observation[];
  versions: ReportVersion[];
  events: Ev[];
  /** زمانِ (نمایشیِ) آخرین بازدید؛ پیام‌های بعد از آن «خوانده‌نشده»اند */
  readAt: number;
  /** readAt در لحظهٔ بازکردنِ رشته — برای خطِ «پیام‌های تازه» و جایی که رشته باز می‌شود */
  openReadAt: number;
  /** تیک‌های چک‌لیست (کلید = متنِ قدم) */
  checks: Record<string, boolean>;
  /** جوابِ «نه»ی تکنسین به پرسشِ کتابخانه (موتور جوابِ منفی را نگه نمی‌دارد؛ این فقط برای نمایش است) */
  tipAnswers: Record<string, string>;
  runId: string | null;
  diagRan: boolean;
  resolution: Resolution | null;
  closedAt: string | null;
  updatedAt: string;
};

/** پیام‌هایی که از طرفِ دستیار/دستگاه است و در شمارشِ «خوانده‌نشده» می‌آید */
export const ASSISTANT_EVENTS: EvType[] = ['opened', 'consent-ask', 'agent', 'report', 'rerank', 'closed', 'history'];

const iso = (ms: number) => new Date(ms).toISOString();

export function seedCase(c: DemoCase): CaseState {
  const t0 = Date.parse(c.createdAt);
  const tU = Date.parse(c.updatedAt);
  const id = (s: string) => `${c.id}:${s}`;
  const events: Ev[] = [{ t: 'opened', id: id('opened'), at: c.createdAt }];
  // پرونده‌های بستهٔ قبلیِ همین دستگاه → «تعمیرِ قبلی» در همین رشته
  for (const p of demo.cases) {
    if (p.id === c.id || p.device.serial !== c.device.serial || p.status !== 'closed') continue;
    if (Date.parse(p.closedAt || p.updatedAt) >= t0) continue;
    events.push({ t: 'history', id: id(`hist-${p.id}`), at: iso(t0 + 2_000), caseId: p.id });
  }
  const versions: ReportVersion[] = [];
  let runId: string | null = null;
  let readAt = t0 - 1;
  let observations: Observation[] = [];
  const agent = (start: number, end: number | null, duration: number, simulated: boolean, key = 'agent'): Ev => {
    const run: AgentRun = { id: id(key), startedAt: start, duration, doneAt: end, reason: 'seed', simulated };
    return { t: 'agent', id: id(key), at: iso(start), run };
  };
  const consentBy = c.consentBy || 'تکنسین';

  switch (c.status) {
    case 'awaiting_consent':
    case 'declined': {
      versions.push({ v: 1, report: c.report, at: iso(t0 + 6_000), reason: 'preliminary' });
      events.push({ t: 'report', id: id('r1'), at: iso(t0 + 6_000), v: 1 });
      events.push({ t: 'consent-ask', id: id('ask'), at: iso(t0 + 9_000) });
      break;
    }
    case 'collecting': {
      versions.push({ v: 1, report: c.report, at: iso(t0 + 6_000), reason: 'preliminary' });
      events.push({ t: 'report', id: id('r1'), at: iso(t0 + 6_000), v: 1 });
      events.push({ t: 'consent', id: id('consent'), at: iso(Math.min(tU - 10_000, t0 + 60_000)), by: consentBy });
      // دیاگِ واقعی ۲ تا ۵ دقیقه طول می‌کشد؛ این یکی ~۲ دقیقه بعد از بازشدنِ صفحه تمام می‌شود
      const ev = agent(tU, null, 5 * 60_000, true);
      events.push(ev);
      runId = ev.t === 'agent' ? ev.run.id : null;
      readAt = tU + 1;
      break;
    }
    case 'ready': {
      events.push({ t: 'consent', id: id('consent'), at: iso(t0 + 60_000), by: consentBy });
      events.push(agent(t0 + 70_000, tU - 20_000, tU - 20_000 - (t0 + 70_000), false));
      versions.push({ v: 1, report: c.report, at: c.updatedAt, reason: 'diag' });
      events.push({ t: 'report', id: id('r1'), at: c.updatedAt, v: 1 });
      // گزارشِ امروز هنوز دیده نشده؛ گزارشِ دیروز را تکنسین دیده و منتظرِ رفتن است
      readAt = tU > Date.parse(demo.generatedAt) - 6 * 3_600_000 ? t0 - 1 : tU + 3_600_000;
      break;
    }
    case 'closed': {
      const tC = Date.parse(c.closedAt || c.updatedAt);
      const span = Math.max(60_000, tC - t0);
      events.push({ t: 'consent', id: id('consent'), at: iso(t0 + 30_000), by: consentBy });
      events.push(agent(t0 + 40_000, t0 + span * 0.15, span * 0.15 - 40_000, false));
      // دادهٔ نمایشی: زمانِ مشاهده‌ها بعد از بستن ثبت شده؛ در رشته به ترتیبِ منطقی (بینِ باز و بسته) می‌آیند
      observations = (c.observations || []).map((o, i, all) => ({ ...o, at: iso(t0 + span * (0.35 + (0.4 * i) / Math.max(1, all.length))) }));
      observations.forEach((o, i) => events.push({ t: 'obs', id: id(`obs${i}`), at: o.at, obs: o }));
      versions.push({ v: 1, report: c.report, at: iso(t0 + span * 0.82), reason: 'final' });
      events.push({ t: 'report', id: id('r1'), at: iso(t0 + span * 0.82), v: 1 });
      if (c.resolution) events.push({ t: 'closed', id: id('closed'), at: iso(tC), resolution: c.resolution });
      readAt = tC + 1;
      break;
    }
  }
  return {
    id: c.id, status: c.status, consentBy: c.status === 'awaiting_consent' ? null : consentBy, observations, versions, events,
    readAt, openReadAt: readAt, checks: {}, tipAnswers: {}, runId, diagRan: false, resolution: c.resolution || null,
    closedAt: c.closedAt || null, updatedAt: c.updatedAt,
  };
}

export const seedAll = (): Record<string, CaseState> =>
  Object.fromEntries(demo.cases.map((c) => [c.id, seedCase(c)]));

export const latestVersion = (cs: CaseState): ReportVersion | null => cs.versions[cs.versions.length - 1] || null;
export const unreadCount = (cs: CaseState): number =>
  cs.events.filter((e) => Date.parse(e.at) > cs.readAt && ASSISTANT_EVENTS.includes(e.t)).length;
export const runOf = (cs: CaseState) => {
  const ev = cs.events.find((e) => e.t === 'agent' && e.run.id === cs.runId);
  return ev && ev.t === 'agent' ? ev.run : null;
};

/** مرحله‌های Agent در دیاگ (برای کارتِ پیشرفت) */
export const AGENT_STEPS = [
  'وصل‌شدن به Agentِ مشتری',
  'ورود به حالتِ سرویس (دیاگ)',
  'عکس از پیامِ خطای روی صفحه',
  'dC120 — شمارندهٔ خطاها',
  'dC122 — تاریخچهٔ خطاها',
  'dC135 — عمرِ قطعات',
  'خروج از دیاگ و ساختنِ گزارش',
];
export const agentProgress = (run: AgentRun, nowMs: number): number =>
  run.doneAt ? 1 : Math.max(0.02, Math.min(0.99, (nowMs - run.startedAt) / run.duration));
export const agentStep = (p: number): number => Math.min(AGENT_STEPS.length - 1, Math.floor(p * AGENT_STEPS.length));
