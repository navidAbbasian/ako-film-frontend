import Link from "next/link";
import type { Locale, Dict } from "@/lib/i18n";
import { formatYear } from "@/lib/format";
import { FooterAccountLinks } from "./FooterAccountLinks";

export function Footer({ locale, dict }: { locale: Locale; dict: Dict }) {
  const year = formatYear(String(new Date().getUTCFullYear()), locale);
  const columns = [
    {
      title: dict.footer.browse,
      links: [
        { href: `/${locale}`, label: dict.nav.home },
        { href: `/${locale}/movie`, label: dict.nav.movies },
        { href: `/${locale}/tv`, label: dict.nav.tv },
        { href: `/${locale}/search`, label: dict.nav.search },
      ],
    },
    {
      title: dict.footer.account,
      account: true,
      userLinks: [
        { href: `/${locale}/profile`, label: dict.profile.title },
        { href: `/${locale}/profile?tab=watchlist`, label: dict.profile.tabs.watchlist },
        { href: `/${locale}/profile/settings`, label: dict.profile.settings },
      ],
      links: [
        { href: `/${locale}/login`, label: dict.nav.login },
        { href: `/${locale}/register`, label: dict.nav.register },
      ],
    },
    {
      title: dict.nav.language,
      links: [
        { href: "/fa", label: "فارسی" },
        { href: "/en", label: "English" },
      ],
    },
  ];

  return (
    <footer className="mt-16 border-t border-white/[0.06] bg-[#0b0b11] text-white">
      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-3 gap-x-6 gap-y-8 px-4 py-12 sm:px-8 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:px-12">
        <div className="col-span-3 space-y-4 lg:col-span-1">
          <p className="text-brand-gradient text-3xl font-black">{dict.appName}</p>
          <p className="max-w-xs text-sm leading-7 text-white/55">
            {dict.footer.about}
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h3 className="mb-3 text-sm font-bold tracking-wide text-white/90">{col.title}</h3>
            <ul className="space-y-2 text-sm text-white/55">
              {"userLinks" in col && col.userLinks ? (
                <FooterAccountLinks guest={col.links} user={col.userLinks} />
              ) : (
                col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-1 px-4 py-5 sm:px-8 lg:px-12 text-xs text-white/35 sm:flex-row sm:justify-between">
          <p>
            © {year} {dict.appName}. {dict.footer.rights}
            <span className="mx-2">·</span>
            <Link href={`/${locale}/terms`} className="hover:text-white">
              {locale === "fa" ? "قوانین استفاده" : "Terms"}
            </Link>
            <span className="mx-2">·</span>
            <Link href={`/${locale}/privacy`} className="hover:text-white">
              {locale === "fa" ? "حریم خصوصی" : "Privacy"}
            </Link>
          </p>
          <p>{dict.footer.disclaimer}</p>
        </div>
      </div>
    </footer>
  );
}
