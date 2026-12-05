'use client';
// اجزای پایه: متنِ غنی (کدها LTR، عددها فارسی)، برچسب‌ها، آواتار، برگهٔ کشویی (Sheet)، اعلان‌ها و context رابط.
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode, type RefObject,
} from 'react';
import { CheckCircle2, ImageOff, Info, Stethoscope, TriangleAlert, X } from 'lucide-react';
import { STATUS_FA, type CaseStatus, type FaultReport } from '@/components/technician-v4/demo';
import { faDigits, faNum, now } from './format';
import { isFullCode, modelNo, type PageItem } from './engine';
import { useStore } from './store';

export const cx = (...a: (string | false | null | undefined)[]): string => a.filter(Boolean).join(' ');

// ---------------------------------------------------------------- هوک‌ها
/** ساعتِ نمایشی که هر `ms` میلی‌ثانیه تازه می‌شود */
export function useNow(ms = 30_000): number {
  const [t, setT] = useState(() => now());
  useEffect(() => {
    const h = window.setInterval(() => setT(now()), ms);
    return () => window.clearInterval(h);
  }, [ms]);
  return t;
}
export function useMedia(query: string, fallback = false): boolean {
  const [m, setM] = useState(() => (typeof window === 'undefined' ? fallback : window.matchMedia(query).matches));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return m;
}

// ---------------------------------------------------------------- context رابط
export type SheetState =
  | { kind: 'knowledge'; tab?: 'codes' | 'qa'; query?: string }
  | { kind: 'devices' }
  | { kind: 'device'; serial: string }
  | { kind: 'close'; caseId: string }
  | { kind: 'shortcuts' }
  | { kind: 'filters' }
  | null;
export type UI = {
  isPhone: boolean;
  isWide: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  openViewer: (items: PageItem[], index?: number) => void;
  sheet: SheetState;
  openSheet: (s: SheetState) => void;
  go: (id: string | null) => void;
  infoOpen: boolean;
  setInfoOpen: (v: boolean | ((x: boolean) => boolean)) => void;
  composerRef: RefObject<HTMLTextAreaElement>;
  searchRef: RefObject<HTMLInputElement>;
  /** متنی را در جعبهٔ پیام بگذار (برای «جواب را بنویسید») */
  draft: (text: string) => void;
  setDraftHandler: (fn: ((text: string) => void) | null) => void;
};
export const UICtx = createContext<UI | null>(null);
export function useUI(): UI {
  const v = useContext(UICtx);
  if (!v) throw new Error('useUI باید داخلِ UICtx باشد');
  return v;
}

// ---------------------------------------------------------------- متن
// ترتیب مهم است: اولین الگویی که در هر نقطه جور شود برنده است.
type TokKind = 'date' | 'code' | 'fault' | 'alnum' | 'num' | 'paren' | 'latin';
const TOKENS: [TokKind, string][] = [
  ['date', '\\d{4}-\\d{2}-\\d{2}(?: \\d{2}:\\d{2}(?::\\d{2})?)?'],              // تاریخِ دستگاه
  ['code', '\\bd[cC]\\d{3}\\b'],                                                 // dC120
  ['code', '\\b(?:Q|S|MOT|SOL|CL|LED)\\s?\\d{2,3}-\\d{3}[A-Z]?\\b'],             // Q83-160
  ['code', '\\b\\d{3}[A-Z]\\d{5}\\b'],                                           // پارت‌نامبر 059K84720
  ['code', '\\bPL \\d+\\.\\d+(?: Item \\d+)?'],                                  // PL 80.22 Item 4
  ['code', '\\bP\\/J\\s?\\d+'],                                                  // P/J5
  ['fault', '\\b\\d{2,3}-\\d{3}(?:-\\d{2}[A-Z]?)?\\b'],                          // کدِ خطا/وضعیت/dC330
  ['alnum', '\\b\\d+[A-Za-z]{1,2}\\b'],                                          // 2A
  ['num', '\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?'],                              // عدد → فارسی
  ['paren', "\\((?=[^()]*[A-Za-z])[A-Za-z0-9][A-Za-z0-9 ,&/.+\\-']*\\)"],        // (Warm Up Failure) · (45-55 ppm) — یک تکهٔ LTR
  ['latin', "[A-Za-z](?:[A-Za-z0-9 ,&/.+\\-']*[A-Za-z0-9])?"],                   // عبارتِ انگلیسی، بی‌پرانتز
];
const TOKEN = new RegExp(TOKENS.map(([, s]) => `(${s})`).join('|'), 'g');

