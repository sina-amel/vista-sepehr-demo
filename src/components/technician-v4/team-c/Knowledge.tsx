'use client';
// «کتابخانهٔ دانش»: جستجوی کدِ وضعیت/روالِ RAP با تصویرِ صفحه‌های منوال + کتابخانهٔ پرسش و پاسخِ کارگاه (FIELD_TIPS).
import { useMemo, useState } from 'react';
import { BookOpen, CircleHelp, LibraryBig, Search, X } from 'lucide-react';
import { demo, FIELD_TIPS, type FieldTip, type RapEntry, type StatusCode } from '@/components/technician-v4/demo';
import { rapItems, searchKnowledge, SERIES_FA, shortModel, TIP_MODELS } from './engine';
import { latestVersion } from './model';
import { faNum } from './format';
import { demoCase, useStore } from './store';
import { Code, cx, RichText, Sheet, Thumb, useUI } from './ui';

export function RapHit({ r }: { r: RapEntry }) {
  const ui = useUI();
  const items = rapItems(r);
  return (
    <div className="v4c-hit is-rap">
      <div className="v4c-hit-head">
        <Code className="v4c-code--lg">{r.code}</Code>
        <span className="v4c-hit-kind"><BookOpen size={13} /> روالِ RAP</span>
        <span className="v4c-hit-series" dir="ltr" title={SERIES_FA[r.series]}>{r.series}</span>
      </div>
      <b className="v4c-hit-title"><RichText text={r.titleFa || r.titleEn} /></b>
      <small dir="ltr" className="v4c-en-line">{r.titleEn}</small>
      <div className="v4c-pages is-sm">
        {items.slice(0, 5).map((it, k) => <Thumb key={it.src} src={it.src} label={`صفحهٔ ${faNum(r.pages[k])}`} onClick={() => ui.openViewer(items, k)} />)}
      </div>
    </div>
  );
}

