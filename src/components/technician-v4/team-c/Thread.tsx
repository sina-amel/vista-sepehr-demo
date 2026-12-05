'use client';
// رشتهٔ گفتگوی یک پرونده: سربرگ (مشتری/دستگاه/تماس)، نوارِ سنجاق‌شدهٔ «علتِ فعلی»، پیام‌ها و جعبهٔ پیام.
// رشته روی «گزارشِ تازه» باز می‌شود (نه انتهای گفتگو) تا علت و اولین کار همان اول دیده شود.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowRight, CheckCircle2, ChevronLeft, Cpu, Info, Lock, PanelLeftClose, PanelLeftOpen, Phone, Pin, RefreshCw, ShieldCheck,
} from 'lucide-react';
import type { Observation } from '@/components/technician-v4/demo';
import {
  AgentCard, ClosedCard, ConsentAskCard, ConsentLine, HistoryCard, jumpTo, LookupCard, Msg, NoteLine, ObsBubble, OpenedCard,
  RerankCard, ReportGroup, SupersededCard, Typing,
} from './cards';
import Composer, { CASE_COMMANDS, type Chip } from './Composer';
import { firstAction, isFixed, shortModel, shortTitle, splitCodes, stepSummary, stoppedOf } from './engine';
import { AGENT_STEPS, agentProgress, agentStep, ASSISTANT_EVENTS, latestVersion, runOf, type CaseState, type Ev } from './model';
import { dayKey, dayLabel, faNum, telHref } from './format';
import { demoCase, useStore } from './store';
import { BotAvatar, cx, DeviceAvatar, RichText, StatusPill, useNow, useUI } from './ui';

const GENERIC_CHIPS = ['درست شد', 'هنوز همان خطا را می‌دهد'];

function PinnedBar({ caseId }: { caseId: string }) {
  const { state, actions } = useStore();
  const ui = useUI();
  const cs = state.cases[caseId];
  const live = cs.status === 'collecting';
  const nowMs = useNow(live ? 500 : 60_000);
  const ver = latestVersion(cs);
  const r = ver?.report;
  const top = r?.findings[0] || null;
  if (cs.status === 'awaiting_consent' || cs.status === 'declined') {
    return (
      <div className="v4c-pinned v4c-tone-violet">
        <ShieldCheck size={18} />
        <button type="button" className="v4c-pinned-txt" onClick={() => jumpTo('v4c-a-consent')}>
          <b>منتظرِ اجازهٔ شما</b>
          <span>{top ? <>از روی هشدار: <bdi dir="ltr">{splitCodes(top.code)[0]}</bdi> <RichText text={shortTitle(top.title)} /></> : 'Agent برای عیب‌یابی باید وارد دیاگ شود'}</span>
        </button>
        <button type="button" className="v4c-btn v4c-btn--consent v4c-btn--sm" onClick={() => actions.consent(caseId)}>اجازه بده</button>
      </div>
    );
  }
  if (live) {
    const run = runOf(cs);
    const p = run ? agentProgress(run, nowMs) : 0;
    return (
      <div className="v4c-pinned v4c-tone-info is-live">
        <Cpu size={18} />
        <button type="button" className="v4c-pinned-txt" onClick={() => jumpTo('v4c-a-agent')}>
          <b>Agent در دیاگ است ({faNum(Math.round(p * 100))}٪)</b>
          <span><RichText text={AGENT_STEPS[agentStep(p)]} /></span>
        </button>
        <span className="v4c-pinned-bar"><i style={{ width: `${p * 100}%` }} /></span>
      </div>
    );
  }
  if (cs.status === 'closed') {
    return (
      <div className="v4c-pinned v4c-tone-muted">
        <Lock size={18} />
        <div className="v4c-pinned-txt"><b>پرونده بسته است</b><span>علتِ واقعی: <RichText text={cs.resolution?.rootCause || '—'} /></span></div>
      </div>
    );
  }
  if (r && isFixed(r)) {
    return (
      <div className="v4c-pinned v4c-tone-ok">
        <CheckCircle2 size={18} />
        <button type="button" className="v4c-pinned-txt" onClick={() => jumpTo('v4c-a-cause')}>
          <b>به گفتهٔ شما رفع شد</b>
          <span>{top ? <RichText text={shortTitle(top.title)} /> : null}</span>
        </button>
        <button type="button" className="v4c-btn v4c-btn--ok v4c-btn--sm" onClick={() => ui.openSheet({ kind: 'close', caseId })}>بستنِ پرونده</button>
      </div>
    );
  }
  const fa = r ? firstAction(r) : null;
  return (
    <button type="button" className={cx('v4c-pinned is-btn', r && `v4c-tone-${r.severity === 'critical' ? 'crit' : r.severity === 'warning' ? 'warn' : 'info'}`)} onClick={() => jumpTo('v4c-a-cause')} key={ver?.v}>
      <Pin size={17} />
      <span className="v4c-pinned-txt">
        <b>{top ? <><bdi dir="ltr" className="v4c-code">{splitCodes(top.code)[0] || '—'}</bdi> <RichText text={shortTitle(top.title)} /></> : 'گزارش'}</b>
        {fa && <span>اولین کار: <RichText text={stepSummary(fa.step)} /></span>}
      </span>
      {ver && ver.v > 1 && <span className="v4c-pinned-v">نسخهٔ {faNum(ver.v)}</span>}
    </button>
  );
}

