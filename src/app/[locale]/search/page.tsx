import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { fetchSearch, type MediaSummary } from "@/lib/api";
import { getDictionary, isLocale } from "@/lib/i18n";
import { formatNumber } from "@/lib/format";
import { SearchBar } from "@/components/SearchBar";
import { ResultCard } from "@/components/ResultCard";
import { container } from "@/lib/ui";

type Filter = "all" | "movie" | "tv";

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/search">): Promise<Metadata> {
  const { locale } = await params;
  const { q } = await searchParams;
  if (!isLocale(locale)) return {};
  const dict = getDictionary(locale);
  return { title: typeof q === "string" && q ? q : dict.search.title };
}

export default async function SearchPage({
  params,
  searchParams,
}: PageProps<"/[locale]/search">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  const { q, type } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const filter: Filter = type === "movie" || type === "tv" ? type : "all";

  let items: MediaSummary[] = [];
  if (query) {
    // Two TMDB pages (~40 results) keeps the list useful without paging UI
    const pages = await Promise.all([
      fetchSearch(query, locale).catch((): MediaSummary[] => []),
      fetchSearch(query, locale, 2).catch((): MediaSummary[] => []),
    ]);
    const seen = new Set<string>();
    items = pages.flat().filter((m) => {
      const k = `${m.mediaType}-${m.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }

  const counts = {
    all: items.length,
    movie: items.filter((m) => m.mediaType === "movie").length,
    tv: items.filter((m) => m.mediaType === "tv").length,
  };
  const shown = filter === "all" ? items : items.filter((m) => m.mediaType === filter);
  const tabs: { key: Filter; label: string }[] = [
    { key: "all", label: dict.search.all },
    { key: "movie", label: dict.search.movies },
    { key: "tv", label: dict.search.tv },
  ];
  const tabHref = (key: Filter) => {
    const sp = new URLSearchParams({ q: query });
    if (key !== "all") sp.set("type", key);
    return `/${locale}/search?${sp}`;
  };

  return (
    <div>
      <div className="relative isolate z-20 -mt-16 overflow-x-clip pt-24 pb-6 sm:pt-32 sm:pb-8">
        <div className="bg-brand-gradient absolute -top-40 left-1/2 -z-10 h-72 w-[60%] -translate-x-1/2 rounded-full opacity-20 blur-3xl" aria-hidden />
        <div className="mx-auto max-w-3xl space-y-4 px-4">
          <h1 className="text-center text-3xl font-black tracking-tight sm:text-4xl">
            {dict.search.title}
          </h1>
          {/* key: reset the input when navigating to a new query */}
          <SearchBar
            key={query}
            locale={locale}
            placeholder={dict.search.placeholder}
            initialQuery={query}
            autoFocus={!query}
            variant="hero"
            submitLabel={dict.home.searchCta}
          />
        </div>
      </div>

      <div className={`${container} py-4 sm:py-6`}>
        {!query ? (
          <p className="py-16 text-center text-muted">{dict.search.empty}</p>
        ) : (
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <aside className="shrink-0 overflow-hidden rounded-2xl bg-surface/80 ring-1 ring-white/[0.07] lg:sticky lg:top-24 lg:w-64">
              <h2 className="hidden px-5 pt-5 pb-2 text-lg font-bold lg:block">
                {dict.search.results}
              </h2>
              <nav className="scroller flex gap-1 p-2 lg:flex-col">
                {tabs.map((t) => {
                  const active = t.key === filter;
                  return (
                    <Link
                      key={t.key}
                      href={tabHref(t.key)}
                      aria-current={active ? "page" : undefined}
                      className={`flex shrink-0 items-center justify-between gap-4 rounded-xl px-4 py-2.5 text-sm transition ${
                        active ? "bg-white font-bold text-black" : "text-white/70 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      {t.label}
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs ${
                          active ? "bg-black/10" : "bg-white/10"
                        }`}
                      >
                        {formatNumber(counts[t.key], locale)}
                      </span>
                    </Link>
                  );
                })}
              </nav>
            </aside>

            <div className="grid min-w-0 flex-1 content-start gap-3 sm:gap-4 xl:grid-cols-2">
              <h2 className="text-lg text-muted xl:col-span-2">
                {dict.search.resultsFor}{" "}
                <span className="font-bold text-foreground">«{query}»</span>
              </h2>
              {shown.length === 0 ? (
                <p className="py-10 text-muted">{dict.search.noResults}</p>
              ) : (
                shown.map((m) => (
                  <ResultCard
                    key={`${m.mediaType}-${m.id}`}
                    media={m}
                    locale={locale}
                    dict={dict}
                  />
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
