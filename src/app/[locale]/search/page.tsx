import { notFound } from "next/navigation";
import { fetchSearch } from "@/lib/api";
import { getDictionary, isLocale } from "@/lib/i18n";
import { MediaGrid } from "@/components/MediaGrid";
import { SearchBar } from "@/components/SearchBar";

export default async function SearchPage({
  params,
  searchParams,
}: PageProps<"/[locale]/search">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";

  let items = [] as Awaited<ReturnType<typeof fetchSearch>>;
  if (query) {
    try {
      items = await fetchSearch(query, locale);
    } catch {
      items = [];
    }
  }

  return (
    <div className="space-y-6">
      <div className="mx-auto max-w-xl">
        <SearchBar
          locale={locale}
          placeholder={dict.search.placeholder}
          initialQuery={query}
        />
      </div>

      {!query ? (
        <p className="text-center text-muted">{dict.search.empty}</p>
      ) : items.length === 0 ? (
        <p className="text-center text-muted">{dict.search.noResults}</p>
      ) : (
        <>
          <h2 className="text-lg font-semibold">
            {dict.search.resultsFor} “{query}”
          </h2>
          <MediaGrid items={items} locale={locale} />
        </>
      )}
    </div>
  );
}
