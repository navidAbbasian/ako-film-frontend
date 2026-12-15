// Profile, likes, stats & history (signed-in users only).
import { API_BASE, type PublicUser } from "./api";
import { TOKEN_KEY } from "./play-api";
import { LIBRARY_EVENT, type Progress, type WatchlistEntry } from "./library";

export interface LikeEntry extends WatchlistEntry {
  createdAt?: string;
}

export interface ProfileStats {
  watchlist: number;
  likes: number;
  watched: number;
}

const token = () =>
  typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY);

export const isSignedIn = () => !!token();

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
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const msg = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new Error(msg ?? `Request failed (${res.status})`);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export const getStats = () => api<ProfileStats>("/me/stats");
export const getHistory = () => api<Progress[]>("/me/history");
export const getLikes = () => api<LikeEntry[]>("/me/likes");

export async function setLiked(item: WatchlistEntry, on: boolean): Promise<void> {
  if (on) {
    await api("/me/likes", {
      method: "PUT",
      body: JSON.stringify({
        mediaType: item.mediaType,
        tmdbId: item.tmdbId,
        title: item.title,
        posterUrl: item.posterUrl ?? undefined,
        releaseDate: item.releaseDate ?? undefined,
        voteAverage: item.voteAverage ?? undefined,
      }),
    });
  } else {
    await api(`/me/likes/${item.mediaType}/${item.tmdbId}`, { method: "DELETE" });
  }
  window.dispatchEvent(new Event(LIBRARY_EVENT));
}

export function updateProfile(patch: { displayName?: string; avatar?: string }) {
  return api<PublicUser>("/me", { method: "PATCH", body: JSON.stringify(patch) });
}

/** Throws Error("WRONG_PASSWORD") when the current password is wrong. */
export function changePassword(currentPassword: string, newPassword: string) {
  return api<{ ok: boolean }>("/me/password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// ---- avatars ----

export const PRESET_COUNT = 24;

/** Built-in avatars: emoji on a gradient disc. Index 1..24. */
const PRESET_EMOJI = [
  "🎬", "🍿", "🎥", "🎞️", "⭐", "🌙", "🔥", "👾",
  "🦊", "🐼", "🐱", "🦁", "🐯", "🐸", "🐙", "🦄",
  "🚀", "🎮", "🎧", "🌵", "🌊", "⚡", "💎", "👑",
];
const PRESET_GRADIENTS: [string, string][] = [
  ["#ffb14a", "#ff4f79"],
  ["#7c3aed", "#ec4899"],
  ["#06b6d4", "#3b82f6"],
  ["#22c55e", "#14b8a6"],
  ["#f97316", "#ef4444"],
  ["#6366f1", "#0ea5e9"],
  ["#facc15", "#f97316"],
  ["#a855f7", "#6366f1"],
];

export function presetAvatar(n: number) {
  const i = (((n - 1) % PRESET_COUNT) + PRESET_COUNT) % PRESET_COUNT;
  const [a, b] = PRESET_GRADIENTS[(i * 5) % PRESET_GRADIENTS.length];
  return { emoji: PRESET_EMOJI[i], from: a, to: b };
}

export type ParsedAvatar =
  | { kind: "preset"; n: number }
  | { kind: "image"; src: string }
  | { kind: "none" };

export function parseAvatar(avatar?: string | null): ParsedAvatar {
  if (!avatar) return { kind: "none" };
  const m = /^preset:(\d{1,2})$/.exec(avatar);
  if (m) {
    const n = Number(m[1]);
    return n >= 1 && n <= PRESET_COUNT ? { kind: "preset", n } : { kind: "none" };
  }
  if (/^data:image\/(png|jpeg|webp);base64,/.test(avatar)) return { kind: "image", src: avatar };
  return { kind: "none" };
}

/**
 * Render the visible square of an image to a 256×256 data URL.
 * `crop` is the source rectangle in image pixels.
 */
export function cropToDataUrl(
  img: HTMLImageElement,
  crop: { x: number; y: number; size: number },
  out = 256,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unsupported");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, crop.x, crop.y, crop.size, crop.size, 0, 0, out, out);
  const webp = canvas.toDataURL("image/webp", 0.85);
  // Browsers without WebP encoding fall back to PNG — use JPEG instead
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", 0.85);
}
