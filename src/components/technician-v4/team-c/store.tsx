'use client';
// «مغزِ» میز کار: وضعیتِ همهٔ رشته‌ها + کارها. هر کار دقیقاً یکی از actionهای /api/staff/fault-cases است:
//   consent → { action: 'consent', caseId }      rerun → { action: 'rerun', caseId }
//   observe → { action: 'observe', caseId, text }  close → { action: 'close', caseId, codes, rootCause, partsReplaced, notes }
// در این نسخهٔ نمایشی پاسخِ سرور شبیه‌سازی می‌شود (گزارش با liveReport() همین‌جا ساخته می‌شود و Agent چند ثانیه «دیاگ» می‌گیرد).
// برای وصل‌کردن به API کافی است بدنهٔ همین چهار تابع fetch کند و نتیجهٔ get را با reducer ادغام کند.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { demo, newObservation, type DemoCase, type FaultReport, type Observation } from '@/components/technician-v4/demo';
import { seedAll, latestVersion, type AgentRun, type CaseState, type Ev, type ReportVersion, type Resolution } from './model';
import { computeReport, shortModel } from './engine';
import { now, nowIso } from './format';

export const TECH_NAME = demo.technician.name;
export const TECH_BY = `${TECH_NAME} (پنل)`;
const CASES = new Map<string, DemoCase>(demo.cases.map((c) => [c.id, c]));
export const demoCase = (id: string): DemoCase => {
  const c = CASES.get(id);
  if (!c) throw new Error(`پرونده پیدا نشد: ${id}`);
  return c;
};
export const ASSISTANT = 'assistant';

export type Toast = { id: string; text: string; tone: 'info' | 'ok' | 'warn'; caseId?: string };
export type Lookup = { id: string; at: string; query: string };
type State = {
  cases: Record<string, CaseState>;
  active: string | null;
  typing: Record<string, boolean>;
  toasts: Toast[];
  lookups: Lookup[];
};
type Action =
  | { type: 'open'; id: string | null; at: number }
  | { type: 'consent'; id: string; at: string; by: string; run: AgentRun; ids: [string, string] }
  | { type: 'rerun'; id: string; at: string; run: AgentRun; evId: string }
  | { type: 'agentDone'; id: string; runId: string; at: string; report: FaultReport; evId: string }
  | { type: 'obs'; id: string; obs: Observation; evId: string; tipAnswer?: { tipId: string; label: string } }
  | { type: 'typing'; id: string; on: boolean }
  | { type: 'rerank'; id: string; at: string; report: FaultReport; evId: string }
  | { type: 'close'; id: string; at: string; resolution: Resolution; evId: string }
  | { type: 'check'; id: string; key: string }
  | { type: 'lookup'; id: string; at: string; query: string; evId: string }
  | { type: 'note'; id: string; at: string; text: string; evId: string }
  | { type: 'toast'; toast: Toast }
  | { type: 'dismiss'; tid: string };

function addEvents(state: State, id: string, cs: CaseState, evs: Ev[], patch: Partial<CaseState> = {}): State {
  const last = evs[evs.length - 1];
  const next: CaseState = { ...cs, ...patch, events: [...cs.events, ...evs], updatedAt: last ? last.at : cs.updatedAt };
  if (state.active === id && last) next.readAt = Math.max(next.readAt, Date.parse(last.at) + 1);
  return { ...state, cases: { ...state.cases, [id]: next } };
}
function pushVersion(cs: CaseState, report: FaultReport, at: string, reason: ReportVersion['reason']): { versions: ReportVersion[]; from: number; to: number } {
  const to = cs.versions.length + 1;
  return { versions: [...cs.versions, { v: to, report, at, reason }], from: to - 1, to };
}

