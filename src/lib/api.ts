import type { Locale } from "./i18n";

// In the browser we call the same origin (/api is proxied by next.config.ts);
// on the server we talk to the backend directly.
export const API_BASE =
  typeof window === "undefined"
    ? `${process.env.BACKEND_URL ?? "http://localhost:4000"}/api`
    : "/api";

// ---- shared shapes (mirror the backend) ----

export interface MediaSummary {
  id: number;
  mediaType: "movie" | "tv";
  title: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  voteAverage: number;
  /** Localized (Persian) title when it differs from the original `title`. */
  localTitle?: string | null;
  genreIds?: number[];
}

/** Home hero carousel item. */
export interface FeaturedItem extends MediaSummary {
  logoUrl: string | null;
  genres: string[];
}

export interface CastMember {
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface Season {
  seasonNumber: number;
  name: string;
  episodeCount: number;
  posterUrl?: string | null;
  airDate?: string | null;
}

export interface CrewMember {
  name: string;
  /** TMDB job in English (Director, Creator, Screenplay, Writer, Novel, Story) */
  job: string;
}

export interface Genre {
  id: number;
  name: string;
}

export interface Episode {
  episodeNumber: number;
  seasonNumber: number;
  name: string;
  overview: string;
  stillUrl: string | null;
  /** Large still for the episode page hero. */
  stillHdUrl?: string | null;
  airDate: string | null;
  runtime: number | null;
  voteAverage: number;
}

export interface SeasonDetail {
  seasonNumber: number;
  name: string;
  overview: string;
  posterUrl: string | null;
  airDate: string | null;
  episodes: Episode[];
}

export interface MediaDetail {
  id: number;
  mediaType: "movie" | "tv";
  imdbId: string | null;
  /** Original/English title (never Persian-translated). */
  title: string;
  localTitle?: string | null;
  /** English title logo (PNG) if available. */
  logoUrl?: string | null;
  originalTitle: string | null;
  overview: string;
  tagline: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  runtime: number | null;
  voteAverage: number;
  voteCount: number;
  genres: string[];
  genreIds: number[];
  cast: CastMember[];
  crew: CrewMember[];
  trailerKey: string | null;
  seasons: Season[];
  recommendations: MediaSummary[];
}

export interface StreamOption {
  title: string;
  quality: string;
  qualityRank: number;
  size: string | null;
  seeders: number | null;
  source: string | null;
  infoHash: string;
  fileIdx: number | null;
  magnet: string;
  videoCodec: "h264" | "hevc" | "av1" | "unknown";
  /** Likely plays without server-side re-encoding. */
  browserFriendly: boolean;
  releaseGroup: string | null;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  /** "preset:<1..24>", a data: image URL, or null (→ initials) */
  avatar?: string | null;
  createdAt: string;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
}

// ---- server-side fetchers (used in Server Components) ----

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`API ${path} failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export function fetchTrending(
  locale: Locale,
  window: "day" | "week" = "week",
): Promise<MediaSummary[]> {
  return getJson<MediaSummary[]>(
    `/media/trending?lang=${locale}&window=${window}`,
  );
}

export type MediaType = "movie" | "tv";

export function fetchFeatured(locale: Locale): Promise<FeaturedItem[]> {
  return getJson(`/media/featured?lang=${locale}`);
}

export function fetchTrendingType(
  type: MediaType,
  locale: Locale,
  window: "day" | "week" = "week",
): Promise<MediaSummary[]> {
  return getJson(`/media/trending?lang=${locale}&window=${window}&type=${type}`);
}
export type DiscoverSort =
  | "popularity.desc"
  | "vote_average.desc"
  | "primary_release_date.desc"
  | "first_air_date.desc";

export function fetchPopular(
  type: MediaType,
  locale: Locale,
  page = 1,
): Promise<MediaSummary[]> {
  return getJson(`/media/popular/${type}?lang=${locale}&page=${page}`);
}

export function fetchTopRated(
  type: MediaType,
  locale: Locale,
  page = 1,
): Promise<MediaSummary[]> {
  return getJson(`/media/top-rated/${type}?lang=${locale}&page=${page}`);
}

/** Movie / TV "right now" lists. */
export function fetchList(
  list: "now-playing" | "upcoming" | "on-the-air" | "airing-today",
  locale: Locale,
  page = 1,
): Promise<MediaSummary[]> {
  return getJson(`/media/${list}?lang=${locale}&page=${page}`);
}

export interface DiscoverOpts {
  genre?: number;
  sort?: DiscoverSort;
  page?: number;
  /** ISO 639-1 original language (e.g. "ko") */
  originalLanguage?: string;
  /** ISO 3166-1 origin country (e.g. "IR") */
  country?: string;
  /** Top-250 mode: rating-sorted with a high vote floor */
  top?: boolean;
}

export function discoverPath(
  type: MediaType,
  locale: Locale,
  opts: DiscoverOpts,
): string {
  const q = new URLSearchParams({ lang: locale, page: String(opts.page ?? 1) });
  if (opts.genre) q.set("genre", String(opts.genre));
  if (opts.sort) q.set("sort", opts.sort);
  if (opts.originalLanguage) q.set("language", opts.originalLanguage);
  if (opts.country) q.set("country", opts.country);
  if (opts.top) q.set("top", "1");
  return `/media/discover/${type}?${q}`;
}

export function fetchDiscover(
  type: MediaType,
  locale: Locale,
  opts: DiscoverOpts,
): Promise<MediaSummary[]> {
  return getJson(discoverPath(type, locale, opts));
}

export function fetchGenres(type: MediaType, locale: Locale): Promise<Genre[]> {
  return getJson(`/media/genres/${type}?lang=${locale}`);
}

export function fetchSearch(
  query: string,
  locale: Locale,
  page = 1,
): Promise<MediaSummary[]> {
  return getJson<MediaSummary[]>(
    `/media/search?q=${encodeURIComponent(query)}&lang=${locale}&page=${page}`,
  );
}

export function fetchDetail(
  mediaType: "movie" | "tv",
  id: number,
  locale: Locale,
): Promise<MediaDetail> {
  return getJson<MediaDetail>(`/media/${mediaType}/${id}?lang=${locale}`);
}

// ---- client-side metadata ----

export function fetchDiscoverClient(
  type: MediaType,
  locale: Locale,
  opts: DiscoverOpts,
): Promise<MediaSummary[]> {
  return getJsonClient(discoverPath(type, locale, opts));
}

export type FixedList = "now-playing" | "upcoming" | "on-the-air" | "airing-today";

export function fetchListClient(
  list: FixedList,
  locale: Locale,
  page = 1,
): Promise<MediaSummary[]> {
  return getJsonClient(`/media/${list}?lang=${locale}&page=${page}`);
}

/** Live-search suggestions (≤8, original titles). Abortable. */
export async function fetchSuggest(
  q: string,
  signal?: AbortSignal,
): Promise<MediaSummary[]> {
  const res = await fetch(`${API_BASE}/media/suggest?q=${encodeURIComponent(q)}`, {
    signal,
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<MediaSummary[]>;
}

export function fetchSeason(
  tvId: number,
  season: number,
  locale: Locale,
): Promise<SeasonDetail> {
  return getJsonClient(`/media/tv/${tvId}/season/${season}?lang=${locale}`);
}

// ---- playback (torrent engine) ----

export interface ResolveResult {
  infoHash: string;
  name: string;
  fileIdx: number;
  fileName: string;
  fileSize: number;
  mode: "direct" | "remux";
  files: { idx: number; name: string; size: number }[];
}

export interface PlayStatus {
  progress: number;
  downloaded: number;
  downloadSpeed: number;
  numPeers: number;
}

export async function resolveStream(
  magnet: string,
  fileIdx: number | null,
): Promise<ResolveResult> {
  return postJson<ResolveResult>("/play/resolve", {
    magnet,
    ...(fileIdx != null ? { fileIdx } : {}),
  });
}

export function playUrl(infoHash: string, fileIdx: number): string {
  return `${API_BASE}/play/${infoHash}/${fileIdx}`;
}

export async function fetchPlayStatus(infoHash: string): Promise<PlayStatus> {
  return getJsonClient<PlayStatus>(`/play/${infoHash}/status`);
}

// ---- client-side stream discovery ----

export async function fetchMovieStreams(
  imdbId: string,
): Promise<StreamOption[]> {
  return getJsonClient<StreamOption[]>(`/streams/movie/${imdbId}`);
}

export async function fetchSeriesStreams(
  imdbId: string,
  season: number,
  episode: number,
): Promise<StreamOption[]> {
  return getJsonClient<StreamOption[]>(
    `/streams/series/${imdbId}/${season}/${episode}`,
  );
}

async function getJsonClient<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

// ---- client-side auth calls ----

export interface CaptchaAnswer {
  captchaId: string;
  captchaAnswer: string;
}

export async function apiCaptcha(): Promise<{ id: string; svg: string }> {
  return getJsonClient("/auth/captcha");
}

export async function apiLogin(
  email: string,
  password: string,
  captcha?: CaptchaAnswer,
): Promise<AuthResult> {
  return postJson<AuthResult>("/auth/login", { email, password, ...captcha });
}

export async function apiRegister(
  email: string,
  displayName: string,
  password: string,
  captcha?: CaptchaAnswer,
): Promise<AuthResult> {
  return postJson<AuthResult>("/auth/register", {
    email,
    displayName,
    password,
    ...captcha,
  });
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new Error(data.message ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}
