"use client";

/* eslint-disable @next/next/no-img-element -- TMDB stills */
import { useEffect, useState } from "react";
import { fetchSeason, type Season, type SeasonDetail } from "@/lib/api";
import type { Dict, Locale } from "@/lib/i18n";
import { formatDate, formatNumber, formatRuntime } from "@/lib/format";
import { StreamSection, type StreamMediaInfo } from "./StreamSection";

/**
 * Side panel for one episode (desktop: slides in from the side; phone:
 * bottom sheet). Still, title, summary, prev/next, the quality
 * filter and the sources (each with play + download) — all without leaving the series page.
 */
export function EpisodePanel({
  open,
  onClose,
  tvId,
  imdbId,
  seasons,
  locale,
  dict,
  media,
  season,
  episode,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  tvId: number;
  imdbId: string | null;
  seasons: Season[];
  locale: Locale;
  dict: Dict;
  media: StreamMediaInfo;
  season: number;
  episode: number;
  onChange: (season: number, episode: number) => void;
}) {
  const fa = locale === "fa";
  const [data, setData] = useState<Record<number, SeasonDetail>>({});
  const ep = data[season]?.episodes.find((e) => e.episodeNumber === episode);

  useEffect(() => {
    if (!open || data[season]) return;
    let cancelled = false;
    fetchSeason(tvId, season, locale)
      .then((d) => !cancelled && setData((x) => ({ ...x, [season]: d })))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, tvId, season, locale, data]);

  // Esc closes (the player handles Esc itself while it's open)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("[data-ako-player]")) onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const meta = seasons.find((s) => s.seasonNumber === season);
  const prevSeason = [...seasons].reverse().find((s) => s.seasonNumber < season);
  const nextSeason = seasons.find((s) => s.seasonNumber > season);
  const prev = episode > 1 ? [season, episode - 1] : prevSeason ? [prevSeason.seasonNumber, prevSeason.episodeCount] : null;
  const next =
    meta && episode < meta.episodeCount ? [season, episode + 1] : nextSeason ? [nextSeason.seasonNumber, 1] : null;

  const facts = [
    formatDate(ep?.airDate ?? null, locale),
    formatRuntime(ep?.runtime ?? null, locale, { hours: dict.detail.hours, minutes: dict.detail.minutes }),
  ].filter(Boolean);
  const still = ep?.stillHdUrl ?? ep?.stillUrl ?? media.backdropUrl;

  return (
    <div className={`fixed inset-0 z-[90] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      {/* backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={ep?.name ?? ""}
        dir={fa ? "rtl" : "ltr"}
        className={`absolute bottom-0 flex max-h-[90svh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#111118] shadow-2xl ring-1 ring-white/10 transition-transform duration-[380ms] ease-[cubic-bezier(.2,.9,.3,1)]
          sm:inset-y-0 sm:end-0 sm:max-h-none sm:w-[620px] lg:w-[680px] sm:rounded-none sm:rounded-s-3xl
          ${open ? "translate-y-0 sm:translate-x-0" : "translate-y-full sm:translate-y-0 sm:ltr:translate-x-full sm:rtl:-translate-x-full"}`}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-white/25 sm:hidden" />

        <div className="flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
          {/* Still */}
          <div className="relative aspect-video w-full bg-white/[0.04] sm:mt-0">
            {still && <img key={still} src={still} alt="" className="h-full w-full object-cover" />}
            <div className="absolute inset-0 bg-gradient-to-t from-[#111118] via-transparent to-black/30" />
            <button
              onClick={onClose}
              aria-label={dict.common.close}
              className="absolute end-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-black/80"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div className="space-y-4 px-5 pb-8 sm:px-6">
            {/* Title & meta */}
            <div className="-mt-6 relative space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="bg-brand-gradient rounded-lg px-2.5 py-1 text-xs font-extrabold text-black">
                  {fa
                    ? `فصل ${formatNumber(season, locale)} · قسمت ${formatNumber(episode, locale)}`
                    : `S${season} · E${episode}`}
                </span>
                <div className="flex gap-1.5">
                  <StepButton
                    label={fa ? "قسمت قبل" : "Previous"}
                    disabled={!prev}
                    onClick={() => prev && onChange(prev[0], prev[1])}
                    flip={!fa}
                  />
                  <StepButton
                    label={fa ? "قسمت بعد" : "Next"}
                    disabled={!next}
                    onClick={() => next && onChange(next[0], next[1])}
                    flip={fa}
                  />
                </div>
              </div>
              <h2 className="text-2xl font-black leading-snug" dir="auto">
                {ep?.name || `${dict.episodes.episode} ${formatNumber(episode, locale)}`}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/60">
                {facts.map((f) => (
                  <span key={f}>{f}</span>
                ))}
                {ep?.voteAverage ? (
                  <span className="font-bold text-accent-2">★ {formatNumber(ep.voteAverage, locale, 1)}</span>
                ) : null}
              </div>
              <p className="text-sm leading-7 text-white/75" dir="auto">
                {ep ? ep.overview || dict.episodes.noOverview : "…"}
              </p>
            </div>

            {/* Sources: big play/download + quality filter + list */}
            {imdbId && open && (
              <StreamSection
                mediaType="tv"
                imdbId={imdbId}
                seasons={seasons}
                selected={{ season, episode }}
                onSelect={onChange}
                media={media}
              />
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  flip,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  flip: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-white ring-1 ring-white/15 transition hover:bg-white/20 disabled:opacity-30"
    >
      <svg viewBox="0 0 24 24" className={`h-4 w-4 ${flip ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </button>
  );
}