function reducer(state: State, a: Action): State {
  switch (a.type) {
    case 'open': {
      if (!a.id || a.id === ASSISTANT || !state.cases[a.id]) return { ...state, active: a.id };
      const cs = state.cases[a.id];
      // openReadAt: «تا کجا دیده بود» را نگه می‌داریم تا رشته همان‌جا باز شود و خطِ «پیام‌های تازه» بماند
      return { ...state, active: a.id, cases: { ...state.cases, [a.id]: { ...cs, openReadAt: cs.readAt, readAt: Math.max(cs.readAt, a.at) } } };
    }
    case 'consent': {
      const cs = state.cases[a.id];
      if (!cs || (cs.status !== 'awaiting_consent' && cs.status !== 'declined')) return state;
      return addEvents(state, a.id, cs, [
        { t: 'consent', id: a.ids[0], at: a.at, by: a.by },
        { t: 'agent', id: a.ids[1], at: a.at, run: a.run },
      ], { status: 'collecting', consentBy: a.by, runId: a.run.id });
    }
    case 'rerun': {
      const cs = state.cases[a.id];
      if (!cs || cs.status === 'collecting' || cs.status === 'closed') return state;
      return addEvents(state, a.id, cs, [{ t: 'agent', id: a.evId, at: a.at, run: a.run }], { status: 'collecting', runId: a.run.id });
    }
    case 'agentDone': {
      const cs = state.cases[a.id];
      if (!cs || cs.runId !== a.runId) return state;
      const doneAt = Date.parse(a.at);
      const events = cs.events.map((e) => (e.t === 'agent' && e.run.id === a.runId ? { ...e, run: { ...e.run, doneAt } } : e));
      const run = events.find((e) => e.t === 'agent' && e.run.id === a.runId);
      const reason = run && run.t === 'agent' && run.run.reason === 'rerun' ? 'rerun' : 'diag';
      const pv = pushVersion(cs, a.report, a.at, reason);
      const ev: Ev = pv.from ? { t: 'rerank', id: a.evId, at: a.at, from: pv.from, to: pv.to, trigger: reason } : { t: 'report', id: a.evId, at: a.at, v: pv.to };
      return addEvents(state, a.id, { ...cs, events }, [ev], { status: 'ready', runId: null, diagRan: true, versions: pv.versions });
    }
    case 'obs': {
      const cs = state.cases[a.id];
      if (!cs) return state;
      const tipAnswers = a.tipAnswer ? { ...cs.tipAnswers, [a.tipAnswer.tipId]: a.tipAnswer.label } : cs.tipAnswers;
      return addEvents(state, a.id, cs, [{ t: 'obs', id: a.evId, at: a.obs.at, obs: a.obs }], { observations: [...cs.observations, a.obs], tipAnswers });
    }
    case 'typing':
      return { ...state, typing: { ...state.typing, [a.id]: a.on } };
    case 'rerank': {
      const cs = state.cases[a.id];
      if (!cs) return state;
      const pv = pushVersion(cs, a.report, a.at, 'observation');
      const ev: Ev = pv.from ? { t: 'rerank', id: a.evId, at: a.at, from: pv.from, to: pv.to, trigger: 'observation' } : { t: 'report', id: a.evId, at: a.at, v: pv.to };
      return addEvents(state, a.id, cs, [ev], { versions: pv.versions });
    }
    case 'close': {
      const cs = state.cases[a.id];
      if (!cs || cs.status === 'closed') return state;
      return addEvents(state, a.id, cs, [{ t: 'closed', id: a.evId, at: a.at, resolution: a.resolution }],
        { status: 'closed', resolution: a.resolution, closedAt: a.at, runId: null });
    }
    case 'check': {
      const cs = state.cases[a.id];
      if (!cs) return state;
      return { ...state, cases: { ...state.cases, [a.id]: { ...cs, checks: { ...cs.checks, [a.key]: !cs.checks[a.key] } } } };
    }
    case 'lookup': {
      if (a.id === ASSISTANT) return { ...state, lookups: [...state.lookups, { id: a.evId, at: a.at, query: a.query }] };
      const cs = state.cases[a.id];
      return cs ? addEvents(state, a.id, cs, [{ t: 'lookup', id: a.evId, at: a.at, query: a.query }]) : state;
    }
    case 'note': {
      const cs = state.cases[a.id];
      return cs ? addEvents(state, a.id, cs, [{ t: 'note', id: a.evId, at: a.at, text: a.text, icon: 'phone' }]) : state;
    }
    case 'toast':
      return { ...state, toasts: [...state.toasts.slice(-2), a.toast] };
    case 'dismiss':
      return { ...state, toasts: state.toasts.filter((t) => t.id !== a.tid) };
  }
}

type Actions = {
  open: (id: string | null) => void;
  consent: (id: string) => void;
  rerun: (id: string) => void;
  observe: (id: string, text: string, tipAnswer?: { tipId: string; label: string }) => void;
  close: (id: string, r: Omit<Resolution, 'by'>) => void;
  check: (id: string, key: string) => void;
  lookup: (id: string, query: string) => void;
  call: (id: string) => void;
  toast: (text: string, tone?: Toast['tone'], caseId?: string) => void;
  dismiss: (tid: string) => void;
};
type Ctx = { state: State; actions: Actions };
const StoreCtx = createContext<Ctx | null>(null);

