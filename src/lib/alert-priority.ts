// اولویتِ پیام‌های دستگاه (تصمیمِ کاربر، ۱۴۰۵/۰۷/۲۳): مهم فقط چیزی است که کپی یا پرینت را می‌خواباند.
//   stop      — دستگاه کپی/پرینت نمی‌گیرد یا الان می‌خوابد: گیرِ کاغذ، درِ باز، خطای سرویس/فیوزر/لیزر، تونر/درامِ تمام‌شده،
//               «Copying and Printing not available» … → اول از همه، اعلانِ فوری، پروندهٔ خرابی.
//   attention — باید رسیدگی شود ولی کار نخوابیده: سفارشِ تونر/درام، قطعهٔ رو به پایان، هشدارِ سرویسیِ غیرِبحرانی.
//   info      — مهم نیست: فکس نصب نیست، اتصال به Xerox (SMart eSolutions/Remote Services/datacenter)، شبکه/IPv4/پراکسی/NTP،
//               ایمیل/اسکن تنظیم نشده، سینیِ خالی، حالتِ دیاگ/Sleep … → فقط در فهرستِ کامل، بدونِ اعلان و بدونِ پرونده.
// بدونِ وابستگی؛ هم سرور (sync، اعلان‌ها) و هم پنل‌ها از همین استفاده می‌کنند.
export type AlertPriority = 'stop' | 'attention' | 'info';
export type PriorityInput = { code?: string | null; message?: string | null; category?: string | null; severity?: string | null };

const INFO = new RegExp([
  'fax', 'smart\\s*esolutions', 'remote services', 'communication server', 'datacenter', 'data center', 'xerox ?center',
  'proxy', 'network time protocol', '\\bntp\\b', '\\bdns\\b', 'dhcp', 'ipv4', 'ipv6', 'connectivity', 'network (connection|error|is down|cable)',
  'ethernet', 'wi-?fi', 'wireless', '802\\.1x', 'certificate', 'smtp', 'e-?mail (server|settings|is not)', 'scan to', 'usb',
  'running diagnostics', 'diagnostic mode', 'intrusive diagnostic', 'energy saver', 'power saver', 'sleep mode', 'low power',
  'date and time', 'clock', 'software (upgrade|update)', 'accounting', 'authentication', 'login', 'audit log', 'airprint', 'mopria',
  'ready to (scan|print|copy)', 'ready/standby', 'the device is offline', 'device is offline', 'offline while in diagnostics', 'offline and will not accept', 'print queue',
  'image overwrite', 'offsetting is not available', 'offset(ting)? (is )?unavailable', 'paper size or type mismatch', 'paper removed from or added to', 'queued job needs resources', 'held for resources', 'gas gauge',
].join('|'), 'i');

// پیام می‌گوید کار ادامه دارد («services are available / unaffected / can continue») → کم‌اهمیت (مگر گیرِ کاغذ)
const STILL_WORKS = /services (are |is )?(available|unaffected)|(can|will) continue|device services are unaffected/i;
// حالت‌های گذرا: «No user intervention is required … please wait» (گرم‌شدن، خنک‌شدن، تنظیمِ زیراکسی، پشتیبان‌گیری)
const TRANSIENT = /no (immediate )?user intervention is (required|needed)/i;
const TRANSIENT_WHAT = /please wait|in progress|warming up|cooling|initiali[sz]|adjustments|restart shortly|temporarily/i;
const DEGRADED = /document feeder (error|fault)|document feeder top cover is open|finisher main tray error|staple[^.]*(empty|low)|service is required if the problem persists|power off\/on the machine|degraded/i;
const HARD_STOP = /(print|copy)( and (print|copy))? services? (are |is )?(disabled|not available|unavailable)|print service is not available|all machine services are disabled|copy and scan services are disabled/i;
// سینیِ خالی / کاغذ کم: کاربر خودش پر می‌کند، مگر هیچ سینی‌ای کاغذ نداشته باشد
const TRAY_EMPTY = /tray\s*\d*\s*(is\s*)?(empty|low|nearly empty)|add (paper|media)|load (paper|media)|paper (is )?low/i;
const ALL_TRAYS = /all (paper )?trays|no paper|out of paper|no media/i;

