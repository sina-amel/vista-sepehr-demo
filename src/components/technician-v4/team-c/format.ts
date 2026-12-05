// قالب‌بندیِ عدد، ساعت و تاریخ (به وقتِ تهران) + «ساعتِ نمایشی».
// ساعتِ نمایشی: زمانِ دادهٔ نمایشی (demo.generatedAt) + زمانی که از بازکردنِ صفحه گذشته؛ تا «۱۸ دقیقه پیش» و
// «Agent سه دقیقه است در دیاگ است» هر روزی که صفحه باز شود درست بماند. در نسخهٔ واقعی now() همان Date.now() است.
import { demo } from '@/components/technician-v4/demo';

const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export const faDigits = (v: string | number): string => String(v).replace(/[0-9]/g, (d) => FA[Number(d)]);
export const faNum = (n: number): string => n.toLocaleString('fa-IR');
export const toLatinDigits = (s: string): string =>
  s.replace(/[۰-۹]/g, (d) => String(FA.indexOf(d))).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));

const TZ = 'Asia/Tehran';
const timeFmt = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
const dayFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', timeZone: TZ });
const fullFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ });
const keyFmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: TZ });

const ms = (v: string | number) => (typeof v === 'number' ? v : Date.parse(v));

/** «۱۶:۰۹» به وقتِ تهران */
export const faTime = (v: string | number): string => timeFmt.format(new Date(ms(v)));
/** «۲۱ مهر» */
export const faDay = (v: string | number): string => dayFmt.format(new Date(ms(v)));
export const dayKey = (v: string | number): string => keyFmt.format(new Date(ms(v)));

/** «امروز» / «دیروز» / «یکشنبه ۲۰ مهر» */
export function dayLabel(v: string | number, nowMs: number): string {
  const k = dayKey(v);
  if (k === dayKey(nowMs)) return 'امروز';
  if (k === dayKey(nowMs - 86_400_000)) return 'دیروز';
  return fullFmt.format(new Date(ms(v)));
}

/** «۱۶:۰۹» برای امروز، «دیروز ۱۳:۵۷» یا «۲۰ مهر ۱۳:۵۷» */
export function faWhen(v: string | number, nowMs: number): string {
  const d = dayLabel(v, nowMs);
  return d === 'امروز' ? faTime(v) : `${d === 'دیروز' ? 'دیروز' : faDay(v)} ${faTime(v)}`;
}

/** فاصلهٔ کوتاه برای فهرست: «الان»، «۱۸ دقیقه»، «۲ ساعت»، «دیروز»، «۳ روز» */
export function agoShort(v: string | number, nowMs: number): string {
  const s = Math.max(0, (nowMs - ms(v)) / 1000);
  if (s < 60) return 'الان';
  if (s < 3600) return `${faNum(Math.floor(s / 60))} دقیقه`;
  if (s < 86_400) return `${faNum(Math.floor(s / 3600))} ساعت`;
  if (s < 2 * 86_400) return 'دیروز';
  return `${faNum(Math.floor(s / 86_400))} روز`;
}
export function ago(v: string | number, nowMs: number): string {
  const a = agoShort(v, nowMs);
  return a === 'الان' ? 'همین الان' : a === 'دیروز' ? 'دیروز' : `${a} پیش`;
}

// ---------- ساعتِ نمایشی ----------
export const DEMO_EPOCH = Date.parse(demo.generatedAt);
let openedAt: number | null = null;
export function now(): number {
  if (openedAt === null) openedAt = Date.now();
  return DEMO_EPOCH + (Date.now() - openedAt);
}
export const nowIso = (): string => new Date(now()).toISOString();

/** شمارهٔ تلفن برای پیوندِ tel: */
export const telHref = (phone: string): string => `tel:${toLatinDigits(phone).replace(/[^\d+]/g, '')}`;
