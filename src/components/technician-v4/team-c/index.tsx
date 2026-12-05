'use client';
// تیمِ C — «گفتگو با دستیارِ عیب‌یابی». هر پرونده یک رشتهٔ گفتگوست؛ گزارش با هر حرفِ تکنسین جلوی چشمش دوباره چیده می‌شود.
// قرارداد: export default همین فایل در /technician/v4-c نمایش داده می‌شود. ساختار و نقشهٔ اتصال به API در README.md.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { StoreProvider, ASSISTANT, demoCase, useStore } from './store';
import { BotAvatar, Sheet, Toasts, UICtx, cx, useMedia, type SheetState, type UI } from './ui';
import type { PageItem } from './engine';
import Inbox from './Inbox';
import ThreadView from './Thread';
import AssistantView from './Assistant';
import SidePanel from './SidePanel';
import Viewer from './Viewer';
import { KnowledgeSheet } from './Knowledge';
import { DeviceSheet, DevicesSheet } from './Devices';
import CloseSheet from './CloseCase';
import './v4c.css';

const SHORTCUTS: [string, string][] = [
  ['j / k', 'پروندهٔ بعدی / قبلی'],
  ['/', 'جستجو در پرونده‌ها'],
  ['n', 'نوشتنِ مشاهده (جعبهٔ پیام)'],
  ['a', 'اجازه بده — عیب‌یابی از راه دور'],
  ['r', 'گرفتنِ دوبارهٔ دیاگ'],
  ['x', 'بستنِ پرونده با علتِ واقعی'],
  ['i', 'باز/بستنِ پنلِ اطلاعات'],
  ['d', 'پروفایلِ دستگاه'],
  ['b', 'کتابخانهٔ دانش (کد، RAP، پرسش و پاسخ)'],
  ['t', 'تمِ روشن / تیره'],
  ['Esc', 'بستنِ پنجره / برگشت'],
  ['← / →', 'در نمایشگرِ منوال: صفحهٔ بعد / قبل؛ + و − زوم؛ 0 کلِ صفحه'],
];

