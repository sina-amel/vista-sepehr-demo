'use client';
// رشتهٔ سنجاق‌شدهٔ «دستیارِ عیب‌یابی»: خانهٔ میز کار روی دسکتاپ. خلاصهٔ الان + پرسیدنِ هر کد (بدونِ نیاز به «/»)،
// کتابخانهٔ پرسش و پاسخ و دستگاه‌ها. هر جستجو یک پیام با نتیجهٔ منوال (عنوانِ فارسی/انگلیسی + صفحه‌ها) است.
import { useEffect, useMemo, useRef } from 'react';
import { ArrowRight, BookOpen, CircleHelp, Cpu, Keyboard, Printer, ShieldCheck, TriangleAlert } from 'lucide-react';
import { LookupCard, Msg } from './cards';
import Composer, { BOT_COMMANDS, type Chip } from './Composer';
import { shortModel, shortTitle, splitCodes } from './engine';
import { buildRows } from './Inbox';
import { dayLabel, faNum, faTime } from './format';
import { ASSISTANT, TECH_NAME, useStore } from './store';
import { BotAvatar, RichText, useNow, useUI } from './ui';

const CHIPS: Chip[] = ['82-002-00', '310-330', '06-530-00', '05-343', '383-160', 'فیوزر', 'دوبلکس'].map((t) => ({ text: t }));

