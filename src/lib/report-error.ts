import { API_BASE } from "./api";

// Browser-side errors go to the backend's structured log (event=client_error)
// so they show up in Grafana/Loki next to server errors.
const seen = new Set<string>();
let sent = 0;

export function reportClientError(
  message: string,
  source: "player" | "page" | "api" = "page",
  extra?: { stack?: string; url?: string },
): void {
  try {
    const key = `${source}:${message.slice(0, 120)}`;
    if (seen.has(key) || sent > 10) return; // a broken page can loop
    seen.add(key);
    sent++;
    const body = JSON.stringify({
      message: message.slice(0, 190),
      stack: (extra?.stack ?? "").slice(0, 3900) || undefined,
      url: (extra?.url ?? (typeof location !== "undefined" ? location.href : "")).slice(0, 290),
      source,
    });
    const url = `${API_BASE}/client-errors`;
    if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
      navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    } else {
      void fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
    }
  } catch {
    /* never let reporting break the page */
  }
}
