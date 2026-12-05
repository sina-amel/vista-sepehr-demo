// «مشاهدهٔ تکنسین» روی یک پرونده (از تلگرام یا پنل): متنِ آزادِ فارسی/انگلیسی → چند واقعیتِ ساده که گزارش با آن‌ها
// دوباره ساخته می‌شود. قاعده‌محور است (هوش مصنوعیِ بیرونی در دسترس نیست)؛ هرچه فهمیده نشود فقط به‌عنوانِ شاهد می‌ماند.
// این فایل خالص است (بدون DB) تا قابل تست باشد.

export type Observation = { at: string; by: string; channel: 'telegram' | 'panel'; text: string };

/** قطعه‌ای که تکنسین می‌گوید عوض کرده؛ `match` با نامِ اجزای روالِ منوال (انگلیسی) تطبیق داده می‌شود. */
export type ReplacedPart = { key: string; fa: string; match: RegExp };
export type SensorReading = { code: string; state: 'high' | 'low' | 'stuck' | 'changes' };
export type ObservationFacts = {
  noPaper: boolean;        // «کاغذی نمی‌بینم»: گیرِ اعلام‌شده واقعی نیست
  lowVoltage: boolean;     // «پشتِ ترانسِ ۲۲۰ به ۱۰۰ بود»، «برق ضعیف است»: فیوزر به دما نمی‌رسد
  persists: boolean;       // «باز هم خوب نشد»
  fixed: boolean;          // «درست شد»
  replaced: ReplacedPart[];
  readings: SensorReading[];   // dC330: «083-160 همیشه High است»
  otherModels: string[];   // «دوبلکسِ ۵۸۷۵ گذاشتم» → قطعه از مدلِ دیگر
};

const PARTS: ReplacedPart[] = [
  { key: 'duplex', fa: 'دوبلکس', match: /duplex/i },
  { key: 'inverter', fa: 'اینورتر', match: /invert/i },
  { key: 'fuser', fa: 'فیوزر', match: /fuser/i },
  { key: 'drum', fa: 'درام (ماژولِ زیروگرافی)', match: /xerographic|drum|photoreceptor/i },
  { key: 'registration', fa: 'رجیستر', match: /registration|wait sensor/i },
  { key: 'transfer', fa: 'ترانسفر', match: /transfer|btr|detack/i },
  { key: 'pwb', fa: 'برد', match: /\bPWB\b|board/i },
  { key: 'harness', fa: 'سیم/کانکتور', match: /harness|connector|P\/J/i },
  { key: 'sensor', fa: 'سنسور', match: /sensor|switch/i },
  { key: 'motor', fa: 'موتور', match: /motor/i },
];
// مرزِ کلمه (\b) در جاوااسکریپت فقط برای حروفِ لاتین کار می‌کند؛ برای فارسی از این استفاده می‌شود.
const END = '(?=$|[\\s.,،!؟?:;)])';
const START = '(?:^|[\\s.,،!؟?:;(])';
const PART_WORDS: [string, RegExp][] = [
  ['duplex', /دوبلکس|duplex/i],
  ['inverter', /اینورتر|inverter/i],
  ['fuser', /فیوزر|fuser/i],
  ['drum', /درام|زیروگرافی|xerographic|drum/i],
  ['registration', /رجیستر|registration/i],
  ['transfer', /ترانسفر|transfer/i],
  ['pwb', new RegExp(`${START}برد${END}|pwb|board`, 'i')],
  ['harness', /سیم ?کشی|کانکتور|harness|connector/i],
  ['sensor', /سنسور|sensor/i],
  ['motor', /موتور|motor/i],
];
const rx = (s: string, flags = '') => new RegExp(s, flags);

