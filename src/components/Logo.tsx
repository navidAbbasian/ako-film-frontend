import Link from "next/link";
import type { Locale, Dict } from "@/lib/i18n";

/** Gradient play-mark + wordmark. */
export function Logo({
  locale,
  dict,
  className = "",
}: {
  locale: Locale;
  dict: Dict;
  className?: string;
}) {
  return (
    <Link
      href={`/${locale}`}
      className={`group flex shrink-0 items-center gap-2.5 ${className}`}
      aria-label={dict.appName}
    >
      <span className="bg-brand-gradient flex h-8 w-8 items-center justify-center rounded-[10px] shadow-lg shadow-accent/30 transition-transform group-hover:scale-105">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-black" fill="currentColor" aria-hidden>
          <path d="M8 5.5v13l11-6.5z" />
        </svg>
      </span>
      <span className="text-lg font-black tracking-tight text-white sm:text-xl">
        {dict.appName}
      </span>
    </Link>
  );
}
