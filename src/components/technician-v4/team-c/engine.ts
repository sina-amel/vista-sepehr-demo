// لایهٔ «فهمِ گزارش» برای رابطِ گفتگو — همه خالص (بدونِ React) تا تست‌پذیر و قابلِ‌انتقال به سرور باشد.
// موتورِ اصلی همان liveReport() است؛ این‌جا فقط خروجیِ آن را برای نمایش می‌خوانیم: چه عوض شد، چقدر مطمئنیم،
// هر قدمِ چک‌لیست چه نوعی است (تستِ سنسورِ dC330، پرسشِ کتابخانه، روالِ RAP…) و جستجو در منوال.
import {
  demo, liveReport, manualPage, FIELD_TIPS,
  type DemoCase, type FaultReport, type Finding, type Observation, type RapComponent, type RapEntry, type StatusCode, type FieldTip,
} from '@/components/technician-v4/demo';
// همان تجزیه‌گرِ قاعده‌محوری که موتور با آن «مشاهدهٔ تکنسین» را می‌فهمد (خالص، بدونِ DB) — فقط برای نشان‌دادنِ «چه فهمیدم».
import { mergeObservationFacts } from '@/lib/fault-observations';
import { toLatinDigits } from './format';

// ---------------------------------------------------------------- دستگاه
export const shortModel = (model: string): string =>
  model.replace(/^Xerox\s+/i, '').replace(/WorkCentre\s*/i, 'WC ').replace(/AltaLink\s*/i, 'AltaLink ').trim();
/** «5855» یا «B8065» برای آواتار */
export const modelNo = (model: string): string => model.match(/[A-Z]?\d{4}/)?.[0] || model.slice(0, 4);
export const seriesOf = (model: string): string | null =>
  /\b58\d\d\b/.test(model) ? 'WC5800' : /\b59\d\d\b/.test(model) ? 'WC5900' : /B80\d\d/.test(model) ? 'B8090' : null;
export const SERIES_FA: Record<string, string> = {
  WC5800: 'WorkCentre 5845–5890', WC5900: 'WorkCentre 5945–5955', B8090: 'AltaLink B8045–B8090',
};

export type DeviceInfo = DemoCase['device'] & { org: DemoCase['org'] };
/** دستگاه‌ها (یکتا بر اساسِ سریال)، با تازه‌ترین کپی‌کانت */
export function devices(): DeviceInfo[] {
  const map = new Map<string, DeviceInfo>();
  for (const c of demo.cases) {
    const cur = map.get(c.device.serial);
    if (!cur || c.device.impressions > cur.impressions) map.set(c.device.serial, { ...c.device, org: c.org });
  }
  return Array.from(map.values());
}

// ---------------------------------------------------------------- گزارش
export const splitCodes = (code: string | null | undefined): string[] => (code ? code.split(/\s*\/\s*/).filter(Boolean) : []);
export const findingKey = (f: Finding): string => splitCodes(f.code)[0] || f.title;
export const isFixed = (r: FaultReport): boolean => r.headline.startsWith('✅');
export const isPhantom = (f: Finding | null | undefined): boolean => !!f && /گیرِ کاذب/.test(f.title);
export const cleanTitle = (t: string): string => t.replace(/^دستگاه همین الان متوقف است:\s*/, '');
/** برای جاهای یک‌خطی (فهرست، پین، خلاصه‌ها): بدونِ توضیحِ انگلیسیِ داخلِ پرانتز در انتها — بریدنِ «…» آن را خراب می‌کرد */
export const shortTitle = (t: string): string => cleanTitle(t).replace(/\s*\((?=[^()]*[A-Za-z])[^()\u0600-\u06FF]*\)\s*$/, '').trim() || cleanTitle(t);
export const headlineText = (r: FaultReport): string => r.headline.replace(/^✅ به گفتهٔ تکنسین رفع شد — /, '');

