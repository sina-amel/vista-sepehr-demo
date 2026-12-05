// Persian labels for the fixed Xerox diagnostic counter/part names, plus a helper that turns a stored
// device_diag_readings.data blob into ordered, Persian, display-ready rows for the customer panel.
// The English keys match the OCR catalog in diag-ocr-data.ts exactly (auto readings); freeform names
// from the old manual form fall back to whatever text was entered.

export const FA_DC104: Record<string, string> = {
  'Images During Service': 'تصاویر در سرویسِ جاری',
  'Images Between Service': 'تصاویر بینِ دو سرویس',
  'Total Sheets (side 1)': 'کلِ برگ‌ها (یک‌رو)',
  'Total Sheets (side 1 and 2)': 'کلِ برگ‌ها (یک‌رو و دورو)',
  'Total Feeds Tray 1': 'کلِ برگ‌گیریِ سینیِ ۱',
  'Total Feeds Tray 2': 'کلِ برگ‌گیریِ سینیِ ۲',
  'Total Feeds Tray 3': 'کلِ برگ‌گیریِ سینیِ ۳',
  'Total Feeds Tray 4': 'کلِ برگ‌گیریِ سینیِ ۴',
  'Total Feeds Tray 5': 'کلِ برگ‌گیریِ سینیِ ۵',
};

export const FA_DC135: Record<string, string> = {
  'Tray 1 Feed Roll': 'غلتکِ کاغذکشِ سینیِ ۱',
  'Tray 2 Feed Roll': 'غلتکِ کاغذکشِ سینیِ ۲',
  'Tray 3 Feed Roll': 'غلتکِ کاغذکشِ سینیِ ۳',
  'Tray 4 Feed Roll': 'غلتکِ کاغذکشِ سینیِ ۴',
  'Tray 5 Feed Roll': 'غلتکِ کاغذکشِ سینیِ ۵',
  'Document Feeder Feed Roller': 'غلتکِ کاغذکشِ سندخوان',
  'Pressure Blade': 'تیغهٔ فشار',
  'Drive Pulley': 'پولیِ محرک',
  'Transport Drive Belt Kit': 'کیتِ تسمهٔ انتقال',
  'Transport Roll': 'غلتکِ انتقال',
};

// Persian names for known Xerox chain-link fault codes (dc120). Only codes we are sure of; unknown codes
// show as the raw code (customer still sees which fault and how many times). Extend as we learn more.
export const FA_FAULT: Record<string, string> = {
  '303-450-00': 'ری‌ست شدن سیستم چاپ (IOT)',
  '303-777-00': 'قطع برق تشخیص داده شد',
};
export const faultNameFa = (code: string): string => FA_FAULT[code] || '';

// canonical display order for the usage counters (dc104 is stored as an unordered map)
const DC104_ORDER = Object.keys(FA_DC104);

export type DiagCounter = { label: string; en: string; value: number | null };
export type DiagPart = { label: string; en: string; pagesRemaining: number | null };
export type DiagFaultView = { code: string; name: string; count: number };
export type DiagReadingView = { counters: DiagCounter[]; parts: DiagPart[]; faults: DiagFaultView[] };

type StoredData = {
  dc104?: Record<string, number | null>;
  dc135?: { name?: string; pagesRemaining?: number | null }[];
  dc120?: { code?: string; description?: string; count?: number | null }[];
};

const faLabel = (map: Record<string, string>, en: string) => map[en] || en;

// Build ordered, Persian display rows from a stored reading. Counters follow the canonical order (extras
// appended); parts are sorted by pages-remaining ascending so the closest-to-replacement float to the top.
export function shapeDiagReading(data: StoredData | null | undefined): DiagReadingView {
  const dc104 = (data?.dc104 && typeof data.dc104 === 'object') ? data.dc104 : {};
  const seen = new Set<string>();
  const counters: DiagCounter[] = [];
  for (const en of DC104_ORDER) {
    if (en in dc104) { counters.push({ label: faLabel(FA_DC104, en), en, value: dc104[en] ?? null }); seen.add(en); }
  }
  for (const en of Object.keys(dc104)) {
    if (!seen.has(en)) counters.push({ label: faLabel(FA_DC104, en), en, value: dc104[en] ?? null });
  }
  const parts: DiagPart[] = (Array.isArray(data?.dc135) ? data!.dc135 : [])
    .filter((r) => r && (r.name || r.pagesRemaining != null))
    .map((r) => ({ label: faLabel(FA_DC135, String(r.name || '')), en: String(r.name || ''), pagesRemaining: r.pagesRemaining ?? null }))
    .sort((a, b) => {
      if (a.pagesRemaining == null) return 1;
      if (b.pagesRemaining == null) return -1;
      return a.pagesRemaining - b.pagesRemaining;
    });
  const faults: DiagFaultView[] = (Array.isArray(data?.dc120) ? data!.dc120 : [])
    .filter((f) => f && f.code)
    .map((f) => ({ code: String(f.code), name: (f.description && String(f.description)) || faultNameFa(String(f.code)), count: Number(f.count ?? 0) || 0 }))
    .sort((a, b) => b.count - a.count);
  return { counters, parts, faults };
}