const STOP = new RegExp([
  'jam', 'door .*(open|is open)', 'cover .*(open|is open)', 'open.*(door|cover)', 'close (the )?(door|cover)',
  '(copying|printing|copy|print)( and (copying|printing|copy|print))? (is |are )?(not available|disabled|unavailable|stopped)',
  'not available', 'services? (are |is )?disabled', 'cannot (print|copy)', 'unable to (print|copy)', 'stopped',
  'call for (service|assistance)', 'service (is )?required', 'contact (customer|xerox) (support|service)', 'power off', 'switch off', 'reboot', 'restart the device',
  'fuser', 'laser', '\\bros\\b', 'raster output', 'scanner fault', 'imaging unit fault', 'iot', 'motor', 'fan (fault|failure)', 'hard (disk|drive)',
  'system (fault|failure)', 'interlock', 'failure', 'malfunction',
  '(toner|drum|imaging unit|xerographic module|fuser|waste|staple)[^.]*(empty|full|replace now|must be replaced|reached end of life|exhausted|missing|not (installed|inserted|seated|detected|in position|compatible)|not position)',
  'replace (the )?(toner|drum|imaging unit|fuser|waste)',
].join('|'), 'i');

const CONSUMABLE_ORDER = /(toner|drum|cartridge|xerographic module|fuser|waste|staple|transfer|belt|roll)[^.]*(near(ing)? end of life|nearly (empty|full)|reorder|supply is low|is low)|reorder|order (a )?(new|replacement)/i;
const ATTENTION_CONSUMABLE =/reorder|order (a )?(new|replacement)|near(ing)? end of life|nearly (empty|full)|low|toner|drum|waste|belt|roll|transfer|cartridge|supply|supplies/i;

export function alertPriority(a: PriorityInput): AlertPriority {
  const text = `${a.code || ''} ${a.message || ''}`;
  const severity = String(a.severity || '').toLowerCase();
  const category = String(a.category || '').toLowerCase();
  if (INFO.test(text)) return 'info';
  if (TRANSIENT.test(text) && TRANSIENT_WHAT.test(text)) return 'info';
  // کاغذِ مخصوصِ یک کار / ترتیبِ خروجی: کارِ کاربر است، نه خرابی
  if (/paper required for the current job|is not available\. user intervention is required to power off\/on/i.test(text)) return 'attention';
  // خودِ دستگاه می‌گوید پرینت/کپی خوابیده → مهم‌ترین، صرف‌نظر از بقیهٔ متن («… other machine services are available»)
  if (HARD_STOP.test(text)) return 'stop';
  if (TRAY_EMPTY.test(text) && !ALL_TRAYS.test(text) && !/jam/i.test(text)) return 'info';
  // سفارشِ مصرفی (تونر/درام/فیوزر/منگنه رو به پایان) مهم است حتی اگر «کار ادامه دارد» — «مدرسهٔ فلان تونر می‌خواهد»
  if (CONSUMABLE_ORDER.test(text) && !/is empty|exhausted|replace now|must be replaced now|reached end of life/i.test(text)) return 'attention';
  // نیمه‌خراب: کار ادامه دارد ولی قطعه‌ای ایراد دارد یا تمام شده (DADF، فینیشر، منگنه، «service is required if the problem persists»)
  if (DEGRADED.test(text)) return 'attention';
  if (STILL_WORKS.test(text) && !/jam|misfeed/i.test(text)) return 'info';
  if (STOP.test(text)) {
    // «… near end of life / order now» هم کلمهٔ drum/toner دارد؛ فقط وقتی واقعاً تمام شده stop است
    if (/near(ing)? end of life|nearly (empty|full)|order (a )?(new|replacement)|reorder|do not replace until|supply is low/i.test(text) && !/is empty|exhausted|replace now|must be replaced now/i.test(text)) return 'attention';
    return 'stop';
  }
  if (ALL_TRAYS.test(text)) return 'stop';
  if (category === 'consumable' || ATTENTION_CONSUMABLE.test(text)) return 'attention';
  if (category === 'user_action' || category === 'network') return 'info';
  if (severity === 'critical') return 'stop';
  if (category === 'service' || severity === 'warning') return 'attention';
  return 'info';
}

export const PRIORITY_RANK: Record<AlertPriority, number> = { stop: 0, attention: 1, info: 2 };
export const PRIORITY_FA: Record<AlertPriority, string> = { stop: 'دستگاه را متوقف کرده', attention: 'رسیدگی لازم', info: 'کم‌اهمیت' };
export const sortByPriority = <T extends PriorityInput>(list: T[]): T[] =>
  list.map((a, i) => ({ a, i, r: PRIORITY_RANK[alertPriority(a)] })).sort((x, y) => x.r - y.r || x.i - y.i).map((x) => x.a);
