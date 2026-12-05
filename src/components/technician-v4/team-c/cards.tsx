'use client';
// کارت‌های پیام در رشتهٔ هر پرونده. هر کارت فقط دادهٔ خودش را از store/موتور می‌خواند تا با API واقعی هم همین بماند.
import { useCallback, useState, type ReactNode } from 'react';
import {
  ArrowLeft, BellRing, BookOpen, Check, CheckCheck, CheckCircle2, ChevronDown, Circle, ClipboardCheck, Cpu, FileClock,
  History, LibraryBig, ListChecks, LoaderCircle, Lock, Minus, Package, Phone, RefreshCw, Search, Send,
  ShieldCheck, Sparkles, Stethoscope, TriangleAlert, UserRound, Wrench, ScanSearch, CircleHelp, Ghost,
} from 'lucide-react';
import type { Observation } from '@/components/technician-v4/demo';
import {
  alertLines, classifyEvidence, cleanTitle, confidenceOf, diffReports, EVIDENCE_LABEL, factsOf, firstAction, isFixed, isPhantom,
  keyEvidence, manualItems, parseStep, partNumbers, rapFor, readingsOf, readingText, searchKnowledge, shortModel, shotItems,
  splitCodes, splitQuote, stepKey, stepSummary, stoppedOf, tipById, tipReplies, understood, type Comp, type EvidenceLine, type Step,
} from './engine';
import { AGENT_STEPS, agentProgress, agentStep, type AgentRun, type Resolution, type ReportVersion } from './model';
import { ago, faDay, faNum, faTime, faWhen, telHref } from './format';
import { demoCase, useStore } from './store';
import { Code, cx, Pill, RichText, SevPill, SEV_TONE, Thumb, useNow, useUI } from './ui';
import { RapHit, StatusHit, TipItem } from './Knowledge';

