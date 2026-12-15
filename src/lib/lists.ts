import type { MediaType } from "./api";
import type { Locale } from "./i18n";

/**
 * Curated lists shown in the header mega-menus. Each one is a shareable URL
 * on the /[locale]/movie|tv browse page; titles/labels live in
 * dict.lists[type][key].
 *
 *   ?list=top250|now-playing|upcoming|on-the-air   special sources
 *   ?lang=<iso639-1>   original language   ?country=<ISO 3166>  origin
 *   ?genre=<id>        TMDB genre          ?sort=popularity|rating|newest
 */
export type SpecialList = "top250" | "now-playing" | "upcoming" | "on-the-air";

export interface ListQuery {
  list?: SpecialList;
  lang?: string;
  country?: string;
  genre?: number;
}

export interface ListDef {
  key: string;
  group: "lists" | "world";
  query: ListQuery;
}

export const LISTS: Record<MediaType, ListDef[]> = {
  movie: [
    { key: "popular", group: "lists", query: {} },
    { key: "top250", group: "lists", query: { list: "top250" } },
    { key: "nowPlaying", group: "lists", query: { list: "now-playing" } },
    { key: "upcoming", group: "lists", query: { list: "upcoming" } },
    { key: "animation", group: "lists", query: { genre: 16 } },
    { key: "hindi", group: "world", query: { lang: "hi" } },
    { key: "korean", group: "world", query: { lang: "ko" } },
    { key: "japanese", group: "world", query: { lang: "ja" } },
    { key: "turkish", group: "world", query: { lang: "tr" } },
    { key: "iranian", group: "world", query: { country: "IR" } },
    { key: "french", group: "world", query: { lang: "fr" } },
  ],
  tv: [
    { key: "popular", group: "lists", query: {} },
    { key: "top250", group: "lists", query: { list: "top250" } },
    { key: "onTheAir", group: "lists", query: { list: "on-the-air" } },
    { key: "documentary", group: "lists", query: { genre: 99 } },
    { key: "korean", group: "world", query: { lang: "ko" } },
    { key: "turkish", group: "world", query: { lang: "tr" } },
    { key: "anime", group: "world", query: { lang: "ja", genre: 16 } },
    { key: "hindi", group: "world", query: { lang: "hi" } },
    { key: "spanish", group: "world", query: { lang: "es" } },
    { key: "british", group: "world", query: { country: "GB" } },
  ],
};

/** Genres offered directly in the mega-menu (names in dict.lists.genreNames). */
export const MENU_GENRES: Record<MediaType, number[]> = {
  movie: [28, 35, 18, 27, 878, 80, 10749, 53],
  tv: [10759, 35, 18, 80, 10765, 9648, 10751],
};

/** Special lists that can't be combined with genre/sort filters. */
export type FixedSpecialList = Exclude<SpecialList, "top250">;
export const FIXED_LISTS: FixedSpecialList[] = ["now-playing", "upcoming", "on-the-air"];
export const isFixedList = (l?: SpecialList): l is FixedSpecialList =>
  !!l && (FIXED_LISTS as string[]).includes(l);

export function listHref(
  locale: Locale,
  type: MediaType,
  q: ListQuery & { sort?: string },
): string {
  const sp = new URLSearchParams();
  if (q.list) sp.set("list", q.list);
  if (q.lang) sp.set("lang", q.lang);
  if (q.country) sp.set("country", q.country);
  if (q.genre) sp.set("genre", String(q.genre));
  if (q.sort && q.sort !== "popularity") sp.set("sort", q.sort);
  const qs = sp.toString();
  return `/${locale}/${type}${qs ? `?${qs}` : ""}`;
}

/** The curated list whose query matches exactly, if any. */
export function matchList(type: MediaType, q: ListQuery): ListDef | undefined {
  return LISTS[type].find(
    (d) =>
      d.query.list === q.list &&
      d.query.lang === q.lang &&
      d.query.country === q.country &&
      d.query.genre === q.genre,
  );
}

/** Parse & validate browse-page search params. */
export function parseListQuery(
  type: MediaType,
  sp: Record<string, string | string[] | undefined>,
): ListQuery {
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const list = str("list") as SpecialList | undefined;
  const validLists: SpecialList[] =
    type === "movie" ? ["top250", "now-playing", "upcoming"] : ["top250", "on-the-air"];
  const lang = str("lang");
  const country = str("country");
  const genre = Number(str("genre"));
  return {
    list: list && validLists.includes(list) ? list : undefined,
    lang: lang && /^[a-z]{2}$/.test(lang) ? lang : undefined,
    country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
    genre: Number.isInteger(genre) && genre > 0 ? genre : undefined,
  };
}
