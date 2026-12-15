"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { fetchSeason, type Season, type SeasonDetail } from "@/lib/api";
import type { Locale, Dict } from "@/lib/i18n";
import {
  formatDate,
  formatNumber,
  formatRuntime,
  formatYear,
  localizeDigits,
} from "@/lib/format";

/**
 * Season selector + episode list for a TV show. Episodes are fetched lazily
 * per season from GET /api/media/tv/:id/season/:n and cached in memory.
 *
 * Display-only by default. Pass `onSelect` to make episodes clickable (e.g. to
 * drive StreamSection's season/episode) and `selected` to highlight one.
 */
export function EpisodeList({
  tvId,
  seasons,
  locale,
  dict,
  onSelect,
  selected,
}: {
  tvId: number;
  seasons: Season[];
  locale: Locale;
  dict: Dict;
  onSelect?: (season: number, episode: number) => void;
  selected?: { season: number; episode: number };
}) {
  const [season, setSeason] = useState(
    selected?.season ?? seasons[0]?.seasonNumber ?? 1,
  );
  const [data, setData] = useState<Record<number, SeasonDetail | "error">>({});

  // Follow external selection changes (e.g. "next episode" from the player)
  const [prevSelected, setPrevSelected] = useState(selected?.season);
  if (selected?.season !== prevSelected) {
    setPrevSelected(selected?.season);
    if (selected?.season != null) setSeason(selected.season);
  }

  const current = data[season];

  useEffect(() => {
    if (current) return;
    let cancelled = false;
    fetchSeason(tvId, season, locale).then(
      (d) => !cancelled && setData((p) => ({ ...p, [season]: d })),
      () => !cancelled && setData((p) => ({ ...p, [season]: "error" })),
    );
    return () => {
      cancelled = true;
    };
  }, [tvId, season, locale, current]);

  function retry() {
    setData((p) => {
      const next = { ...p };
      delete next[season];
      return next;
    });
  }

  if (seasons.length === 0) return null;
  const meta = seasons.find((s) => s.seasonNumber === season);
  const seasonLabel = (s: Season) =>
    s.name
      ? localizeDigits(s.name, locale)
      : `${dict.episodes.season} ${formatNumber(s.seasonNumber, locale)}`;

  return (
    <div className="space-y-4">
      {/* Season pills */}
      <div className="scroller -mx-4 flex gap-2 px-4 pb-1" role="tablist">
        {seasons.map((s) => {
          const active = s.seasonNumber === season;
          return (
            <button
              key={s.seasonNumber}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSeason(s.seasonNumber)}
              className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                active
                  ? "border-white bg-white text-black"
                  : "border-white/10 bg-white/[0.05] text-white/75 hover:border-white/30 hover:text-white"
              }`}
            >
              {seasonLabel(s)}
            </button>
          );
        })}
      </div>

      {meta && (
        <p className="text-sm text-muted">
          {[
            formatYear(meta.airDate ?? null, locale),
            `${formatNumber(meta.episodeCount, locale)} ${dict.episodes.episodesCount}`,
          ]
            .filter(Boolean)
            .join(" • ")}
        </p>
      )}

      {!current ? (
        <div className="space-y-3" aria-busy="true">
          <p className="sr-only">{dict.episodes.loading}</p>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex h-24 animate-pulse gap-3 rounded-2xl bg-white/[0.04] sm:h-32">
              <div className="aspect-video h-full rounded-s-2xl bg-white/[0.05]" />
            </div>
          ))}
        </div>
      ) : current === "error" ? (
        <div className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-4 text-sm ring-1 ring-white/[0.06]">
          <span className="text-muted">{dict.episodes.error}</span>
          <button
            type="button"
            onClick={retry}
            className="rounded-full bg-white px-4 py-1 font-semibold text-black hover:bg-accent hover:text-white"
          >
            {dict.episodes.retry}
          </button>
        </div>
      ) : current.episodes.length === 0 ? (
        <p className="text-sm text-muted">{dict.episodes.none}</p>
      ) : (
        <ol className="grid gap-3 lg:grid-cols-2">
          {current.episodes.map((ep) => {
            const isSelected =
              selected?.season === ep.seasonNumber &&
              selected?.episode === ep.episodeNumber;
            const facts = [
              formatDate(ep.airDate, locale),
              formatRuntime(ep.runtime, locale, {
                hours: dict.detail.hours,
                minutes: dict.detail.minutes,
              }),
            ].filter(Boolean);
            const body = (
              <>
                <div className="relative aspect-video w-36 shrink-0 self-start overflow-hidden rounded-xl bg-surface-2 sm:w-56">
                  {ep.stillUrl && (
                    <Image
                      src={ep.stillUrl}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 128px, 208px"
                      className="object-cover"
                    />
                  )}
                  <span className="absolute bottom-1.5 start-1.5 rounded-md bg-black/70 px-1.5 text-xs font-bold text-white backdrop-blur">
                    {formatNumber(ep.episodeNumber, locale)}
                  </span>
                </div>
                <div className="min-w-0 flex-1 text-start">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className="font-bold leading-snug text-white rtl:text-right" dir="auto">
                      {formatNumber(ep.episodeNumber, locale)}. {ep.name || `${dict.episodes.episode} ${formatNumber(ep.episodeNumber, locale)}`}
                    </span>
                    {isSelected && (
                      <span className="bg-brand-gradient rounded-full px-2 py-0.5 text-[10px] font-bold text-black">
                        {dict.episodes.selected}
                      </span>
                    )}
                  </div>
                  {facts.length > 0 && (
                    <p className="mt-0.5 text-xs text-muted">{facts.join(" • ")}</p>
                  )}
                  <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-white/60 sm:line-clamp-3">
                    {ep.overview || dict.episodes.noOverview}
                  </p>
                </div>
              </>
            );
            const cls = `group flex h-full w-full gap-3 rounded-2xl p-2.5 ring-1 transition sm:gap-4 sm:p-3 ${
              isSelected
                ? "bg-accent/[0.08] ring-accent/60"
                : "bg-white/[0.03] ring-white/[0.07]"
            }`;
            return (
              <li key={ep.episodeNumber}>
                {onSelect ? (
                  <button
                    type="button"
                    onClick={() => onSelect(ep.seasonNumber, ep.episodeNumber)}
                    aria-pressed={isSelected}
                    className={`${cls} hover:bg-white/[0.07]`}
                  >
                    {body}
                  </button>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
