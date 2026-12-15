"use client";

import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { getWatchlist, setInWatchlist, type WatchlistEntry } from "@/lib/library";

/** Bookmark toggle on the title page (TMDB-style round icon button). */
export function WatchlistButton({
  item,
  locale,
  className,
}: {
  item: WatchlistEntry;
  locale: Locale;
  /** Overrides the default (dark glass circle) look. */
  className?: string;
}) {
  const { user, loading } = useAuth();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const label = locale === "fa" ? (on ? "در لیست تماشا" : "افزودن به لیست تماشا") : on ? "In watchlist" : "Add to watchlist";

  useEffect(() => {
    if (loading) return;
    let cancelled = false;
    getWatchlist().then((l) => {
      if (!cancelled) setOn(l.some((x) => x.mediaType === item.mediaType && x.tmdbId === item.tmdbId));
    });
    return () => {
      cancelled = true;
    };
  }, [item.mediaType, item.tmdbId, user, loading]);

  return (
    <button
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await setInWatchlist(item, !on);
          setOn(!on);
        } finally {
          setBusy(false);
        }
      }}
      aria-label={label}
      title={label}
      className={`${
        className ??
        "flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15 backdrop-blur-md transition hover:bg-white/20"
      } ${on ? "!text-accent-2" : ""} disabled:opacity-60`}
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2}>
        <path d="M6 3h12v18l-6-4-6 4z" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