/** پرونده‌ای که دیاگ را در همین جلسه گرفته: «منتظرِ اجازه/در حالِ اجرا» دیگر منبعِ گزارش نیست. */
export function engineCase(c: DemoCase, diagRan: boolean): DemoCase {
  if (!diagRan || !c.input || !c.input.diagSkipped) return c;
  return { ...c, input: { ...c.input, diagSkipped: null } };
}
export function computeReport(c: DemoCase, diagRan: boolean, observations: Observation[]): FaultReport {
  return liveReport(engineCase(c, diagRan), observations);
}

// ---------------------------------------------------------------- شواهد
export type EvidenceKind = 'alert' | 'history' | 'counter' | 'manual' | 'tech' | 'reading' | 'library' | 'source' | 'warn' | 'past' | 'supply' | 'other';
export type EvidenceLine = { kind: EvidenceKind; code: string | null; text: string; raw: string };
export const EVIDENCE_LABEL: Record<EvidenceKind, string> = {
  alert: 'هشدارِ فعال', history: 'تاریخچه dC122', counter: 'شمارنده dC120', manual: 'جدولِ منوال', tech: 'مشاهدهٔ تکنسین',
  reading: 'تستِ dC330', library: 'کتابخانه', source: 'منبع', warn: 'هشدار', past: 'تعمیرِ قبلی', supply: 'مصرفی', other: 'شاهد',
};

export function classifyEvidence(raw: string): EvidenceLine {
  let code: string | null = null;
  let text = raw;
  const m = /^(\d{2,3}-\d{3}-\d{2}[A-Z]?): (.*)$/.exec(raw);
  if (m) { code = m[1]; text = m[2]; }
  let kind: EvidenceKind = 'other';
  if (/^dC120:/.test(text)) { kind = 'counter'; text = text.replace(/^dC120:\s*/, ''); }
  else if (/^dC122:/.test(text)) { kind = 'history'; text = text.replace(/^dC122:\s*/, ''); }
  else if (/^dC135:/.test(text)) { kind = 'counter'; }
  else if (/^در تاریخچهٔ dC122/.test(text)) kind = 'history';
  else if (/^هشدارِ فعال/.test(text) || /^صفحهٔ وضعیتِ وبِ دستگاه/.test(text)) kind = 'alert';
  else if (/^منوال/.test(text)) { kind = 'manual'; text = text.replace(/^منوال \(جدولِ کدهای وضعیت\):\s*/, ''); }
  else if (/^dC330 /.test(text)) kind = 'reading';
  else if (/^تکنسین/.test(text)) kind = 'tech';
  else if (/^📚/.test(text)) { kind = 'library'; text = text.replace(/^📚\s*(کتابخانهٔ پرسش و پاسخ:\s*)?/, ''); }
  else if (/^منبع:/.test(text)) { kind = 'source'; text = text.replace(/^منبع:\s*/, ''); }
  else if (/^⚠️/.test(text)) { kind = 'warn'; text = text.replace(/^⚠️\s*/, ''); }
  else if (/تعمیرِ قبلی/.test(text)) kind = 'past';
  else if (/^موجودی/.test(text)) kind = 'supply';
  return { kind, code, text, raw };
}

/** «تکنسین (سینا (پنل)): «…»» → متن و گوینده */
export function splitQuote(text: string): { by: string; quote: string } | null {
  const m = /^تکنسین \((.+)\): «([\s\S]*)»$/.exec(text);
  return m ? { by: m[1], quote: m[2] } : null;
}

