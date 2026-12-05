// هستهٔ دادهٔ V4 بدونِ دادهٔ دمو (اتاقِ فرمان روی سایتِ اصلی از این استفاده می‌کند). demo.ts = همین + دادهٔ دمو.
// ورودیِ گزارش‌ها و تصاویرِ دیاگ واقعی‌اند؛ نامِ مشتری/سریال/تلفن ساختگی. ساخت: npx tsx scripts/_v4_demo_data.ts
import { buildFaultReport, type FaultReport, type ReportInput } from '@/lib/fault-report';
import type { Observation } from '@/lib/fault-observations';
export { FIELD_TIPS, type FieldTip } from '@/lib/field-knowledge';
export type { FaultReport, Finding, RapComponent } from '@/lib/fault-report';
export type { Observation } from '@/lib/fault-observations';

/** وضعیتِ پرونده: منتظرِ اجازه → در حالِ جمع‌آوری (Agent در دیاگ) → گزارش آماده → بسته */
export type CaseStatus = 'awaiting_consent' | 'declined' | 'collecting' | 'ready' | 'closed';
export type DemoCase = {
  id: string;
  status: CaseStatus;
  /** چه کسی پرونده را باز کرد: هشدارِ خودکارِ دستگاه، مشتری از پنلش، یا تکنسین */
  trigger: 'alert' | 'customer' | 'technician';
  triggerNote?: string | null;
  createdAt: string; updatedAt: string; closedAt?: string;
  consentBy: string | null;
  org: { name: string; contact: string; phone: string; city: string };
  device: { model: string; serial: string; ip: string; location: string; impressions: number; agentVersion: string };
  /** مسیرِ تصاویرِ واقعیِ صفحه‌های دیاگ: fault = پیامِ خطای روی صفحه، dc120 شمارندهٔ خطاها، dc122 تاریخچه، dc135 عمرِ قطعات */
  images: Partial<Record<'fault' | 'general' | 'dc120' | 'dc122' | 'dc135' | 'dc104', string[]>>;
  /** ورودیِ واقعیِ موتورِ گزارش؛ برای پروندهٔ بسته null است */
  input: ReportInput | null;
  /** گزارشِ آماده (بدونِ مشاهده) — با liveReport() و مشاهده‌های تکنسین دوباره ساخته می‌شود */
  report: FaultReport;
  observations?: Observation[];
  /** جمله‌هایی که تکنسینِ واقعی در این پرونده نوشت/می‌نویسد — برای دکمه‌های «امتحان کنید» */
  demoObservations: string[];
  resolution?: { codes: string[]; rootCause: string; partsReplaced: string[]; notes: string; by: string };
};
export type RapEntry = { series: string; code: string; titleEn: string; titleFa: string | null; page: number; pages: number[]; imageSeries: string };
export type StatusCode = { series: string; code: string; message: string; reason: string; raps: string[] };
export type DemoData = {
  generatedAt: string; note: string;
  technician: { name: string; role: 'technician' | 'admin' };
  cases: DemoCase[];
  rapLibrary: RapEntry[];
  statusCodes: StatusCode[];
};

// خالی شروع می‌شود؛ فقط دمو (loadDemoData) پرش می‌کند تا فایلِ ۶۰۰ کیلوبایتیِ دمو روی سایتِ اصلی دانلود نشود
export const demo: DemoData = { generatedAt: '', note: '', technician: { name: '', role: 'technician' }, cases: [], rapLibrary: [], statusCodes: [] };
// Base path when the demo is hosted under a sub-path (e.g. GitHub Pages: /vista-sepehr-demo).
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
const withBase = (src: string) => (BASE_PATH && src.startsWith('/') && !src.startsWith(BASE_PATH + '/') ? BASE_PATH + src : src);
export const fillDemo = (data: unknown) => {
  Object.assign(demo, data as DemoData);
  for (const c of demo.cases) {
    const imgs = (c as { images?: Record<string, string[]> }).images;
    if (imgs) for (const k of Object.keys(imgs)) imgs[k] = (imgs[k] || []).map(withBase);
  }
};
export const loadDemoData = () => import('./demo-data.json').then((m) => fillDemo(m.default));

/** گزارشِ زنده با همان موتورِ سایتِ اصلی: ورودیِ پرونده + مشاهده‌های تکنسین («کاغذی نمی‌بینم»، «083-160 همیشه High است»، …). */
export function liveReport(c: DemoCase, observations: Observation[]): FaultReport {
  if (!c.input) return c.report;
  return buildFaultReport({ ...c.input, observations });
}

/** یک مشاهدهٔ تازه (همان شکلی که تلگرام/پنل ثبت می‌کند) */
export const newObservation = (text: string, by = 'سینا (پنل)'): Observation => ({ at: new Date().toISOString(), by, channel: 'panel', text });

/** تصویرِ صفحهٔ منوال: /manual-pages/<series>/<page>.jpg (series = guide.series یا RapEntry.imageSeries) */
// Public demo: service-manual pages are copyrighted by Xerox, so a generated placeholder is shown instead.
// (Production: `/manual-pages/<series>/<page>.jpg`.) A data URI works on any host, including static hosting.
export const manualPage = (series: string, page: number) => {
  const s = String(series).replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
  const n = Number(page) || 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="850" height="1100" viewBox="0 0 850 1100"><rect width="850" height="1100" fill="#f6f4ee"/><rect x="40" y="40" width="770" height="1020" fill="none" stroke="#c9c4b5" stroke-width="2" stroke-dasharray="10 8"/><text x="425" y="470" font-family="sans-serif" font-size="38" font-weight="700" fill="#555" text-anchor="middle">Service manual ${s}</text><text x="425" y="530" font-family="sans-serif" font-size="30" fill="#555" text-anchor="middle">Page ${n}</text><text x="425" y="610" font-family="sans-serif" font-size="20" fill="#888" text-anchor="middle">Not included in the public demo (Xerox copyright).</text><text x="425" y="642" font-family="sans-serif" font-size="20" fill="#888" text-anchor="middle">The production system shows the real page here.</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

export const STATUS_FA: Record<CaseStatus, string> = {
  awaiting_consent: 'منتظرِ اجازه', declined: 'مشتری اجازه نداد', collecting: 'در حالِ عیب‌یابی', ready: 'گزارش آماده', closed: 'بسته',
};
export const TRIGGER_FA: Record<DemoCase['trigger'], string> = { alert: 'هشدارِ خودکارِ دستگاه', customer: 'اعلامِ مشتری', technician: 'تکنسین' };
