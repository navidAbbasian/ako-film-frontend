import { notFound } from "next/navigation";
import { fetchTrending } from "@/lib/api";
import { getDictionary, isLocale } from "@/lib/i18n";
import { MediaGrid } from "@/components/MediaGrid";
import { SearchBar } from "@/components/SearchBar";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  let items = [] as Awaited<ReturnType<typeof fetchTrending>>;
  let error = false;
  try {
    items = await fetchTrending(locale);
  } catch {
    error = true;
  }

  return (
    <div className="space-y-8">
      <section className="space-y-3 py-6 text-center">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{dict.appName}</h1>
        <p className="text-muted">{dict.tagline}</p>
        <div className="mx-auto max-w-xl pt-2">
          <SearchBar locale={locale} placeholder={dict.search.placeholder} />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">{dict.home.trending}</h2>
        {error ? (
          <ApiHint />
        ) : (
          <MediaGrid items={items} locale={locale} />
        )}
      </section>
    </div>
  );
}

function ApiHint() {
  return (
    <div className="rounded-lg border border-border bg-surface p-6 text-sm text-muted">
      <p className="mb-2 font-medium text-foreground">
        Metadata source not ready.
      </p>
      <p>
        Add your free TMDB API key to{" "}
        <code className="rounded bg-surface-2 px-1">backend/.env</code> (
        <code className="rounded bg-surface-2 px-1">TMDB_API_KEY</code>) and
        restart the backend.
      </p>
    </div>
  );
}
