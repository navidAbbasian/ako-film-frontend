import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  fetchDiscover,
  fetchGenres,
  fetchList,
  type DiscoverSort,
  type Genre,
  type MediaSummary,
  type MediaType,
} from "@/lib/api";
import { getDictionary, isLocale, type Dict } from "@/lib/i18n";
import {
  isFixedList,
  LISTS,
  listHref,
  matchList,
  parseListQuery,
  type ListQuery,
} from "@/lib/lists";
import { container } from "@/lib/ui";
import { MediaBrowser, type BrowseSource } from "@/components/MediaBrowser";

type SortKey = "popularity" | "rating" | "newest";
const SORT_KEYS: SortKey[] = ["popularity", "rating", "newest"];
const TOP_MAX = 250;

function toSort(key: SortKey, type: MediaType): DiscoverSort | undefined {
  if (key === "rating") return "vote_average.desc";
  if (key === "newest")
    return type === "movie" ? "primary_release_date.desc" : "first_air_date.desc";
  return undefined; // backend default: popularity
}

type Sp = Record<string, string | string[] | undefined>;

function parse(type: MediaType, sp: Sp) {
  const q = parseListQuery(type, sp);
  // Fixed TMDB lists (now playing…) can't be filtered
  const fixed = isFixedList(q.list) ? q.list : undefined;
  const query: ListQuery = fixed ? { list: fixed } : q;
  const sortKey: SortKey =
    !fixed && q.list !== "top250" && SORT_KEYS.includes(sp.sort as SortKey)
      ? (sp.sort as SortKey)
      : "popularity";
  return { query, fixed, top: query.list === "top250", sortKey };
}

/** Page title: curated list title, else "<list> · <genre>" / "<genre> Movies". */
function pageTitle(dict: Dict, type: MediaType, q: ListQuery, genres: Genre[]): string {
  const names = dict.lists[type];
  const exact = matchList(type, q);
  if (exact) return names[exact.key].title;
  const genreName = q.genre
    ? (genres.find((g) => g.id === q.genre)?.name ?? dict.lists.genreNames[String(q.genre)])
    : undefined;
  const base = matchList(type, { ...q, genre: undefined });
  if (base && base.key !== "popular") {
    return genreName ? `${names[base.key].title} · ${genreName}` : names[base.key].title;
  }
  if (genreName) {
    const tpl = type === "tv" ? dict.lists.tvGenreTitle : dict.lists.movieGenreTitle;
    return tpl.replace("{genre}", genreName);
  }
  return names.popular.title;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/[mediaType]">): Promise<Metadata> {
  const { locale, mediaType } = await params;
  if (!isLocale(locale) || (mediaType !== "movie" && mediaType !== "tv")) return {};
  const dict = getDictionary(locale);
  const { query } = parse(mediaType, await searchParams);
  const genres = query.genre
    ? await fetchGenres(mediaType, locale).catch((): Genre[] => [])
    : [];
  return { title: pageTitle(dict, mediaType, query, genres) };
}

/**
 * /[locale]/movie and /[locale]/tv — popular titles, curated lists
 * (?list=top250|now-playing|upcoming|on-the-air), regional lists
 * (?lang=ko, ?country=IR) with genre + sort filters where they apply.
 */