// ---------------------------------------------------------------- اطمینان
export type Confidence = { level: 'high' | 'mid' | 'low'; label: string; signals: string[]; confirmed: boolean };
export function confidenceOf(r: FaultReport): Confidence {
  const top = r.findings[0];
  if (!top) return { level: 'low', label: 'اطلاعات کم است', signals: [], confirmed: false };
  const ev = top.evidence.map(classifyEvidence);
  const has = (k: EvidenceKind) => ev.some((e) => e.kind === k);
  const signals: string[] = [];
  if (has('library')) signals.push('کتابخانه تأیید کرد');
  if (has('reading')) signals.push('تستِ dC330 شما');
  if (has('alert') || top.kind === 'symptom') signals.push('هشدارِ فعالِ دستگاه');
  const hist = ev.filter((e) => e.kind === 'history');
  if (hist.some((e) => /آخرین خطای ثبت‌شده/.test(e.text))) signals.push('آخرین خطای dC122');
  else if (hist.length) signals.push('تکرار در dC122');
  const counter = ev.filter((e) => e.kind === 'counter' && !/قدیمی/.test(e.text));
  if (counter.length) signals.push(counter.some((e) => /پرتکرارترین/.test(e.text)) ? 'پرتکرارترین در dC120' : 'شمارندهٔ dC120');
  if (has('tech') && !has('reading')) signals.push('مشاهدهٔ شما');
  if (has('manual')) signals.push('جدولِ منوال');
  if (has('past')) signals.push('تعمیرِ قبلی');
  const confirmed = has('library');
  const strong = signals.length - (has('manual') ? 0.5 : 0);
  const level: Confidence['level'] = confirmed || has('reading') || strong >= 3 ? 'high' : strong >= 1.5 ? 'mid' : 'low';
  const label = confirmed ? 'تأییدشده با کتابخانه' : level === 'high' ? 'اطمینانِ بالا' : level === 'mid' ? 'اطمینانِ متوسط' : 'اطمینانِ کم — شواهد کم است';
  return { level, label, signals, confirmed };
}

/** شواهدِ کوتاهِ «چرا؟» برای کارتِ علت: مهم‌ترین‌ها، به همان ترتیبِ موتور */
export function keyEvidence(f: Finding, n = 3): EvidenceLine[] {
  const rank: EvidenceKind[] = ['library', 'reading', 'alert', 'history', 'counter', 'tech', 'manual', 'warn', 'past', 'supply', 'other'];
  const lines = f.evidence.map(classifyEvidence).filter((e) => e.kind !== 'source' && !(e.kind === 'counter' && /قدیمی/.test(e.text)));
  const picked = [...lines].sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind)).slice(0, n);
  return lines.filter((l) => picked.includes(l));
}

// ---------------------------------------------------------------- چک‌لیست
export type Comp = { code: string; name: string; ref: string | null; c: RapComponent | null };
export type Step =
  | { k: 'fixed'; text: string }
  | { k: 'tip'; text: string; tipId: string | null; question: string }
  | { k: 'lib'; text: string }
  | { k: 'look'; text: string; area: string }
  | { k: 'sensor'; text: string; comp: Comp; expectEmpty: string; note: string }
  | { k: 'suspect'; text: string; comp: Comp; actions: string[] }
  | { k: 'neighbors'; text: string; comps: Comp[]; high: string }
  | { k: 'rap'; text: string; code: string; finding: Finding | null }
  | { k: 'rapref'; text: string; code: string; ref: string }
  | { k: 'components'; text: string; code: string; comps: Comp[] }
  | { k: 'past'; text: string; code: string; cause: string }
  | { k: 'missing'; text: string; code: string }
  | { k: 'closeout'; text: string }
  | { k: 'plain'; text: string };

function compsOf(r: FaultReport): RapComponent[] {
  return r.findings.flatMap((f) => [...(f.guide?.components || []), ...(f.guide?.neighbors || [])]);
}
function comp(r: FaultReport, code: string, name?: string, ref?: string | null): Comp {
  const c = compsOf(r).find((x) => x.code === code) || null;
  return { code, name: name || c?.name || '', ref: ref ?? c?.ref ?? null, c };
}
const findingByCode = (r: FaultReport, code: string) => r.findings.find((f) => f.code === code) || r.findings.find((f) => splitCodes(f.code).includes(code)) || null;

