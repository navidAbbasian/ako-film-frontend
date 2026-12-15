"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { locales, type Locale, type Dict } from "@/lib/i18n";
import { Logo } from "./Logo";
import { SearchBar, SearchIcon } from "./SearchBar";
import { MegaMenu, MobileNavSection } from "./NavMenu";
import { Avatar } from "./Avatar";
import type { MediaType } from "@/lib/api";

const LOCALE_LABEL: Record<Locale, string> = { fa: "فا", en: "EN" };

export function Header({ locale, dict }: { locale: Locale; dict: Dict }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  // Desktop: search strip under the header; mobile: full-screen overlay
  const [search, setSearch] = useState<null | "bar" | "overlay">(null);
  const searchOpen = search !== null;
  const [mega, setMega] = useState<MediaType | null>(null);
  const [expanded, setExpanded] = useState<MediaType | null>(null);
  const [userOpen, setUserOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Transparent over heroes at the top, frosted glass once scrolled
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Swap the leading /<locale> segment to switch language on the current page.
  function localeHref(target: Locale) {
    const rest = pathname.replace(/^\/(en|fa)(?=\/|$)/, "");
    return `/${target}${rest || ""}`;
  }

  const nav: { type: MediaType; href: string; label: string }[] = [
    { type: "movie", href: `/${locale}/movie`, label: dict.nav.movies },
    { type: "tv", href: `/${locale}/tv`, label: dict.nav.tv },
  ];

  // Esc closes the search overlay/strip
  useEffect(() => {
    if (!search) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setSearch(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [search]);

  function toggleSearch() {
    if (search) return setSearch(null);
    setSearch(window.matchMedia("(min-width: 768px)").matches ? "bar" : "overlay");
  }
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);
  const p = dict.profile;
  const userLinks = [
    { href: `/${locale}/profile`, label: p.title, icon: "M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm-8 9c0-3.3 3.6-6 8-6s8 2.7 8 6" },
    { href: `/${locale}/profile?tab=watchlist`, label: p.tabs.watchlist, icon: "M6 3h12v18l-6-4-6 4z" },
    { href: `/${locale}/profile?tab=likes`, label: p.tabs.likes, icon: "M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.4 1.1 4.9 2.9 1.5-1.8 2.9-2.9 4.9-2.9 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" },
    { href: `/${locale}/profile/settings`, label: p.settings, icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" },
  ];
  const closeAll = () => {
    setMenuOpen(false);
    setUserOpen(false);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 text-white transition-[background-color,backdrop-filter,box-shadow] duration-300 ${
          scrolled || searchOpen
            ? "bg-[#07070b]/75 shadow-lg shadow-black/30 backdrop-blur-xl"
            : "bg-gradient-to-b from-black/80 via-black/40 to-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-3 px-4 sm:gap-8 sm:px-8 lg:px-12">
          {/* Mobile: hamburger */}
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className="-ms-1 rounded-full p-2 hover:bg-white/10 md:hidden"
            aria-label={dict.nav.menu}
            aria-expanded={menuOpen}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <Logo locale={locale} dict={dict} />

          <nav className="hidden items-center gap-1 text-[15px] font-semibold md:flex">
            {nav.map((item) => (
              <MegaMenu
                key={item.type}
                type={item.type}
                label={item.label}
                locale={locale}
                dict={dict}
                active={isActive(item.href)}
                open={mega === item.type}
                onOpenChange={(o) => setMega(o ? item.type : (m) => (m === item.type ? null : m))}
              />
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-2 sm:gap-4">
            {/* Language switch (desktop) */}
            <div className="hidden items-center gap-1 md:flex">
              {locales.map((l) => (
                <Link
                  key={l}
                  href={localeHref(l)}
                  hrefLang={l}
                  className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
                    l === locale
                      ? "bg-white text-black"
                      : "text-white/70 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  {LOCALE_LABEL[l]}
                </Link>
              ))}
            </div>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserOpen((o) => !o)}
                  className="rounded-full ring-2 ring-white/15 transition hover:ring-white/40"
                  aria-label={dict.nav.account}
                  aria-haspopup="menu"
                  aria-expanded={userOpen}
                >
                  <Avatar avatar={user.avatar} name={user.displayName} size={36} />
                </button>
                {userOpen && (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 z-40 cursor-default"
                      aria-label={dict.common.close}
                      onClick={() => setUserOpen(false)}
                    />
                    <div
                      role="menu"
                      className="absolute end-0 top-full z-50 mt-3 w-64 overflow-hidden rounded-2xl bg-[#14141d]/[0.98] text-foreground shadow-2xl shadow-black/60 ring-1 ring-white/10 backdrop-blur-xl"
                    >
                      <Link
                        href={`/${locale}/profile`}
                        onClick={() => setUserOpen(false)}
                        className="flex items-center gap-3 border-b border-white/[0.07] px-4 py-4 hover:bg-white/[0.05]"
                      >
                        <Avatar avatar={user.avatar} name={user.displayName} size={44} />
                        <span className="min-w-0">
                          <span className="block truncate font-bold">{user.displayName}</span>
                          <span className="block truncate text-xs text-muted" dir="ltr">
                            {user.email}
                          </span>
                        </span>
                      </Link>
                      <div className="p-1.5">
                        {userLinks.map((l) => (
                          <Link
                            key={l.href}
                            href={l.href}
                            role="menuitem"
                            onClick={() => setUserOpen(false)}
                            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/80 hover:bg-white/[0.07] hover:text-white"
                          >
                            <MenuIcon d={l.icon} />
                            {l.label}
                          </Link>
                        ))}
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            logout();
                            setUserOpen(false);
                          }}
                          className="mt-1 flex w-full items-center gap-3 rounded-xl border-t border-white/[0.07] px-3 py-2.5 text-start text-sm text-rose-300 hover:bg-white/[0.07]"
                        >
                          <MenuIcon d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
                          {dict.nav.logout}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-2 text-sm font-semibold md:flex">
                <Link
                  href={`/${locale}/login`}
                  className="rounded-full px-4 py-2 text-white/80 hover:text-white"
                >
                  {dict.nav.login}
                </Link>
                <Link
                  href={`/${locale}/register`}
                  className="bg-brand-gradient rounded-full px-5 py-2 font-bold text-black shadow-lg shadow-accent/20 transition hover:brightness-110"
                >
                  {dict.nav.register}
                </Link>
              </div>
            )}

            {!user && (
              <Link
                href={`/${locale}/login`}
                className="rounded p-1.5 hover:bg-white/10 md:hidden"
                aria-label={dict.nav.login}
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
                  <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5Z" />
                </svg>
              </Link>
            )}

            <button
              type="button"
              onClick={toggleSearch}
              className="rounded-full p-2 text-white hover:bg-white/10"
              aria-label={dict.nav.openSearch}
              aria-expanded={searchOpen}
            >
              {searchOpen ? (
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              ) : (
                <SearchIcon className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>

        {/* Drop-down search strip (TMDB style) */}
        {search === "bar" && (
          <div className="border-t border-white/10">
            <div className="mx-auto max-w-3xl px-4 py-3">
              <SearchBar
                locale={locale}
                placeholder={dict.search.placeholder}
                autoFocus
                onSubmitted={() => setSearch(null)}
              />
            </div>
          </div>
        )}
      </header>

      {/* Mobile full-screen search with inline suggestions */}
      {search === "overlay" && (
        <div
          className="fixed inset-0 z-[60] overflow-y-auto bg-[#07070b]/97 px-4 pt-3 pb-8 backdrop-blur-xl"
          role="dialog"
          aria-modal="true"
          aria-label={dict.nav.search}
        >
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <SearchBar
                locale={locale}
                variant="overlay"
                placeholder={dict.search.placeholder}
                autoFocus
                onSubmitted={() => setSearch(null)}
              />
            </div>
            <button
              type="button"
              onClick={() => setSearch(null)}
              className="h-12 shrink-0 rounded-full px-3 text-sm font-semibold text-white/70 hover:text-white"
            >
              {dict.common.close}
            </button>
          </div>
        </div>
      )}

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label={dict.nav.menu}>
          <button
            type="button"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            aria-label={dict.nav.closeMenu}
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute inset-y-0 start-0 flex w-[82%] max-w-xs flex-col overflow-y-auto border-e border-white/10 bg-[#0c0c13]/95 px-6 py-5 text-white backdrop-blur-xl">
            <div className="mb-8 flex items-center justify-between">
              <Logo locale={locale} dict={dict} />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="rounded p-1 hover:bg-white/10"
                aria-label={dict.nav.closeMenu}
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
            <nav className="flex flex-col gap-5 text-xl font-bold">
              <Link href={`/${locale}`} onClick={closeAll}>
                {dict.nav.home}
              </Link>
              {nav.map((item) => (
                <MobileNavSection
                  key={item.type}
                  type={item.type}
                  label={item.label}
                  locale={locale}
                  dict={dict}
                  expanded={expanded === item.type}
                  onToggle={() => setExpanded((e) => (e === item.type ? null : item.type))}
                  onNavigate={closeAll}
                />
              ))}
              <Link href={`/${locale}/search`} onClick={closeAll}>
                {dict.nav.search}
              </Link>
            </nav>
            <div className="mt-8 flex flex-col gap-3 border-t border-white/15 pt-6 text-white/70">
              {user ? (
                <>
                  <Link
                    href={`/${locale}/profile`}
                    onClick={closeAll}
                    className="mb-1 flex items-center gap-3 text-white"
                  >
                    <Avatar avatar={user.avatar} name={user.displayName} size={44} />
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{user.displayName}</span>
                      <span className="block truncate text-xs text-white/50" dir="ltr">
                        {user.email}
                      </span>
                    </span>
                  </Link>
                  {userLinks.slice(1).map((l) => (
                    <Link key={l.href} href={l.href} onClick={closeAll} className="flex items-center gap-3">
                      <MenuIcon d={l.icon} />
                      {l.label}
                    </Link>
                  ))}
                  <button
                    type="button"
                    className="flex items-center gap-3 text-start text-rose-300"
                    onClick={() => {
                      logout();
                      closeAll();
                    }}
                  >
                    <MenuIcon d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />
                    {dict.nav.logout}
                  </button>
                </>
              ) : (
                <>
                  <Link href={`/${locale}/login`} onClick={closeAll}>
                    {dict.nav.login}
                  </Link>
                  <Link href={`/${locale}/register`} onClick={closeAll}>
                    {dict.nav.register}
                  </Link>
                </>
              )}
            </div>
            <div className="mt-auto pt-8">
              <p className="mb-2 text-xs text-white/50">{dict.nav.language}</p>
              <div className="flex gap-2">
                {locales.map((l) => (
                  <Link
                    key={l}
                    href={localeHref(l)}
                    hrefLang={l}
                    onClick={closeAll}
                    className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                      l === locale ? "bg-white text-black" : "bg-white/10"
                    }`}
                  >
                    {LOCALE_LABEL[l]}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MenuIcon({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0 opacity-70"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}