export default async function BrowsePage({
  params,
  searchParams,
}: PageProps<"/[locale]/[mediaType]">) {
  const { locale, mediaType } = await params;
  if (!isLocale(locale)) notFound();
  if (mediaType !== "movie" && mediaType !== "tv") notFound();
  const dict = getDictionary(locale);

  const { query, fixed, top, sortKey } = parse(mediaType, await searchParams);
  const sort = toSort(sortKey, mediaType);

  const source: BrowseSource = fixed
    ? { kind: "list", list: fixed }
    : {
        kind: "discover",
        opts: {
          genre: query.genre,
          sort,
          originalLanguage: query.lang,
          country: query.country,
          top,
        },
      };

  const [genres, items] = await Promise.all([
    fetchGenres(mediaType, locale).catch((): Genre[] => []),
    (source.kind === "list"
      ? fetchList(source.list, locale, 1)
      : fetchDiscover(mediaType, locale, { ...source.opts, page: 1 })
    ).catch((): MediaSummary[] => []),
  ]);

  const title = pageTitle(dict, mediaType, query, genres);
  const backdrop = items.find((m) => m.backdropUrl)?.backdropUrl;
  const activeList =
    matchList(mediaType, query) ?? matchList(mediaType, { ...query, genre: undefined });
  const href = (next: Partial<ListQuery> & { sort?: SortKey }) =>
    listHref(locale, mediaType, { ...query, sort: sortKey, ...next });

  return (
    <div>
      {/* Header band: blurred backdrop of the top result + filters */}
      <section className="relative isolate -mt-16 overflow-hidden pt-24 pb-6 sm:pt-32 sm:pb-8">
        {backdrop && (
          <Image
            src={backdrop}
            alt=""
            fill
            preload
            sizes="100vw"
            className="-z-20 scale-110 object-cover opacity-40 blur-2xl"
          />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/60 via-background/70 to-background" />
        <div className={`${container} space-y-5`}>
          <h1 className="text-3xl font-black tracking-tight sm:text-5xl">{title}</h1>

          {!fixed && !top && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-white/50">{dict.browse.sortBy}</span>
              <div className="inline-flex rounded-full bg-white/[0.07] p-1 ring-1 ring-white/10">
                {SORT_KEYS.map((key) => (
                  <Link
                    key={key}
                    href={href({ sort: key })}
                    scroll={false}
                    aria-current={key === sortKey ? "page" : undefined}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                      key === sortKey ? "bg-white text-black" : "text-white/65 hover:text-white"
                    }`}
                  >
                    {dict.browse.sort[key]}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Curated lists */}
        <nav
          aria-label={dict.lists.menuLists}
          className="scroller mx-auto mt-5 flex max-w-[1600px] gap-2 px-4 sm:px-8 lg:px-12"
        >
          {LISTS[mediaType].map((d) => (
            <Pill
              key={d.key}
              href={listHref(locale, mediaType, d.query)}
              active={activeList?.key === d.key}
              label={dict.lists[mediaType][d.key].label}
              subtle
            />
          ))}
        </nav>

        {!fixed && genres.length > 0 && (
          <nav
            aria-label={dict.browse.genres}
            className="scroller mx-auto mt-3 flex max-w-[1600px] gap-2 px-4 sm:flex-wrap sm:px-8 lg:px-12"
          >
            <Pill href={href({ genre: undefined })} active={!query.genre} label={dict.browse.allGenres} />
            {genres.map((g) => (
              <Pill
                key={g.id}
                href={href({ genre: g.id })}
                active={g.id === query.genre}
                label={g.name}
              />
            ))}
          </nav>
        )}
      </section>

      <div className={`${container} py-4`}>
        <MediaBrowser
          key={JSON.stringify([mediaType, query, sortKey])}
          type={mediaType}
          locale={locale}
          dict={dict}
          source={source}
          initialItems={items}
          ranked={top}
          max={top ? TOP_MAX : undefined}
        />
      </div>
    </div>
  );
}

function Pill({
  href,
  active,
  label,
  subtle,
}: {
  href: string;
  active: boolean;
  label: string;
  /** Outline style (list chips) vs. filled (genre chips) */
  subtle?: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "page" : undefined}
      className={`shrink-0 snap-start whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
        active
          ? subtle
            ? "bg-white text-black"
            : "bg-brand-gradient text-black shadow-lg shadow-accent/20"
          : subtle
            ? "text-white/70 ring-1 ring-white/20 hover:bg-white/10 hover:text-white"
            : "bg-white/[0.06] text-white/75 ring-1 ring-white/10 hover:bg-white/[0.12] hover:text-white"
      }`}
    >
      {label}
    </Link>
  );
}
