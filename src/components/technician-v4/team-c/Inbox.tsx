'use client';
// صندوقِ رشته‌ها = صفحهٔ «الان»: بالا «الان با شما کار دارد» (اجازه با یک لمس، Agent در کار، گزارشِ تازه، دستگاه‌های خوابیده)،
// بعد رشته‌ها به ترتیبِ «نیاز به توجه»، با فیلترِ وضعیت/شدت/مشتری و جستجو.
import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen, ChevronDown, Cpu, Keyboard, Moon, Pin, Printer, Search, ShieldCheck, SlidersHorizontal, Sun, TriangleAlert, X, FileText,
} from 'lucide-react';
import { demo, STATUS_FA, type CaseStatus, type DemoCase, type FaultReport, type Finding } from '@/components/technician-v4/demo';
import { isFixed, shortModel, shortTitle, splitCodes, stoppedOf, type Stopped } from './engine';
import { AGENT_STEPS, agentProgress, agentStep, latestVersion, runOf, unreadCount, type CaseState } from './model';
import { agoShort, faNum, faTime } from './format';
import { ASSISTANT, demoCase, TECH_NAME, useStore } from './store';
import { BotAvatar, cx, DeviceAvatar, Pill, RichText, SEV_FA, StatusPill, useNow, useUI } from './ui';

export type Row = {
  id: string; c: DemoCase; cs: CaseState; report: FaultReport; top: Finding | null; fixed: boolean;
  stopped: Stopped | null; unread: number; score: number; group: 'now' | 'open' | 'closed'; preview: string; lastAt: string;
};

function preview(cs: CaseState, c: DemoCase): string {
  const e = cs.events[cs.events.length - 1];
  if (!e) return '';
  switch (e.t) {
    case 'opened': return c.trigger === 'customer' ? `مشتری: «${c.triggerNote || ''}»` : 'هشدارِ دستگاه رسید';
    case 'consent-ask': return 'منتظرِ اجازهٔ شما برای دیاگ';
    case 'consent': return `اجازه: ${e.by}`;
    case 'agent': return e.run.doneAt ? 'Agent دیاگ را گرفت' : 'Agent در حالِ دیاگ…';
    case 'report': {
      const v = cs.versions[e.v - 1];
      return v?.reason === 'preliminary' ? 'گزارشِ اولیه از روی هشدارها' : v?.reason === 'final' ? 'گزارشِ نهایی' : 'گزارش آماده شد — علت، چک‌لیست و منوال';
    }
    case 'rerank': {
      const r = cs.versions[e.to - 1]?.report;
      if (r && isFixed(r)) return 'به گفتهٔ شما رفع شد — منتظرِ بستن';
      return e.trigger === 'observation' ? `گزارش دوباره چیده شد (نسخهٔ ${faNum(e.to)})` : 'گزارشِ کامل بعد از دیاگ رسید';
    }
    case 'obs': return `شما: ${e.obs.text}`;
    case 'lookup': return `جستجو: ${e.query}`;
    case 'note': return e.text;
    case 'closed': return 'بسته شد — علتِ واقعی ثبت شد';
    default: return '';
  }
}

export function buildRows(cases: Record<string, CaseState>): Row[] {
  return demo.cases.map((c) => {
    const cs = cases[c.id];
    const report = latestVersion(cs)?.report || c.report;
    const fixed = isFixed(report);
    const stopped = cs.status !== 'closed' && !fixed ? stoppedOf(c, report) : null;
    const unread = unreadCount(cs);
    const sev = report.severity === 'critical' ? 6 : report.severity === 'warning' ? 3 : 0;
    const base = cs.status === 'awaiting_consent' || cs.status === 'declined' ? 100
      : fixed && cs.status !== 'closed' ? 92
        : cs.status === 'ready' && unread ? 85
          : cs.status === 'collecting' ? 75
            : cs.status === 'ready' ? 50 : 0;
    const group: Row['group'] = cs.status === 'closed' ? 'closed' : base >= 75 ? 'now' : 'open';
    const last = cs.events[cs.events.length - 1];
    return {
      id: c.id, c, cs, report, top: report.findings[0] || null, fixed, stopped, unread,
      score: base + sev + (stopped ? 2 : 0), group, preview: preview(cs, c), lastAt: last ? last.at : c.updatedAt,
    };
  });
}