export function parseStep(text: string, r: FaultReport): Step {
  let m: RegExpExecArray | null;
  if (/^تکنسین گفته رفع شده/.test(text)) return { k: 'fixed', text };
  if (/^❓/.test(text)) {
    const tip = (r.tips || []).find((t) => text.includes(t.question)) || null;
    return { k: 'tip', text, tipId: tip?.id || null, question: tip?.question || text.replace(/^❓\s*/, '').split('؟')[0] + '؟' };
  }
  if (/^📚/.test(text)) return { k: 'lib', text: text.replace(/^📚\s*/, '') };
  if ((m = /^گیرِ (.+?): همهٔ اهرم‌ها/.exec(text))) return { k: 'look', text, area: m[1] };
  if ((m = /^dC330 (\d{3}-\d{3}) \((.+?)\): مسیرِ خالی ← باید (.+?) باشد؛ با دست فعالش کنید ← باید عوض شود\.\s*(.*)$/.exec(text))) {
    const [name, ref] = m[2].split('، ');
    return { k: 'sensor', text, comp: comp(r, m[1], name, ref || null), expectEmpty: m[3], note: m[4] || '' };
  }
  if ((m = /^(?:dC330 )?(\d{3}-\d{3})(?: \((.+?)\))?: (فلپ و چشمیِ سنسور[\s\S]*)$/.exec(text))) {
    const [name, ref] = (m[2] || '').split('، ');
    return { k: 'suspect', text, comp: comp(r, m[1], name, ref || null), actions: m[3].replace(/\.$/, '').split('؛ ').map((s) => s.trim()) };
  }
  if ((m = /^همین تست برای سنسورهای ناحیه‌های کناری: (.+?) — هرکدام بی‌کاغذ (.+?) بود، مقصر همان است\.?$/.exec(text))) {
    const comps = m[1].split('، ').map((s) => /^(\d{3}-\d{3}) \((.+)\)$/.exec(s.trim())).filter((x): x is RegExpExecArray => !!x).map((x) => comp(r, x[1], x[2]));
    return { k: 'neighbors', text, comps, high: m[2] };
  }
  if ((m = /^(.+?): روالِ RAPِ همین کد/.exec(text))) return { k: 'rap', text, code: m[1], finding: findingByCode(r, m[1]) };
  if ((m = /^(.+?): RAP صفحهٔ (.+?) منوالِ سرویس/.exec(text))) return { k: 'rapref', text, code: m[1], ref: m[2] };
  if ((m = /^(.+?): اجزایی که همین روال در dC330 تست می‌کند: (.+?)\.?$/.exec(text))) {
    const comps = m[2].split('، ').map((s) => /^(\d{3}-\d{3}) \((.+)\)$/.exec(s.trim())).filter((x): x is RegExpExecArray => !!x).map((x) => comp(r, x[1], x[2]));
    return { k: 'components', text, code: m[1], comps };
  }
  if ((m = /^(.+?): دفعهٔ قبل علت «(.+)» بود/.exec(text))) return { k: 'past', text, code: m[1], cause: m[2] };
  if ((m = /^(.+?): این کد در کتابخانهٔ منوال‌ها نیست/.exec(text))) return { k: 'missing', text, code: m[1] };
  if (/^پس از تعمیر/.test(text)) return { k: 'closeout', text };
  return { k: 'plain', text };
}
export const stepKey = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, 120);

/** «اولین کارِ محل»: اولین قدمی که پرسش نیست (پرسش‌ها کارتِ جدا دارند) */
export function firstAction(r: FaultReport): { step: Step; index: number } | null {
  const steps = r.checklist.map((t) => parseStep(t, r));
  const i = steps.findIndex((s) => s.k !== 'tip');
  return i >= 0 ? { step: steps[i], index: i } : null;
}
/** متنِ کوتاهِ یک قدم برای خلاصه‌ها (پین، تلگرام، تفاوت) */
export function stepSummary(s: Step): string {
  switch (s.k) {
    case 'sensor': return `dC330 ${s.comp.code} (${s.comp.name}): مسیرِ خالی باید ${s.expectEmpty} باشد؛ با دست فعالش کنید باید عوض شود`;
    case 'suspect': return `${s.comp.code} (${s.comp.name}): ${s.actions[0]}`;
    case 'neighbors': return `تستِ سنسورهای کناری در dC330: ${s.comps.map((c) => c.code).join('، ')}`;
    case 'rap': return `${s.code}: روالِ RAP را از روی صفحه‌های منوال قدم‌به‌قدم بروید`;
    case 'look': return `گیرِ ${s.area}: همهٔ اهرم‌ها را باز کنید و با چراغ‌قوه دنبالِ تکه‌کاغذ بگردید`;
    case 'fixed': return 'به گفتهٔ شما رفع شده: پرونده را با «علتِ واقعی» ببندید';
    case 'tip': return `❓ ${s.question}`;
    default: return s.text;
  }
}