function Workspace() {
  const { state, actions } = useStore();
  const isPhone = useMedia('(max-width: 899px)');
  const isWide = useMedia('(min-width: 1280px)');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const s = window.localStorage.getItem('v4c-theme');
      if (s === 'light' || s === 'dark') return s;
    } catch { /* ذخیره‌سازی در دسترس نیست */ }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const toggleTheme = useCallback(() => setTheme((t) => {
    const n = t === 'dark' ? 'light' : 'dark';
    try { window.localStorage.setItem('v4c-theme', n); } catch { /* اختیاری */ }
    return n;
  }), []);
  const [sheet, setSheet] = useState<SheetState>(null);
  const [viewer, setViewer] = useState<{ items: PageItem[]; index: number } | null>(null);
  const [dock, setDock] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<((t: string) => void) | null>(null);
  const order = useRef<string[]>([]);
  const onOrder = useCallback((ids: string[]) => { order.current = ids; }, []);

  const go = useCallback((id: string | null) => {
    actions.open(id);
    setDrawer(false);
  }, [actions]);

  const ui = useMemo<UI>(() => ({
    isPhone, isWide, theme, toggleTheme,
    openViewer: (items, index = 0) => { if (items.length) setViewer({ items, index }); },
    sheet, openSheet: setSheet, go,
    infoOpen: isWide ? dock : drawer,
    setInfoOpen: (v) => (isWide ? setDock : setDrawer)((x) => (typeof v === 'function' ? v(x) : v)),
    composerRef, searchRef,
    draft: (t) => draftRef.current?.(t),
    setDraftHandler: (fn) => { draftRef.current = fn; },
  }), [isPhone, isWide, theme, toggleTheme, sheet, go, dock, drawer]);

  const active = state.active;
  const activeCase = active && active !== ASSISTANT ? active : null;

  // میان‌برهای صفحه‌کلید (وقتی در جعبهٔ متن نیستیم و پنجره‌ای باز نیست)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sheet || viewer || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const cs = activeCase ? state.cases[activeCase] : null;
      const move = (d: number) => {
        const ids = order.current;
        if (!ids.length) return;
        const i = active ? ids.indexOf(active) : -1;
        const next = ids[Math.max(0, Math.min(ids.length - 1, i + d))];
        if (next) {
          go(next);
          document.querySelector(`[data-row="${next}"]`)?.scrollIntoView({ block: 'nearest' });
        }
      };
      switch (e.key) {
        case 'j': move(1); break;
        case 'k': move(-1); break;
        case '/': e.preventDefault(); searchRef.current?.focus(); break;
        case 'n': if (cs?.status !== 'closed') { e.preventDefault(); composerRef.current?.focus(); } break;
        case 'i': if (activeCase) ui.setInfoOpen((v) => !v); break;
        case 'b': setSheet({ kind: 'knowledge', tab: 'codes' }); break;
        case 'd': if (activeCase) setSheet({ kind: 'device', serial: demoCase(activeCase).device.serial }); else setSheet({ kind: 'devices' }); break;
        case 'a': if (cs && cs.status === 'awaiting_consent' && activeCase) actions.consent(activeCase); break;
        case 'r': if (cs && cs.status === 'ready' && activeCase) actions.rerun(activeCase); break;
        case 'x': if (cs && cs.status !== 'closed' && activeCase) setSheet({ kind: 'close', caseId: activeCase }); break;
        case 't': toggleTheme(); break;
        case '?': setSheet({ kind: 'shortcuts' }); break;
        case 'Escape': if (isPhone && active) go(null); break;
        default: return;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, viewer, active, activeCase, state.cases, go, actions, ui, toggleTheme, isPhone]);

  const closeSheet = useCallback(() => setSheet(null), []);
  const pane = isPhone ? (active ? 'thread' : 'inbox') : 'split';
  const showSide = !!activeCase;

  return (
    <UICtx.Provider value={ui}>
      <div className={cx('v4c', showSide && isWide && ui.infoOpen && 'has-side')} data-theme={theme} data-pane={pane} dir="rtl" lang="fa">
        <Inbox onOrder={onOrder} />
        <main className="v4c-main">
          {activeCase ? <ThreadView key={activeCase} caseId={activeCase} /> : (!isPhone || active === ASSISTANT) ? <AssistantView /> : null}
        </main>
        {showSide && activeCase && <SidePanel caseId={activeCase} />}

        {sheet?.kind === 'knowledge' && <KnowledgeSheet key={`${sheet.tab}-${sheet.query}`} tab={sheet.tab} query={sheet.query} onClose={closeSheet} />}
        {sheet?.kind === 'devices' && <DevicesSheet onClose={closeSheet} />}
        {sheet?.kind === 'device' && <DeviceSheet serial={sheet.serial} onClose={closeSheet} />}
        {sheet?.kind === 'close' && <CloseSheet caseId={sheet.caseId} onClose={closeSheet} />}
        {sheet?.kind === 'shortcuts' && (
          <Sheet open onClose={closeSheet} title="میان‌برهای صفحه‌کلید" icon={<Keyboard size={20} />} variant="dialog">
            <dl className="v4c-keys">
              {SHORTCUTS.map(([k, v]) => <div key={k}><dt><kbd dir="ltr">{k}</kbd></dt><dd>{v}</dd></div>)}
            </dl>
          </Sheet>
        )}
        {viewer && <Viewer items={viewer.items} start={viewer.index} onClose={() => setViewer(null)} />}
        <Toasts />
      </div>
    </UICtx.Provider>
  );
}

export default function TeamWorkspace() {
  const [ready, setReady] = useState<{ active: string | null } | null>(null);
  // فقط سمتِ مرورگر: ساعتِ نمایشی، تم و اندازهٔ صفحه به window وابسته‌اند (و hydration بی‌خطا می‌ماند)
  useEffect(() => {
    setReady({ active: window.matchMedia('(max-width: 899px)').matches ? null : ASSISTANT });
  }, []);
  if (!ready) {
    return (
      <div className="v4c v4c-boot" dir="rtl" lang="fa">
        <div className="v4c-boot-in"><BotAvatar size={44} /><span>در حالِ آماده‌کردنِ میز کار…</span></div>
      </div>
    );
  }
  return (
    <StoreProvider initialActive={ready.active}>
      <Workspace />
    </StoreProvider>
  );
}
