"use client";

import { useCallback, useEffect, useState } from "react";
import type { Season } from "@/lib/api";
import type { Dict, Locale } from "@/lib/i18n";
import { EpisodeList } from "./EpisodeList";
import { EpisodePanel } from "./EpisodePanel";
import type { StreamMediaInfo } from "./StreamSection";

/**
 * Episode cards (with summaries) on the series page; clicking one opens the
 * side panel with sources. The open episode is kept in the URL (?ep=S-E) so
 * links like "continue watching" can open it directly.
 */
export function TvEpisodes({
  tvId,
  imdbId,
  seasons,
  locale,
  dict,
  media,
}: {
  tvId: number;
  imdbId: string | null;
  seasons: Season[];
  locale: Locale;
  dict: Dict;
  media: StreamMediaInfo;
}) {
  const [sel, setSel] = useState<{ season: number; episode: number } | null>(null);
  const [open, setOpen] = useState(false);

  const setUrl = (v: { season: number; episode: number } | null) => {
    const url = new URL(window.location.href);
    if (v) url.searchParams.set("ep", `${v.season}-${v.episode}`);
    else url.searchParams.delete("ep");
    window.history.replaceState(null, "", url.toString());
  };

  // Open from ?ep=S-E (e.g. a "continue watching" link)
  useEffect(() => {
    const m = /^(\d+)-(\d+)$/.exec(new URLSearchParams(window.location.search).get("ep") ?? "");
    if (!m) return;
    const t = setTimeout(() => {
      setSel({ season: Number(m[1]), episode: Number(m[2]) });
      setOpen(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const choose = useCallback((season: number, episode: number) => {
    setSel({ season, episode });
    setOpen(true);
    setUrl({ season, episode });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    setUrl(null);
  }, []);

  return (
    <>
      <EpisodeList
        tvId={tvId}
        seasons={seasons}
        locale={locale}
        dict={dict}
        selected={open && sel ? sel : undefined}
        onSelect={choose}
      />
      {sel && (
        <EpisodePanel
          open={open}
          onClose={close}
          tvId={tvId}
          imdbId={imdbId}
          seasons={seasons}
          locale={locale}
          dict={dict}
          media={media}
          season={sel.season}
          episode={sel.episode}
          onChange={choose}
        />
      )}
    </>
  );
}
