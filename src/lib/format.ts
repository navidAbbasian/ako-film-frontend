import type { Locale } from "./i18n";

/*
 * Locale-aware formatting. For fa we use Persian digits (۱۲۳) but keep the
 * Gregorian calendar, because release years of foreign titles are universally
 * quoted in Gregorian on Persian film sites ("Fight Club (۱۹۹۹)").
 * UTC is forced so server and client render identical strings (no hydration
 * mismatch from time zones).
 */
const intlLocale = (locale: Locale) =>
  locale === "fa" ? "fa-IR-u-ca-gregory" : "en-US";

export function formatNumber(n: number, locale: Locale, maxFrac = 0): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: maxFrac,
  }).format(n);
}

/** "2011-04-17" -> "۲۰۱۱" / "2011" */
export function formatYear(date: string | null, locale: Locale): string | null {
  if (!date || date.length < 4) return null;
  return new Intl.NumberFormat(intlLocale(locale), {
    useGrouping: false,
  }).format(Number(date.slice(0, 4)));
}

/** "2011-04-17" -> "۱۷ آوریل ۲۰۱۱" / "Apr 17, 2011" */
export function formatDate(date: string | null, locale: Locale): string | null {
  if (!date) return null;
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat(intlLocale(locale), {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(d);
}

/** 142 -> "2h 22m" / "۲ ساعت ۲۲ دقیقه" */
export function formatRuntime(
  minutes: number | null,
  locale: Locale,
  units: { hours: string; minutes: string },
): string | null {
  if (!minutes) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const sep = locale === "fa" ? " " : "";
  const parts: string[] = [];
  if (h) parts.push(`${formatNumber(h, locale)}${sep}${units.hours}`);
  if (m) parts.push(`${formatNumber(m, locale)}${sep}${units.minutes}`);
  return parts.join(" ");
}

/** TMDB 0–10 vote average -> 0–100 integer score. */
export function scorePercent(voteAverage: number): number {
  return Math.round(Math.max(0, Math.min(10, voteAverage)) * 10);
}

/** Replace ASCII digits with Persian ones for fa ("فصل 4" -> "فصل ۴"). */
export function localizeDigits(text: string, locale: Locale): string {
  if (locale !== "fa") return text;
  return text.replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