// ---------------------------------------------------------------- تفاوتِ دو نسخه
export type RankMove = { f: Finding; from: number; to: number };
export type ReportDiff = {
  topChanged: boolean; prevTop: Finding | null; nextTop: Finding | null;
  firstChanged: boolean; prevFirst: string | null; nextFirst: string | null;
  sevChanged: boolean; prevSev: FaultReport['severity']; nextSev: FaultReport['severity'];
  becamePhantom: boolean; becameFixed: boolean;
  newEvidence: EvidenceLine[];
  tipsAsked: NonNullable<FaultReport['tips']>; tipsConfirmed: NonNullable<FaultReport['tips']>; tipsGone: NonNullable<FaultReport['tips']>;
  moves: RankMove[];
  partsAdded: FaultReport['parts'];
  nothing: boolean;
};
export function diffReports(prev: FaultReport, next: FaultReport): ReportDiff {
  const prevTop = prev.findings[0] || null;
  const nextTop = next.findings[0] || null;
  const topChanged = !!prevTop !== !!nextTop || (!!prevTop && !!nextTop && (findingKey(prevTop) !== findingKey(nextTop) || prevTop.title !== nextTop.title));
  const pf = firstAction(prev); const nf = firstAction(next);
  const prevFirst = pf ? stepSummary(pf.step) : null; const nextFirst = nf ? stepSummary(nf.step) : null;
  const same = nextTop ? prev.findings.find((f) => findingKey(f) === findingKey(nextTop)) : null;
  const newEvidence = nextTop ? nextTop.evidence.filter((e) => !(same?.evidence || []).includes(e)).map(classifyEvidence)
    .filter((e) => e.kind !== 'tech') : [];
  const ptips = prev.tips || []; const ntips = next.tips || [];
  const tipsAsked = ntips.filter((t) => !t.confirmed && !ptips.some((p) => p.id === t.id));
  const tipsConfirmed = ntips.filter((t) => t.confirmed && !ptips.some((p) => p.id === t.id && p.confirmed));
  const tipsGone = ptips.filter((t) => !t.confirmed && !ntips.some((n) => n.id === t.id));
  const moves: RankMove[] = [];
  next.findings.slice(0, 5).forEach((f, to) => {
    const from = prev.findings.findIndex((p) => findingKey(p) === findingKey(f));
    if (from !== to && (from >= 0 ? from < 6 : true)) moves.push({ f, from, to });
  });
  const partsAdded = next.parts.filter((p) => !prev.parts.some((q) => q.name === p.name));
  const becamePhantom = isPhantom(nextTop) && !isPhantom(prevTop);
  const becameFixed = isFixed(next) && !isFixed(prev);
  const sevChanged = prev.severity !== next.severity;
  const firstChanged = prevFirst !== nextFirst;
  const nothing = !topChanged && !firstChanged && !sevChanged && !tipsAsked.length && !tipsConfirmed.length && !moves.length && !partsAdded.length && !becameFixed;
  return {
    topChanged, prevTop, nextTop, firstChanged, prevFirst, nextFirst, sevChanged, prevSev: prev.severity, nextSev: next.severity,
    becamePhantom, becameFixed, newEvidence, tipsAsked, tipsConfirmed, tipsGone, moves: moves.slice(0, 4), partsAdded, nothing,
  };
}