function faNumber(tok: string): string {
  if (/,/.test(tok)) return faNum(Number(tok.replace(/,/g, '')));
  return faDigits(tok);
}

/** متنِ موتور را خوانا می‌کند: کدها LTR و تک‌فاصله، عددها فارسی، عبارت‌های انگلیسی جدا (bidi-safe). */
export function RichText({ text, onCode, className }: { text: string; onCode?: (code: string) => void; className?: string }) {
  const parts = useMemo(() => {
    const out: ReactNode[] = [];
    let last = 0;
    let k = 0;
    TOKEN.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = TOKEN.exec(text))) {
      const tok = m[0];
      if (!tok) { TOKEN.lastIndex++; continue; }
      const gi = m.findIndex((g, i) => i > 0 && g !== undefined);
      const kind = TOKENS[gi - 1]?.[0] || 'latin';
      if (m.index > last) out.push(text.slice(last, m.index));
      if (kind === 'date') out.push(<bdi key={k++} dir="ltr" className="v4c-dt">{tok}</bdi>);
      else if (kind === 'fault' && onCode && isFullCode(tok)) {
        out.push(<button key={k++} type="button" className="v4c-code v4c-code--link" dir="ltr" onClick={(e) => { e.stopPropagation(); onCode(tok); }} title="جستجوی این کد در منوال">{tok}</button>);
      } else if (kind === 'code' || kind === 'fault') out.push(<bdi key={k++} dir="ltr" className="v4c-code">{tok}</bdi>);
      else if (kind === 'alnum') out.push(<bdi key={k++} dir="ltr">{tok}</bdi>);
      else if (kind === 'num') out.push(faNumber(tok));
      else out.push(<bdi key={k++} dir="ltr" className="v4c-en">{tok}</bdi>);
      last = m.index + tok.length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }, [text, onCode]);
  return <span className={className}>{parts}</span>;
}
export const Code = ({ children, className }: { children: ReactNode; className?: string }) =>
  <bdi dir="ltr" className={cx('v4c-code', className)}>{children}</bdi>;
export const Ltr = ({ children, className }: { children: ReactNode; className?: string }) =>
  <bdi dir="ltr" className={className}>{children}</bdi>;

// ---------------------------------------------------------------- برچسب‌ها
export type Tone = 'crit' | 'warn' | 'info' | 'ok' | 'violet' | 'muted' | 'accent';
export function Pill({ tone = 'muted', children, icon, className, live }: { tone?: Tone; children: ReactNode; icon?: ReactNode; className?: string; live?: boolean }) {
  return <span className={cx('v4c-pill', `v4c-tone-${tone}`, live && 'is-live', className)}>{icon}{children}</span>;
}
export const STATUS_TONE: Record<CaseStatus, Tone> = { awaiting_consent: 'violet', declined: 'muted', collecting: 'info', ready: 'ok', closed: 'muted' };
export function StatusPill({ status, fixed }: { status: CaseStatus; fixed?: boolean }) {
  if (fixed && status !== 'closed') return <Pill tone="ok" icon={<CheckCircle2 size={13} />}>رفع شد — منتظرِ بستن</Pill>;
  return <Pill tone={STATUS_TONE[status]} live={status === 'collecting'}>{status === 'collecting' && <span className="v4c-dot-live" />}{STATUS_FA[status]}</Pill>;
}
export const SEV_FA: Record<FaultReport['severity'], string> = { critical: 'بحرانی', warning: 'هشدار', info: 'اطلاع' };
export const SEV_TONE: Record<FaultReport['severity'], Tone> = { critical: 'crit', warning: 'warn', info: 'info' };
export function SevPill({ sev }: { sev: FaultReport['severity'] }) {
  return <Pill tone={SEV_TONE[sev]} icon={<span className="v4c-sev-dot" />}>{SEV_FA[sev]}</Pill>;
}

