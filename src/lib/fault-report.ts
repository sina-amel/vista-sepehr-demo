// گزارشِ «پروندهٔ خرابی» با قالبِ ثابت (بدون هوش مصنوعی). ورودی: هشدارهای دستگاه، صفحه‌های EWS، جدول‌های
// دیاگ (OCR)، پایگاه دانشِ کدها و تعمیرهای قبلی. خروجی: علت‌های محتمل به ترتیبِ امتیاز، قطعه‌هایی که باید همراه
// برد و چک‌لیستِ محل. همه‌چیز قاعده‌محور و قابل‌ردیابی است: هر یافته «شواهد»ش را کنارش دارد.
// این فایل خالص است (بدون DB) تا قابل تست باشد.

import { FA_DC135, faultNameFa } from '@/lib/diag-labels';
import { alertPriority } from './alert-priority';
import { localizeXeroxAlert } from '@/lib/xerox-alert-fa';
import { mergeObservationFacts, type Observation } from '@/lib/fault-observations';
import { matchFieldTips, type MatchedTip } from '@/lib/field-knowledge';

export type CaseAlert = { code: string | null; message: string; severity: string; category?: string | null };
export type EwsSupply = { name: string; status: string; percent: number | null; partNumber?: string | null };
export type DiagRowIn = { label: string; value: string };
export type DiagTablesIn = {
  dc104?: { rows: DiagRowIn[] };
  dc135?: { rows: DiagRowIn[] };
  dc120?: { code: string; count: number }[];
  dc122?: { code: string; at: string | null; copyCount: number | null }[];
};
/** جزئی که روالِ RAP در dC330 تست می‌کند («Enter dC330 code 083-160 duplex sensor, Q83-160»). */
export type RapComponent = {
  code: string; name: string; ref: string | null;
  kind: 'sensor' | 'switch' | 'motor' | 'solenoid' | 'clutch' | 'other';
  connectors: string[]; replace: string | null;
};
export type KnowledgeEntry = {
  code: string; titleEn: string; titleFa: string | null; solutionEn: string | null; manualRef: string | null;
  /** از کتابخانهٔ RAP: سریِ منوال و صفحه‌های PDF (تصویر در /manual-pages/<series>/<page>.jpg) */
  series?: string | null; pages?: number[] | null;
  /** کدِ وضعیت (هشدارِ SNMP مثلِ 82-002-00): پیام، علت و روال‌هایی که جدولِ منوال برایش می‌گوید */
  status?: { message: string; reason: string; action: string; raps: { codes: string[]; title: string; titleFa: string | null }[] } | null;
  /** اجزای قابلِ تست در dC330 طبقِ همان روال، و سنسورهای ناحیه‌های کناری (برای گیرِ کاذب) */
  components?: RapComponent[]; neighbors?: RapComponent[];
  /** در جدولِ dC330ِ این منوال «High = paper present» است */
  paperHigh?: boolean;
};
export type PastFix = { code: string; rootCause: string; partsReplaced: string[]; closedAt: string };

export type ReportInput = {
  device: { model: string; serial: string; name?: string | null };
  triggerAlerts: CaseAlert[];
  activeAlerts: CaseAlert[];
  ewsAlerts: { code: string; text: string }[];
  supplies: EwsSupply[];
  diag: DiagTablesIn | null;
  diagImages: Record<string, number>;
  diagError: string | null;
  diagSkipped: string | null;
  ewsMissing: boolean;
  triggerNote: string | null;
  knowledge: Record<string, KnowledgeEntry>;
  pastFixes: PastFix[];
  /** مشاهده‌های تکنسین (تلگرام/پنل) — گزارش با آن‌ها دوباره چیده می‌شود */
  observations?: Observation[];
};

export type Finding = {
  kind: 'fault' | 'part_life' | 'consumable' | 'symptom';
  code: string | null;
  title: string;
  titleEn: string | null;
  score: number;
  evidence: string[];
  guide: {
    solutionEn: string | null; manualRef: string | null; series?: string | null; pages?: number[] | null;
    components?: RapComponent[]; neighbors?: RapComponent[]; paperHigh?: boolean;
  } | null;
  pastFixes: PastFix[];
};
export type FaultReport = {
  generatedAt: string;
  headline: string;
  severity: 'critical' | 'warning' | 'info';
  findings: Finding[];
  parts: { name: string; partNumber: string | null; reason: string }[];
  checklist: string[];
  sources: { label: string; ok: boolean; note?: string }[];
  /** مشاهده‌های تکنسین که در این گزارش حساب شده‌اند */
  observations?: { at: string; by: string; text: string }[];
  /** از کتابخانهٔ پرسش و پاسخ: پرسش از تکنسین، یا (confirmed) علتی که جوابِ تکنسین تأییدش کرد */
  tips?: { id: string; question: string; answer: string; source: string; confirmed: boolean }[];
};

// «303-450-00» و «303-450» و «303.450» یکی حساب شوند؛ کلیدِ گروه‌بندی سه‌بخشِ اولِ کد است.
export function normalizeFaultCode(raw: string): string {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  return String(raw || '').trim().replace(/[۰-۹]/g, (d) => String(fa.indexOf(d))).replace(/[.\s_]+/g, '-').replace(/-+/g, '-').toUpperCase();
}
export function shortFaultCode(raw: string): string {
  const c = normalizeFaultCode(raw);
  return c.match(/^(\d{2,3}[A-Z]?-\d{3})/)?.[1] || c;
}