// ---------------------------------------------------------------- مشاهده: «چه فهمیدم»
export type Understood = { label: string; tone: 'ok' | 'crit' | 'warn' | 'info' };
export function understood(text: string, model: string): Understood[] {
  const f = mergeObservationFacts([{ at: '', by: '', channel: 'panel', text }], model);
  const out: Understood[] = [];
  if (f.noPaper) out.push({ label: 'کاغذی در مسیر نیست', tone: 'info' });
  if (f.lowVoltage) out.push({ label: 'برقِ ورودی کم/ترانس', tone: 'warn' });
  for (const p of f.replaced) out.push({ label: `${p.fa} عوض شده`, tone: 'info' });
  for (const r of f.readings) {
    out.push({
      label: `${r.code} = ${r.state === 'high' ? 'High' : r.state === 'low' ? 'Low' : r.state === 'stuck' ? 'عوض نمی‌شود' : 'عوض می‌شود'}`,
      tone: r.state === 'high' || r.state === 'stuck' ? 'crit' : 'ok',
    });
  }
  for (const m of f.otherModels) out.push({ label: `قطعهٔ مدلِ ${m}`, tone: 'warn' });
  if (f.persists) out.push({ label: 'مشکل هنوز هست', tone: 'warn' });
  if (f.fixed) out.push({ label: 'رفع شد', tone: 'ok' });
  return out;
}
/** آخرین وضعیتِ هر سنسور از همهٔ مشاهده‌ها (برای نشانِ نتیجه کنارِ تستِ dC330) */
export function readingsOf(obs: Observation[], model: string): Record<string, 'high' | 'low' | 'stuck' | 'changes'> {
  const f = mergeObservationFacts(obs, model);
  const out: Record<string, 'high' | 'low' | 'stuck' | 'changes'> = {};
  for (const r of f.readings) out[r.code] = r.state;
  return out;
}
export const factsOf = (obs: Observation[], model: string) => mergeObservationFacts(obs, model);

/** پاسخِ آمادهٔ تستِ سنسور — جمله‌هایی که موتور همان‌طور می‌فهمد */
export const readingText = (code: string, state: 'high' | 'low' | 'stuck' | 'changes'): string =>
  state === 'high' ? `${code} همیشه High است` : state === 'low' ? `${code} Low است` : state === 'stuck' ? `${code} با فعال‌کردن عوض نمی‌شود` : `${code} با فعال‌کردن عوض می‌شود`;

// ---------------------------------------------------------------- کتابخانهٔ پرسش و پاسخ
export type TipReply = { label: string; text: string; tone: 'yes' | 'no' };
export function tipReplies(tipId: string, model: string): TipReply[] {
  const own = model.match(/\d{4}/)?.[0] || '';
  switch (tipId) {
    case 'fuser-warmup-mains-voltage':
      return [
        { label: 'پشتِ ترانس/استابلایزر است', text: 'دستگاه پشت ترانس ۲۲۰ به ۱۱۰ وصل بود', tone: 'yes' },
        { label: 'نه، برقِ مستقیمِ ۲۲۰', text: 'برق مستقیم ۲۲۰ است', tone: 'no' },
      ];
    case 'wc58-duplex-speed-class-45-55':
      return [
        { label: 'نه، دوبلکسِ ۵۸۷۵ است', text: 'دوبلکسی که روی دستگاه است مال ۵۸۷۵ است', tone: 'yes' },
        { label: `بله، مالِ خودِ ${own || 'دستگاه'}`, text: `دوبلکس مال خود ${own || 'دستگاه'} است`, tone: 'no' },
      ];
    case 'wc58-duplex-speed-class-65-90':
      return [
        { label: 'نه، دوبلکسِ ۵۸۵۵ است', text: 'دوبلکسی که روی دستگاه است مال ۵۸۵۵ است', tone: 'yes' },
        { label: `بله، مالِ خودِ ${own || 'دستگاه'}`, text: `دوبلکس مال خود ${own || 'دستگاه'} است`, tone: 'no' },
      ];
    default:
      return [];
  }
}
export const tipById = (id: string): FieldTip | null => FIELD_TIPS.find((t) => t.id === id) || null;
export const TIP_MODELS: Record<string, string> = {
  'wc58-duplex-speed-class-45-55': 'WorkCentre 5845 / 5855',
  'wc58-duplex-speed-class-65-90': 'WorkCentre 5865 / 5875 / 5890',
  'fuser-warmup-mains-voltage': 'همهٔ مدل‌ها',
};
/** پارت‌نامبرهای زیراکس در یک متن (059K84720، 130E11610 …) */
export const partNumbers = (text: string): string[] => Array.from(new Set(text.match(/\b\d{3}[A-Z]\d{5}\b/g) || []));