// ---------------------------------------------------------------- آواتار
export function DeviceAvatar({ model, sev, size = 44, status }: { model: string; sev?: FaultReport['severity'] | null; size?: number; status?: CaseStatus }) {
  const no = modelNo(model);
  return (
    <span className={cx('v4c-avatar', sev && `v4c-tone-${SEV_TONE[sev]}`, status === 'closed' && 'is-closed')} style={{ width: size, height: size }} aria-hidden>
      <span className="v4c-avatar-no" dir="ltr">{no}</span>
      <span className="v4c-avatar-brand">{/AltaLink/i.test(model) ? 'AltaLink' : 'WC'}</span>
    </span>
  );
}
export function BotAvatar({ size = 32 }: { size?: number }) {
  return (
    <span className="v4c-bot" style={{ width: size, height: size }} aria-hidden>
      <Stethoscope size={Math.round(size * 0.56)} strokeWidth={2.2} />
    </span>
  );
}

// ---------------------------------------------------------------- برگهٔ کشویی / پنجره
export function Sheet({
  open, onClose, title, icon, children, variant = 'auto', footer, wide, labelledBy, className,
}: {
  open: boolean; onClose: () => void; title: ReactNode; icon?: ReactNode; children: ReactNode;
  variant?: 'auto' | 'drawer' | 'dialog'; footer?: ReactNode; wide?: boolean; labelledBy?: string; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    last.current = document.activeElement;
    const t = window.setTimeout(() => {
      const el = ref.current?.querySelector<HTMLElement>('[data-autofocus]') || ref.current;
      el?.focus({ preventScroll: true });
    }, 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey, true);
      if (last.current instanceof HTMLElement) last.current.focus({ preventScroll: true });
    };
  }, [open, onClose]);
  if (!open) return null;
  const id = labelledBy || 'v4c-sheet-title';
  return (
    <div className={cx('v4c-sheet-wrap', `is-${variant}`)} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className={cx('v4c-sheet', wide && 'is-wide', className)} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <div className="v4c-sheet-grip" aria-hidden />
        <header className="v4c-sheet-head">
          {icon && <span className="v4c-sheet-icon">{icon}</span>}
          <h2 id={id}>{title}</h2>
          <button type="button" className="v4c-ib" onClick={onClose} aria-label="بستن"><X size={20} /></button>
        </header>
        <div className="v4c-sheet-body">{children}</div>
        {footer && <footer className="v4c-sheet-foot">{footer}</footer>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- اعلان‌ها
export function Toasts() {
  const { state, actions } = useStore();
  const ui = useUI();
  useEffect(() => {
    if (!state.toasts.length) return;
    const t = state.toasts[0];
    const h = window.setTimeout(() => actions.dismiss(t.id), t.caseId ? 7000 : 4200);
    return () => window.clearTimeout(h);
  }, [state.toasts, actions]);
  return (
    <div className="v4c-toasts" role="status" aria-live="polite">
      {state.toasts.map((t) => (
        <div key={t.id} className={cx('v4c-toast', `v4c-tone-${t.tone === 'ok' ? 'ok' : t.tone === 'warn' ? 'warn' : 'info'}`)}>
          {t.tone === 'ok' ? <CheckCircle2 size={18} /> : t.tone === 'warn' ? <TriangleAlert size={18} /> : <Info size={18} />}
          <span>{t.text}</span>
          {t.caseId && (
            <button type="button" className="v4c-toast-act" onClick={() => { ui.go(t.caseId || null); actions.dismiss(t.id); }}>باز کن</button>
          )}
          <button type="button" className="v4c-toast-x" onClick={() => actions.dismiss(t.id)} aria-label="بستنِ اعلان"><X size={15} /></button>
        </div>
      ))}
    </div>
  );
}

/** تصویرِ کوچک (صفحهٔ منوال یا تصویرِ دیاگ) که با کلیک در نمایشگرِ تمام‌صفحه باز می‌شود */
export function Thumb({ src, label, onClick, wide }: { src: string; label: string; onClick: () => void; wide?: boolean }) {
  const [bad, setBad] = useState(false);
  return (
    <button type="button" className={cx('v4c-thumb', wide && 'is-wide')} onClick={onClick} aria-label={`نمایشِ ${label}`}>
      {bad ? <span className="v4c-thumb-bad"><ImageOff size={20} />اسکن نشده</span>
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} />}
      <span className="v4c-thumb-label"><RichText text={label} /></span>
    </button>
  );
}

/** دکمهٔ تیک‌دار ساده (بدونِ input) */
export function useToggleSet(initial: string[] = []) {
  const [set, setSet] = useState<string[]>(initial);
  const toggle = useCallback((v: string) => setSet((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v])), []);
  return [set, toggle, setSet] as const;
}
