import { API_BASE } from "./api";

export interface Ad {
  id: string;
  kind: "preroll" | "banner";
  title: string;
  videoUrl?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  skipAfterSeconds?: number | null;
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