export function StatusHit({ s, onRap }: { s: StatusCode; onRap: (code: string) => void }) {
  return (
    <div className="v4c-hit is-status">
      <div className="v4c-hit-head">
        <Code className="v4c-code--lg">{s.code}</Code>
        <span className="v4c-hit-kind">کدِ وضعیت · هشدارِ روی دستگاه</span>
        <span className="v4c-hit-series" dir="ltr" title={SERIES_FA[s.series]}>{s.series}</span>
      </div>
      <p dir="ltr" className="v4c-en-block">{s.message}</p>
      {s.reason && s.reason !== s.message && <p dir="ltr" className="v4c-en-block is-muted">{s.reason}</p>}
      {s.raps.length > 0 && (
        <div className="v4c-hit-raps">
          <span>اگر با رفعِ پیام درست نشد، روال:</span>
          {s.raps.slice(0, 6).map((code) => (
            <button key={code} type="button" className="v4c-chip v4c-chip--sm" onClick={() => onRap(code)}><bdi dir="ltr">{code}</bdi></button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TipItem({ t, compact }: { t: FieldTip; compact?: boolean }) {
  const { state } = useStore();
  const ui = useUI();
  const asking = Object.values(state.cases).filter((cs) => cs.status !== 'closed' && (latestVersion(cs)?.report.tips || []).some((x) => x.id === t.id));
  return (
    <div className={cx('v4c-tipitem', compact && 'is-compact')}>
      <p className="v4c-tip-q"><CircleHelp size={16} /> <RichText text={t.question} /></p>
      <p className="v4c-tip-a"><RichText text={t.answer} /></p>
      {!compact && t.fix && <p className="v4c-tip-fix"><b>کارِ درست: </b><RichText text={t.fix} /></p>}
      <div className="v4c-tip-meta">
        <span className="v4c-tip-models">{TIP_MODELS[t.id] || t.models.source}</span>
        {t.codes.slice(0, compact ? 4 : 12).map((code) => <Code key={code}>{code}</Code>)}
      </div>
      {!compact && <p className="v4c-src"><RichText text={t.source} /></p>}
      {asking.length > 0 && (
        <div className="v4c-tip-asking">
          <span>الان پرسیده می‌شود در:</span>
          {asking.map((cs) => {
            const c = demoCase(cs.id);
            return (
              <button key={cs.id} type="button" className="v4c-chip v4c-chip--sm" onClick={() => { ui.openSheet(null); ui.go(cs.id); }}>
                <bdi dir="ltr">{shortModel(c.device.model)}</bdi> · {c.org.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const EXAMPLES = ['82-002-00', '310-330', '383-160', '06-530-00', '05-343-00', '10-550-00', 'فیوزر', 'duplex'];
const SERIES = [null, 'WC5800', 'WC5900', 'B8090'] as const;

export function KnowledgeSheet({ tab: tab0, query: q0, onClose }: { tab?: 'codes' | 'qa'; query?: string; onClose: () => void }) {
  const [tab, setTab] = useState<'codes' | 'qa'>(tab0 || 'codes');
  const [q, setQ] = useState(q0 || '');
  const [series, setSeries] = useState<string | null>(null);
  const hits = useMemo(() => searchKnowledge(q, series, 12), [q, series]);
  const none = q.trim().length >= 2 && !hits.status.length && !hits.raps.length && !hits.tips.length;
  return (
    <Sheet open onClose={onClose} title="کتابخانهٔ دانش" icon={<LibraryBig size={20} />} wide className="v4c-kb-sheet">
      <div className="v4c-tabs" role="tablist" aria-label="بخشِ کتابخانه">
        <button type="button" role="tab" aria-selected={tab === 'codes'} className={cx(tab === 'codes' && 'is-on')} onClick={() => setTab('codes')}>
          <Search size={16} /> کد و روالِ RAP
        </button>
        <button type="button" role="tab" aria-selected={tab === 'qa'} className={cx(tab === 'qa' && 'is-on')} onClick={() => setTab('qa')}>
          <CircleHelp size={16} /> پرسش و پاسخِ کارگاه <span className="v4c-count">{faNum(FIELD_TIPS.length)}</span>
        </button>
      </div>
      {tab === 'codes' ? (
        <div className="v4c-kb" role="tabpanel">
          <label className="v4c-search is-big">
            <Search size={18} />
            <input data-autofocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="کد یا کلمه: 82-002-00 · 310-330 · فیوزر · duplex" aria-label="جستجوی کد یا روال" dir="auto" />
            {q && <button type="button" className="v4c-ib v4c-ib--sm" onClick={() => setQ('')} aria-label="پاک‌کردن"><X size={16} /></button>}
          </label>
          <div className="v4c-seg" role="group" aria-label="سریِ منوال">
            {SERIES.map((s) => (
              <button key={s || 'all'} type="button" className={cx(series === s && 'is-on')} onClick={() => setSeries(s)} title={s ? SERIES_FA[s] : undefined}>
                {s ? <bdi dir="ltr">{s}</bdi> : 'همهٔ منوال‌ها'}
              </button>
            ))}
          </div>
          {q.trim().length < 2 ? (
            <div className="v4c-kb-empty">
              <p>یک کد بنویسید یا یکی از این‌ها را بزنید:</p>
              <div className="v4c-chips">{EXAMPLES.map((x) => <button key={x} type="button" className="v4c-chip" onClick={() => setQ(x)}><bdi dir="auto">{x}</bdi></button>)}</div>
              <p className="v4c-muted">{faNum(demo.rapLibrary.length)} روالِ RAP با تصویرِ صفحه‌های منوال و {faNum(demo.statusCodes.length)} کدِ وضعیت از جدولِ منوال‌های <bdi dir="ltr">WC5800</bdi>، <bdi dir="ltr">WC5900</bdi> و <bdi dir="ltr">B8090</bdi>.</p>
            </div>
          ) : (
            <>
              {hits.status.length > 0 && (
                <section className="v4c-kb-sec">
                  <h5 className="v4c-subhead">کدِ وضعیت (هشدارِ روی دستگاه) — {faNum(hits.status.length)} مورد</h5>
                  {hits.status.map((s) => <StatusHit key={`${s.series}-${s.code}`} s={s} onRap={setQ} />)}
                </section>
              )}
              {hits.raps.length > 0 && (
                <section className="v4c-kb-sec">
                  <h5 className="v4c-subhead">روالِ رفع (RAP) با صفحه‌های منوال — {faNum(hits.raps.length)} مورد</h5>
                  {hits.raps.map((r) => <RapHit key={`${r.series}-${r.code}`} r={r} />)}
                </section>
              )}
              {hits.tips.length > 0 && (
                <section className="v4c-kb-sec">
                  <h5 className="v4c-subhead">کتابخانهٔ پرسش و پاسخ</h5>
                  {hits.tips.map((t) => <TipItem key={t.id} t={t} compact />)}
                </section>
              )}
              {none && <p className="v4c-empty">برای «<bdi dir="auto">{hits.query}</bdi>» چیزی پیدا نشد. کد را با خط‌تیره بنویسید (مثلاً <Code>383-160</Code>) یا سریِ منوال را «همه» کنید.</p>}
            </>
          )}
        </div>
      ) : (
        <div className="v4c-kb" role="tabpanel">
          <p className="v4c-muted">تجربه‌هایی که در منوال نیست. وقتی کدهای یک پرونده با یکی از این‌ها جور شود، دستیار همین پرسش را از شما می‌پرسد؛ اگر جوابتان تأییدش کند، علتِ اول همین می‌شود.</p>
          {FIELD_TIPS.map((t) => <TipItem key={t.id} t={t} />)}
        </div>
      )}
    </Sheet>
  );
}
