import type { Locale } from "./i18n";

// DRAFT legal texts — have them reviewed by a lawyer before public launch.
// The contact address comes from NEXT_PUBLIC_CONTACT_EMAIL.
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "support@akofilm.example";
const UPDATED = { fa: "۲۵ آذر ۱۴۰۵", en: "December 16, 2026" };

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: { h: string; p: string[] }[];
}

export function terms(locale: Locale): LegalDoc {
  if (locale === "fa")
    return {
      title: "قوانین استفاده",
      updated: `آخرین به‌روزرسانی: ${UPDATED.fa}`,
      intro: "با ساخت حساب یا استفاده از آکو فیلم، این قوانین را می‌پذیرید. اگر با آن‌ها موافق نیستید، لطفاً از سرویس استفاده نکنید.",
      sections: [
        { h: "۱. سرویس", p: ["آکو فیلم امکان جستجو، مشاهده اطلاعات و تماشای فیلم و سریال در مرورگر را فراهم می‌کند. اطلاعات فیلم‌ها از TMDB دریافت می‌شود و مورد تأیید TMDB نیست.", "سرویس «همان‌طور که هست» ارائه می‌شود و ممکن است بخش‌هایی از آن بدون اطلاع قبلی تغییر کند، موقتاً در دسترس نباشد یا متوقف شود."] },
        { h: "۲. حساب کاربری", p: ["برای تماشا باید حساب بسازید. مسئولیت حفظ رمز عبور و همه فعالیت‌های حساب با شماست.", "هر شخص فقط یک حساب بسازد. ساخت حساب با ربات یا اطلاعات جعلی ممنوع است."] },
        { h: "۳. استفاده مجاز", p: ["تلاش برای نفوذ، اختلال در سرویس، دور زدن محدودیت‌ها یا کپچا، استخراج خودکار اطلاعات و استفاده تجاری بدون اجازه ممنوع است.", "در صورت تخلف، حساب ممکن است بدون اطلاع قبلی محدود یا حذف شود."] },
        { h: "۴. محتوا و حق نشر", p: ["مسئولیت استفاده از محتوا مطابق قوانین کشور محل زندگی با کاربر است.", `اگر صاحب حق نشر اثری هستید و فکر می‌کنید محتوایی ناقض حقوق شماست، مشخصات اثر و نشانی صفحه را به ${CONTACT_EMAIL} بفرستید تا در اسرع وقت بررسی و در صورت لزوم حذف شود.`] },
        { h: "۵. محدودیت مسئولیت", p: ["آکو فیلم در قبال خسارت‌های مستقیم یا غیرمستقیم ناشی از استفاده یا عدم امکان استفاده از سرویس، تا حدی که قانون اجازه می‌دهد، مسئولیتی ندارد."] },
        { h: "۶. تغییرات", p: ["این قوانین ممکن است به‌روزرسانی شوند. ادامه استفاده پس از انتشار نسخه جدید به معنای پذیرش آن است."] },
        { h: "۷. تماس", p: [`پرسش‌ها و درخواست‌ها: ${CONTACT_EMAIL}`] },
      ],
    };
  return {
    title: "Terms of Use",
    updated: `Last updated: ${UPDATED.en}`,
    intro: "By creating an account or using Ako Film you accept these terms. If you don't agree, please don't use the service.",
    sections: [
      { h: "1. The service", p: ["Ako Film lets you search, browse and watch movies and series in your browser. Metadata comes from TMDB; this product is not endorsed or certified by TMDB.", "The service is provided “as is” and may change, be unavailable or be discontinued without notice."] },
      { h: "2. Accounts", p: ["An account is required to watch. You are responsible for your password and all activity on your account.", "One account per person. Creating accounts with bots or false information is prohibited."] },
      { h: "3. Acceptable use", p: ["Do not attempt to break in, disrupt the service, bypass limits or the captcha, scrape it, or use it commercially without permission.", "Accounts that break these rules may be limited or removed without notice."] },
      { h: "4. Content and copyright", p: ["You are responsible for using content in line with the laws where you live.", `If you own the rights to a work and believe content infringes them, send the details and the page URL to ${CONTACT_EMAIL}; we will review it promptly and remove it where appropriate.`] },
      { h: "5. Liability", p: ["To the extent permitted by law, Ako Film is not liable for direct or indirect damages arising from use of, or inability to use, the service."] },
      { h: "6. Changes", p: ["We may update these terms. Continuing to use the service after an update means you accept it."] },
      { h: "7. Contact", p: [`Questions and requests: ${CONTACT_EMAIL}`] },
    ],
  };
}

