'use client';
// «بستنِ پرونده»: علتِ واقعی چه بود؟ کدها و قطعه‌ها از خودِ گزارش پیشنهاد می‌شوند (یک لمس)، متنِ آزاد هم هست.
// همین‌ها دفعهٔ بعد برای همان کدها در گزارشِ همین مدل «تعمیرِ قبلی» می‌شود (API: action 'close').
import { useMemo, useState } from 'react';
import { Check, Lock, Plus, X } from 'lucide-react';
import { cleanTitle, partNumbers, shortModel, splitCodes, tipById } from './engine';
import { latestVersion } from './model';
import { toLatinDigits } from './format';
import { demoCase, useStore } from './store';
import { Code, cx, RichText, Sheet } from './ui';

const uniq = (a: string[]) => Array.from(new Set(a.filter(Boolean)));
const isCode = (s: string) => /^\d{2,3}-\d{3}(-\d{2}[A-Z]?)?$/.test(s);

export default function CloseSheet({ caseId, onClose }: { caseId: string; onClose: () => void }) {
  const { state, actions } = useStore();
  const cs = state.cases[caseId];
  const c = demoCase(caseId);
  const r = latestVersion(cs)?.report || c.report;
  const top = r.findings[0] || null;
  const tip = (r.tips || []).filter((t) => t.confirmed).map((t) => tipById(t.id)).find(Boolean) || null;

  const codeSugg = useMemo(() => uniq(r.findings.slice(0, 5).flatMap((f) => splitCodes(f.code)).filter(isCode)).slice(0, 8), [r]);
  const causeSugg = useMemo(() => uniq([tip?.confirmedTitle || '', top ? cleanTitle(top.title) : '']), [tip, top]);
  const partSugg = useMemo(() => {
    const fromTip = tip?.fix ? (/^(.+?\(\d{3}[A-Z]\d{5}\))/.exec(tip.fix)?.[1] || partNumbers(tip.fix)[0] || '') : '';
    return uniq([fromTip, ...r.parts.map((p) => (p.partNumber ? `${p.name} (${p.partNumber})` : p.name))]).slice(0, 6);
  }, [tip, r]);

  const [codes, setCodes] = useState<string[]>(() => splitCodes(top?.code).filter(isCode));
  const [codeIn, setCodeIn] = useState('');
  const [root, setRoot] = useState(() => tip?.confirmedTitle || '');
  const [parts, setParts] = useState<string[]>([]);
  const [partIn, setPartIn] = useState('');
  const [notes, setNotes] = useState('');
  const ok = root.trim().length >= 3;

  const toggle = (arr: string[], v: string, set: (x: string[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const addCode = () => {
    const v = toLatinDigits(codeIn).trim().toUpperCase();
    if (v && !codes.includes(v)) setCodes([...codes, v]);
    setCodeIn('');
  };
  const addPart = () => {
    const v = partIn.trim();
    if (v && !parts.includes(v)) setParts([...parts, v]);
    setPartIn('');
  };
  const submit = () => {
    if (!ok) return;
    actions.close(caseId, { codes, rootCause: root.trim(), partsReplaced: parts, notes: notes.trim() });
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title="بستنِ پرونده — علتِ واقعی چه بود؟" icon={<Lock size={20} />}
      footer={(
        <>
          <button type="button" className="v4c-btn" onClick={onClose}>انصراف</button>
          <button type="button" className="v4c-btn v4c-btn--ok" onClick={submit} disabled={!ok}><Check size={18} /> بستن و ثبتِ علتِ واقعی</button>
        </>
      )}>
      <form className="v4c-form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <p className="v4c-muted">این‌ها از این به بعد در گزارش‌های <bdi dir="ltr">{shortModel(c.device.model)}</bdi> برای همین کدها به‌عنوانِ «تعمیرِ قبلی» نشان داده می‌شود؛ هرچه دقیق‌تر، دفعهٔ بعد سریع‌تر.</p>

        <fieldset>
          <legend>کدهای خطا</legend>
          <div className="v4c-chips">
            {uniq([...codeSugg, ...codes]).map((x) => (
              <button key={x} type="button" className={cx('v4c-chip v4c-chip--sm', codes.includes(x) && 'is-on')} onClick={() => toggle(codes, x, setCodes)} aria-pressed={codes.includes(x)}>
                {codes.includes(x) && <Check size={13} />}<bdi dir="ltr">{x}</bdi>
              </button>
            ))}
          </div>
          <div className="v4c-addrow">
            <input value={codeIn} onChange={(e) => setCodeIn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCode(); } }} placeholder="کدِ دیگر، مثلاً 10-550-00" dir="ltr" aria-label="افزودنِ کد" />
            <button type="button" className="v4c-ib v4c-ib--box" onClick={addCode} aria-label="افزودنِ کد"><Plus size={18} /></button>
          </div>
        </fieldset>

        <fieldset>
          <legend>علتِ واقعی <span className="v4c-req">*</span></legend>
          {causeSugg.length > 0 && (
            <div className="v4c-chips is-col">
              {causeSugg.map((x) => (
                <button key={x} type="button" className={cx('v4c-chip v4c-chip--wrap', root === x && 'is-on')} onClick={() => setRoot(x)}>
                  {root === x && <Check size={13} />}<RichText text={x} />
                </button>
              ))}
            </div>
          )}
          <textarea data-autofocus rows={3} value={root} onChange={(e) => setRoot(e.target.value)} placeholder="مثلاً: دوبلکسِ ۵۸۷۵ روی ۵۸۵۵ نصب شده بود؛ با دوبلکسِ خودِ ۵۸۵۵ درست شد." aria-label="علتِ واقعی" />
        </fieldset>

        <fieldset>
          <legend>قطعه‌های تعویض‌شده</legend>
          <div className="v4c-chips">
            {uniq([...partSugg, ...parts]).map((x) => (
              <button key={x} type="button" className={cx('v4c-chip v4c-chip--sm v4c-chip--wrap', parts.includes(x) && 'is-on')} onClick={() => toggle(parts, x, setParts)} aria-pressed={parts.includes(x)}>
                {parts.includes(x) && <Check size={13} />}<RichText text={x} />
              </button>
            ))}
            {!partSugg.length && !parts.length && <span className="v4c-muted">قطعه‌ای پیشنهاد نشده؛ اگر عوض کردید بنویسید.</span>}
          </div>
          <div className="v4c-addrow">
            <input value={partIn} onChange={(e) => setPartIn(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPart(); } }} placeholder="نام یا پارت‌نامبر، مثلاً 059K84720" aria-label="افزودنِ قطعه" />
            <button type="button" className="v4c-ib v4c-ib--box" onClick={addPart} aria-label="افزودنِ قطعه"><Plus size={18} /></button>
          </div>
        </fieldset>

        <fieldset>
          <legend>یادداشت (اختیاری)</legend>
          <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="هر نکته‌ای که دفعهٔ بعد به کار می‌آید" aria-label="یادداشت" />
        </fieldset>

        {(codes.length > 0 || parts.length > 0) && (
          <div className="v4c-close-preview">
            <b>پیش‌نمایشِ «تعمیرِ قبلی»:</b>
            <span>{codes.map((x) => <Code key={x}>{x}</Code>)}{root && <> — <RichText text={root} /></>}{parts.length > 0 && <> · قطعه: <RichText text={parts.join('، ')} /></>}</span>
            {parts.length > 0 && <button type="button" className="v4c-link" onClick={() => setParts([])}><X size={13} /> پاک‌کردنِ قطعه‌ها</button>}
          </div>
        )}
      </form>
    </Sheet>
  );
}