// ---------------------------------------------------------------- پایه
export function Msg({ side = 'in', children, className, id }: { side?: 'in' | 'out' | 'sys'; children: ReactNode; className?: string; id?: string }) {
  return <div id={id} className={cx('v4c-msg', `is-${side}`, className)}>{children}</div>;
}
function Head({ icon, title, meta, tone }: { icon: ReactNode; title: ReactNode; meta?: ReactNode; tone?: string }) {
  return (
    <header className="v4c-card-head">
      <span className={cx('v4c-card-ic', tone && `v4c-tone-${tone}`)}>{icon}</span>
      <span className="v4c-card-title">{title}</span>
      {meta && <span className="v4c-card-meta">{meta}</span>}
    </header>
  );
}
export const jumpTo = (anchor: string, retry = true) => {
  const el = document.getElementById(anchor);
  if (!el) {
    // بخشِ جمع‌شدهٔ گزارشِ اولیه: اول باز کن، بعد برو
    const more = document.querySelector<HTMLButtonElement>('[data-report-more]');
    if (more && retry) { more.click(); window.setTimeout(() => jumpTo(anchor, false), 80); }
    return;
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.classList.remove('is-flash');
  void el.offsetWidth;
  el.classList.add('is-flash');
};
function useCodeLink() {
  const ui = useUI();
  return useCallback((code: string) => ui.openSheet({ kind: 'knowledge', tab: 'codes', query: code }), [ui]);
}

// ---------------------------------------------------------------- شروعِ پرونده
export function OpenedCard({ caseId }: { caseId: string }) {
  const c = demoCase(caseId);
  const ui = useUI();
  const onCode = useCodeLink();
  const lines = alertLines(c);
  const main = lines.filter((l) => !l.minor);
  const minor = lines.filter((l) => l.minor);
  const shots = shotItems(c).filter((s) => s.title === 'پیامِ خطا روی صفحه');
  const title = c.trigger === 'alert' ? 'هشدارِ دستگاه رسید' : c.trigger === 'customer' ? `مشتری از پنلش خبر داد · ${c.org.contact}` : 'پرونده را تکنسین باز کرد';
  return (
    <article className="v4c-card v4c-opened">
      <Head icon={c.trigger === 'customer' ? <UserRound size={17} /> : c.trigger === 'alert' ? <BellRing size={17} /> : <Wrench size={17} />}
        tone={c.trigger === 'alert' ? 'crit' : 'info'} title={title} meta={faTime(c.createdAt)} />
      {c.triggerNote && <blockquote className="v4c-quote"><RichText text={c.triggerNote} /></blockquote>}
      {main.length > 0 && (
        <ul className="v4c-alerts">
          {main.map((l, k) => (
            <li key={k}>
              <div className="v4c-alert-top">
                {l.code && <button type="button" className="v4c-code v4c-code--link" dir="ltr" onClick={() => onCode(l.code as string)}>{l.code}</button>}
                <b><RichText text={l.fa} /></b>
                {l.stops && <Pill tone="crit" icon={<TriangleAlert size={12} />}>دستگاه خوابیده</Pill>}
              </div>
              <small className="v4c-en-line" dir="ltr">{l.en}</small>
            </li>
          ))}
        </ul>
      )}
      {minor.length > 0 && (
        <details className="v4c-more">
          <summary>{faNum(minor.length)} هشدارِ کم‌اهمیت (سینیِ خالی، اتصال به زیراکس)</summary>
          <ul className="v4c-alerts is-minor">{minor.map((l, k) => <li key={k}>{l.code && <Code>{l.code}</Code>} <RichText text={l.fa} /></li>)}</ul>
        </details>
      )}
      {shots.length > 0 && (
        <div className="v4c-shots is-inline">
          {shots.map((s, k) => <Thumb key={s.src} src={s.src} label={`صفحهٔ دستگاه ${faNum(k + 1)}`} wide onClick={() => ui.openViewer(shots, k)} />)}
        </div>
      )}
      <p className="v4c-card-foot"><Code>{shortModel(c.device.model)}</Code> · {c.device.location} · <span dir="ltr">{c.device.ip}</span></p>
    </article>
  );
}

export function HistoryCard({ prevId }: { prevId: string }) {
  const ui = useUI();
  const nowMs = useNow(60_000);
  const p = demoCase(prevId);
  const res = p.resolution;
  return (
    <article className="v4c-card v4c-history">
      <Head icon={<History size={17} />} tone="violet" title="سابقهٔ همین دستگاه — تعمیرِ قبلی" meta={faDay(p.closedAt || p.updatedAt)} />
      <p>همین دستگاه {ago(p.closedAt || p.updatedAt, nowMs)} هم پرونده داشت و بسته شد.</p>
      {res && (
        <dl className="v4c-dl">
          <dt>علتِ واقعی</dt><dd><RichText text={res.rootCause} /></dd>
          {res.partsReplaced.length > 0 && <><dt>قطعه</dt><dd><RichText text={res.partsReplaced.join('، ')} /></dd></>}
        </dl>
      )}
      <div className="v4c-card-actions">
        <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.go(prevId)}><FileClock size={16} /> بازکردنِ آن پرونده</button>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------- اجازه
export function ConsentAskCard({ caseId }: { caseId: string }) {
  const { state, actions } = useStore();
  const nowMs = useNow(60_000);
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const pending = cs.status === 'awaiting_consent' || cs.status === 'declined';
  const ev = cs.events.find((e) => e.t === 'consent');
  return (
    <article className={cx('v4c-card v4c-consent', pending && 'is-pending')} id={pending ? 'v4c-a-consent' : undefined}>
      <Head icon={<ShieldCheck size={17} />} tone="violet" title="اجازهٔ عیب‌یابی از راه دور" />
      <p>برای علتِ دقیق، Agent باید وارد حالتِ سرویسِ دستگاه شود و از <Code>dC120</Code>، <Code>dC122</Code> و <Code>dC135</Code> عکس بگیرد.</p>
      <ul className="v4c-facts">
        <li>دستگاه ۳ تا ۵ دقیقه از دسترسِ مشتری خارج می‌شود.</li>
        <li>{cs.status === 'declined' ? 'مشتری در پنلش اجازه نداد؛ اگر تلفنی موافقت گرفتید، خودتان اجازه بدهید.' : `از ${c.org.contact} در پنلِ مشتری پرسیده شد؛ هنوز جواب نداده (${ago(c.createdAt, nowMs)}).`}</li>
      </ul>
      {pending ? (
        <div className="v4c-consent-actions">
          <button type="button" className="v4c-btn v4c-btn--consent" onClick={() => actions.consent(caseId)}>
            <ShieldCheck size={20} /> اجازه بده — عیب‌یابی از راه دور
          </button>
          <a className="v4c-btn" href={telHref(c.org.phone)} onClick={() => actions.call(caseId)}><Phone size={17} /> اول با مشتری هماهنگ کن</a>
        </div>
      ) : (
        <div className="v4c-consent-done"><CheckCircle2 size={17} /> اجازه داده شد — {cs.consentBy}{ev ? `، ساعتِ ${faTime(ev.at)}` : ''}</div>
      )}
    </article>
  );
}
export function ConsentLine({ by, at }: { by: string; at: string }) {
  return <div className="v4c-sysline"><ShieldCheck size={14} /> اجازهٔ دیاگ: {by}، ساعتِ {faTime(at)}</div>;
}
export function NoteLine({ text, at }: { text: string; at: string }) {
  return <div className="v4c-sysline"><Phone size={14} /> <RichText text={text} />، ساعتِ {faTime(at)}</div>;
}

// ---------------------------------------------------------------- Agent
export function AgentCard({ caseId, run }: { caseId: string; run: AgentRun }) {
  const nowMs = useNow(run.doneAt ? 60_000 : 400);
  const ui = useUI();
  const c = demoCase(caseId);
  if (!run.doneAt) {
    const p = agentProgress(run, nowMs);
    const k = agentStep(p);
    const left = Math.max(0, Math.ceil((run.startedAt + run.duration - nowMs) / 1000));
    return (
      <article className="v4c-card v4c-agent is-running" id="v4c-a-agent">
        <Head icon={<Cpu size={17} />} tone="info" title={run.reason === 'rerun' ? 'Agent دوباره وارد دیاگ شد…' : 'Agent در حالِ گرفتنِ دیاگ…'}
          meta={<span className="v4c-num">{faNum(Math.round(p * 100))}٪</span>} />
        <p className="v4c-muted">دستگاه تا آخرِ کار از دسترسِ مشتری خارج است؛ حدودِ {left > 90 ? `${faNum(Math.ceil(left / 60))} دقیقهٔ دیگر` : `${faNum(left)} ثانیهٔ دیگر`}</p>
        <ol className="v4c-agent-steps">
          {AGENT_STEPS.map((s, j) => (
            <li key={s} className={cx(j < k && 'is-done', j === k && 'is-now')}>
              {j < k ? <Check size={15} /> : j === k ? <LoaderCircle size={15} className="v4c-spin" /> : <Circle size={13} />}
              <RichText text={s} />
            </li>
          ))}
        </ol>
        <div className="v4c-progress is-live"><span style={{ width: `${p * 100}%` }} /></div>
      </article>
    );
  }
  const shots = shotItems(c);
  const note = c.report.sources.find((s) => /دیاگ/.test(s.label))?.note;
  return (
    <article className="v4c-card v4c-agent is-done" id="v4c-a-shots">
      <Head icon={<Cpu size={17} />} tone="ok" title="Agent دیاگ را گرفت و از حالتِ سرویس بیرون آمد" meta={faTime(run.doneAt)} />
      {run.simulated || !shots.length ? (
        <p className="v4c-muted">نسخهٔ نمایشی: برای این دستگاه تصویرِ دیاگ در دسترس نیست؛ گزارش از هشدارهای فعال و صفحه‌های وبِ دستگاه ساخته شد.</p>
      ) : (
        <p>{note ? <RichText text={note} /> : 'تصاویر گرفته شد.'} — تصاویرِ واقعیِ صفحهٔ دستگاه:</p>
      )}
      {shots.length > 0 && !run.simulated && (
        <div className="v4c-shots">
          {shots.map((s, k) => <Thumb key={s.src} src={s.src} label={s.title} onClick={() => ui.openViewer(shots, k)} />)}
        </div>
      )}
    </article>
  );
}

// ---------------------------------------------------------------- گزارش: علت
function ConfMeter({ level }: { level: 'high' | 'mid' | 'low' }) {
  const n = level === 'high' ? 3 : level === 'mid' ? 2 : 1;
  return <span className={cx('v4c-meter', `is-${level}`)} aria-hidden>{[1, 2, 3].map((k) => <i key={k} className={k <= n ? 'on' : ''} />)}</span>;
}
export function CauseCard({ caseId, ver, current }: { caseId: string; ver: ReportVersion; current: boolean }) {
  const { state, actions } = useStore();
  const ui = useUI();
  const onCode = useCodeLink();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const r = ver.report;
  const top = r.findings[0] || null;
  const conf = confidenceOf(r);
  const fixed = isFixed(r);
  const fa = firstAction(r);
  const stopped = stoppedOf(c, r);
  const facts = factsOf(cs.observations, c.device.model);
  const jam = r.findings.find((f) => f.kind === 'symptom' && /jam/i.test(f.titleEn || '')) || null;
  const showNow = !!stopped && !!top && !splitCodes(top.code).includes(stopped.code || '#') && cs.status !== 'closed' && !fixed;
  const suggestNoPaper = current && !!jam && !facts.noPaper && !fixed && !isPhantom(top) && cs.status !== 'closed';
  const manual = top ? manualItems(top) : [];
  const open = cs.status !== 'closed';
  const label = ver.reason === 'preliminary' ? 'علتِ محتمل — گزارشِ اولیه (از هشدارها، پیش از دیاگ)' : ver.reason === 'final' ? 'علت — گزارشِ نهایی' : 'علتِ محتمل';
  return (
    <article className={cx('v4c-card v4c-cause', `v4c-tone-${SEV_TONE[r.severity]}`, fixed && 'is-fixed')} id={current ? 'v4c-a-cause' : undefined}>
      <Head icon={<Stethoscope size={17} />} tone={SEV_TONE[r.severity]} title={label} meta={`نسخهٔ ${faNum(ver.v)}، ${faTime(ver.at)}`} />
      {fixed && (
        <div className="v4c-fixed-banner">
          <CheckCircle2 size={18} />
          <span>به گفتهٔ شما رفع شد. پرونده را با «علتِ واقعی» ببندید تا دفعهٔ بعد در گزارش‌های همین مدل بیاید.</span>
          {current && open && <button type="button" className="v4c-btn v4c-btn--ok v4c-btn--sm" onClick={() => ui.openSheet({ kind: 'close', caseId })}><Lock size={15} /> بستنِ پرونده</button>}
        </div>
      )}
      {top ? (
        <>
          <div className="v4c-cause-tags">
            {splitCodes(top.code).map((code) => (
              <button key={code} type="button" className="v4c-code v4c-code--link v4c-code--lg" dir="ltr" onClick={() => onCode(code)}>{code}</button>
            ))}
            <SevPill sev={r.severity} />
            {isPhantom(top) && <Pill tone="violet" icon={<Ghost size={13} />}>گیرِ کاذب</Pill>}
          </div>
          <h3 className="v4c-cause-title"><RichText text={cleanTitle(top.title)} /></h3>
          {top.titleEn && top.titleEn !== top.title && <p className="v4c-cause-en" dir="ltr">{top.titleEn}</p>}
          <div className={cx('v4c-conf', `is-${conf.level}`)}>
            <ConfMeter level={conf.level} />
            <b>{conf.label}</b>
            {conf.signals.length > 0 && <span className="v4c-conf-sig">{conf.signals.join(' · ')}</span>}
          </div>
        </>
      ) : <h3 className="v4c-cause-title"><RichText text={r.headline} /></h3>}

      {showNow && stopped && (
        <div className="v4c-nowline">
          <TriangleAlert size={16} />
          <span>دستگاه الان به‌خاطرِ <Code>{stopped.code}</Code> «<RichText text={stopped.title} />» خوابیده ({stopped.what}) — نه به‌خاطرِ علتِ بالا.
            {suggestNoPaper && ' اگر در محل کاغذی نیست، بگویید تا گزارش دوباره چیده شود:'}</span>
          {suggestNoPaper && <button type="button" className="v4c-chip v4c-chip--accent" onClick={() => actions.observe(caseId, 'کاغذی نمی‌بینم')}>کاغذی نمی‌بینم</button>}
        </div>
      )}

      {top && (
        <section className="v4c-why">
          <h4>چرا؟</h4>
          <ul className="v4c-ev">
            {keyEvidence(top).map((e) => <EvidenceItem key={e.raw} e={e} onCode={onCode} />)}
          </ul>
        </section>
      )}
      {fa && (
        <section className="v4c-first">
          <h4>اولین کار</h4>
          <p><RichText text={stepSummary(fa.step)} onCode={onCode} /></p>
        </section>
      )}
      <div className="v4c-card-actions">
        {manual.length > 0 && <button type="button" className="v4c-btn v4c-btn--primary" onClick={() => ui.openViewer(manual, 0)}><BookOpen size={17} /> روالِ رفع ({faNum(manual.length)} صفحه)</button>}
        {current && <button type="button" className="v4c-btn" onClick={() => jumpTo('v4c-a-check')}><ListChecks size={17} /> چک‌لیست</button>}
        {current && <button type="button" className="v4c-btn v4c-btn--ghost" onClick={() => jumpTo('v4c-a-evidence')}><ScanSearch size={17} /> همهٔ شواهد</button>}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------- گزارش: کتابخانهٔ پرسش و پاسخ
export function TipCards({ caseId, ver, current }: { caseId: string; ver: ReportVersion; current: boolean }) {
  const { state, actions } = useStore();
  const ui = useUI();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const tips = ver.report.tips || [];
  if (!tips.length) return null;
  const open = cs.status !== 'closed' && current;
  return (
    <>
      {tips.map((t, k) => {
        const full = tipById(t.id);
        if (t.confirmed) {
          return (
            <article key={t.id} className="v4c-card v4c-tip is-confirmed" id={current && k === 0 ? 'v4c-a-tip' : undefined}>
              <Head icon={<LibraryBig size={17} />} tone="ok" title="علتِ تأییدشده — کتابخانهٔ پرسش و پاسخ" />
              {full?.confirmedTitle && <p className="v4c-tip-title"><RichText text={full.confirmedTitle} /></p>}
              {full?.fix && <p className="v4c-tip-fix"><b>کارِ درست: </b><RichText text={full.fix} /></p>}
              <details className="v4c-more">
                <summary>چرا؟ و منبعِ این تجربه</summary>
                <p><RichText text={t.answer} /></p>
                <p className="v4c-src"><RichText text={t.source} /></p>
              </details>
            </article>
          );
        }
        const replies = tipReplies(t.id, c.device.model);
        const answered = cs.tipAnswers[t.id];
        return (
          <article key={t.id} className={cx('v4c-card v4c-tip', answered && 'is-answered')} id={current && k === 0 ? 'v4c-a-tip' : undefined}>
            <Head icon={<CircleHelp size={17} />} tone="warn" title="پرسش از کتابخانهٔ پرسش و پاسخ" meta="تجربهٔ کارگاه" />
            <p className="v4c-tip-q"><RichText text={t.question} /></p>
            <details className="v4c-more">
              <summary>چرا می‌پرسم؟</summary>
              <p><RichText text={t.answer} /></p>
              <p className="v4c-src"><RichText text={t.source} /></p>
            </details>
            {answered && <p className="v4c-answered"><Check size={15} /> جواب دادید: {answered} — اگر عوض شد دوباره بزنید.</p>}
            {open && replies.length > 0 && (
              <div className="v4c-replies">
                {replies.map((rp) => (
                  <button key={rp.label} type="button" className={cx('v4c-reply', `is-${rp.tone}`)}
                    onClick={() => actions.observe(caseId, rp.text, rp.tone === 'no' ? { tipId: t.id, label: rp.label } : undefined)}>
                    {rp.label}
                  </button>
                ))}
              </div>
            )}
            {open && !replies.length && <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.draft('')}>جواب را پایین بنویسید</button>}
          </article>
        );
      })}
    </>
  );
}

// ---------------------------------------------------------------- گزارش: چک‌لیست
function ReadingButtons({ caseId, code, state, compact }: { caseId: string; code: string; state?: 'high' | 'low' | 'stuck' | 'changes'; compact?: boolean }) {
  const { actions } = useStore();
  const opts: { s: 'low' | 'high' | 'stuck'; label: string; tone: string }[] = compact
    ? [{ s: 'low', label: 'Low', tone: 'ok' }, { s: 'high', label: 'High', tone: 'crit' }]
    : [{ s: 'low', label: 'Low · سالم', tone: 'ok' }, { s: 'high', label: 'بی‌کاغذ High', tone: 'crit' }, { s: 'stuck', label: 'عوض نمی‌شود', tone: 'warn' }];
  return (
    <div className={cx('v4c-readings', compact && 'is-compact')} role="group" aria-label={`نتیجهٔ تستِ ${code}`}>
      {opts.map((o) => (
        <button key={o.s} type="button" className={cx('v4c-rbtn', `v4c-tone-${o.tone}`, state === o.s && 'is-on')} aria-pressed={state === o.s}
          onClick={() => actions.observe(caseId, readingText(code, o.s))}>
          {state === o.s && <Check size={13} />}<span dir="ltr">{o.label.split(' · ')[0]}</span>{o.label.includes(' · ') && <span className="v4c-rbtn-sub">{o.label.split(' · ')[1]}</span>}
        </button>
      ))}
    </div>
  );
}
function CompChip({ comp }: { comp: Comp }) {
  return <span className="v4c-comp"><Code>{comp.code}</Code><span dir="ltr">{comp.name}</span>{comp.ref && <Code className="is-ref">{comp.ref}</Code>}</span>;
}
function StepBody({ caseId, step, current, readings }: { caseId: string; step: Step; current: boolean; readings: Record<string, 'high' | 'low' | 'stuck' | 'changes'> }) {
  const ui = useUI();
  const onCode = useCodeLink();
  const { state } = useStore();
  const open = current && state.cases[caseId].status !== 'closed';
  switch (step.k) {
    case 'tip':
      return (
        <div className="v4c-step-tip">
          <span className="v4c-step-kind is-warn"><CircleHelp size={14} /> پرسش</span>
          <RichText text={step.question} />
          {current && <button type="button" className="v4c-link" onClick={() => jumpTo('v4c-a-tip')}>جواب بدهید</button>}
        </div>
      );
    case 'lib':
      return <div className="v4c-step-lib"><span className="v4c-step-kind is-ok"><LibraryBig size={14} /> کتابخانه</span><RichText text={step.text} onCode={onCode} /></div>;
    case 'fixed':
      return (
        <div className="v4c-step-fixed">
          <RichText text={step.text} />
          {open && <button type="button" className="v4c-btn v4c-btn--ok v4c-btn--sm" onClick={() => ui.openSheet({ kind: 'close', caseId })}><Lock size={15} /> بستنِ پرونده</button>}
        </div>
      );
    case 'sensor':
      return (
        <div className="v4c-sensor">
          <span className="v4c-step-kind is-info">تستِ سنسور در <Code>dC330</Code></span>
          <div className="v4c-sensor-id"><CompChip comp={step.comp} /></div>
          <div className="v4c-expect">
            <span><i>مسیرِ خالی</i> باید <b dir="ltr">{step.expectEmpty.replace(/[«»]/g, '')}</b> باشد</span>
            <span><i>با دست فعالش کنید</i> باید <b>عوض شود</b></span>
          </div>
          {step.note && <p className="v4c-step-note"><RichText text={step.note} /></p>}
          {open && <><span className="v4c-readings-q">نتیجه را بزنید تا گزارش دوباره چیده شود:</span><ReadingButtons caseId={caseId} code={step.comp.code} state={readings[step.comp.code]} /></>}
          {!open && readings[step.comp.code] && <Pill tone={readings[step.comp.code] === 'low' || readings[step.comp.code] === 'changes' ? 'ok' : 'crit'}>ثبت شد: {readings[step.comp.code]}</Pill>}
        </div>
      );
    case 'suspect':
      return (
        <div className="v4c-suspect">
          <span className="v4c-step-kind is-crit">مقصرِ اصلی</span>
          <div className="v4c-sensor-id"><CompChip comp={step.comp} /></div>
          <ol className="v4c-substeps">{step.actions.map((a) => <li key={a}><RichText text={a} onCode={onCode} /></li>)}</ol>
        </div>
      );
    case 'neighbors':
      return (
        <div className="v4c-neighbors">
          <span className="v4c-step-kind is-info">همین تست برای سنسورهای ناحیه‌های کناری — هرکدام بی‌کاغذ <b dir="ltr">{step.high.replace(/[«»]/g, '')}</b> بود، مقصر همان است</span>
          <ul>
            {step.comps.map((cp) => (
              <li key={cp.code}>
                <CompChip comp={cp} />
                {open && <ReadingButtons caseId={caseId} code={cp.code} state={readings[cp.code]} compact />}
              </li>
            ))}
          </ul>
        </div>
      );
    case 'rap': {
      const items = step.finding ? manualItems(step.finding) : [];
      return (
        <div className="v4c-step-rap">
          <RichText text={`${step.code}: روالِ RAPِ همین کد را قدم‌به‌قدم دنبال کنید.`} onCode={onCode} />
          {items.length > 0 && <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.openViewer(items, 0)}><BookOpen size={15} /> {faNum(items.length)} صفحهٔ منوال</button>}
        </div>
      );
    }
    case 'components':
      return (
        <div className="v4c-step-comps">
          <span><RichText text={`${step.code}: اجزایی که همین روال در dC330 تست می‌کند:`} onCode={onCode} /></span>
          <div className="v4c-comps">{step.comps.map((cp) => <CompChip key={cp.code} comp={cp} />)}</div>
        </div>
      );
    case 'past':
      return <div className="v4c-step-past"><span className="v4c-step-kind is-violet"><History size={14} /> تعمیرِ قبلی</span><RichText text={step.text} onCode={onCode} /></div>;
    default:
      return <RichText text={step.text} onCode={onCode} />;
  }
}
export function ChecklistCard({ caseId, ver, current }: { caseId: string; ver: ReportVersion; current: boolean }) {
  const { state, actions } = useStore();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const r = ver.report;
  const steps = r.checklist.map((t) => parseStep(t, r));
  const readings = readingsOf(cs.observations, c.device.model);
  const done = steps.filter((s) => cs.checks[stepKey(s.text)]).length;
  return (
    <article className="v4c-card v4c-check" id={current ? 'v4c-a-check' : undefined}>
      <Head icon={<ClipboardCheck size={17} />} tone="accent" title="چه کنم؟ — چک‌لیستِ محل (به همین ترتیب)" meta={<span className="v4c-num">{faNum(done)} از {faNum(steps.length)}</span>} />
      <div className="v4c-progress"><span style={{ width: `${steps.length ? (done / steps.length) * 100 : 0}%` }} /></div>
      <ol className="v4c-steps">
        {steps.map((s, i) => {
          const key = stepKey(s.text);
          const on = !!cs.checks[key];
          return (
            <li key={`${i}-${key}`} className={cx('v4c-step', `is-${s.k}`, on && 'is-done')}>
              <button type="button" role="checkbox" aria-checked={on} className="v4c-step-check" onClick={() => actions.check(caseId, key)} aria-label={`قدمِ ${faNum(i + 1)}`}>
                {on ? <Check size={16} strokeWidth={3} /> : <span className="v4c-num">{faNum(i + 1)}</span>}
              </button>
              <div className="v4c-step-body"><StepBody caseId={caseId} step={s} current={current} readings={readings} /></div>
            </li>
          );
        })}
      </ol>
    </article>
  );
}

// ---------------------------------------------------------------- گزارش: منوال
export function ManualCard({ ver, current }: { ver: ReportVersion; current: boolean }) {
  const ui = useUI();
  const onCode = useCodeLink();
  const r = ver.report;
  const withPages = r.findings.filter((f) => f.guide?.series && f.guide.pages?.length);
  const [sel, setSel] = useState(0);
  const missing = r.findings[0] && !withPages.includes(r.findings[0]) ? r.findings[0] : null;
  if (!withPages.length) {
    return missing?.guide?.manualRef ? (
      <article className="v4c-card v4c-manual" id={current ? 'v4c-a-manual' : undefined}>
        <Head icon={<BookOpen size={17} />} tone="accent" title="روالِ رفع (RAP)" />
        <p>تصویرِ این روال در کتابخانه نیست؛ صفحهٔ <Code>{missing.guide.manualRef}</Code> منوالِ سرویس.</p>
      </article>
    ) : null;
  }
  const f = withPages[Math.min(sel, withPages.length - 1)];
  const items = manualItems(f);
  const rap = rapFor(f.guide?.series, f.guide?.pages, f.code)[0];
  return (
    <article className="v4c-card v4c-manual" id={current ? 'v4c-a-manual' : undefined}>
      <Head icon={<BookOpen size={17} />} tone="accent" title="روالِ رفع (RAP) — صفحه‌های واقعیِ منوال" meta={f.guide?.series ? <span dir="ltr">{f.guide.series}</span> : undefined} />
      <div className="v4c-manual-title">
        <button type="button" className="v4c-code v4c-code--link" dir="ltr" onClick={() => onCode(rap?.code || splitCodes(f.code)[0] || '')}>{rap?.code || splitCodes(f.code)[0]}</button>
        <b><RichText text={rap?.titleFa || cleanTitle(f.title)} /></b>
        {(rap?.titleEn || f.titleEn) && <small dir="ltr">{rap?.titleEn || f.titleEn}</small>}
      </div>
      {missing && sel === 0 && <p className="v4c-muted">برای علتِ اول (<Code>{splitCodes(missing.code)[0]}</Code>) تصویرِ منوال نداریم؛ این روالِ علتِ بعدی است.</p>}
      <div className="v4c-pages">
        {items.map((it, k) => <Thumb key={it.src} src={it.src} label={`صفحهٔ ${faNum(f.guide?.pages?.[k] || 0)}`} onClick={() => ui.openViewer(items, k)} />)}
      </div>
      {withPages.length > 1 && (
        <div className="v4c-manual-others">
          <span>روالِ علت‌های دیگر:</span>
          {withPages.slice(0, 6).map((g, k) => (
            <button key={g.code || k} type="button" className={cx('v4c-chip v4c-chip--sm', k === sel && 'is-on')} onClick={() => setSel(k)}>
              <bdi dir="ltr">{splitCodes(g.code)[0]}</bdi>
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

// ---------------------------------------------------------------- گزارش: قطعه‌ها
export function PartsCard({ ver, current }: { ver: ReportVersion; current: boolean }) {
  const r = ver.report;
  const top = r.findings[0];
  const fromRap = Array.from(new Set((top?.guide?.components || []).map((cp) => cp.replace).filter((x): x is string => !!x)));
  const confirmed = (r.tips || []).filter((t) => t.confirmed).map((t) => tipById(t.id)).filter((t): t is NonNullable<ReturnType<typeof tipById>> => !!t);
  return (
    <article className="v4c-card v4c-parts" id={current ? 'v4c-a-parts' : undefined}>
      <Head icon={<Package size={17} />} tone="warn" title="قطعه‌هایی که همراه ببرید" />
      {r.parts.length > 0 ? (
        <ul className="v4c-partlist">
          {r.parts.map((p) => (
            <li key={p.name}>
              <b><RichText text={p.name} /></b>
              {p.partNumber && <Code>{p.partNumber}</Code>}
              <span className="v4c-muted"><RichText text={p.reason} /></span>
            </li>
          ))}
        </ul>
      ) : <p className="v4c-muted">گزارش قطعهٔ مشخصی برای همراه‌بردن پیشنهاد نکرده است.</p>}
      {confirmed.map((t) => (
        <div key={t.id} className="v4c-parts-lib">
          <LibraryBig size={16} />
          <span>طبقِ کتابخانه: <RichText text={t.fix || ''} />{partNumbers(t.fix || '').length > 0 && ' — همین پارت‌نامبر را ببرید.'}</span>
        </div>
      ))}
      {fromRap.length > 0 && (
        <details className="v4c-more">
          <summary>اگر تست خراب درآمد — قطعه‌های همین روال ({faNum(fromRap.length)})</summary>
          <ul className="v4c-rap-parts">{fromRap.map((x) => <li key={x} dir="ltr">{x}</li>)}</ul>
        </details>
      )}
    </article>
  );
}

// ---------------------------------------------------------------- گزارش: شواهد
function EvidenceItem({ e, onCode }: { e: EvidenceLine; onCode?: (c: string) => void }) {
  const q = e.kind === 'tech' ? splitQuote(e.text) : null;
  return (
    <li className={cx('v4c-ev-item', `is-${e.kind}`)}>
      <span className="v4c-ev-tag">{EVIDENCE_LABEL[e.kind]}{e.code && <> · <bdi dir="ltr">{e.code}</bdi></>}</span>
      <span className="v4c-ev-text">{q ? <>«<RichText text={q.quote} />» <small>— {q.by}</small></> : <RichText text={e.text} onCode={onCode} />}</span>
    </li>
  );
}
export function EvidenceCard({ ver, current }: { ver: ReportVersion; current: boolean }) {
  const onCode = useCodeLink();
  const r = ver.report;
  const top = r.findings[0];
  const rest = r.findings.slice(1);
  const [open, setOpen] = useState<number | null>(null);
  const [all, setAll] = useState(false);
  if (!top) return null;
  const max = Math.max(1, ...r.findings.map((f) => f.score));
  return (
    <article className="v4c-card v4c-evidence" id={current ? 'v4c-a-evidence' : undefined}>
      <Head icon={<ScanSearch size={17} />} tone="info" title="چرا این علت؟ — همهٔ شواهد" />
      <ul className="v4c-ev">{top.evidence.map(classifyEvidence).map((e, k) => <EvidenceItem key={`${k}-${e.raw}`} e={e} onCode={onCode} />)}</ul>
      <div className="v4c-sources">
        {r.sources.map((s) => (
          <span key={s.label} className={s.ok ? 'is-ok' : 'is-no'}>{s.ok ? <Check size={13} /> : <Minus size={13} />}{s.label}{s.note ? <> — <RichText text={s.note} /></> : null}</span>
        ))}
      </div>
      {rest.length > 0 && (
        <>
          <h5 className="v4c-subhead">علت‌های دیگر، به ترتیبِ امتیازِ موتور</h5>
          <ol className="v4c-rank">
            <li className="is-top">
              <span className="v4c-rank-bar"><i style={{ width: '100%' }} /></span>
              <span className="v4c-rank-row"><Code>{splitCodes(top.code)[0] || '—'}</Code><span className="v4c-rank-t"><RichText text={cleanTitle(top.title)} /></span><b className="v4c-num">{faNum(Math.round(top.score))}</b></span>
            </li>
            {rest.slice(0, all ? rest.length : 4).map((f, k) => (
              <li key={`${f.code}-${k}`} className={cx(open === k && 'is-open')}>
                <button type="button" onClick={() => setOpen(open === k ? null : k)} aria-expanded={open === k}>
                  <span className="v4c-rank-bar"><i style={{ width: `${(f.score / max) * 100}%` }} /></span>
                  <span className="v4c-rank-row"><Code>{splitCodes(f.code)[0] || '—'}</Code><span className="v4c-rank-t"><RichText text={cleanTitle(f.title)} /></span><b className="v4c-num">{faNum(Math.round(f.score))}</b><ChevronDown size={15} className="v4c-chev" /></span>
                </button>
                {open === k && <ul className="v4c-ev is-small">{f.evidence.map(classifyEvidence).map((e, j) => <EvidenceItem key={`${j}-${e.raw}`} e={e} onCode={onCode} />)}</ul>}
              </li>
            ))}
          </ol>
          {rest.length > 4 && <button type="button" className="v4c-link" onClick={() => setAll(!all)}>{all ? 'کمتر' : `${faNum(rest.length - 4)} علتِ دیگر`}</button>}
        </>
      )}
    </article>
  );
}

/** کلِ گزارشِ یک نسخه: علت → پرسش → چک‌لیست → منوال → قطعه‌ها → شواهد.
 *  گزارشِ اولیه (پیش از دیاگ) جمع‌وجور است تا کارتِ «اجازه» و پیشرفتِ Agent نزدیکِ دست بماند. */
export function ReportGroup({ caseId, ver, current }: { caseId: string; ver: ReportVersion; current: boolean }) {
  const [more, setMore] = useState(false);
  const compact = current && ver.reason === 'preliminary' && !more;
  return (
    <div className={cx('v4c-report', !current && 'is-old')}>
      <CauseCard caseId={caseId} ver={ver} current={current} />
      <TipCards caseId={caseId} ver={ver} current={current} />
      {compact ? (
        <button type="button" className="v4c-superseded is-more" data-report-more onClick={() => setMore(true)}>
          <ListChecks size={16} />
          <span className="v4c-superseded-t">بقیهٔ گزارشِ اولیه: چک‌لیست ({faNum(ver.report.checklist.length)} قدم)، صفحه‌های منوال، قطعه‌ها و شواهد</span>
          <span className="v4c-superseded-k">نمایش</span>
        </button>
      ) : (
        <>
          <ChecklistCard caseId={caseId} ver={ver} current={current} />
          <ManualCard ver={ver} current={current} />
          <PartsCard ver={ver} current={current} />
          <EvidenceCard ver={ver} current={current} />
        </>
      )}
    </div>
  );
}
export function SupersededCard({ ver, onOpen, opened }: { ver: ReportVersion; onOpen: () => void; opened: boolean }) {
  const top = ver.report.findings[0];
  return (
    <button type="button" className={cx('v4c-superseded', opened && 'is-open')} onClick={onOpen} aria-expanded={opened}>
      <FileClock size={16} />
      <span className="v4c-superseded-t">
        نسخهٔ {faNum(ver.v)}، {faTime(ver.at)} — {top ? <><bdi dir="ltr">{splitCodes(top.code)[0]}</bdi> <RichText text={cleanTitle(top.title)} /></> : <RichText text={ver.report.headline} />}
      </span>
      <span className="v4c-superseded-k">{opened ? 'بستن' : 'نسخهٔ قدیمی · نمایش'}</span>
    </button>
  );
}

// ---------------------------------------------------------------- مشاهدهٔ تکنسین و بازچینی
export function ObsBubble({ obs }: { obs: Observation }) {
  return (
    <div className="v4c-bubble-out">
      <p><RichText text={obs.text} /></p>
      <span className="v4c-out-meta">
        {obs.channel === 'telegram' && <Send size={12} />}{obs.by}، {faTime(obs.at)} <CheckCheck size={14} />
      </span>
    </div>
  );
}
export function RerankCard({ caseId, from, to, trigger, obs }: { caseId: string; from: number; to: number; trigger: 'observation' | 'diag' | 'rerun'; obs: Observation | null }) {
  const { state } = useStore();
  const ui = useUI();
  const onCode = useCodeLink();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const prev = cs.versions[from - 1]?.report;
  const next = cs.versions[to - 1]?.report;
  if (!prev || !next) return null;
  const d = diffReports(prev, next);
  const chips = obs ? understood(obs.text, c.device.model) : [];
  const title = trigger === 'observation' ? 'گزارش دوباره چیده شد' : trigger === 'diag' ? 'گزارشِ کامل آماده شد (بعد از دیاگ)' : 'گزارش با دیاگِ تازه دوباره ساخته شد';
  const topLine = (f: typeof d.prevTop) => f ? <><bdi dir="ltr" className="v4c-code">{splitCodes(f.code)[0] || '—'}</bdi> <RichText text={cleanTitle(f.title)} /></> : '—';
  return (
    <article className={cx('v4c-card v4c-rerank', d.nothing ? 'is-same' : 'is-changed', d.becameFixed && 'is-fixed')}>
      <Head icon={<RefreshCw size={17} />} tone={d.nothing ? 'muted' : 'accent'} title={title} meta={`نسخهٔ ${faNum(from)} ← ${faNum(to)}، ${faTime(cs.versions[to - 1].at)}`} />
      {obs && (
        <div className="v4c-understood">
          {chips.length ? (
            <><span className="v4c-understood-k"><Sparkles size={14} /> از پیامِ شما فهمیدم:</span>{chips.map((ch) => <Pill key={ch.label} tone={ch.tone}>{ch.label}</Pill>)}</>
          ) : (
            <span className="v4c-understood-k is-none">از این پیام نکتهٔ تازه‌ای (کاغذ، قطعه، کدِ dC330، «درست شد») نفهمیدم؛ به‌عنوانِ شاهد کنارِ علتِ اول ثبت شد.</span>
          )}
        </div>
      )}
      <dl className="v4c-diff">
        <div className={cx('v4c-diff-row', d.topChanged && 'is-changed')}>
          <dt>علتِ اول</dt>
          <dd>
            {d.topChanged ? (
              <span className="v4c-diff-change">
                <span className="v4c-old">{topLine(d.prevTop)}</span>
                <ArrowLeft size={16} className="v4c-diff-arrow" />
                <span className="v4c-new">{topLine(d.nextTop)}</span>
              </span>
            ) : <span className="v4c-same">همان ماند — {topLine(d.nextTop)}</span>}
          </dd>
        </div>
        {d.becamePhantom && (
          <div className="v4c-diff-row is-flag">
            <dt><Ghost size={15} /> گیرِ کاذب</dt>
            <dd>کاغذی در مسیر نیست ولی دستگاه کاغذ می‌بیند؛ پس مقصر یک سنسور (یا سیم/کانکتورش) است، نه کاغذ. سنسورهای همان ناحیه را در <Code>dC330</Code> تست کنید.</dd>
          </div>
        )}
        <div className={cx('v4c-diff-row', d.firstChanged && 'is-changed')}>
          <dt>اولین کارِ محل</dt>
          <dd>{d.firstChanged && d.nextFirst ? <span className="v4c-new"><RichText text={d.nextFirst} onCode={onCode} /></span> : <span className="v4c-same">تغییری نکرد</span>}</dd>
        </div>
        {d.sevChanged && (
          <div className="v4c-diff-row is-changed"><dt>سطحِ گزارش</dt><dd><SevPill sev={d.prevSev} /> <ArrowLeft size={14} /> <SevPill sev={d.nextSev} /></dd></div>
        )}
        {d.tipsAsked.map((t) => (
          <div key={t.id} className="v4c-diff-row is-ask"><dt><CircleHelp size={15} /> پرسشِ تازه</dt><dd><RichText text={t.question} /> <button type="button" className="v4c-link" onClick={() => document.getElementById('v4c-a-tip')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>جواب بدهید</button></dd></div>
        ))}
        {d.tipsConfirmed.map((t) => (
          <div key={t.id} className="v4c-diff-row is-ok"><dt><LibraryBig size={15} /> تأیید شد</dt><dd><RichText text={tipById(t.id)?.confirmedTitle || t.question} /></dd></div>
        ))}
        {d.moves.length > 0 && (
          <div className="v4c-diff-row">
            <dt>جابه‌جایی‌ها</dt>
            <dd className="v4c-moves">
              {d.moves.map((m) => (
                <span key={`${m.f.code}-${m.to}`} className={cx('v4c-move', m.from < 0 || m.to < m.from ? 'is-up' : 'is-down')}>
                  <bdi dir="ltr">{splitCodes(m.f.code)[0] || cleanTitle(m.f.title).slice(0, 18)}</bdi> {m.from < 0 ? 'تازه' : faNum(m.from + 1)} ← {faNum(m.to + 1)}
                </span>
              ))}
            </dd>
          </div>
        )}
        {d.partsAdded.length > 0 && (
          <div className="v4c-diff-row is-changed"><dt>قطعهٔ تازه</dt><dd>{d.partsAdded.map((p) => <span key={p.name}><RichText text={p.name} /> </span>)}</dd></div>
        )}
        {d.newEvidence.length > 0 && (
          <div className="v4c-diff-row">
            <dt>شاهدِ تازه</dt>
            <dd>
              <details className="v4c-more is-inline">
                <summary>{faNum(d.newEvidence.length)} شاهد به علتِ اول اضافه شد</summary>
                <ul className="v4c-ev is-small">{d.newEvidence.map((e, k) => <EvidenceItem key={`${k}-${e.raw}`} e={e} onCode={onCode} />)}</ul>
              </details>
            </dd>
          </div>
        )}
      </dl>
      {d.becameFixed && cs.status !== 'closed' && (
        <div className="v4c-card-actions">
          <button type="button" className="v4c-btn v4c-btn--ok" onClick={() => ui.openSheet({ kind: 'close', caseId })}><Lock size={16} /> بستنِ پرونده با همین علت</button>
        </div>
      )}
      {d.nothing && trigger !== 'observation' && <p className="v4c-muted">علت و اولین کار همان گزارشِ قبلی است.</p>}
    </article>
  );
}

// ---------------------------------------------------------------- جستجو در رشته
export function LookupCard({ query }: { query: string }) {
  const ui = useUI();
  const hits = searchKnowledge(query, null, 4);
  const none = !hits.status.length && !hits.raps.length && !hits.tips.length;
  return (
    <article className="v4c-card v4c-lookup">
      <Head icon={<Search size={17} />} tone="info" title={<>جستجو در منوال و کتابخانه: <bdi dir="ltr">{hits.query}</bdi></>} />
      {none && <p className="v4c-muted">چیزی پیدا نشد. کد را کامل‌تر بنویسید (مثلاً <Code>383-160</Code>) یا یک کلمه مثلِ «فیوزر» را امتحان کنید.</p>}
      {hits.status.slice(0, 2).map((s) => <StatusHit key={`${s.series}-${s.code}`} s={s} onRap={(code) => ui.openSheet({ kind: 'knowledge', tab: 'codes', query: code })} />)}
      {hits.raps.slice(0, 3).map((r) => <RapHit key={`${r.series}-${r.code}`} r={r} />)}
      {hits.tips.slice(0, 1).map((t) => <TipItem key={t.id} t={t} compact />)}
      <div className="v4c-card-actions">
        <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.openSheet({ kind: 'knowledge', tab: 'codes', query })}><LibraryBig size={15} /> همه در کتابخانه</button>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------- بستن
export function ClosedCard({ caseId, resolution, at }: { caseId: string; resolution: Resolution; at: string }) {
  const nowMs = useNow(60_000);
  const c = demoCase(caseId);
  return (
    <article className="v4c-card v4c-closed">
      <Head icon={<Lock size={17} />} tone="ok" title="پرونده بسته شد — علتِ واقعی ثبت شد" meta={faWhen(at, nowMs)} />
      <dl className="v4c-dl">
        <dt>علتِ واقعی</dt><dd><RichText text={resolution.rootCause} /></dd>
        {resolution.codes.length > 0 && <><dt>کدها</dt><dd className="v4c-codes">{resolution.codes.map((x) => <Code key={x}>{x}</Code>)}</dd></>}
        {resolution.partsReplaced.length > 0 && <><dt>قطعهٔ تعویضی</dt><dd><RichText text={resolution.partsReplaced.join('، ')} /></dd></>}
        {resolution.notes && <><dt>یادداشت</dt><dd><RichText text={resolution.notes} /></dd></>}
      </dl>
      <p className="v4c-muted">ثبت: {resolution.by} — از این به بعد برای همین کدها در گزارش‌های <Code>{shortModel(c.device.model)}</Code> به‌عنوانِ «تعمیرِ قبلی» می‌آید.</p>
    </article>
  );
}

export function Typing() {
  return (
    <div className="v4c-typing" aria-live="polite">
      <span className="v4c-typing-dots"><i /><i /><i /></span>
      دستیار دارد گزارش را با حرفِ شما دوباره می‌چیند…
    </div>
  );
}
