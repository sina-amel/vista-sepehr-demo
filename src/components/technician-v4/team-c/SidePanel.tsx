'use client';
// پنلِ کناریِ پرونده: دستگاه، مشتری و تماس، کارها، پرش به بخش‌های گزارش، خطِ زمان، پیشِ‌نمایشِ پیامِ تلگرام و سابقهٔ دستگاه.
import {
  BellRing, BookOpen, CheckCircle2, ClipboardCheck, Copy, Cpu, FileClock, Image as ImageIcon, LibraryBig, Lock, MessageSquareText,
  Package, Phone, Printer, RefreshCw, ScanSearch, Search, Send, ShieldCheck, Stethoscope, UserRound, Wrench, CircleHelp,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { TRIGGER_FA, demo } from '@/components/technician-v4/demo';
import { cleanTitle, firstAction, isFixed, shortModel, splitCodes, stepSummary } from './engine';
import { latestVersion, type CaseState, type Ev } from './model';
import { faNum, faWhen, telHref } from './format';
import { jumpTo } from './cards';
import { demoCase, useStore } from './store';
import { Code, cx, DeviceAvatar, RichText, Sheet, StatusPill, useNow, useUI } from './ui';

function timelineLabel(e: Ev, cs: CaseState): { icon: ReactNode; text: string } | null {
  const c = demoCase(cs.id);
  switch (e.t) {
    case 'opened': return { icon: <BellRing size={14} />, text: `باز شد — ${TRIGGER_FA[c.trigger]}` };
    case 'consent-ask': return { icon: <ShieldCheck size={14} />, text: 'از مشتری اجازهٔ دیاگ خواسته شد' };
    case 'consent': return { icon: <ShieldCheck size={14} />, text: `اجازه: ${e.by}` };
    case 'agent': return { icon: <Cpu size={14} />, text: e.run.doneAt ? 'Agent دیاگ را گرفت' : 'Agent در حالِ دیاگ…' };
    case 'report': {
      const v = cs.versions[e.v - 1];
      return { icon: <Stethoscope size={14} />, text: v?.reason === 'preliminary' ? 'گزارشِ اولیه (از هشدارها)' : v?.reason === 'final' ? 'گزارشِ نهایی' : 'گزارش آماده شد' };
    }
    case 'rerank': return { icon: <RefreshCw size={14} />, text: e.trigger === 'observation' ? `گزارش دوباره چیده شد (نسخهٔ ${faNum(e.to)})` : `گزارشِ کامل بعد از دیاگ (نسخهٔ ${faNum(e.to)})` };
    case 'obs': return { icon: <MessageSquareText size={14} />, text: `مشاهده: «${e.obs.text.slice(0, 48)}${e.obs.text.length > 48 ? '…' : ''}»` };
    case 'note': return { icon: <Phone size={14} />, text: e.text };
    case 'closed': return { icon: <Lock size={14} />, text: 'بسته شد — علتِ واقعی ثبت شد' };
    default: return null;
  }
}

export function TelegramPreview({ caseId }: { caseId: string }) {
  const { state } = useStore();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const r = latestVersion(cs)?.report || c.report;
  const top = r.findings[0];
  const fa = firstAction(r);
  const ask = (r.tips || []).find((t) => !t.confirmed);
  const sev = r.severity === 'critical' ? '🔴' : r.severity === 'warning' ? '🟠' : '🔵';
  const awaiting = cs.status === 'awaiting_consent' || cs.status === 'declined';
  return (
    <div className="v4c-tg" aria-label="پیش‌نمایشِ پیامِ تلگرام">
      <div className="v4c-tg-bubble">
        <b className="v4c-tg-title">{sev} پروندهٔ خرابی · <bdi dir="ltr">{shortModel(c.device.model)}</bdi></b>
        <span>🏢 {c.org.name} — {c.device.location}</span>
        {awaiting && <span>🔐 برای عیب‌یابی از راه دور اجازه لازم است.</span>}
        {cs.status === 'closed' ? <span>✅ بسته شد: <RichText text={cs.resolution?.rootCause || ''} /></span> : (
          <>
            {top && <span>🩺 <bdi dir="ltr">{splitCodes(top.code)[0]}</bdi> — <RichText text={cleanTitle(top.title)} /></span>}
            {fa && <span>👈 اولین کار: <RichText text={stepSummary(fa.step)} /></span>}
            {ask && <span>❓ <RichText text={ask.question} /></span>}
          </>
        )}
        <small className="v4c-tg-time">ربات هشدارها، {faWhen(cs.updatedAt, Date.parse(demo.generatedAt) + 1)}</small>
      </div>
      <div className="v4c-tg-keys">
        {awaiting ? <><span>✅ اجازه بده</span><span>📞 تماس</span></> : cs.status === 'closed' ? <span>📋 گزارشِ کامل</span> : <><span>📋 گزارشِ کامل</span><span>✍️ جواب (Reply)</span></>}
      </div>
      <p className="v4c-muted v4c-tg-note">جواب (Reply) به همین پیام در تلگرام، همان «مشاهده» در این پنل است و گزارش را دوباره می‌چیند.</p>
    </div>
  );
}

function PanelBody({ caseId, inSheet }: { caseId: string; inSheet: boolean }) {
  const { state, actions } = useStore();
  const ui = useUI();
  const nowMs = useNow(30_000);
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const r = latestVersion(cs)?.report || c.report;
  const awaiting = cs.status === 'awaiting_consent' || cs.status === 'declined';
  const others = demo.cases.filter((o) => o.id !== caseId && o.device.serial === c.device.serial);
  const after = (fn: () => void) => () => { if (inSheet) ui.setInfoOpen(false); window.setTimeout(fn, inSheet ? 220 : 0); };
  const jumps: { a: string; label: string; icon: ReactNode; show: boolean }[] = [
    { a: 'v4c-a-cause', label: 'علت', icon: <Stethoscope size={15} />, show: cs.versions.length > 0 },
    { a: 'v4c-a-tip', label: 'پرسش', icon: <CircleHelp size={15} />, show: !!(r.tips || []).length },
    { a: 'v4c-a-check', label: 'چک‌لیست', icon: <ClipboardCheck size={15} />, show: cs.versions.length > 0 },
    { a: 'v4c-a-manual', label: 'منوال', icon: <BookOpen size={15} />, show: r.findings.some((f) => f.guide?.pages?.length) },
    { a: 'v4c-a-parts', label: 'قطعه‌ها', icon: <Package size={15} />, show: cs.versions.length > 0 },
    { a: 'v4c-a-evidence', label: 'شواهد', icon: <ScanSearch size={15} />, show: cs.versions.length > 0 },
    { a: 'v4c-a-shots', label: 'تصاویرِ دیاگ', icon: <ImageIcon size={15} />, show: Object.values(c.images).some((x) => x?.length) && cs.status !== 'awaiting_consent' },
  ];
  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => actions.toast('کپی شد', 'ok')).catch(() => actions.toast('کپی نشد', 'warn'));
  };
  return (
    <div className="v4c-side-inner">
      <section className="v4c-side-sec v4c-side-device">
        <div className="v4c-side-dev-head">
          <DeviceAvatar model={c.device.model} sev={cs.status === 'closed' ? null : r.severity} size={52} status={cs.status} />
          <div>
            <b dir="ltr">{shortModel(c.device.model)}</b>
            <span>{c.device.location}</span>
          </div>
          <StatusPill status={cs.status} fixed={isFixed(r)} />
        </div>
        <dl className="v4c-kv">
          <dt>سریال</dt><dd><Code>{c.device.serial}</Code></dd>
          <dt>IP</dt><dd><Code>{c.device.ip}</Code><button type="button" className="v4c-ib v4c-ib--xs" onClick={() => copy(c.device.ip)} aria-label="کپیِ IP"><Copy size={13} /></button></dd>
          <dt>کپی‌کانت</dt><dd className="v4c-num">{faNum(c.device.impressions)}</dd>
          <dt>Agent</dt><dd><Code>{c.device.agentVersion}</Code></dd>
        </dl>
        <button type="button" className="v4c-btn v4c-btn--sm v4c-btn--block" onClick={() => ui.openSheet({ kind: 'device', serial: c.device.serial })}><Printer size={16} /> پروفایلِ دستگاه و پرونده‌هایش</button>
      </section>

      <section className="v4c-side-sec">
        <h4><UserRound size={15} /> مشتری</h4>
        <p className="v4c-side-org"><b>{c.org.name}</b><span>{c.org.contact} · {c.org.city}</span></p>
        <a className="v4c-btn v4c-btn--primary v4c-btn--block" href={telHref(c.org.phone)} onClick={() => actions.call(caseId)}>
          <Phone size={17} /> تماس · <bdi dir="ltr">{c.org.phone}</bdi>
        </a>
      </section>

      <section className="v4c-side-sec">
        <h4><Wrench size={15} /> کارها</h4>
        <div className="v4c-side-actions">
          {awaiting && <button type="button" className="v4c-btn v4c-btn--consent v4c-btn--block" onClick={() => actions.consent(caseId)}><ShieldCheck size={18} /> اجازه بده — عیب‌یابی از راه دور</button>}
          <button type="button" className="v4c-btn v4c-btn--block" onClick={() => actions.rerun(caseId)} disabled={cs.status !== 'ready'}><RefreshCw size={16} /> گرفتنِ دوبارهٔ دیاگ</button>
          <button type="button" className="v4c-btn v4c-btn--block" onClick={() => ui.openSheet({ kind: 'close', caseId })} disabled={cs.status === 'closed'}><Lock size={16} /> بستنِ پرونده با علتِ واقعی</button>
          <button type="button" className="v4c-btn v4c-btn--ghost v4c-btn--block" onClick={() => ui.openSheet({ kind: 'knowledge', tab: 'codes', query: splitCodes(r.findings[0]?.code)[0] || '' })}><Search size={16} /> این کد در کتابخانه</button>
        </div>
      </section>

      {cs.versions.length > 0 && (
        <section className="v4c-side-sec">
          <h4>پرش به</h4>
          <div className="v4c-jumps">
            {jumps.filter((j) => j.show).map((j) => (
              <button key={j.a} type="button" className="v4c-chip v4c-chip--sm" onClick={after(() => jumpTo(j.a))}>{j.icon}{j.label}</button>
            ))}
          </div>
        </section>
      )}

      <section className="v4c-side-sec">
        <h4><FileClock size={15} /> خطِ زمانِ پرونده</h4>
        <ol className="v4c-timeline">
          {cs.events.map((e) => {
            const l = timelineLabel(e, cs);
            if (!l) return null;
            return (
              <li key={e.id}>
                <button type="button" onClick={after(() => {
                  const node = document.querySelector<HTMLElement>(`[data-ev="${e.id}"]`);
                  node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                })}>
                  <span className="v4c-tl-ic">{l.icon}</span>
                  <span className="v4c-tl-t"><RichText text={l.text} /></span>
                  <time>{faWhen(e.at, nowMs)}</time>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="v4c-side-sec">
        <h4><Send size={15} /> همین پرونده در تلگرام</h4>
        <TelegramPreview caseId={caseId} />
      </section>

      {others.length > 0 && (
        <section className="v4c-side-sec">
          <h4><LibraryBig size={15} /> پرونده‌های دیگرِ همین دستگاه</h4>
          <ul className="v4c-side-others">
            {others.map((o) => {
              const os = state.cases[o.id];
              return (
                <li key={o.id}>
                  <button type="button" onClick={() => { if (inSheet) ui.setInfoOpen(false); ui.go(o.id); }}>
                    <StatusPill status={os.status} />
                    <span>{os.status === 'closed' && os.resolution ? <>علتِ واقعی: <RichText text={os.resolution.rootCause} /></> : <RichText text={cleanTitle(latestVersion(os)?.report.findings[0]?.title || o.report.headline)} />}</span>
                    {os.status === 'closed' && <CheckCircle2 size={15} className="v4c-ok-ic" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function SidePanel({ caseId }: { caseId: string }) {
  const ui = useUI();
  const c = demoCase(caseId);
  if (ui.isWide) {
    if (!ui.infoOpen) return null;
    return (
      <aside className="v4c-side" aria-label="اطلاعاتِ پرونده">
        <PanelBody caseId={caseId} inSheet={false} />
      </aside>
    );
  }
  return (
    <Sheet open={ui.infoOpen} onClose={() => ui.setInfoOpen(false)} variant="drawer" title={<>اطلاعاتِ پرونده · <bdi dir="ltr">{shortModel(c.device.model)}</bdi></>} icon={<Cpu size={18} />} className={cx('v4c-side-sheet')}>
      <PanelBody caseId={caseId} inSheet />
    </Sheet>
  );
}