function ThreadHeader({ caseId }: { caseId: string }) {
  const { state, actions } = useStore();
  const ui = useUI();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const ver = latestVersion(cs);
  const r = ver?.report || c.report;
  const stopped = cs.status !== 'closed' && !isFixed(r) ? stoppedOf(c, r) : null;
  const canRerun = cs.status === 'ready';
  return (
    <header className="v4c-thead">
      {ui.isPhone && <button type="button" className="v4c-ib v4c-back" onClick={() => ui.go(null)} aria-label="برگشت به پرونده‌ها"><ArrowRight size={22} /></button>}
      <button type="button" className="v4c-thead-id" onClick={() => ui.setInfoOpen((v) => !v)} aria-label="اطلاعاتِ پرونده">
        <DeviceAvatar model={c.device.model} sev={cs.status === 'closed' ? null : r.severity} size={42} status={cs.status} />
        <span className="v4c-thead-t">
          <b>{c.org.name}</b>
          <span><bdi dir="ltr">{shortModel(c.device.model)}</bdi> · {c.device.location}{stopped && <em className="v4c-stop-inline"> · خوابیده</em>}</span>
        </span>
      </button>
      <span className="v4c-thead-status"><StatusPill status={cs.status} fixed={isFixed(r)} /></span>
      <div className="v4c-thead-act">
        <a className="v4c-ib v4c-ib--label" href={telHref(c.org.phone)} onClick={() => actions.call(caseId)} aria-label={`تماس با ${c.org.contact}`} title={`تماس با ${c.org.contact} · ${c.org.phone}`}>
          <Phone size={19} /><span>تماس</span>
        </a>
        {!ui.isPhone && (
          <>
            <button type="button" className="v4c-ib v4c-ib--label" onClick={() => actions.rerun(caseId)} disabled={!canRerun} title="گرفتنِ دوبارهٔ دیاگ از راه دور (r)"><RefreshCw size={18} /><span>دیاگِ دوباره</span></button>
            <button type="button" className="v4c-ib v4c-ib--label" onClick={() => ui.openSheet({ kind: 'close', caseId })} disabled={cs.status === 'closed'} title="بستنِ پرونده با علتِ واقعی (x)"><Lock size={18} /><span>بستن</span></button>
          </>
        )}
        <button type="button" className={cx('v4c-ib', ui.infoOpen && ui.isWide && 'is-on')} onClick={() => ui.setInfoOpen((v) => !v)} aria-label="اطلاعاتِ پرونده (i)" title="اطلاعاتِ پرونده (i)">
          {ui.isWide ? (ui.infoOpen ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />) : <Info size={20} />}
        </button>
      </div>
    </header>
  );
}

/** فاصلهٔ یک پیام از بالای جعبهٔ اسکرول (مستقل از offsetParent) */
const topIn = (el: HTMLElement, node: HTMLElement) => node.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;

/** کجای رشته باز شود: گزارشِ تازهٔ دیده‌نشده ← اولین پیامِ تازه ← اگر آخرین پیام گزارش است، شروعِ گزارش ← انتها */
function landingOf(cs: CaseState): string | null {
  const latest = cs.versions.length;
  const cur = [...cs.events].reverse().find((e) => (e.t === 'report' && e.v === latest) || (e.t === 'rerank' && e.to === latest));
  if (cur && Date.parse(cur.at) > cs.openReadAt) return cur.id;
  const firstUnread = cs.events.find((e) => Date.parse(e.at) > cs.openReadAt && ASSISTANT_EVENTS.includes(e.t));
  if (firstUnread) return firstUnread.id;
  const tail = cs.events.filter((e) => e.t !== 'consent-ask' && e.t !== 'history');
  if (cur && tail[tail.length - 1] === cur) return cur.id;
  return null;
}