const NO_PAPER = [
  rx(`کاغذ(?:ی)? ?(?:\\S+ ){0,3}?(?:نمی ?بینم|ندیدم|نیست|نبود|پیدا ?نکردم|پیدا ?نشد|وجود ?ندار)`),
  rx(`(?:هیچ|اثری ?از) ?(?:تکه ?)?کاغذ`),
  rx(`گیر ?نکرده|چیزی ?(?:گیر ?)?(?:نیست|ندیدم|نمی ?بینم)`),
  /\bno paper\b|nothing (?:is )?jammed|\bno jam\b/i,
];
const PERSISTS = [
  rx(`(?:درست|خوب|حل|رفع|برطرف) ?نشد`),
  rx(`باز ?(?:هم|م)${END}`),
  rx(`(?:هنوز|همچنان) (?:\\S+ ){0,3}?(?:گیر|خطا|ارور|جام|می ?ده|نشون|نشان|هست|است)`),
  rx(`دوباره ?(?:می ?ده|اومد|آمد|نشون|نشان)`),
  /\bstill\b|not fixed/i,
];
const FIXED = [rx(`(?:درست|حل|رفع|برطرف|خوب|اوکی) ?(?:شد|شده)(?! ?ن)`), /\bfixed\b|\bsolved\b/i];
const LOW_VOLTAGE = [
  rx(`ترانس|استابلایزر|استابیلایزر|(?:برق|ولتاژ) ?(?:کم|ضعیف|پایین|افت)`),
  /(?<!\d)(?:100|110|120) ?(?:v\b|ولت)/i,
  /\btrans(?:former)?\b|step.?down|low voltage|under.?voltage/i,
];
const REPLACING = [
  rx(`(?:عوض|تعویض|جایگزین|نو|نصب) ?(?:کردم|کردیم|شد|شده|کرد)`),
  rx(`گذاشتم|گذاشتیم|زدم${END}|بستم${END}`),
  /replaced|swapped|\bchanged\b|\binstalled\b|\bnew\b/i,
];

/** ی/ک عربی، ارقامِ فارسی/عربی و نیم‌فاصله یکدست می‌شوند تا الگوها ساده بمانند. */
export function normalizeObservationText(text: string): string {
  return String(text || '')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[‌‎‏]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseObservation(raw: string, ownModel = ''): ObservationFacts {
  const t = normalizeObservationText(raw);
  const any = (list: RegExp[]) => list.some((re) => re.test(t));
  const noPaper = any(NO_PAPER);
  const persists = any(PERSISTS);
  const fixed = !persists && any(FIXED);
  const lowVoltage = any(LOW_VOLTAGE);

  const replaced: ReplacedPart[] = [];
  if (any(REPLACING)) {
    for (const [key, re] of PART_WORDS) {
      const p = PARTS.find((x) => x.key === key);
      if (p && re.test(t) && !replaced.some((r) => r.key === key)) replaced.push(p);
    }
  }

  // کدِ dC330 (دو بخش، مثلِ 083-160 یا 83-160) و حالتِ گزارش‌شده بعد از آن
  const readings: SensorReading[] = [];
  const re = /(?<![\d-])(\d{2,3})-(\d{3})(?!-?\d)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const code = `${m[1].padStart(3, '0')}-${m[2]}`;
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 60);
    const near = (s: string) => rx(`^[^0-9]{0,40}?(?:${s})`, 'i').test(after);
    let state: SensorReading['state'] | null = null;
    if (near(`\\bhigh\\b|\\bhi\\b|${START}های${END}|\\bH\\b`)) state = 'high';
    else if (near(`\\blow\\b|\\blo\\b|${START}لو${END}|\\bL\\b`)) state = 'low';
    else if (near(`عوض ?نمی|تغییر ?نمی|ثابت|عوض ?نشد|تکون ?نمی|doesn.?t change|stuck`)) state = 'stuck';
    else if (near(`عوض ?می|تغییر ?می|changes`)) state = 'changes';
    if (state && !readings.some((r) => r.code === code)) readings.push({ code, state });
  }

  const own = ownModel.match(/\d{4}/)?.[0] || '';
  const otherModels = Array.from(new Set((t.match(/(?<!\d)(?:5[89]\d\d|7[89]\d\d|8[01]\d\d)(?!\d)/g) || []).filter((n) => n !== own)));
  return { noPaper, lowVoltage, persists, fixed, replaced, readings, otherModels };
}

/** همهٔ مشاهده‌ها با هم: آخرین حرف دربارهٔ «رفع شد/نشد» و هر سنسور معتبر است. */
export function mergeObservationFacts(observations: Observation[], ownModel = ''): ObservationFacts & { quotes: { by: string; text: string }[] } {
  const out: ObservationFacts & { quotes: { by: string; text: string }[] } = {
    noPaper: false, lowVoltage: false, persists: false, fixed: false, replaced: [], readings: [], otherModels: [], quotes: [],
  };
  for (const o of observations) {
    const f = parseObservation(o.text, ownModel);
    out.noPaper ||= f.noPaper;
    out.lowVoltage ||= f.lowVoltage;
    if (f.persists) { out.persists = true; out.fixed = false; }
    if (f.fixed) { out.fixed = true; out.persists = false; }
    for (const p of f.replaced) if (!out.replaced.some((r) => r.key === p.key)) out.replaced.push(p);
    for (const r of f.readings) { out.readings = out.readings.filter((x) => x.code !== r.code); out.readings.push(r); }
    for (const n of f.otherModels) if (!out.otherModels.includes(n)) out.otherModels.push(n);
    out.quotes.push({ by: o.by, text: o.text.trim().slice(0, 160) });
  }
  return out;
}
