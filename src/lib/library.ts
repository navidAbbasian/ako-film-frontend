// The user's library: continue-watching + watchlist.
// Signed-in users are stored on the server (works across devices); guests
// get the same features in localStorage.
import { TOKEN_KEY } from "./play-api";
import { API_BASE } from "./api";

export interface Progress {
  mediaType: "movie" | "tv";
  tmdbId: number;
  imdbId?: string | null;
  title: string;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  season?: number | null;
  episode?: number | null;
  position: number;
  duration: number;
  infoHash?: string | null;
  releaseName?: string | null;
  updatedAt?: string;
}

export interface WatchlistEntry {
  mediaType: "movie" | "tv";
  tmdbId: number;
  title: string;
  posterUrl?: string | null;
  releaseDate?: string | null;
  voteAverage?: number;
}

const LS_PROGRESS = "ako_progress";
const LS_WATCHLIST = "ako_watchlist";
const FINISHED = 0.92;
export const LIBRARY_EVENT = "ako-library-change";

const token = () =>
  typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY);

function readLs<T>(key: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]") as T[];
  } catch {
    return [];
  }
}
function writeLs<T>(key: string, v: T[]) {
  localStorage.setItem(key, JSON.stringify(v));
  window.dispatchEvent(new Event(LIBRARY_EVENT));
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token()}`,
      // Some proxies (e.g. the workspace gateway) drop Authorization.
      "X-Auth-Token": `${token()}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!res.ok) throw new Error(`library ${res.status}`);
  return res.json() as Promise<T>;
}

const sameTitle = (a: { mediaType: string; tmdbId: number }, b: { mediaType: string; tmdbId: number }) =>
  a.mediaType === b.mediaType && a.tmdbId === b.tmdbId;

export async function saveProgress(p: Progress): Promise<void> {
  if (!p.duration || p.position < 5) return;
  if (token()) {
    await api("/me/progress", {
      method: "PUT",
      body: JSON.stringify({
        ...p,
        imdbId: p.imdbId ?? undefined,
        posterUrl: p.posterUrl ?? undefined,
        backdropUrl: p.backdropUrl ?? undefined,
        season: p.season ?? undefined,
        episode: p.episode ?? undefined,
        infoHash: p.infoHash ?? undefined,
        releaseName: p.releaseName ?? undefined,
      }),
    }).catch(() => undefined);
    window.dispatchEvent(new Event(LIBRARY_EVENT));
    return;
  }
  const list = readLs<Progress>(LS_PROGRESS).filter((x) => !sameTitle(x, p));
  list.unshift({ ...p, updatedAt: new Date().toISOString() });
  writeLs(LS_PROGRESS, list.slice(0, 50));
}

export async function getProgress(
  mediaType: "movie" | "tv",
  tmdbId: number,
): Promise<Progress | null> {
  if (token()) {
    const p = await api<Partial<Progress>>(`/me/progress/${mediaType}/${tmdbId}`).catch(
      (): Partial<Progress> => ({}),
    );
    return p.tmdbId ? (p as Progress) : null;
  }
  return readLs<Progress>(LS_PROGRESS).find((x) => sameTitle(x, { mediaType, tmdbId })) ?? null;
}

export async function continueWatching(): Promise<Progress[]> {
  const list = token()
    ? await api<Progress[]>("/me/progress").catch(() => [])
    : readLs<Progress>(LS_PROGRESS);
  return list.filter(
    (p) => p.mediaType === "tv" || !p.duration || p.position / p.duration < FINISHED,
  );
}

export async function removeProgress(mediaType: "movie" | "tv", tmdbId: number) {
  if (token()) {
    await api(`/me/progress/${mediaType}/${tmdbId}`, { method: "DELETE" }).catch(() => undefined);
    window.dispatchEvent(new Event(LIBRARY_EVENT));
    return;
  }
  writeLs(
    LS_PROGRESS,
    readLs<Progress>(LS_PROGRESS).filter((x) => !sameTitle(x, { mediaType, tmdbId })),
  );
}

export async function getWatchlist(): Promise<WatchlistEntry[]> {
  return token()
    ? api<WatchlistEntry[]>("/me/watchlist").catch(() => [])
    : readLs<WatchlistEntry>(LS_WATCHLIST);
}

export async function setInWatchlist(item: WatchlistEntry, on: boolean) {
  if (token()) {
    await (on
      ? api("/me/watchlist", {
          method: "PUT",
          body: JSON.stringify({
            ...item,
            posterUrl: item.posterUrl ?? undefined,
            releaseDate: item.releaseDate ?? undefined,
          }),
        })
      : api(`/me/watchlist/${item.mediaType}/${item.tmdbId}`, { method: "DELETE" }));
    window.dispatchEvent(new Event(LIBRARY_EVENT));
    return;
  }
  const list = readLs<WatchlistEntry>(LS_WATCHLIST).filter((x) => !sameTitle(x, item));
  if (on) list.unshift(item);
  writeLs(LS_WATCHLIST, list);
}