export function privacy(locale: Locale): LegalDoc {
  if (locale === "fa")
    return {
      title: "حریم خصوصی",
      updated: `آخرین به‌روزرسانی: ${UPDATED.fa}`,
      intro: "این صفحه توضیح می‌دهد چه اطلاعاتی از شما نگه می‌داریم، چرا، و چه اختیاری روی آن دارید.",
      sections: [
        { h: "اطلاعاتی که نگه می‌داریم", p: ["حساب: ایمیل، نام نمایشی، آواتار و رمز عبور (فقط به‌صورت رمزنگاری‌شده؛ رمز اصلی شما را نمی‌بینیم).", "فعالیت: پیشرفت تماشا (برای «ادامه تماشا»)، لیست تماشا و پسندیده‌ها.", "فنی: نشانی IP برای امنیت و جلوگیری از سوءاستفاده (محدودیت تعداد درخواست) به‌صورت کوتاه‌مدت، و لاگ‌های فنی سرور برای رفع خطا."] },
        { h: "استفاده از اطلاعات", p: ["فقط برای ارائه سرویس، امنیت و رفع خطا. اطلاعات شما را نمی‌فروشیم و برای تبلیغات استفاده نمی‌کنیم. ابزار ردیابی یا تبلیغاتی شخص ثالث در سایت نداریم."] },
        { h: "ذخیره در مرورگر", p: ["توکن ورود و تنظیمات پلیر (مثل اندازه زیرنویس) در حافظه مرورگر شما (localStorage) ذخیره می‌شوند. کوکی تبلیغاتی نداریم."] },
        { h: "سرویس‌های دیگر", p: ["برای پیدا کردن زیرنویس و اطلاعات فیلم، سرور ما با سرویس‌هایی مثل TMDB، OpenSubtitles و SubDL ارتباط می‌گیرد؛ اطلاعات شخصی شما برای آن‌ها فرستاده نمی‌شود."] },
        { h: "نگهداری و حذف", p: [`اطلاعات حساب تا زمانی که حساب فعال است نگه‌داری می‌شود. برای حذف کامل حساب و اطلاعاتتان به ${CONTACT_EMAIL} پیام دهید. نسخه‌های پشتیبان پایگاه داده حداکثر شش ماه نگه‌داری می‌شوند.`] },
        { h: "تماس", p: [`${CONTACT_EMAIL}`] },
      ],
    };
  return {
    title: "Privacy",
    updated: `Last updated: ${UPDATED.en}`,
    intro: "What we keep about you, why, and what control you have over it.",
    sections: [
      { h: "What we keep", p: ["Account: email, display name, avatar and password (hashed only — we never see your actual password).", "Activity: watch progress (for “continue watching”), watchlist and likes.", "Technical: your IP address, briefly, for security and rate limiting, and server logs for fixing errors."] },
      { h: "How we use it", p: ["Only to run the service, keep it secure and fix problems. We don't sell your data or use it for advertising, and the site has no third-party trackers or ads."] },
      { h: "Stored in your browser", p: ["Your login token and player settings (e.g. subtitle size) are kept in your browser's localStorage. No advertising cookies."] },
      { h: "Other services", p: ["To find subtitles and metadata our server talks to services such as TMDB, OpenSubtitles and SubDL; your personal data is not sent to them."] },
      { h: "Retention and deletion", p: [`Account data is kept while your account is active. To delete your account and data, email ${CONTACT_EMAIL}. Database backups are kept for at most six months.`] },
      { h: "Contact", p: [CONTACT_EMAIL] },
    ],
  };
}