// ---------------------------------------------------------------- منوال
export type PageItem = { src: string; title: string; sub: string; kind: 'manual' | 'shot' };
export function rapFor(series: string | null | undefined, pages: number[] | null | undefined, code?: string | null): RapEntry[] {
  if (!series || !pages?.length) return [];
  const hit = demo.rapLibrary.filter((r) => r.imageSeries === series && r.pages.some((p) => pages.includes(p)));
  const own = splitCodes(code || '');
  return hit.sort((a, b) => Number(own.includes(b.code)) - Number(own.includes(a.code)) || a.page - b.page);
}
export function manualItems(f: Finding): PageItem[] {
  const g = f.guide;
  if (!g?.series || !g.pages?.length) return [];
  const rap = rapFor(g.series, g.pages, f.code)[0];
  const title = rap ? `${rap.code} — ${rap.titleFa || rap.titleEn}` : `${f.code || ''} — ${cleanTitle(f.title)}`;
  return g.pages.map((p) => ({ src: manualPage(g.series as string, p), title, sub: `${rap?.titleEn || f.titleEn || ''} · صفحهٔ ${p} منوال ${g.series}`, kind: 'manual' as const }));
}
export function rapItems(r: RapEntry): PageItem[] {
  return r.pages.map((p) => ({ src: manualPage(r.imageSeries, p), title: `${r.code} — ${r.titleFa || r.titleEn}`, sub: `${r.titleEn} · صفحهٔ ${p} منوال ${r.imageSeries}`, kind: 'manual' as const }));
}

export const SHOT_LABEL: Record<string, string> = {
  fault: 'پیامِ خطا روی صفحه', general: 'اطلاعاتِ کلی', dc120: 'dC120 شمارندهٔ خطاها', dc122: 'dC122 تاریخچهٔ خطاها', dc135: 'dC135 عمرِ قطعات', dc104: 'dC104 شمارنده‌ها',
};
export function shotItems(c: DemoCase): PageItem[] {
  const order = ['fault', 'general', 'dc120', 'dc122', 'dc135', 'dc104'] as const;
  return order.flatMap((k) => (c.images[k] || []).map((src, i, all) => ({ src, title: SHOT_LABEL[k], sub: `${shortModel(c.device.model)} · تصویرِ ${i + 1} از ${all.length}`, kind: 'shot' as const })));
}

// ---------------------------------------------------------------- وضعیتِ «خوابیده»
export type Stopped = { code: string | null; what: string; title: string };
export function stoppedOf(c: DemoCase, r: FaultReport): Stopped | null {
  const alerts = [...(c.input?.activeAlerts || []), ...(c.input?.triggerAlerts || [])];
  const a = alerts.find((x) => /services are disabled|printing is unavailable|unable to (print|copy)|machine is stopped/i.test(x.message) && !/can continue/i.test(x.message));
  if (!a) return null;
  const what = /print and copy services are disabled/i.test(a.message) ? 'چاپ و کپی متوقف' : /printing is unavailable/i.test(a.message) ? 'چاپ متوقف' : 'متوقف';
  const f = r.findings.find((x) => a.code && splitCodes(x.code).includes(a.code));
  return { code: a.code, what, title: f ? cleanTitle(f.title) : a.message.replace(a.code || '', '').split('.')[0].trim() };
}

