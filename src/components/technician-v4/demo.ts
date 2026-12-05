// دادهٔ مشترکِ مسابقهٔ طراحیِ V4 (فقط خواندنی — تیم‌ها این فایل و demo-data.json را عوض نکنند).
// ورودیِ گزارش‌ها و تصاویرِ دیاگ واقعی‌اند؛ نامِ مشتری/سریال/تلفن ساختگی. ساخت: npx tsx scripts/_v4_demo_data.ts
// تیم‌های b و c دمو را همزمان می‌خواهند؛ اتاقِ فرمان (تیمِ a) مستقیم از demo-core می‌خواند و دمو را فقط در حالتِ دمو بار می‌کند.
import data from './demo-data.json';
import { fillDemo } from './demo-core';
export * from './demo-core';
fillDemo(data);