export default function AssistantView() {
  const { state, actions } = useStore();
  const ui = useUI();
  const nowMs = useNow(30_000);
  const scroller = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => buildRows(state.cases), [state.cases]);
  const awaiting = rows.filter((r) => r.cs.status === 'awaiting_consent');
  const collecting = rows.filter((r) => r.cs.status === 'collecting');
  const fresh = rows.filter((r) => r.cs.status === 'ready' && r.unread > 0);
  const stopped = rows.filter((r) => r.stopped);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: state.lookups.length ? 'smooth' : 'auto' });
  }, [state.lookups.length]);
  const onCommand = (key: string, arg: string) => {
    if (key === 'code') { if (arg) actions.lookup(ASSISTANT, arg); else ui.openSheet({ kind: 'knowledge', tab: 'codes' }); }
    else if (key === 'qa') ui.openSheet({ kind: 'knowledge', tab: 'qa' });
    else if (key === 'devices') ui.openSheet({ kind: 'devices' });
  };
  const items = [awaiting.length, collecting.length, fresh.length].reduce((a, b) => a + b, 0);
  return (
    <section className="v4c-threadview is-bot" aria-label="دستیارِ عیب‌یابی">
      <header className="v4c-thead">
        {ui.isPhone && <button type="button" className="v4c-ib v4c-back" onClick={() => ui.go(null)} aria-label="برگشت به پرونده‌ها"><ArrowRight size={22} /></button>}
        <span className="v4c-thead-id is-static">
          <BotAvatar size={42} />
          <span className="v4c-thead-t"><b>دستیارِ عیب‌یابی</b><span>منوال‌های سرویس، جدولِ کدها و تجربه‌های کارگاه</span></span>
        </span>
      </header>
      <div className="v4c-scroll-wrap">
        <div ref={scroller} className="v4c-scroll" role="log" aria-label="گفتگو با دستیار">
          <div className="v4c-thread">
            <div className="v4c-day"><span>{dayLabel(nowMs, nowMs)}، ساعتِ {faTime(nowMs)}</span></div>
            <div className="v4c-ev-wrap is-in">
              <span className="v4c-av-slot"><BotAvatar size={32} /></span>
              <div className="v4c-ev-body">
                <Msg side="in">
                  <article className="v4c-card v4c-hello">
                    <h3>سلام {TECH_NAME} 👋</h3>
                    <p>{items ? `${faNum(items)} کار الان با شماست.` : 'الان کارِ فوری‌ای نیست.'}{stopped.length > 0 && ` ${faNum(stopped.length)} دستگاه هم همین الان خوابیده.`}</p>
                    <ul className="v4c-hello-list">
                      {awaiting.map((r) => (
                        <li key={r.id}>
                          <ShieldCheck size={16} className="v4c-tone-violet v4c-ic" />
                          <span><b>اجازه لازم است:</b> <bdi dir="ltr">{shortModel(r.c.device.model)}</bdi> · {r.c.org.name} — {r.top && <RichText text={shortTitle(r.top.title)} />}</span>
                          <span className="v4c-hello-act">
                            <button type="button" className="v4c-btn v4c-btn--consent v4c-btn--sm" onClick={() => actions.consent(r.id)}>اجازه بده</button>
                            <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.go(r.id)}>باز کن</button>
                          </span>
                        </li>
                      ))}
                      {collecting.map((r) => (
                        <li key={r.id}>
                          <Cpu size={16} className="v4c-tone-info v4c-ic" />
                          <span><b>Agent همین الان در دیاگِ</b> <bdi dir="ltr">{shortModel(r.c.device.model)}</bdi> · {r.c.org.name} است؛ گزارش که رسید خبرتان می‌کنم.</span>
                          <span className="v4c-hello-act"><button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.go(r.id)}>ببین</button></span>
                        </li>
                      ))}
                      {fresh.map((r) => (
                        <li key={r.id}>
                          <BookOpen size={16} className="v4c-tone-accent v4c-ic" />
                          <span><b>گزارشِ تازه:</b> <bdi dir="ltr">{shortModel(r.c.device.model)}</bdi> · {r.c.org.name} — {r.top && <><bdi dir="ltr">{splitCodes(r.top.code)[0]}</bdi> <RichText text={shortTitle(r.top.title)} /></>}</span>
                          <span className="v4c-hello-act"><button type="button" className="v4c-btn v4c-btn--primary v4c-btn--sm" onClick={() => ui.go(r.id)}>باز کن</button></span>
                        </li>
                      ))}
                      {stopped.length > 0 && (
                        <li>
                          <TriangleAlert size={16} className="v4c-tone-crit v4c-ic" />
                          <span><b>خوابیده:</b> {stopped.map((r, k) => <span key={r.id}>{k > 0 && '، '}<bdi dir="ltr">{shortModel(r.c.device.model)}</bdi> ({r.stopped?.what})</span>)}</span>
                        </li>
                      )}
                    </ul>
                  </article>
                </Msg>
                <Msg side="in">
                  <article className="v4c-card v4c-hello is-help">
                    <h4>از من چه بپرسید؟</h4>
                    <ul className="v4c-facts">
                      <li>هر کدِ خطا یا وضعیت را همین پایین بنویسید (مثلاً <bdi dir="ltr" className="v4c-code">82-002-00</bdi> یا <bdi dir="ltr" className="v4c-code">310-330</bdi>)؛ روالِ RAP و صفحه‌های منوال را می‌آورم.</li>
                      <li>در هر پرونده، هرچه در محل دیدید بنویسید («کاغذی نمی‌بینم»، «<bdi dir="ltr">083-160</bdi> همیشه High است»)؛ گزارش جلوی چشمتان دوباره چیده می‌شود.</li>
                      <li>در جعبهٔ پیامِ هر پرونده «/» بزنید: <b>/کد</b>، <b>/بستن</b>، <b>/دوباره</b>، <b>/دستگاه</b>…</li>
                    </ul>
                    <div className="v4c-card-actions">
                      <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.openSheet({ kind: 'knowledge', tab: 'qa' })}><CircleHelp size={16} /> کتابخانهٔ پرسش و پاسخ</button>
                      <button type="button" className="v4c-btn v4c-btn--sm" onClick={() => ui.openSheet({ kind: 'devices' })}><Printer size={16} /> دستگاه‌ها</button>
                      {!ui.isPhone && <button type="button" className="v4c-btn v4c-btn--sm v4c-btn--ghost" onClick={() => ui.openSheet({ kind: 'shortcuts' })}><Keyboard size={16} /> میان‌برها</button>}
                    </div>
                  </article>
                </Msg>
              </div>
            </div>
            {state.lookups.map((l) => (
              <div key={l.id}>
                <div className="v4c-ev-wrap is-out"><div className="v4c-ev-body"><Msg side="out"><div className="v4c-bubble-out"><p><bdi dir="auto">{l.query}</bdi></p><span className="v4c-out-meta">{faTime(l.at)}</span></div></Msg></div></div>
                <div className="v4c-ev-wrap is-in"><span className="v4c-av-slot"><BotAvatar size={32} /></span><div className="v4c-ev-body"><Msg side="in"><LookupCard query={l.query} /></Msg></div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Composer
        chips={CHIPS}
        commands={BOT_COMMANDS}
        placeholder={ui.isPhone ? 'کد یا کلمه: 82-002-00، فیوزر…' : 'کد یا کلمه را بنویسید: 82-002-00، فیوزر…'}
        onSend={(t) => actions.lookup(ASSISTANT, t)}
        onCommand={onCommand}
        sendLabel="جستجو"
      />
    </section>
  );
}
