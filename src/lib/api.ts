import type { Locale } from "./i18n";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000/api";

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
}

export interface CastMember {
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface MediaDetail {
  id: number;
  mediaType: "movie" | "tv";
  imdbId: string | null;
  title: string;
  overview: string;
  tagline: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  runtime: number | null;
  voteAverage: number;
  genres: string[];
  cast: CastMember[];
  trailerKey: string | null;
}

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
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

export function fetchTrending(locale: Locale): Promise<MediaSummary[]> {
  return getJson<MediaSummary[]>(`/media/trending?lang=${locale}`);
}

export function fetchSearch(
  query: string,
  locale: Locale,
): Promise<MediaSummary[]> {
  return getJson<MediaSummary[]>(
    `/media/search?q=${encodeURIComponent(query)}&lang=${locale}`,
  );
}

export function fetchDetail(
  mediaType: "movie" | "tv",
  id: number,
  locale: Locale,
): Promise<MediaDetail> {
  return getJson<MediaDetail>(`/media/${mediaType}/${id}?lang=${locale}`);
}

// ---- client-side auth calls ----

export async function apiLogin(
  email: string,
  password: string,
): Promise<AuthResult> {
  return postJson<AuthResult>("/auth/login", { email, password });
}

export async function apiRegister(
  email: string,
  displayName: string,
  password: string,
): Promise<AuthResult> {
  return postJson<AuthResult>("/auth/register", {
    email,
    displayName,
    password,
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