/** اجزایی که روال در dC330 تست می‌کند، با کانکتورها و قطعهٔ تعویضیِ هرکدام (از متنِ همان روال). */
export function parseRapComponents(text: string): RapComponent[] {
  const t = String(text || '').replace(/\s+/g, ' ');
  const out: RapComponent[] = [];
  const re = /(?:Enter dC330|add)(?: sensor)?(?: code)? (\d{2,3})-(\d{3})(?: \w+ \d{3}-\d{3})? ([A-Za-z][A-Za-z0-9 /&-]{2,60}?),\s*((?:Q|S|MOT|SOL|CL|LED)\s?\d{2,3}-\d{3}[A-Z]?)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const code = `${m[1].padStart(3, '0')}-${m[2]}`;
    if (out.some((c) => c.code === code)) continue;
    const name = m[3].replace(/^to (?:check|run|energize|test|actuate|view) (?:the )?/i, '').trim();
    const ref = m[4] ? m[4].replace(/\s+/g, '') : null;
    const kind: RapComponent['kind'] = /^Q/.test(ref || '') || /sensor/i.test(name) ? 'sensor'
      : /^S\d/.test(ref || '') || /switch/i.test(name) ? 'switch'
        : /^MOT/.test(ref || '') || /motor|fan/i.test(name) ? 'motor'
          : /^SOL/.test(ref || '') || /solenoid/i.test(name) ? 'solenoid'
            : /^CL/.test(ref || '') || /clutch/i.test(name) ? 'clutch' : 'other';
    // «Go to Flag 1. Check Q83-160. Refer to: … P/J5, IOT PWB. … If necessary install a new duplex sensor, PL 80.22 Item 4.»
    const from = ref ? t.indexOf(`Check ${ref}`, m.index) : -1;
    const seg = from >= 0 ? t.slice(from, Math.min(t.length, from + 600, (t.indexOf('Enter dC330', from + 10) + 1 || t.length + 1) - 1)) : '';
    const connectors = Array.from(new Set((seg.match(/P\/J\s?\d+(?:,\s?P\/J\s?\d+)*(?:,\s?[A-Za-z0-9 ]{2,30}?PWB)?/g) || []).map((s) => s.replace(/\s+/g, ' ').trim()))).slice(0, 4);
    // جمله تا نقطهٔ آخرِ جمله («PL 80.22 Item 4.»)، نه نقطهٔ داخلِ شمارهٔ PL
    const replace = seg.match(/install a new (.{3,140}?)(?:\.\s+(?=[A-Z])|\.?$)/i)?.[1]?.trim() || null;
    out.push({ code, name, ref, kind, connectors, replace });
  }
  // قالبِ منوال‌های AltaLink B81xx/C81xx: «Enter dC330, code [077-104]. Actuate the bypass tray feed out sensor, PL 80.115.»
  const re81 = /Enter dC330\s*,?\s*code \[(\d{3})\s*[-–]\s*(\d{3})\]\.?\s*(?:Actuate|Check|Run|Energize) (?:the )?([A-Za-z][A-Za-z0-9 /&-]{2,60}?)(?:,\s*(?:TTM\s+)?PL\s?(\d{1,2}\.\d{1,3}))?[.,]/g;
  while ((m = re81.exec(t))) {
    const code = `${m[1]}-${m[2]}`;
    if (out.some((c) => c.code === code)) continue;
    const name = m[3].trim();
    const kind: RapComponent['kind'] = /sensor/i.test(name) ? 'sensor' : /switch|interlock/i.test(name) ? 'switch' : /motor|fan/i.test(name) ? 'motor'
      : /solenoid/i.test(name) ? 'solenoid' : /clutch/i.test(name) ? 'clutch' : 'other';
    out.push({ code, name, ref: null, kind, connectors: [], replace: m[4] ? `${name}, PL ${m[4]}` : null });
  }
  return out;
}

const fmt = (n: number) => n.toLocaleString('en-US');

