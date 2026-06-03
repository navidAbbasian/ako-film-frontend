"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { locales, type Locale, type Dict } from "@/lib/i18n";

export function Header({ locale, dict }: { locale: Locale; dict: Dict }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  // Swap the leading /<locale> segment to switch language on the current page.
  function localeHref(target: Locale) {
    const rest = pathname.replace(/^\/(en|fa)/, "");
    return `/${target}${rest || ""}`;
  }

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
        <Link href={`/${locale}`} className="flex items-center gap-2">
          <span className="text-xl font-extrabold tracking-tight text-accent">
            ●
          </span>
          <span className="text-lg font-bold">{dict.appName}</span>
        </Link>

        <nav className="ms-2 hidden gap-4 text-sm text-muted sm:flex">
          <Link href={`/${locale}`} className="hover:text-foreground">
            {dict.nav.home}
          </Link>
          <Link href={`/${locale}/search`} className="hover:text-foreground">
            {dict.nav.search}
          </Link>
        </nav>

        <div className="ms-auto flex items-center gap-3 text-sm">
          {/* Language switcher */}
          <div className="flex items-center gap-1 rounded-full border border-border p-0.5">
            {locales.map((l) => (
              <Link
                key={l}
                href={localeHref(l)}
                className={`rounded-full px-2 py-0.5 text-xs uppercase ${
                  l === locale
                    ? "bg-accent text-white"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {l}
              </Link>
            ))}
          </div>

          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-muted">
                {dict.auth.welcome},{" "}
                <span className="text-foreground">{user.displayName}</span>
              </span>
              <button
                onClick={logout}
                className="rounded-full border border-border px-3 py-1 hover:border-accent"
              >
                {dict.nav.logout}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href={`/${locale}/login`}
                className="rounded-full px-3 py-1 text-muted hover:text-foreground"
              >
                {dict.nav.login}
              </Link>
              <Link
                href={`/${locale}/register`}
                className="rounded-full bg-accent px-3 py-1 font-medium text-white hover:bg-accent-soft"
              >
                {dict.nav.register}
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
