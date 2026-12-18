import { API_BASE } from "./api";

export interface Ad {
  id: string;
  kind: "preroll" | "banner";
  title: string;
  videoUrl?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  /** Banner only: square (bottom-left corner) or rectangle (wide bar at the bottom). */
  placement?: "square" | "rectangle" | null;
  skipAfterSeconds?: number | null;
}

/** Global ad settings (what is shown and when). */
export interface AdConfig {
  prerollEnabled: boolean;
  bannersEnabled: boolean;
  squareBannersEnabled: boolean;
  rectangleBannersEnabled: boolean;
  /** 0 = banners right at the start; e.g. 20 = every 20 minutes of the film. */
  bannerIntervalMinutes: number;
  /** Auto-hide banners after N seconds (0 = until closed). */
  bannerDurationSeconds: number;
}

const DEFAULT_CONFIG: AdConfig = {
  prerollEnabled: true,
  bannersEnabled: true,
  squareBannersEnabled: true,
  rectangleBannersEnabled: true,
  bannerIntervalMinutes: 0,
  bannerDurationSeconds: 0,
};

/** Absolute URL for an ad media path (uploaded files are served under /api/ads/media). */
export function adMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//.test(url)) return url;
  if (url.startsWith("/api/")) return `${API_BASE}${url.slice(4)}`;
  return url;
}

/** Active ads of one kind; empty list when the backend has none or can't be reached. */
export async function fetchAds(kind: "preroll" | "banner"): Promise<Ad[]> {
  try {
    const res = await fetch(`${API_BASE}/ads?kind=${kind}`);
    if (!res.ok) return [];
    return (await res.json()) as Ad[];
  } catch {
    return [];
  }
}

export async function fetchAdConfig(): Promise<AdConfig> {
  try {
    const res = await fetch(`${API_BASE}/ads/config`);
    if (!res.ok) return DEFAULT_CONFIG;
    return (await res.json()) as AdConfig;
  } catch {
    return DEFAULT_CONFIG;
  }
}

/** Fire-and-forget view / click counters (never blocks playback). */
export function reportAdEvent(id: string, type: "impression" | "click" | "skip" | "complete"): void {
  try {
    const body = JSON.stringify({ type });
    const url = `${API_BASE}/ads/${id}/event`;
    if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    } else {
      void fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    }
  } catch {
    /* ignore */
  }
}

// ---- admin API (shared secret: X-Admin-Token) ----

export interface AdminAd extends Ad {
  priority: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  impressions: number;
  clicks: number;
  skips: number;
  completes: number;
  createdAt: string;
}

export interface AdminAdSettings extends AdConfig {
  id: number;
  updatedAt: string;
}

export interface AdminAdInput {
  kind: "preroll" | "banner";
  title: string;
  videoUrl?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  placement?: "square" | "rectangle";
  skipAfterSeconds?: number;
  priority?: number;
  active?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
}

const ADMIN_TOKEN_KEY = "ako_admin_token";

export const getAdminToken = () =>
  typeof window === "undefined" ? null : localStorage.getItem(ADMIN_TOKEN_KEY);
export const setAdminToken = (t: string | null) => {
  if (typeof window === "undefined") return;
  if (t) localStorage.setItem(ADMIN_TOKEN_KEY, t);
  else localStorage.removeItem(ADMIN_TOKEN_KEY);
};

async function adminCall<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "X-Admin-Token": getAdminToken() ?? "",
      ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const msg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
    throw new Error(msg ?? `Request failed (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const adminListAds = () => adminCall<AdminAd[]>("/admin/ads");
export const adminCreateAd = (input: AdminAdInput) =>
  adminCall<AdminAd>("/admin/ads", { method: "POST", body: JSON.stringify(input) });
export const adminUpdateAd = (id: string, patch: Partial<AdminAdInput>) =>
  adminCall<AdminAd>(`/admin/ads/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
export const adminDeleteAd = (id: string) =>
  adminCall<void>(`/admin/ads/${id}`, { method: "DELETE" });
export const adminGetSettings = () => adminCall<AdminAdSettings>("/admin/ads/settings");
/** Upload a video or image file; returns its public URL (/api/ads/media/…). */
export async function adminUploadAdMedia(file: File): Promise<{ url: string; size: number; name: string }> {
  const form = new FormData();
  form.append("file", file);
  return adminCall<{ url: string; size: number; name: string }>("/admin/ads/upload", {
    method: "POST",
    body: form,
  });
}
export const adminUpdateSettings = (patch: Partial<AdConfig>) =>
  adminCall<AdminAdSettings>("/admin/ads/settings", { method: "PATCH", body: JSON.stringify(patch) });
