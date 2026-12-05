export type LocalizedAlert = {
  messageFa: string;
  technicalMessage: string;
};

export function localizeXeroxAlert(code: string | null, message: string): LocalizedAlert {
  const text = String(message || '').trim();
  const normalized = text.toLowerCase();

  const trayMatch = normalized.match(/tray\s+(\d+)\s*(?:\(bypass\))?\s+is empty/);
  if (trayMatch) {
    const tray = trayMatch[1];
    const label = tray === '5' || normalized.includes('(bypass)') ? 'سینی دستی (سینی ۵)' : `سینی ${tray}`;
    return {
      messageFa: `${label} خالی است. در صورت نیاز کاغذ مناسب اضافه کنید؛ اگر کاغذ موردنیاز در سینی دیگری موجود باشد، چاپ و کپی همچنان قابل انجام است.`,
      technicalMessage: text,
    };
  }

  if (/remote services|datacenter/.test(normalized) && /unable to contact|cannot contact|not connected/.test(normalized)) {
    return {
      messageFa: 'دستگاه نمی‌تواند با مرکز خدمات از راه دور زیراکس ارتباط برقرار کند. عملکرد چاپ و کپی مختل نیست؛ تنظیمات شبکه و Remote Services باید بررسی شود.',
      technicalMessage: text,
    };
  }

  if (/paper jam|paper is jammed|jammed paper/.test(normalized)) {
    return { messageFa: 'کاغذ داخل دستگاه گیر کرده است. مسیر اعلام‌شده روی نمایشگر دستگاه را بررسی و کاغذ را با احتیاط خارج کنید.', technicalMessage: text };
  }
  if (/door|cover/.test(normalized) && /open|not closed/.test(normalized)) {
    return { messageFa: 'یکی از درپوش‌های دستگاه باز است. درپوش اعلام‌شده روی نمایشگر را کاملاً ببندید.', technicalMessage: text };
  }
  if (/toner/.test(normalized) && /empty|replace|low/.test(normalized)) {
    return { messageFa: /empty|replace/.test(normalized) ? 'تونر دستگاه تمام شده یا نیاز به تعویض دارد.' : 'مقدار تونر دستگاه کم است؛ برای تهیه تونر جدید اقدام کنید.', technicalMessage: text };
  }
  if (/drum/.test(normalized) && /replace|end of life|low/.test(normalized)) {
    return { messageFa: 'عمر درام رو به پایان است یا نیاز به تعویض دارد. با واحد پشتیبانی تماس بگیرید.', technicalMessage: text };
  }
  if (/document feeder/.test(normalized) && /raised|open/.test(normalized)) {
    return {
      messageFa: 'در تغذیه‌کننده‌ی اسناد (ADF) باز/بالا مانده است. آن را پایین بیاورید و کاملاً ببندید؛ تا آن زمان همه‌ی خدمات دستگاه در دسترس است.',
      technicalMessage: text,
    };
  }
  if (/network time protocol|\bntp\b/.test(normalized)) {
    return {
      messageFa: 'خطای ارتباط با سرور زمان شبکه (NTP)؛ ممکن است ساعت دستگاه نادرست باشد. این خطا روی چاپ و کپی تأثیری ندارد؛ تنظیمات NTP را می‌توان بعداً بررسی کرد.',
      technicalMessage: text,
    };
  }

  // اگر هیچ الگوی فارسیِ شناخته‌شده‌ای مطابقت نداشت، به‌جای یک جمله‌ی کلی و بی‌فایده («هشدار با کد X
  // ثبت شد»)، خودِ متن اصلی انگلیسی دستگاه را نشان می‌دهیم — چون معمولاً به‌تنهایی قابل‌فهم و مفید است.
  return {
    messageFa: text || (code ? `هشدار دستگاه با کد ${code} ثبت شده است.` : 'هشداری از دستگاه دریافت شده است.'),
    technicalMessage: text,
  };
}