let seq = 0;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${(seq++).toString(36)}`;
const SIM_MS = 9_000;

export function StoreProvider({ initialActive, children }: { initialActive: string | null; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, (): State => ({
    cases: seedAll(), active: initialActive, typing: {}, toasts: [], lookups: [],
  }));
  const ref = useRef(state);
  ref.current = state;

  const toast = useCallback((text: string, tone: Toast['tone'] = 'info', caseId?: string) => {
    dispatch({ type: 'toast', toast: { id: uid('t'), text, tone, caseId } });
  }, []);

  const finishAgent = useCallback((id: string, runId: string) => {
    const cs = ref.current.cases[id];
    if (!cs || cs.runId !== runId) return;
    const c = demoCase(id);
    const report = computeReport(c, true, cs.observations);
    dispatch({ type: 'agentDone', id, runId, at: nowIso(), report, evId: uid('done') });
    if (ref.current.active !== id) toast(`گزارشِ ${shortModel(c.device.model)} · ${c.org.name} آماده شد`, 'ok', id);
  }, [toast]);

  // تایمرِ دیاگ‌های در جریان (با StrictMode دوبار نصب/پاک می‌شود؛ بی‌خطر است)
  const runKey = Object.values(state.cases).filter((c) => c.status === 'collecting' && c.runId).map((c) => `${c.id}:${c.runId}`).join('|');
  useEffect(() => {
    const timers: number[] = [];
    for (const cs of Object.values(ref.current.cases)) {
      if (cs.status !== 'collecting' || !cs.runId) continue;
      const ev = cs.events.find((e) => e.t === 'agent' && e.run.id === cs.runId);
      if (!ev || ev.t !== 'agent') continue;
      const due = ev.run.startedAt + ev.run.duration - now();
      const runId = ev.run.id;
      timers.push(window.setTimeout(() => finishAgent(cs.id, runId), Math.max(200, due)));
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [runKey, finishAgent]);

  const actions = useMemo<Actions>(() => ({
    open: (id) => dispatch({ type: 'open', id, at: now() }),
    consent: (id) => {
      const c = demoCase(id);
      const run: AgentRun = { id: uid('run'), startedAt: now(), duration: SIM_MS, doneAt: null, reason: 'consent', simulated: !c.images.dc120?.length };
      dispatch({ type: 'consent', id, at: nowIso(), by: TECH_BY, run, ids: [uid('c'), uid('a')] });
      toast(`اجازه ثبت شد — Agent وارد دیاگِ ${shortModel(c.device.model)} می‌شود`, 'ok');
    },
    rerun: (id) => {
      const c = demoCase(id);
      const run: AgentRun = { id: uid('run'), startedAt: now(), duration: SIM_MS, doneAt: null, reason: 'rerun', simulated: !c.images.dc120?.length };
      dispatch({ type: 'rerun', id, at: nowIso(), run, evId: uid('a') });
      toast(`دیاگِ دوباره برای ${shortModel(c.device.model)} شروع شد`, 'info');
    },
    observe: (id, text, tipAnswer) => {
      const t = text.trim();
      if (!t) return;
      const obs: Observation = { ...newObservation(t, TECH_BY), at: nowIso() };
      dispatch({ type: 'obs', id, obs, evId: uid('o'), tipAnswer });
      dispatch({ type: 'typing', id, on: true });
      window.setTimeout(() => {
        const cs = ref.current.cases[id];
        if (!cs) return;
        const c = demoCase(id);
        const report = c.input ? computeReport(c, cs.diagRan, cs.observations) : (latestVersion(cs)?.report || c.report);
        dispatch({ type: 'rerank', id, at: nowIso(), report, evId: uid('r') });
        dispatch({ type: 'typing', id, on: false });
      }, 850);
    },
    close: (id, r) => {
      dispatch({ type: 'close', id, at: nowIso(), resolution: { ...r, by: TECH_BY }, evId: uid('x') });
      toast('پرونده بسته شد — علتِ واقعی برای دفعهٔ بعد ثبت شد', 'ok');
    },
    check: (id, key) => dispatch({ type: 'check', id, key }),
    lookup: (id, query) => dispatch({ type: 'lookup', id, at: nowIso(), query, evId: uid('l') }),
    call: (id) => {
      const c = demoCase(id);
      dispatch({ type: 'note', id, at: nowIso(), text: `تماس با ${c.org.contact} (${c.org.phone})`, evId: uid('n') });
    },
    toast,
    dismiss: (tid) => dispatch({ type: 'dismiss', tid }),
  }), [toast]);

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const v = useContext(StoreCtx);
  if (!v) throw new Error('useStore باید داخلِ StoreProvider باشد');
  return v;
}
