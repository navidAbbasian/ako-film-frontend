// Client-side calls for playback, subtitles, direct sources and the user's
// library. Kept apart from api.ts (metadata) on purpose.
import { API_BASE, type StreamOption } from "./api";

export const TOKEN_KEY = "ako_token";

function authHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const t = localStorage.getItem(TOKEN_KEY);
  return t ? { Authorization: `Bearer ${t}`,
      // Some proxies (e.g. the workspace gateway) drop Authorization.
      "X-Auth-Token": `${t}` } : {};
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...authHeaders(),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    throw new ApiError(data.message ?? `Request failed (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

// ---- torrent playback ----

export interface Resolved {
  /** API path prefix for direct sources ("/direct/<id>"); torrents use /play/<hash>/<idx>. */
  base?: string;
  /** Upstream file URL (direct sources) for "open in another app". */
  fallbackUrl?: string;
  infoHash: string;
  name: string;
  fileIdx: number;
  fileName: string;
  fileSize: number;
  token: string;
  files: { idx: number; name: string; size: number }[];
}

export interface AudioTrack {
  index: number;
  codec: string;
  channels: number;
  lang: string;
  title: string;
}

export interface Probe {
  duration: number;
  video: { codec: string; width: number; height: number; tenBit: boolean } | null;
  audio: AudioTrack[];
  mode: "direct" | "remux" | "transcode";
  ffmpeg: boolean;
  /** Server policy: who gets HLS for remux/transcode files. */
  hls?: "apple" | "all" | "off";
  /** HLS costs the server no more than the progressive stream for this file. */
  hlsEfficient?: boolean;
}

export interface PlayStatus {
  progress: number;
  downloaded: number;
  downloadSpeed: number;
  numPeers: number;
}

export function resolve(body: {
  magnet: string;
  fileIdx?: number | null;
  season?: number;
  episode?: number;
}): Promise<Resolved> {
  const { fileIdx, ...rest } = body;
  return call<Resolved>("/play/resolve", {
    method: "POST",
    body: JSON.stringify(fileIdx != null ? { ...rest, fileIdx } : rest),
  });
}

const fileBase = (r: Resolved) => r.base ?? `/play/${r.infoHash}/${r.fileIdx}`;

export function resolveDirect(id: string): Promise<Resolved> {
  return call<Resolved>("/direct/resolve", { method: "POST", body: JSON.stringify({ id }) });
}

export function probe(r: Resolved): Promise<Probe> {
  return call<Probe>(`${fileBase(r)}/probe?t=${r.token}`);
}

export function playStatus(r: Resolved): Promise<PlayStatus> {
  if (r.base) return Promise.reject(new Error("no status for direct sources"));
  return call<PlayStatus>(`/play/${r.infoHash}/status?t=${r.token}`);
}

export function rawUrl(r: Resolved): string {
  return `${API_BASE}${fileBase(r)}/raw?t=${r.token}`;
}

/** Same file as rawUrl, served as an attachment (resumable download). */
export function downloadUrl(r: Resolved): string {
  return `${rawUrl(r)}&dl=1`;
}

export function subtitleSrtUrl(id: string, name: string, offset = 0): string {
  return `${API_BASE}/subtitles/${id}/srt?name=${encodeURIComponent(name)}${offset ? `&offset=${offset}` : ""}`;
}

/**
 * Real start time of a live stream requested at `start` (the server finds
 * the keyframe ffmpeg will start from, so subtitles and the clock stay
 * aligned with audio/video). Falls back to `start`.
 */
export async function seekPoint(r: Resolved, start: number): Promise<number> {
  if (start <= 0) return 0;
  try {
    const { start: real } = await call<{ start: number }>(
      `${fileBase(r)}/seek?t=${r.token}&start=${start.toFixed(2)}`,
    );
    return Number.isFinite(real) ? real : start;
  } catch {
    return start;
  }
}

/** HLS playlist (VOD) for files that need conversion. */
export function hlsUrl(r: Resolved, audio: number): string {
  return `${API_BASE}${fileBase(r)}/hls/index.m3u8?t=${r.token}&audio=${audio}`;
}

/** iPhone / iPad / Safari: their <video> needs Range-able sources or HLS. */
export function isAppleBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ||
    /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(ua)
  );
}

/**
 * Use HLS for this file on this device? Direct files never need it.
 * localStorage "ako_hls" = "1" forces it on (testing), "0" off.
 */
export function shouldUseHls(p: Probe): boolean {
  if (p.mode === "direct" || !p.ffmpeg) return false;
  const force = typeof localStorage !== "undefined" ? localStorage.getItem("ako_hls") : null;
  if (force === "1") return true;
  if (force === "0") return false;
  // Apple devices can't play the progressive stream at all → always HLS.
  if (p.hls === "all" || p.hls === "apple") {
    if (isAppleBrowser()) return true;
    return p.hls === "all" && p.hlsEfficient !== false;
  }
  return false;
}

export function liveUrl(r: Resolved, start: number, audio: number): string {
  return `${API_BASE}${fileBase(r)}/live?t=${r.token}&start=${start.toFixed(2)}&audio=${audio}`;
}

// ---- subtitles ----

export interface Cue {
  s: number;
  e: number;
  t: string;
}

export interface SubtitleOption {
  id: string;
  provider: string;
  lang: string;
  label: string;
  match: number;
  downloads: number;
}

export function searchSubtitles(q: {
  type: "movie" | "series";
  imdbId: string;
  season?: number;
  episode?: number;
  release?: string;
  langs?: string;
}): Promise<{ subtitles: SubtitleOption[] }> {
  const p = new URLSearchParams({
    type: q.type,
    imdbId: q.imdbId,
    langs: q.langs ?? "fa,en",
    ...(q.season ? { season: String(q.season) } : {}),
    ...(q.episode ? { episode: String(q.episode) } : {}),
    ...(q.release ? { release: q.release } : {}),
  });
  return call(`/subtitles?${p}`);
}

export function subtitleCues(id: string): Promise<Cue[]> {
  return call<Cue[]>(`/subtitles/${id}/cues`);
}

export async function parseSubtitleFile(file: File): Promise<Cue[]> {
  const buf = new Uint8Array(await file.arrayBuffer());
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) {
    bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  }
  return call<Cue[]>("/subtitles/parse", {
    method: "POST",
    body: JSON.stringify({ data: btoa(bin), lang: "fa" }),
  });
}

// ---- direct (non-torrent) sources ----

export interface DirectSource {
  id: string;
  provider: "ccloud";
  kind: "dub" | "sub" | "";
  quality: string;
  label: string;
  fileName: string;
  playable: boolean;
}

export function fetchDirect(q: {
  type: "movie" | "tv";
  title: string;
  year?: string | null;
  season?: number;
  episode?: number;
}): Promise<{ enabled: boolean; sources: DirectSource[] }> {
  const p = new URLSearchParams({ type: q.type, title: q.title });
  if (q.year) p.set("year", q.year);
  if (q.season) p.set("season", String(q.season));
  if (q.episode) p.set("episode", String(q.episode));
  return call(`/direct?${p}`);
}

// ---- ranking: what streams best in a browser ----

const QUALITY_PREF: Record<string, number> = { "1080p": 4, "720p": 3, "4K": 2, SD: 1 };

/** Size string like "1.71 GB" → GB (null if unknown). */
function sizeGb(size: string | null): number | null {
  const m = /([\d.]+)\s*([KMGT])i?B/i.exec(size ?? "");
  if (!m) return null;
  const mult = { K: 1e-6, M: 1e-3, G: 1, T: 1e3 }[m[2].toUpperCase() as "K" | "M" | "G" | "T"];
  return Number(m[1]) * mult;
}

/**
 * Higher = better for on-demand browser playback: no conversion needed,
 * 1080p over 4K (bandwidth), healthy swarm, and not an enormous remux.
 */
export function streamScore(s: StreamOption): number {
  const seeds = s.seeders ?? 0;
  const gb = sizeGb(s.size);
  let score = (QUALITY_PREF[s.quality] ?? 0) * 10;
  if (s.browserFriendly) score += 25;
  score += Math.min(20, Math.log2(seeds + 1) * 3);
  if (seeds === 0) score -= 40;
  if (gb != null && gb > 15) score -= 15;
  else if (gb != null && gb > 8) score -= 6;
  return score;
}

export function rankStreams(streams: StreamOption[]): StreamOption[] {
  return [...streams].sort((a, b) => streamScore(b) - streamScore(a));
}

// ---- next episode: keep the same release group when possible ----

export function pickNextStream(
  streams: StreamOption[],
  prefer: { releaseGroup: string | null; quality?: string },
): StreamOption | null {
  if (!streams.length) return null;
  const ranked = rankStreams(streams);
  if (prefer.releaseGroup) {
    const same =
      ranked.find((s) => s.releaseGroup === prefer.releaseGroup && s.quality === prefer.quality && (s.seeders ?? 1) > 0) ??
      ranked.find((s) => s.releaseGroup === prefer.releaseGroup && (s.seeders ?? 1) > 0);
    if (same) return same;
  }
  return ranked[0];
}