/** هشدارهای فعالی که ارزشِ نشان‌دادن دارند (سینیِ خالی و سرورِ زیراکس جدا) */
export function alertLines(c: DemoCase): { code: string | null; en: string; fa: string; stops: boolean; minor: boolean }[] {
  const all = [...(c.input?.triggerAlerts || []), ...(c.input?.activeAlerts || [])];
  const seen = new Set<string>();
  const out: { code: string | null; en: string; fa: string; stops: boolean; minor: boolean }[] = [];
  for (const a of all) {
    const key = `${a.code}|${a.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const en = (a.code ? a.message.replace(a.code, '') : a.message).trim().split(/\.\s/)[0].replace(/\.$/, '');
    const tray = /Tray (\d) is empty/i.exec(a.message);
    const minor = !!tray || /SMart eSolutions|Communication Server/i.test(a.message);
    const f = c.report.findings.find((x) => a.code && splitCodes(x.code).includes(a.code));
    const fa = tray ? `سینیِ ${tray[1]} خالی است` : /SMart eSolutions/i.test(a.message) ? 'اتصال به سرورِ زیراکس برقرار نیست (روی کار اثری ندارد)' : f ? cleanTitle(f.title) : en;
    const stops = /services are disabled|printing is unavailable/i.test(a.message) && !/can continue/i.test(a.message);
    out.push({ code: a.code, en, fa, stops, minor });
  }
  return out.sort((x, y) => Number(x.minor) - Number(y.minor) || Number(y.stops) - Number(x.stops));
}

// ---------------------------------------------------------------- جستجو در منوال و کتابخانه
export const normalizeQuery = (q: string): string =>
  toLatinDigits(q).trim().replace(/(\d)[.\s_،/]+(?=\d)/g, '$1-').replace(/\s+/g, ' ');
const codeLike = (q: string) => /^\d{1,3}(?:-\d{0,3}){0,2}[A-Za-z]?$/.test(q);
const normCode = (c: string) => c.toUpperCase().replace(/^0+(\d)/, '$1');

export type KnowledgeHits = { query: string; isCode: boolean; status: StatusCode[]; raps: RapEntry[]; tips: FieldTip[] };
export function searchKnowledge(raw: string, series: string | null = null, limit = 8): KnowledgeHits {
  const q = normalizeQuery(raw);
  const empty: KnowledgeHits = { query: q, isCode: false, status: [], raps: [], tips: [] };
  if (q.length < 2) return empty;
  const isCode = codeLike(q);
  const Q = normCode(q.toUpperCase());
  const scoreCode = (code: string) => {
    const c = normCode(code);
    return c === Q ? 0 : c.startsWith(Q) ? 1 : c.includes(Q) ? 2 : 9;
  };
  const words = q.toLowerCase().split(' ').filter(Boolean);
  const textHit = (...fields: (string | null | undefined)[]) => {
    const hay = fields.filter(Boolean).join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  };
  const inSeries = (s: string) => !series || s === series;
  let status: StatusCode[]; let raps: RapEntry[];
  if (isCode) {
    status = demo.statusCodes.filter((s) => inSeries(s.series) && (scoreCode(s.code) < 9 || s.raps.some((r) => scoreCode(r) < 2)))
      .sort((a, b) => scoreCode(a.code) - scoreCode(b.code));
    const linked = new Set(status.filter((s) => scoreCode(s.code) <= 1).flatMap((s) => s.raps.map((r) => `${s.series}|${normCode(r)}`)));
    raps = demo.rapLibrary.filter((r) => inSeries(r.series) && (scoreCode(r.code) < 9 || linked.has(`${r.series}|${normCode(r.code).replace(/[A-Z]$/, '')}`)))
      .sort((a, b) => scoreCode(a.code) - scoreCode(b.code) || a.code.localeCompare(b.code));
  } else {
    status = demo.statusCodes.filter((s) => inSeries(s.series) && textHit(s.code, s.message, s.reason));
    raps = demo.rapLibrary.filter((r) => inSeries(r.series) && textHit(r.code, r.titleEn, r.titleFa));
  }
  const tips = FIELD_TIPS.filter((t) => (isCode ? t.codes.some((c) => scoreCode(c) < 9) : textHit(t.question, t.answer, t.fix, t.confirmedTitle, t.codes.join(' '))));
  return { query: q, isCode, status: status.slice(0, limit), raps: raps.slice(0, limit), tips };
}

/** کدی که موتور روی آن روال دارد (برای کلیک روی یک کد در متن) */
export const isFullCode = (s: string): boolean => /^\d{2,3}-\d{3}-\d{2}[A-Z]?$/.test(s);