function AgentMini({ cs }: { cs: CaseState }) {
  const nowMs = useNow(700);
  const run = runOf(cs);
  if (!run) return null;
  const p = agentProgress(run, nowMs);
  return (
    <span className="v4c-agentmini">
      <span className="v4c-agentmini-t"><RichText text={AGENT_STEPS[agentStep(p)]} /> ({faNum(Math.round(p * 100))}٪)</span>
      <span className="v4c-agentmini-bar"><i style={{ width: `${p * 100}%` }} /></span>
    </span>
  );
}

function NowBlock({ rows }: { rows: Row[] }) {
  const { actions } = useStore();
  const ui = useUI();
  const nowMs = useNow(30_000);
  const [open, setOpen] = useState(true);
  const awaiting = rows.filter((r) => r.cs.status === 'awaiting_consent' || r.cs.status === 'declined');
  const collecting = rows.filter((r) => r.cs.status === 'collecting');
  const fresh = rows.filter((r) => r.cs.status === 'ready' && r.unread > 0 && !r.fixed);
  const fixed = rows.filter((r) => r.fixed && r.cs.status !== 'closed');
  const stopped = rows.filter((r) => r.stopped);
  const total = awaiting.length + collecting.length + fresh.length + fixed.length;
  return (
    <section className="v4c-now" aria-label="الان با شما کار دارد">
      <button type="button" className="v4c-now-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="v4c-now-dot" />
        <b>الان با شما کار دارد</b>
        <span className="v4c-now-time">{faTime(nowMs)}</span>
        <span className="v4c-now-sum">
          {awaiting.length > 0 && <Pill tone="violet">{faNum(awaiting.length)} اجازه</Pill>}
          {stopped.length > 0 && <Pill tone="crit">{faNum(stopped.length)} خوابیده</Pill>}
          {!total && !stopped.length && <Pill tone="ok">آرام</Pill>}
        </span>
        <ChevronDown size={17} className={cx('v4c-chev', open && 'is-open')} />
      </button>
      {open && (
        <ul className="v4c-now-list">
          {awaiting.map((r) => (
            <li key={r.id} className="v4c-now-item is-consent">
              <button type="button" className="v4c-now-main" onClick={() => ui.go(r.id)}>
                <span className="v4c-now-ic v4c-tone-violet"><ShieldCheck size={16} /></span>
                <span className="v4c-now-t">
                  <b>منتظرِ اجازهٔ شما · <bdi dir="ltr">{shortModel(r.c.device.model)}</bdi></b>
                  <span>{r.c.org.name} — {r.top ? <RichText text={shortTitle(r.top.title)} /> : null}</span>
                </span>
              </button>
              <button type="button" className="v4c-btn v4c-btn--consent v4c-btn--block" onClick={() => actions.consent(r.id)}>
                <ShieldCheck size={18} /> اجازه بده — عیب‌یابی از راه دور
              </button>
            </li>
          ))}
          {collecting.map((r) => (
            <li key={r.id} className="v4c-now-item is-agent">
              <button type="button" className="v4c-now-main" onClick={() => ui.go(r.id)}>
                <span className="v4c-now-ic v4c-tone-info"><Cpu size={16} /></span>
                <span className="v4c-now-t">
                  <b>Agent همین الان روی <bdi dir="ltr">{shortModel(r.c.device.model)}</bdi></b>
                  <span>{r.c.org.name} · {r.c.device.location}</span>
                  <AgentMini cs={r.cs} />
                </span>
              </button>
            </li>
          ))}
          {!collecting.length && (
            <li className="v4c-now-item is-idle"><span className="v4c-now-ic v4c-tone-muted"><Cpu size={16} /></span><span className="v4c-now-t"><b>Agent الان بیکار است</b><span>هر دیاگی که اجازه بدهید همین‌جا زنده دیده می‌شود.</span></span></li>
          )}
          {[...fixed, ...fresh].map((r) => (
            <li key={r.id} className="v4c-now-item is-ready">
              <button type="button" className="v4c-now-main" onClick={() => ui.go(r.id)}>
                <span className={cx('v4c-now-ic', r.fixed ? 'v4c-tone-ok' : 'v4c-tone-accent')}><FileText size={16} /></span>
                <span className="v4c-now-t">
                  <b>{r.fixed ? 'رفع شد — پرونده را ببندید' : 'گزارشِ تازه'} · <bdi dir="ltr">{shortModel(r.c.device.model)}</bdi></b>
                  <span>{r.c.org.name} — {r.top ? <><bdi dir="ltr">{splitCodes(r.top.code)[0]}</bdi> <RichText text={shortTitle(r.top.title)} /></> : null}</span>
                </span>
                <span className="v4c-now-age">{agoShort(r.lastAt, nowMs)}</span>
              </button>
            </li>
          ))}
          {stopped.length > 0 && (
            <li className="v4c-now-item is-stopped">
              <span className="v4c-now-ic v4c-tone-crit"><TriangleAlert size={16} /></span>
              <span className="v4c-now-t">
                <b>{faNum(stopped.length)} دستگاه همین الان خوابیده</b>
                <span className="v4c-stopped-list">
                  {stopped.map((r) => (
                    <button key={r.id} type="button" className="v4c-chip v4c-chip--sm v4c-chip--crit" onClick={() => ui.go(r.id)}>
                      <bdi dir="ltr">{shortModel(r.c.device.model)}</bdi>
                      <span>{(r.stopped?.what || '').replace(/ متوقف$/, '')}</span>
                    </button>
                  ))}
                </span>
              </span>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function ThreadRow({ r, active }: { r: Row; active: boolean }) {
  const ui = useUI();
  const nowMs = useNow(30_000);
  return (
    <button type="button" className={cx('v4c-row', active && 'is-active', r.unread > 0 && 'is-unread', r.cs.status === 'closed' && 'is-closed')} onClick={() => ui.go(r.id)} data-row={r.id} aria-current={active ? 'true' : undefined}>
      <DeviceAvatar model={r.c.device.model} sev={r.cs.status === 'closed' ? null : r.report.severity} status={r.cs.status} />
      <span className="v4c-row-main">
        <span className="v4c-row-l1">
          <b className="v4c-row-org">{r.c.org.name}</b>
          <span className="v4c-row-time" title={`باز شده ${agoShort(r.c.createdAt, nowMs)} پیش`}>{agoShort(r.c.createdAt, nowMs)}</span>
        </span>
        <span className="v4c-row-l2">
          <bdi dir="ltr" className="v4c-row-model">{shortModel(r.c.device.model)}</bdi>
          {r.top && <><bdi dir="ltr" className="v4c-code">{splitCodes(r.top.code)[0] || '—'}</bdi> <span className="v4c-row-cause"><RichText text={r.cs.status === 'closed' && r.cs.resolution ? r.cs.resolution.rootCause : shortTitle(r.top.title)} /></span></>}
        </span>
        <span className="v4c-row-l3">
          <StatusPill status={r.cs.status} fixed={r.fixed} />
          {r.stopped && <Pill tone="crit" icon={<TriangleAlert size={11} />}>خوابیده</Pill>}
          {r.cs.status === 'collecting' ? <AgentMini cs={r.cs} /> : <span className="v4c-row-prev"><RichText text={r.preview} /></span>}
          {r.unread > 0 && <span className="v4c-badge" aria-label={`${faNum(r.unread)} پیامِ تازه`}>{faNum(r.unread)}</span>}
        </span>
      </span>
    </button>
  );
}

const STATUS_FILTERS: ('all' | CaseStatus)[] = ['all', 'awaiting_consent', 'collecting', 'ready', 'closed'];
const STATUS_SHORT: Record<CaseStatus, string> = { awaiting_consent: 'منتظرِ اجازه', declined: 'بی‌اجازه', collecting: 'در دیاگ', ready: 'گزارش آماده', closed: 'بسته' };
const SEVS: FaultReport['severity'][] = ['critical', 'warning', 'info'];

export default function Inbox({ onOrder }: { onOrder: (ids: string[]) => void }) {
  const { state } = useStore();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | CaseStatus>('all');
  const [sevs, setSevs] = useState<FaultReport['severity'][]>([]);
  const [orgs, setOrgs] = useState<string[]>([]);
  const [panel, setPanel] = useState(false);
  const [sort, setSort] = useState<'attention' | 'recent'>('attention');
  const rows = useMemo(() => buildRows(state.cases), [state.cases]);
  const orgNames = useMemo(() => Array.from(new Set(demo.cases.map((c) => c.org.name))), []);
  const count = (s: 'all' | CaseStatus) => rows.filter((r) => s === 'all' || r.cs.status === s).length;

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (status !== 'all' && r.cs.status !== status) return false;
      if (sevs.length && !sevs.includes(r.report.severity)) return false;
      if (orgs.length && !orgs.includes(r.c.org.name)) return false;
      if (!needle) return true;
      const hay = [r.c.org.name, r.c.org.contact, r.c.device.model, r.c.device.serial, r.c.device.location, r.report.headline,
        ...r.report.findings.slice(0, 4).map((f) => `${f.code} ${f.title}`), r.cs.resolution?.rootCause || ''].join(' ').toLowerCase();
      return hay.includes(needle);
    });
    return list.sort((a, b) => (sort === 'recent' ? Date.parse(b.lastAt) - Date.parse(a.lastAt) : b.score - a.score || Date.parse(b.lastAt) - Date.parse(a.lastAt)));
  }, [rows, q, status, sevs, orgs, sort]);

  const ids = visible.map((r) => r.id).join('|');
  useEffect(() => { onOrder([ASSISTANT, ...visible.map((r) => r.id)]); }, [ids, onOrder]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups: { key: Row['group']; title: string }[] = sort === 'attention'
    ? [{ key: 'now', title: 'نیاز به توجه' }, { key: 'open', title: 'باز — منتظرِ رفتن' }, { key: 'closed', title: 'بسته‌شده' }]
    : [];
  const filtersOn = sevs.length + orgs.length + (sort === 'recent' ? 1 : 0);
  const toggle = <T,>(arr: T[], v: T, set: (x: T[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <nav className="v4c-inbox" aria-label="پرونده‌ها">
      <header className="v4c-ihead">
        <div className="v4c-brand">
          <span className="v4c-brand-mark" aria-hidden>VS</span>
          <span className="v4c-brand-t"><b>پرونده‌های خرابی</b><span>سلام {TECH_NAME} · ویستا سپهر</span></span>
        </div>
        <div className="v4c-ihead-act">
          <button type="button" className="v4c-ib" onClick={() => ui.openSheet({ kind: 'knowledge', tab: 'codes' })} aria-label="کتابخانهٔ دانش (b)" title="کتابخانهٔ دانش: کد، RAP، پرسش و پاسخ (b)"><BookOpen size={19} /></button>
          <button type="button" className="v4c-ib" onClick={() => ui.openSheet({ kind: 'devices' })} aria-label="دستگاه‌ها" title="دستگاه‌ها"><Printer size={19} /></button>
          {!ui.isPhone && <button type="button" className="v4c-ib" onClick={() => ui.openSheet({ kind: 'shortcuts' })} aria-label="میان‌برهای صفحه‌کلید (?)" title="میان‌برهای صفحه‌کلید (?)"><Keyboard size={19} /></button>}
          <button type="button" className="v4c-ib" onClick={ui.toggleTheme} aria-label={ui.theme === 'dark' ? 'تمِ روشن' : 'تمِ تیره'} title="تغییرِ تم (t)">{ui.theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
        </div>
      </header>

      <div className="v4c-iscroll">
        <div className="v4c-ifilters">
          <div className="v4c-searchrow">
            <label className="v4c-search">
              <Search size={17} />
              <input ref={ui.searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="مشتری، مدل، کد، سریال…" aria-label="جستجو در پرونده‌ها (/)" />
              {q && <button type="button" className="v4c-ib v4c-ib--sm" onClick={() => setQ('')} aria-label="پاک‌کردن"><X size={15} /></button>}
            </label>
            <button type="button" className={cx('v4c-ib v4c-ib--box', (panel || filtersOn > 0) && 'is-on')} onClick={() => setPanel((p) => !p)} aria-expanded={panel} aria-label="فیلترِ شدت و مشتری">
              <SlidersHorizontal size={18} />{filtersOn > 0 && <span className="v4c-badge is-sm">{faNum(filtersOn)}</span>}
            </button>
          </div>
          <div className="v4c-statusbar" role="group" aria-label="فیلترِ وضعیت">
            {STATUS_FILTERS.map((s) => (
              <button key={s} type="button" className={cx('v4c-sbtn', status === s && 'is-on', s !== 'all' && `is-${s}`)} onClick={() => setStatus(s)} aria-pressed={status === s} title={s === 'all' ? 'همهٔ پرونده‌ها' : STATUS_FA[s]}>
                {s === 'all' ? 'همه' : STATUS_SHORT[s]} <span className="v4c-num">{faNum(count(s))}</span>
              </button>
            ))}
          </div>
          {panel && (
            <div className="v4c-fpanel">
              <div className="v4c-fgroup">
                <span>شدت</span>
                {SEVS.map((s) => (
                  <button key={s} type="button" className={cx('v4c-chip v4c-chip--sm', `is-sev-${s}`, sevs.includes(s) && 'is-on')} onClick={() => toggle(sevs, s, setSevs)} aria-pressed={sevs.includes(s)}>
                    <span className="v4c-sev-dot" />{SEV_FA[s]}
                  </button>
                ))}
              </div>
              <div className="v4c-fgroup">
                <span>مشتری</span>
                {orgNames.map((o) => (
                  <button key={o} type="button" className={cx('v4c-chip v4c-chip--sm', orgs.includes(o) && 'is-on')} onClick={() => toggle(orgs, o, setOrgs)} aria-pressed={orgs.includes(o)}>{o}</button>
                ))}
              </div>
              <div className="v4c-fgroup">
                <span>ترتیب</span>
                <button type="button" className={cx('v4c-chip v4c-chip--sm', sort === 'attention' && 'is-on')} onClick={() => setSort('attention')}>نیاز به توجه</button>
                <button type="button" className={cx('v4c-chip v4c-chip--sm', sort === 'recent' && 'is-on')} onClick={() => setSort('recent')}>تازه‌ترین فعالیت</button>
              </div>
              {filtersOn > 0 && <button type="button" className="v4c-link" onClick={() => { setSevs([]); setOrgs([]); setSort('attention'); }}>پاک‌کردنِ فیلترها</button>}
            </div>
          )}
        </div>

        <NowBlock rows={rows} />

        <button type="button" className={cx('v4c-row is-bot', state.active === ASSISTANT && 'is-active')} onClick={() => ui.go(ASSISTANT)} data-row={ASSISTANT}>
          <BotAvatar size={46} />
          <span className="v4c-row-main">
            <span className="v4c-row-l1"><b className="v4c-row-org">دستیارِ عیب‌یابی</b><Pin size={14} className="v4c-pin" /></span>
            <span className="v4c-row-l2">کد بپرسید · کتابخانهٔ پرسش و پاسخ · دستگاه‌ها</span>
          </span>
        </button>

        {visible.length === 0 ? (
          <div className="v4c-empty">
            <p>پرونده‌ای با این فیلتر نیست.</p>
            <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => { setQ(''); setStatus('all'); setSevs([]); setOrgs([]); }}>نمایشِ همه</button>
          </div>
        ) : groups.length ? groups.map((g) => {
          const list = visible.filter((r) => r.group === g.key);
          if (!list.length) return null;
          return (
            <div key={g.key} className="v4c-group">
              <h3 className="v4c-group-t">{g.title} <span className="v4c-num">{faNum(list.length)}</span></h3>
              {list.map((r) => <ThreadRow key={r.id} r={r} active={state.active === r.id} />)}
            </div>
          );
        }) : (
          <div className="v4c-group">{visible.map((r) => <ThreadRow key={r.id} r={r} active={state.active === r.id} />)}</div>
        )}
        <p className="v4c-ifoot">نسخهٔ نمایشی · دادهٔ واقعیِ دیاگ، نام‌ها ساختگی</p>
      </div>
    </nav>
  );
}