export function buildFaultReport(input: ReportInput, now = new Date()): FaultReport {
  const byCode = new Map<string, Finding>();
  const findings: Finding[] = [];
  const kbFor = (code: string) => input.knowledge[normalizeFaultCode(code)] || input.knowledge[shortFaultCode(code)] || null;
  const guideOf = (kb: KnowledgeEntry | null): Finding['guide'] => (kb ? {
    solutionEn: kb.solutionEn, manualRef: kb.manualRef, series: kb.series || null, pages: kb.pages || null,
    components: kb.components, neighbors: kb.neighbors, paperHigh: kb.paperHigh,
  } : null);
  // «علت ← روال» از جدولِ کدهای وضعیتِ منوال (کدِ هشدارِ SNMP روالِ مستقیم ندارد).
  const statusEvidence = (kb: KnowledgeEntry | null) => {
    const st = kb?.status;
    if (!st) return [];
    const raps = st.raps.map((r) => `${r.codes.join(' / ')}${r.title ? ` (${r.title})` : ''}`).join('، ');
    return [`منوال (جدولِ کدهای وضعیت): «${st.reason || st.message}»${raps ? ` ← اگر با رفعِ گیر/پیام درست نشد، روالِ ${raps}` : ''}`];
  };

  const faultFinding = (code: string, fallbackTitle: string) => {
    const key = shortFaultCode(code);
    let f = byCode.get(key);
    if (!f) {
      const kb = kbFor(code);
      f = {
        kind: 'fault', code: normalizeFaultCode(code),
        title: kb?.titleFa || faultNameFa(normalizeFaultCode(code)) || fallbackTitle || kb?.titleEn || 'شرحِ این کد هنوز در پایگاه دانش ثبت نشده',
        titleEn: kb?.titleEn || null, score: 0, evidence: statusEvidence(kb),
        guide: guideOf(kb),
        pastFixes: input.pastFixes.filter((p) => shortFaultCode(p.code) === key).slice(0, 3),
      };
      byCode.set(key, f);
      findings.push(f);
    }
    return f;
  };

  // ۱) هشدارهای فعالِ SNMP: قوی‌ترین نشانه، چون همین الان روی دستگاه است.
  const seenAlert = new Set<string>();
  for (const a of [...input.activeAlerts, ...input.triggerAlerts]) {
    const sig = `${a.code || ''}|${a.message}`;
    if (seenAlert.has(sig)) continue;
    seenAlert.add(sig);
    // «دستگاه در حالتِ دیاگ است» (03-536-00، 03-504-01) خرابی نیست — تکنسین یا خودِ Agent وارد دیاگ شده.
    if (/running diagnostics|while in diagnostics|intrusive diagnostic/i.test(a.message)) continue;
    // هشدارِ کاربری (گیرِ کاغذ، درِ باز…) معمولاً کارِ خودِ مشتری است؛ ولی وقتی چاپ/کپی را متوقف کرده، تکنسین باید بداند
    // «دستگاه همین الان خوابیده» — به‌صورتِ وضعیت، نه علتِ اصلی (تستِ زندهٔ ۵۸۵۵: 82-002 گیرِ کاغذ در ناحیهٔ ۲).
    if (a.category === 'user_action' && /services are disabled|unable to (print|copy)|machine is (not )?(available|stopped)/i.test(a.message)
        && !/is available/i.test(a.message)) {
      const plainUa = a.code ? a.message.replace(a.code, '').trim() : a.message;
      // روالِ منوال برای همین کدِ وضعیت (مثلاً 82-002-00 ← 383-160 دوبلکس) تا ربات بگوید کدام سنسور را تست کنید.
      const kb = a.code ? kbFor(a.code) : null;
      // «Paper Jam in Area 2» → «گیرِ کاغذ در ناحیهٔ 2» (ترجمهٔ عمومی محلِ گیر را نمی‌گفت)
      const jamArea = plainUa.match(/paper jam (?:in )?areas? ([0-9A-Za-z]+(?: and [0-9A-Za-z]+)?)/i)?.[1];
      const loc = jamArea ? `گیرِ کاغذ در ناحیهٔ ${jamArea.replace(/ and /i, ' و ')}` : localizeXeroxAlert(a.code, a.message).messageFa;
      findings.push({
        kind: 'symptom', code: a.code ? normalizeFaultCode(a.code) : null,
        title: `دستگاه همین الان متوقف است: ${loc && loc !== a.message.trim() ? loc : plainUa.split('.')[0]}`,
        titleEn: plainUa.split('.')[0], score: 45,
        evidence: ['هشدارِ فعال روی دستگاه — چاپ و کپی غیرفعال است تا مشتری/تکنسین آن را رفع کند', ...statusEvidence(kb)],
        guide: kb && (kb.pages?.length || kb.components?.length) ? guideOf(kb) : null,
        pastFixes: a.code ? input.pastFixes.filter((p) => shortFaultCode(p.code) === shortFaultCode(a.code!)).slice(0, 3) : [],
      });
      continue;
    }
    if (a.category === 'user_action' || a.category === 'network') continue;
    // پیام‌های کم‌اهمیت (فکس، شبکه، سینی، «offsetting is not available»، Sleep…) علتِ خرابی نیستند — src/lib/alert-priority.ts
    if (alertPriority(a) === 'info') continue;
    // اتصال به سرورِ زیراکس/NTP خرابیِ دستگاه نیست، حتی اگر Agent آن را «service» فرستاده باشد
    if (/smart\s*esolutions|remote services|communication server|datacenter|proxy|network time protocol|\bntp\b/i.test(a.message)) continue;
    const plain = a.code ? a.message.replace(a.code, '').replace(/[\s.:-]+$/, '').trim() || a.message : a.message;
    const localized = localizeXeroxAlert(a.code, a.message).messageFa;
    const fa = !localized || localized === a.message.trim() ? plain : localized;
    if (a.code) {
      const f = faultFinding(a.code, fa);
      f.score += a.severity === 'critical' ? 80 : 60;
      f.evidence.push(`هشدارِ فعال روی دستگاه: «${plain}»${a.severity === 'critical' ? ' (بحرانی)' : ''}`);
    } else {
      findings.push({ kind: 'symptom', code: null, title: fa, titleEn: a.message, score: a.severity === 'critical' ? 50 : 35,
        evidence: ['هشدارِ فعال روی دستگاه (بدونِ کدِ خطا)'], guide: null, pastFixes: [] });
    }
  }

  // ۲) پیام‌های صفحهٔ وضعیتِ EWS (گاهی کدی دارد که SNMP نمی‌دهد).
  for (const a of input.ewsAlerts) {
    const code = a.code && /\d{2,3}-\d{3}/.test(a.code) ? a.code : null;
    if (!code) continue;
    // سینی خالی/کاغذ/اتصال به مرکزِ زیراکس کارِ کاربر است، و مصرفی‌ها جدا (بخش ۵) می‌آیند.
    if (/tray|paper|remote services|datacenter|proxy|network|toner|drum|cartridge|waste/i.test(a.text)) continue;
    const f = faultFinding(code, a.text);
    if (!f.evidence.some((e) => e.startsWith('هشدارِ فعال'))) f.score += 40;
    f.evidence.push(`صفحهٔ وضعیتِ وبِ دستگاه: «${a.text}»`);
  }

  // ۳) dC120: کدی که بارها تکرار شده، علتِ مزمن است. سهمش از کلِ خطاها هم مهم است.
  const dc120 = [...(input.diag?.dc120 || [])].sort((a, b) => (b.count || 0) - (a.count || 0));
  const totalFaults = dc120.reduce((s, f) => s + (f.count || 0), 0);
  // اگر تاریخچهٔ اخیر (dC122) داریم، کدی که در آن نیست «سابقهٔ قدیمی» است و وزنِ کمتری می‌گیرد.
  const recentCodes = new Set((input.diag?.dc122 || []).slice(0, 40).map((h) => h.code));
  // ۴۰ ردیفِ آخرِ dC122 ممکن است روزها عقب برود (DEMO-S05: گیرهای فینیشر ۱۰/۲۸ در کارگاه، پنج روز پیش از گیرِ مدرسه)؛
  // کدی که آخرین وقوعش بیش از ۳ روز پیش از آخرین خطای دستگاه است، سابقه است نه مشکلِ امروز.
  const histAt = (at: string | null) => (at && !at.startsWith('2000-01-01') ? Date.parse(at) : NaN);
  const newestAt = Math.max(...(input.diag?.dc122 || []).slice(0, 40).map((h) => histAt(h.at)).filter(Number.isFinite), -Infinity);
  const daysOldOf = (code: string) => {
    const at = histAt((input.diag?.dc122 || []).slice(0, 40).find((h) => shortFaultCode(h.code) === shortFaultCode(code))?.at || null);
    return Number.isFinite(at) && Number.isFinite(newestAt) ? Math.floor((newestAt - at) / 86_400_000) : NaN; // بی‌تاریخ (WorkCentre) = نامعلوم
  };
  // زنجیرهٔ 316 خطای شبکه است (کابل، IPv4/IPv6) — با جابه‌جاییِ دستگاه زیاد ثبت می‌شود و علتِ خرابیِ مکانیکی نیست.
  const NETWORK = /^316-/;
  dc120.forEach((row, rank) => {
    if (!row.code || !row.count) return;
    if (/^303-(450|777)/.test(row.code) && row.count < 20) return; // ری‌ست/قطع برق: معمولاً پیامدِ خاموش‌وروشن است
    const f = faultFinding(row.code, '');
    const share = totalFaults ? row.count / totalFaults : 0;
    const old = daysOldOf(row.code) >= 3;
    const stale = (recentCodes.size > 0 && !recentCodes.has(row.code)) || old;
    f.score += (Math.min(45, 8 + row.count * 1.5) + (rank === 0 ? 10 : 0)) * (old ? 0.35 : stale ? 0.5 : 1) * (NETWORK.test(row.code) ? 0.3 : 1);
    f.evidence.push(`dC120: ${fmt(row.count)} بار ثبت شده${share >= 0.2 ? ` (${Math.round(share * 100)}٪ از کلِ خطاها)` : ''}${rank === 0 ? ' — پرتکرارترین خطا' : ''}${stale && !old ? ' — ولی در تاریخچهٔ اخیر دیده نمی‌شود (احتمالاً قدیمی)' : ''}`);
  });

  // ۳ب) dC122: تاریخچهٔ اخیر — خطایی که همین اواخر و پشتِ‌سرِهم رخ داده، علتِ «الانِ» دستگاه است.
  const hist = (input.diag?.dc122 || []).filter((h) => !/^303-(450|777)/.test(h.code));
  if (hist.length) {
    const recent = hist.slice(0, 40);
    // زیرکدها (322-330-02/03/04/06) یک یافته‌اند؛ پس شمارش هم بر اساسِ کدِ کوتاه است تا شواهد تکراری نشود (تستِ زندهٔ ۵۸۵۵).
    const tally = new Map<string, { code: string; variants: Set<string>; n: number; first: number; last: typeof recent[number] }>();
    recent.forEach((h, i) => {
      const key = shortFaultCode(h.code);
      const t = tally.get(key);
      if (t) { t.n++; t.variants.add(h.code); } else tally.set(key, { code: h.code, variants: new Set([h.code]), n: 1, first: i, last: h });
    });
    for (const t of Array.from(tally.values())) {
      const f = faultFinding(t.code, '');
      const latest = t.first === 0;
      const daysOld = daysOldOf(t.code);
      // همان روزِ آخرین خطا = مشکلِ امروز (+۱۰)؛ ۳ روز یا بیشتر قبل = سابقه
      f.score += (Math.min(60, 10 + t.n * 5) + (latest ? 15 : 0) + (daysOld === 0 ? 10 : 0)) * (daysOld >= 3 ? 0.3 : 1) * (NETWORK.test(t.code) ? 0.3 : 1);
      const when = t.last.at && !t.last.at.startsWith('2000-01-01') ? ` در ${t.last.at.replace('T', ' ')}` : '';
      const cc = t.last.copyCount ? ` (کپی‌کانت ${fmt(t.last.copyCount)})` : '';
      const vars = t.variants.size > 1 ? ` [${Array.from(t.variants).map((v) => v.slice(-2)).join('/')}]` : '';
      f.evidence.push(`dC122: ${fmt(t.n)} بار در ${fmt(recent.length)} خطای اخیر${vars}${latest ? ' — آخرین خطای ثبت‌شده' : ''}؛ آخرین وقوع${when}${cc}${daysOld >= 3 ? ` — ${fmt(daysOld)} روز پیش از آخرین خطا (سابقه)` : ''}`);
    }
  }

  // سوابقِ تعمیرِ قبلی برای همان کد: شاهد است، امتیازِ کمی هم دارد.
  for (const f of findings) if (f.pastFixes.length) { f.score += 5; f.evidence.push(`${f.pastFixes.length} تعمیرِ قبلی با همین کد ثبت شده است`); }

  // ۴) dC135: قطعه‌ای که عمرش تمام شده یا نزدیک است.
  const parts: FaultReport['parts'] = [];
  for (const r of input.diag?.dc135?.rows || []) {
    const left = parseInt(r.value, 10);
    if (!Number.isFinite(left)) continue;
    const name = FA_DC135[r.label] || r.label;
    if (left <= 0) {
      findings.push({ kind: 'part_life', code: null, title: `${name}: عمرِ مفید تمام شده`, titleEn: r.label, score: 45,
        evidence: [`dC135: ${fmt(left)} صفحه باقی‌مانده`], guide: null, pastFixes: [] });
      parts.push({ name, partNumber: null, reason: 'عمرِ مفید تمام شده (dC135)' });
    } else if (left < 10_000) {
      findings.push({ kind: 'part_life', code: null, title: `${name}: نزدیکِ پایانِ عمر`, titleEn: r.label, score: 20,
        evidence: [`dC135: فقط ${fmt(left)} صفحه باقی‌مانده`], guide: null, pastFixes: [] });
      parts.push({ name, partNumber: null, reason: `${fmt(left)} صفحه باقی‌مانده (dC135)` });
    }
  }

  // ۵) مواد مصرفی (EWS/SNMP).
  for (const s of input.supplies) {
    const empty = s.status === 'empty' || (s.percent !== null && s.percent <= 3);
    const low = empty || s.status === 'low' || (s.percent !== null && s.percent <= 10);
    if (!low) continue;
    findings.push({ kind: 'consumable', code: null, title: `${s.name}: ${empty ? 'تمام شده' : 'رو به اتمام'}`, titleEn: null,
      score: empty ? 40 : 18, evidence: [s.percent !== null ? `موجودی ${s.percent}٪` : `وضعیت: ${s.status}`], guide: null, pastFixes: [] });
    parts.push({ name: s.name, partNumber: s.partNumber || null, reason: empty ? 'تمام شده' : `موجودی ${s.percent ?? '?'}٪` });
  }

  // قطعه‌هایی که دفعهٔ قبل برای همین کدها عوض شده‌اند → «احتمالاً لازم می‌شود».
  for (const f of findings) for (const p of f.pastFixes) for (const part of p.partsReplaced) {
    if (!parts.some((x) => x.name === part)) parts.push({ name: part, partNumber: null, reason: `دفعهٔ قبل برای ${f.code} تعویض شد` });
  }

  // ۵ب) گیرِ فعالی که کدِ وضعیتش روالِ منوال ندارد (B81xx: «07-508-00 Paper jam behind the Left Side Door (A)» در جدولِ کدهای
  // وضعیتِ این منوال نیست): همان گیر در dC122 با کدِ RAP ثبت شده است. روالِ قوی‌ترین گیرِ اخیر (امتیاز تازگی را هم دارد) را
  // به این یافته می‌دهیم و آن را در همین یافته ادغام می‌کنیم تا تکنسین بالای گزارش «چه کنم» را با تصویرِ منوال ببیند.
  const jamNow = findings.find((f) => f.kind === 'symptom' && /jam|misfeed/i.test(f.titleEn || '') && !f.guide?.pages?.length);
  if (jamNow) {
    const rel = findings
      .filter((f) => f.kind === 'fault' && f.code && f.guide?.pages?.length && f.evidence.some((e) => e.startsWith('dC122'))
        && !(daysOldOf(f.code.split(' / ')[0]) >= 3)
        && /jam|late|misfeed|feed out|regi/i.test(f.titleEn || ''))
      // «کاغذ دیر رسید» (373-108: از سینی ۳ دیر به سنسورِ Feed Out) علت است؛ «گیرِ ثابت» (377-9xx) کاغذی است که بعدش جا مانده.
      // روالِ «دیر رسید» قدم‌های سینی، غلتک‌ها و موتورها را دارد، پس آن مقدم است.
      .sort((a, b) => Number(/late|misfeed|\bLE\b|lead edge/i.test(b.titleEn || '')) - Number(/late|misfeed|\bLE\b|lead edge/i.test(a.titleEn || '')) || b.score - a.score)[0];
    if (rel) {
      jamNow.guide = rel.guide;
      jamNow.code = jamNow.code ? `${jamNow.code} / ${rel.code}` : rel.code;
      jamNow.evidence.push(`همین گیر در تاریخچهٔ dC122 با کدِ ${rel.code} (${rel.title}) ثبت شده؛ روالِ زیر مالِ همان کد است:`, ...rel.evidence);
      jamNow.pastFixes.push(...rel.pastFixes);
      jamNow.score += Math.min(15, rel.score * 0.15);
      findings.splice(findings.indexOf(rel), 1);
    }
  }

  // ۶) مشاهده‌های تکنسین (تلگرام/پنل): «کاغذی نمی‌بینم»، «دوبلکس را عوض کردم، باز هم…»، «083-160 همیشه High است».
  // گیرِ اعلام‌شده‌ای که کاغذی پشتش نیست = سنسوری که بی‌کاغذ «کاغذ هست» می‌گوید؛ پس اول سنسورهای همان ناحیه (طبقِ روالِ منوال).
  const obs = input.observations || [];
  const facts = mergeObservationFacts(obs, input.device.model);
  const jam = findings.find((f) => f.kind === 'symptom' && /jam|misfeed/i.test(f.titleEn || '')) || null;
  const area = jam?.titleEn?.match(/Areas?\s+(\w+(?:\s+and\s+\w+)?)/i)?.[1]?.replace(/\s+and\s+/i, ' و ') || null;
  const zone = (jam?.guide?.components || []).filter((c) => c.kind === 'sensor' || c.kind === 'switch');
  const nearby = (jam?.guide?.neighbors || []).filter((c) => !zone.some((z) => z.code === c.code));
  const paperHigh = Boolean(jam?.guide?.paperHigh || findings.some((f) => f.guide?.paperHigh));
  const known = [...zone, ...nearby, ...findings.flatMap((f) => f.guide?.components || [])];
  const suspect = facts.readings
    .filter((r) => r.state === 'stuck' || (r.state === 'high' && paperHigh))
    .map((r) => ({ r, c: known.find((c) => c.code === r.code) || null }))[0] || null;
  const cleared = new Set(facts.readings.filter((r) => r.state === 'changes' || (r.state === 'low' && paperHigh)).map((r) => r.code));
  const target = jam || [...findings].sort((a, b) => b.score - a.score)[0] || null;
  if (obs.length && target) target.evidence.unshift(...facts.quotes.map((q) => `تکنسین (${q.by}): «${q.text}»`));
  // ۷) کتابخانهٔ پرسش و پاسخ (تجربه‌های کارگاه، src/lib/field-knowledge.ts): پرسشی که باید از تکنسین پرسید؛
  // اگر جوابش را داده (مثلاً «دوبلکسِ ۵۸۷۵ گذاشتم»)، علتِ اصلی همان است.
  const codesNow = [...findings.flatMap((f) => (f.code || '').split(/\s*\/\s*/)), ...(input.diag?.dc122 || []).map((h) => h.code)].filter(Boolean);
  // کدهای «همین الان» (هشدارِ فعال/EWS) جدا: تجربه‌ای که بی‌مشاهده پرسیده می‌شود (always) فقط برای خطای فعال، نه سابقهٔ dC122
  // (۵۸۵۵: 310-330ِ قدیمی در تاریخچه پرسشِ «برقِ ۲۲۰؟» را بی‌جا آورده بود).
  const liveCodes = [...input.activeAlerts, ...input.triggerAlerts].map((a) => a.code || '').concat(input.ewsAlerts.map((a) => a.code)).filter(Boolean);
  const tips = matchFieldTips(input.device.model, codesNow, facts, liveCodes, input.device.serial).filter((t) => t.confirmed || !facts.fixed);
  const confirmedTip = tips.find((t) => t.confirmed) || null;
  const tipFinding = (t: MatchedTip) => findings.find((f) => (f.code || '').split(/\s*\/\s*/)
    .some((c) => c && t.codes.some((tc) => shortFaultCode(tc) === shortFaultCode(c)))) || target;
  // تکنسین سرِ دستگاه است و دستگاه همین الان خوابیده: این، کارِ اولِ اوست (بالاتر از سابقهٔ قدیمیِ dC120) — بعد از ادغام اعمال می‌شود.
  const jamFirst = Boolean(jam && (facts.noPaper || suspect || (confirmedTip && tipFinding(confirmedTip) === jam)));
  if (jam && (facts.noPaper || suspect)) {
    jam.score = Math.max(jam.score, 100);
    jam.title = suspect?.c
      ? `گیرِ کاذب: ${suspect.c.name} (${suspect.r.code}) بی‌کاغذ «کاغذ هست» می‌گوید`
      : `گیرِ کاذب${area ? ` در ناحیهٔ ${area}` : ''}: کاغذی نیست ولی دستگاه کاغذ می‌بیند`;
    const rapCodes = (jam.code ? kbFor(jam.code)?.status?.raps.flatMap((r) => r.codes) : null) || [];
    const hist = input.diag?.dc122 || [];
    if (hist.length && rapCodes.length && !hist.some((h) => rapCodes.some((c) => shortFaultCode(c) === shortFaultCode(h.code)))) {
      jam.evidence.push(`در تاریخچهٔ dC122 کدِ گیرِ این ناحیه (${Array.from(new Set(rapCodes.map(shortFaultCode))).join('، ')}) ثبت نشده ← کاغذ حینِ چاپ گیر نکرده؛ دستگاه در حالتِ بیکار روی یک سنسور «کاغذ» می‌بیند`);
    }
  }
  for (const r of facts.readings) {
    const c = known.find((k) => k.code === r.code);
    const label = `dC330 ${r.code}${c ? ` (${c.name})` : ''}`;
    const msg = r.state === 'high' ? (paperHigh ? `${label} = High ← طبقِ منوال یعنی «کاغذ هست»؛ مسیر خالی است، پس همین سنسور یا مدارش اشتباه می‌دهد` : `${label} = High`)
      : r.state === 'low' ? (paperHigh ? `${label} = Low ← سالم (کاغذ نمی‌بیند)` : `${label} = Low`)
        : r.state === 'stuck' ? `${label} با فعال‌کردن عوض نمی‌شود ← خودِ سنسور یا سیم/کانکتورش خراب است`
          : `${label} با فعال‌کردن درست عوض می‌شود ← سالم است`;
    target?.evidence.push(msg);
  }
  for (const p of facts.replaced) {
    // وقتی رفع شده یا علت (قطعهٔ سریِ دیگر) پیدا شده، «خودِ قطعه علت نیست» غلط است
    const still = facts.fixed || confirmedTip ? '' : jam ? 'هشدارِ گیر هنوز روی دستگاه فعال است' : facts.persists ? 'مشکل مانده' : '';
    const hit = findings.filter((f) => p.match.test(f.titleEn || '') || (f.guide?.components || []).some((c) => p.match.test(c.name)));
    for (const f of (hit.length ? hit : target ? [target] : []).slice(0, 2)) {
      f.evidence.push(`تکنسین ${p.fa} را عوض کرده${still ? ` و ${still} ← خودِ ${p.fa} به احتمالِ زیاد علت نیست (مگر قطعهٔ نصب‌شده سالم یا هم‌مدل نباشد)` : ''}`);
    }
  }
  // علتِ تأییدشده روی همان یافته‌ای می‌نشیند که کدش در آن تجربه است (گیرِ 82-002 یا فیوزرِ 10-550)، نه هر یافته‌ای.
  for (const t of tips.filter((x) => x.confirmed)) {
    const f = tipFinding(t);
    if (!f) continue;
    f.title = t.confirmedTitle || f.title;
    f.score = Math.max(f.score, 100);
    f.evidence.push(`📚 کتابخانهٔ پرسش و پاسخ: ${t.answer}`, `منبع: ${t.source}`);
  }
  if (!confirmedTip && facts.otherModels.length && target) {
    target.evidence.push(`⚠️ قطعهٔ نصب‌شده مالِ ${facts.otherModels.join(' / ')} است: قطعهٔ مدل‌های هم‌خانواده ممکن است جا برود ولی سازگار نباشد — پارت‌نامبرش را با فهرستِ قطعاتِ (PL) منوالِ ${input.device.model} مقایسه کنید`);
  }

  findings.sort((a, b) => b.score - a.score);

  // کدهایی که منوال یک روالِ مشترک برایشان دارد (مثلاً 341-371 و 341-372: CRUMِ فیوزر و درام) یک یافته‌اند:
  // شواهدشان کنارِ هم و امتیاز کمی بالاتر از قوی‌ترینشان.
  for (let i = 0; i < findings.length; i++) {
    const a = findings[i];
    const key = a.guide?.series && a.guide.pages?.length ? `${a.guide.series}:${a.guide.pages[0]}` : null;
    if (!key || !a.code) continue;
    const ownCode = a.code;
    let merged = false;
    for (let j = i + 1; j < findings.length; j++) {
      const b = findings[j];
      if (!b.code || !b.guide?.pages?.length || `${b.guide.series}:${b.guide.pages[0]}` !== key) continue;
      // صفحه‌های دوستونهٔ منوال‌های B81xx دو روالِ جدا دارند (373-105 و 373-108 هر دو صفحهٔ ۲۶۸): فقط روالِ یکسان ادغام شود
      const rapHead = (x: string) => x.slice(0, Math.max(0, x.indexOf('\n')) || x.length);
      if (a.guide?.solutionEn && b.guide.solutionEn && rapHead(a.guide.solutionEn) !== rapHead(b.guide.solutionEn)) continue;
      if (!merged && a.kind !== 'symptom') a.evidence = a.evidence.map((e) => `${ownCode}: ${e}`);
      merged = true;
      a.evidence.push(...b.evidence.map((e) => `${b.code}: ${e}`));
      a.code = `${a.code} / ${b.code}`;
      a.score += Math.min(15, b.score * 0.15);
      findings.splice(j, 1); j--;
    }
  }
  if (jam && jamFirst) jam.score = Math.max(jam.score, ...findings.filter((f) => f !== jam).map((f) => f.score + 5));
  findings.sort((a, b) => b.score - a.score);

  const top = findings[0];
  const severity: FaultReport['severity'] = !top ? 'info' : top.score >= 70 ? 'critical' : top.score >= 35 ? 'warning' : 'info';
  const headline = (facts.fixed ? '✅ به گفتهٔ تکنسین رفع شد — ' : '') + (top
    ? `${top.code ? `${top.code} — ` : ''}${top.title}`
    : input.triggerNote
      ? `خطای فعالی روی دستگاه دیده نشد؛ شرحِ مشتری: «${input.triggerNote}»`
      : 'خطای فعالی روی دستگاه دیده نشد');

  const checklist: string[] = [];
  if (facts.fixed) checklist.push('تکنسین گفته رفع شده: پرونده را با «علتِ واقعی» ببندید تا دفعهٔ بعد در گزارش‌های همین مدل بیاید.');
  for (const t of tips) checklist.push(t.confirmed ? `📚 ${t.fix || t.answer}` : `❓ ${t.question} ${t.answer}`);
  // گیرِ کاغذ: سنسورهای همان ناحیه با کدِ dC330 (از روالِ منوال)، بعد ناحیه‌های کناری.
  if (jam && !confirmedTip && !facts.fixed && (zone.length || nearby.length || suspect)) {
    const H = paperHigh ? 'High' : '«کاغذ هست»';
    const L = paperHigh ? 'Low' : '«کاغذ نیست»';
    const ref = (c: RapComponent) => `${c.code} (${c.name}${c.ref ? `، ${c.ref}` : ''})`;
    if (suspect) {
      const c = suspect.c;
      checklist.push(`${c ? ref(c) : `dC330 ${suspect.r.code}`}: ${[
        'فلپ و چشمیِ سنسور را تمیز و آزاد کنید',
        c?.connectors.length ? `کانکتورهای ${c.connectors.join('؛ ')} را جدا و دوباره وصل کنید` : 'کانکتورش را جدا و دوباره وصل کنید',
        `اگر باز بی‌کاغذ ${H} ماند: ${c?.replace ? `${c.replace} را عوض کنید` : 'سنسور را عوض کنید'}`,
        'اگر با سنسورِ نو هم ماند: سیم‌کشی تا برد، بعد روالِ OF7 (IOT PWB Diagnostics)',
      ].join('؛ ')}.`);
    } else {
      if (!facts.noPaper) checklist.push(`گیرِ ${area ? `ناحیهٔ ${area}` : 'اعلام‌شده'}: همهٔ اهرم‌ها و پیچ‌های همان ناحیه را باز کنید/بچرخانید و با چراغ‌قوه دنبالِ تکه‌کاغذ بگردید. اگر کاغذی نبود، همین را در جوابِ پیامِ تلگرامِ این پرونده بنویسید.`);
      for (const c of zone.filter((z) => !cleared.has(z.code))) {
        const p = facts.replaced.find((x) => x.match.test(c.name));
        checklist.push(`dC330 ${ref(c)}: مسیرِ خالی ← باید ${L} باشد؛ با دست فعالش کنید ← باید عوض شود.${p ? ` این سنسور با ${p.fa} نو شده؛ اگر باز ${H} بود ایراد از ${c.connectors.length ? `کانکتورهای ${c.connectors.join('؛ ')}` : 'کانکتور'} و سیم‌کشی تا برد است.` : ''}`);
      }
      const nb = nearby.filter((c) => !cleared.has(c.code)).slice(0, 6);
      if (nb.length) checklist.push(`همین تست برای سنسورهای ناحیه‌های کناری: ${nb.map((c) => `${c.code} (${c.name})`).join('، ')} — هرکدام بی‌کاغذ ${H} بود، مقصر همان است.`);
    }
  }
  for (const f of findings.filter((x) => x.kind === 'fault').slice(0, 3)) {
    if (f.guide?.pages?.length) checklist.push(`${f.code}: روالِ RAPِ همین کد (تصویرِ صفحهٔ منوال در گزارش) را قدم‌به‌قدم دنبال کنید.`);
    else if (f.guide?.manualRef) checklist.push(`${f.code}: RAP صفحهٔ ${f.guide.manualRef} منوالِ سرویس را قدم‌به‌قدم دنبال کنید.`);
    else checklist.push(`${f.code}: این کد در کتابخانهٔ منوال‌ها نیست؛ RAP آن را در منوالِ ${input.device.model} پیدا کنید.`);
    const comps = (f.guide?.components || []).slice(0, 5);
    if (comps.length) checklist.push(`${f.code}: اجزایی که همین روال در dC330 تست می‌کند: ${comps.map((c) => `${c.code} (${c.name})`).join('، ')}.`);
    for (const p of f.pastFixes.slice(0, 1)) checklist.push(`${f.code}: دفعهٔ قبل علت «${p.rootCause}» بود؛ اول همین را بررسی کنید.`);
  }
  if (dc120.length && !(input.diag?.dc122 || []).length) checklist.push('در dC122 زمان و کپی‌کانتِ آخرین وقوعِ خطاها را با شرحِ مشتری تطبیق دهید.');
  if (findings.some((f) => f.kind === 'fault')) checklist.push('پیش از تعویضِ قطعه، ورودی/خروجیِ مرتبط را در dC330 تست کنید (فقط در محل، نه از راه دور).');
  checklist.push('پس از تعمیر: Call Closeout → Exit Only (بدونِ تیکِ Reset)، یک کپی/چاپِ آزمایشی، و ثبتِ «علتِ واقعی» در همین پرونده.');

  const imgCount = Object.values(input.diagImages).reduce((s, n) => s + n, 0);
  const sources: FaultReport['sources'] = [
    { label: 'هشدارهای SNMP', ok: true, note: `${input.activeAlerts.length} هشدارِ فعال` },
    { label: 'صفحه‌های وبِ دستگاه (EWS)', ok: !input.ewsMissing, note: input.ewsMissing ? 'خوانده نشد' : undefined },
    {
      label: 'دیاگِ از راه دور',
      ok: imgCount > 0,
      note: input.diagSkipped || input.diagError || (imgCount ? `${imgCount} تصویر${dc120.length ? `، ${dc120.length} کدِ خطا خوانده شد` : ''}${input.diag?.dc122?.length ? `، ${input.diag.dc122.length} ردیفِ تاریخچه` : ''}` : undefined),
    },
  ];

  return {
    generatedAt: now.toISOString(), headline, severity, findings: findings.slice(0, 12), parts, checklist, sources,
    observations: obs.map((o) => ({ at: o.at, by: o.by, text: o.text })),
    tips: tips.map((t) => ({ id: t.id, question: t.question, answer: t.answer, source: t.source, confirmed: t.confirmed })),
  };
}