function Messages({ caseId }: { caseId: string }) {
  const { state } = useStore();
  const cs = state.cases[caseId];
  const typing = !!state.typing[caseId];
  const nowMs = useNow(60_000);
  const scroller = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState<number[]>([]);
  const [atBottom, setAtBottom] = useState(true);
  const [fresh, setFresh] = useState(0);
  const seen = useRef(cs.events.length);
  const latest = cs.versions.length;
  const firstUnread = useMemo(
    () => cs.events.find((e) => Date.parse(e.at) > cs.openReadAt && ASSISTANT_EVENTS.includes(e.t))?.id || null,
    [cs.events, cs.openReadAt],
  );

  // بازشدنِ رشته
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    seen.current = cs.events.length;
    setExpanded([]);
    const target = landingOf(cs);
    const node = target ? el.querySelector<HTMLElement>(`[data-ev="${target}"]`) : null;
    if (node) el.scrollTop = Math.max(0, topIn(el, node) - 10);
    else el.scrollTop = el.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  // پیامِ تازه
  useEffect(() => {
    const el = scroller.current;
    if (!el || cs.events.length === seen.current) return;
    const added = cs.events.slice(seen.current);
    seen.current = cs.events.length;
    const last = added[added.length - 1];
    // کارِ خودِ تکنسین (و جوابِ دستیار به همان) همیشه دیده شود؛ پیامِ خودکار وقتی بالا را می‌خواند فقط شمارنده می‌گیرد
    const mine = added.some((e) => e.t === 'obs' || e.t === 'lookup' || e.t === 'note' || e.t === 'consent' || e.t === 'closed'
      || (e.t === 'rerank' && e.trigger === 'observation'));
    if (!mine && !atBottom) { setFresh((f) => f + added.length); return; }
    // DOM همین الان به‌روز شده (useEffect بعد از commit)؛ به requestAnimationFrame تکیه نمی‌کنیم
    const node = el.querySelector<HTMLElement>(`[data-ev="${last.id}"]`);
    if (node && (last.t === 'rerank' || last.t === 'report' || last.t === 'lookup' || last.t === 'closed')) {
      el.scrollTo({ top: Math.max(0, topIn(el, node) - 10), behavior: 'smooth' });
    } else el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [cs.events, atBottom]);
  useEffect(() => {
    if (typing && atBottom) scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
  }, [typing, atBottom]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const b = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setAtBottom(b);
    if (b) setFresh(0);
  };

  // پیامِ مشاهده‌ای که هر بازچینی از آن آمده
  const obsFor = (i: number): Observation | null => {
    for (let k = i - 1; k >= 0; k--) {
      const e = cs.events[k];
      if (e.t === 'obs') return e.obs;
      if (e.t === 'rerank' || e.t === 'report') return null;
    }
    return null;
  };
  const isOpenVer = (v: number) => v === latest || expanded.includes(v);
  const toggle = (v: number) => setExpanded((x) => (x.includes(v) ? x.filter((y) => y !== v) : [...x, v]));

  const render = (e: Ev, i: number) => {
    switch (e.t) {
      case 'opened': return <Msg side="in"><OpenedCard caseId={caseId} /></Msg>;
      case 'history': return <Msg side="in"><HistoryCard prevId={e.caseId} /></Msg>;
      case 'consent-ask': return <Msg side="in"><ConsentAskCard caseId={caseId} /></Msg>;
      case 'consent': return <Msg side="sys"><ConsentLine by={e.by} at={e.at} /></Msg>;
      case 'note': return <Msg side="sys"><NoteLine text={e.text} at={e.at} /></Msg>;
      case 'agent': return <Msg side="in"><AgentCard caseId={caseId} run={e.run} /></Msg>;
      case 'obs': return <Msg side="out"><ObsBubble obs={e.obs} /></Msg>;
      case 'lookup': return (
        <>
          <Msg side="out"><div className="v4c-bubble-out"><p>/کد <bdi dir="ltr">{e.query}</bdi></p></div></Msg>
          <Msg side="in"><LookupCard query={e.query} /></Msg>
        </>
      );
      case 'closed': return <Msg side="in"><ClosedCard caseId={caseId} resolution={e.resolution} at={e.at} /></Msg>;
      case 'report': {
        const ver = cs.versions[e.v - 1];
        if (!ver) return null;
        return (
          <Msg side="in">
            {isOpenVer(e.v) ? <>{e.v !== latest && <SupersededCard ver={ver} opened onOpen={() => toggle(e.v)} />}<ReportGroup caseId={caseId} ver={ver} current={e.v === latest} /></>
              : <SupersededCard ver={ver} opened={false} onOpen={() => toggle(e.v)} />}
          </Msg>
        );
      }
      case 'rerank': {
        const ver = cs.versions[e.to - 1];
        if (!ver) return null;
        return (
          <Msg side="in">
            <RerankCard caseId={caseId} from={e.from} to={e.to} trigger={e.trigger} obs={e.trigger === 'observation' ? obsFor(i) : null} />
            {isOpenVer(e.to) ? <>{e.to !== latest && <SupersededCard ver={ver} opened onOpen={() => toggle(e.to)} />}<ReportGroup caseId={caseId} ver={ver} current={e.to === latest} /></>
              : <SupersededCard ver={ver} opened={false} onOpen={() => toggle(e.to)} />}
          </Msg>
        );
      }
    }
  };

  let lastDay = '';
  let lastSide = '';
  return (
    <div className="v4c-scroll-wrap">
      <div ref={scroller} className="v4c-scroll" onScroll={onScroll} role="log" aria-label="گفتگوی پرونده">
        <div className="v4c-thread">
          {cs.events.map((e, i) => {
            const dk = dayKey(e.at);
            const day = dk !== lastDay ? dayLabel(e.at, nowMs) : null;
            lastDay = dk;
            const side = e.t === 'obs' || e.t === 'lookup' ? 'out' : e.t === 'consent' || e.t === 'note' ? 'sys' : 'in';
            const showAvatar = side === 'in' && (lastSide !== 'in' || !!day || e.id === firstUnread);
            lastSide = side;
            return (
              <Fragment key={e.id}>
                {day && <div className="v4c-day"><span>{day}</span></div>}
                {e.id === firstUnread && <div className="v4c-unread-div"><span>پیام‌های تازه</span></div>}
                <div className={cx('v4c-ev-wrap', `is-${side}`)} data-ev={e.id}>
                  {side === 'in' && <span className="v4c-av-slot">{showAvatar && (e.t === 'opened' ? <span className="v4c-av-device"><Cpu size={16} /></span> : <BotAvatar size={32} />)}</span>}
                  <div className="v4c-ev-body">{render(e, i)}</div>
                </div>
              </Fragment>
            );
          })}
          {typing && <div className="v4c-ev-wrap is-in"><span className="v4c-av-slot"><BotAvatar size={32} /></span><div className="v4c-ev-body"><Typing /></div></div>}
        </div>
      </div>
      {!atBottom && (
        <button type="button" className="v4c-fab" onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' })} aria-label="رفتن به آخرِ گفتگو">
          <ArrowDown size={20} />{fresh > 0 && <span className="v4c-badge">{faNum(fresh)}</span>}
        </button>
      )}
    </div>
  );
}

export default function ThreadView({ caseId }: { caseId: string }) {
  const { state, actions } = useStore();
  const ui = useUI();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const chips: Chip[] = useMemo(() => [
    ...c.demoObservations.map((t) => ({ text: t, demo: true })),
    ...GENERIC_CHIPS.filter((g) => !c.demoObservations.includes(g)).map((t) => ({ text: t })),
  ], [c]);
  const onCommand = (key: string, arg: string) => {
    switch (key) {
      case 'code': if (arg) actions.lookup(caseId, arg); else ui.openSheet({ kind: 'knowledge', tab: 'codes' }); break;
      case 'qa': ui.openSheet({ kind: 'knowledge', tab: 'qa' }); break;
      case 'device': ui.openSheet({ kind: 'device', serial: c.device.serial }); break;
      case 'consent':
        if (cs.status === 'awaiting_consent' || cs.status === 'declined') actions.consent(caseId);
        else actions.toast('این پرونده منتظرِ اجازه نیست', 'warn');
        break;
      case 'rerun':
        if (cs.status === 'ready') actions.rerun(caseId);
        else actions.toast(cs.status === 'collecting' ? 'Agent همین الان در دیاگ است' : 'برای این پرونده دیاگِ دوباره ممکن نیست', 'warn');
        break;
      case 'close': ui.openSheet({ kind: 'close', caseId }); break;
      case 'call': actions.call(caseId); window.location.href = telHref(c.org.phone); break;
    }
  };
  const closed = cs.status === 'closed';
  return (
    <section className="v4c-threadview" aria-label={`پروندهٔ ${c.org.name}`}>
      <ThreadHeader caseId={caseId} />
      <PinnedBar caseId={caseId} />
      <Messages key={caseId} caseId={caseId} />
      <Composer
        chips={chips}
        commands={CASE_COMMANDS}
        placeholder={ui.isPhone ? 'هرچه در محل دیدید بنویسید…' : 'هرچه در محل دیدید بنویسید… (/ برای فرمان‌ها، مثلاً ‎/کد)'}
        onSend={(t) => actions.observe(caseId, t)}
        onCommand={onCommand}
        disabled={closed}
        disabledNote={(
          <span className="v4c-closed-note"><Lock size={16} /> این پرونده بسته شده؛ علتِ واقعی‌اش برای دفعهٔ بعد ثبت است.
            <button type="button" className="v4c-link" onClick={() => ui.openSheet({ kind: 'device', serial: c.device.serial })}>پروفایلِ دستگاه <ChevronLeft size={14} /></button>
          </span>
        )}
      />
    </section>
  );
}
