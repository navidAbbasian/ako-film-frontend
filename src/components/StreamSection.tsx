"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  fetchMovieStreams,
  fetchSeriesStreams,
  type Season,
  type StreamOption,
} from "@/lib/api";
import type { Dict, Locale } from "@/lib/i18n";
import {
  downloadUrl,
  fetchDirect,
  pickNextStream,
  rankStreams,
  resolve as resolveTorrent,
  resolveDirect,
  type DirectSource,
  type Resolved,
} from "@/lib/play-api";
import { getProgress, type Progress } from "@/lib/library";
import { formatTime, playerDict, toFaDigits } from "@/lib/player-i18n";
import { Player, type PlayerSource } from "./Player";
import { useEpisodeSelection } from "./EpisodeSelection";

export interface StreamMediaInfo {
  tmdbId: number;
  title: string;
  /** Latin/original title — direct sources are matched by it. */
  originalTitle?: string | null;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  logoUrl?: string | null;
  year?: string | null;
}

const VISIBLE = 6;

/**
 * "Watch" section on a title page: source list (torrent + direct), resume,
 * the player, and next-episode autoplay for series.
 * Season/episode can be controlled from outside (EpisodeList) via
 * `selected` + `onSelect`, or chosen with the built-in selectors.
 */
export function StreamSection({
  mediaType,
  imdbId,
  seasons,
  media,
  selected,
  onSelect,
}: {
  mediaType: "movie" | "tv";
  imdbId: string | null;
  seasons: Season[];
  /** Kept for backward compatibility; strings come from player-i18n. */
  dict?: Dict;
  media?: StreamMediaInfo;
  selected?: { season: number; episode: number };
  onSelect?: (season: number, episode: number) => void;
}) {
  const params = useParams<{ locale: string; id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const locale: Locale = params.locale === "en" ? "en" : "fa";
  const t = playerDict(locale);
  const n = (x: number | string) => (locale === "fa" ? toFaDigits(x) : String(x));
  const info: StreamMediaInfo = media ?? { tmdbId: Number(params.id), title: "" };

  const shared = useEpisodeSelection();
  const [innerSel, setInnerSel] = useState({
    season: seasons[0]?.seasonNumber ?? 1,
    episode: 1,
  });
  const sel = selected ?? shared?.sel ?? innerSel;
  const sharedSelect = shared?.select;
  const select = useCallback(
    (season: number, episode: number) => {
      setInnerSel({ season, episode });
      sharedSelect?.(season, episode);
      onSelect?.(season, episode);
    },
    [onSelect, sharedSelect],
  );

  const [result, setResult] = useState<{ key: string; data: StreamOption[] } | null>(null);
  const [direct, setDirect] = useState<{ key: string; data: DirectSource[] } | null>(null);
  const [tab, setTab] = useState<"torrent" | "direct">("torrent");
  const [expanded, setExpanded] = useState(false);
  const [qFilter, setQFilter] = useState<string>("all");
  const [playing, setPlaying] = useState<{
    source: PlayerSource;
    season?: number;
    episode?: number;
    resumeAt: number;
    /** Pre-roll already played for this viewing (source switch). */
    adSeen?: boolean;
  } | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  const key = `${mediaType}:${imdbId}:${sel.season}:${sel.episode}`;
  const loading = !!imdbId && result?.key !== key;
  const streams = result?.key === key ? result.data : null;
  const directSources = direct?.key === key ? direct.data : [];

  useEffect(() => {
    if (!imdbId) return;
    let cancelled = false;
    const request =
      mediaType === "movie"
        ? fetchMovieStreams(imdbId)
        : fetchSeriesStreams(imdbId, sel.season, sel.episode);
    request
      .catch((): StreamOption[] => [])
      .then((data) => !cancelled && setResult({ key, data }));
    return () => {
      cancelled = true;
    };
  }, [imdbId, mediaType, sel.season, sel.episode, key]);

  useEffect(() => {
    const title = info.originalTitle || info.title;
    if (!title) return;
    let cancelled = false;
    fetchDirect({
      type: mediaType,
      title,
      year: info.year,
      season: mediaType === "tv" ? sel.season : undefined,
      episode: mediaType === "tv" ? sel.episode : undefined,
    })
      .then((r) => !cancelled && setDirect({ key, data: r.sources }))
      .catch(() => !cancelled && setDirect({ key, data: [] }));
    return () => {
      cancelled = true;
    };
  }, [mediaType, info.originalTitle, info.title, info.year, sel.season, sel.episode, key]);

  // Resume point for this title (server for users, localStorage for guests)
  useEffect(() => {
    if (!info.tmdbId) return;
    getProgress(mediaType, info.tmdbId).then(setProgress).catch(() => undefined);
  }, [mediaType, info.tmdbId, playing]);

  const sorted = useMemo(() => {
    if (!streams) return null;
    return rankStreams(streams);
  }, [streams]);

  // Quality filter chips (only qualities present in this list, with counts).
  const qualityCounts = useMemo(() => {
    const c = new Map<string, number>();
    for (const s of sorted ?? []) c.set(s.quality, (c.get(s.quality) ?? 0) + 1);
    return QUALITY_ORDER.filter((q) => c.has(q)).map((q) => ({ q, count: c.get(q)! }));
  }, [sorted]);

  // ---- next episode ----
  const nextOf = useCallback(
    (season: number, episode: number): { season: number; episode: number } | null => {
      const cur = seasons.find((s) => s.seasonNumber === season);
      if (cur && episode < cur.episodeCount) return { season, episode: episode + 1 };
      const nxt = seasons.find((s) => s.seasonNumber > season);
      return nxt ? { season: nxt.seasonNumber, episode: 1 } : null;
    },
    [seasons],
  );

  const playNext = useCallback(async () => {
    if (!playing || !imdbId || playing.season == null || playing.episode == null) return;
    const nx = nextOf(playing.season, playing.episode);
    if (!nx) return setPlaying(null);
    const list = await fetchSeriesStreams(imdbId, nx.season, nx.episode).catch(() => []);
    const pick = pickNextStream(list, {
      releaseGroup: playing.source.releaseGroup ?? null,
      quality: playing.source.quality,
    });
    select(nx.season, nx.episode);
    if (!pick) return setPlaying(null);
    setPlaying({
      source: toSource(pick),
      season: nx.season,
      episode: nx.episode,
      resumeAt: 0,
    });
  }, [playing, imdbId, nextOf, select]);

  // Sources of the episode being played (for in-player source switching).
  const playingKey = playing
    ? `${mediaType}:${imdbId}:${playing.season ?? sel.season}:${playing.episode ?? sel.episode}`
    : null;
  const playingList = playingKey === key ? sorted : null;

  const pickEpisode = useCallback(
    async (season: number, episode: number) => {
      if (!imdbId) return;
      select(season, episode);
      const list = await fetchSeriesStreams(imdbId, season, episode).catch(() => []);
      const pick = pickNextStream(list, {
        releaseGroup: playing?.source.releaseGroup ?? null,
        quality: playing?.source.quality,
      });
      if (!pick) return setPlaying(null);
      setPlaying({ source: toSource(pick), season, episode, resumeAt: 0 });
    },
    [imdbId, select, playing],
  );

  // Download: resolve on the server, then hand the browser a file URL
  // (Content-Disposition: attachment, resumable with Range).
  const [downloading, setDownloading] = useState<string | null>(null);
  const [dlError, setDlError] = useState<string | null>(null);
  const download = async (key: string, run: () => Promise<Resolved>) => {
    if (!user) {
      router.push(`/${locale}/login?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`);
      return;
    }
    setDownloading(key);
    setDlError(null);
    try {
      const r = await run();
      const a = document.createElement("a");
      a.href = downloadUrl(r);
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setDlError(key);
    } finally {
      setDownloading(null);
    }
  };
  const downloadTorrent = (s: StreamOption) =>
    download(s.infoHash + (s.fileIdx ?? ""), () =>
      resolveTorrent({
        magnet: s.magnet,
        fileIdx: s.fileIdx,
        season: mediaType === "tv" ? sel.season : undefined,
        episode: mediaType === "tv" ? sel.episode : undefined,
      }),
    );
  const downloadDirect = (d: DirectSource) => download(d.id, () => resolveDirect(d.id));

  // Watching needs an account: send guests to login and back here after.
  const start = (source: PlayerSource, resumeAt = 0) => {
    if (!user) {
      const back = `${window.location.pathname}#watch`;
      router.push(`/${locale}/login?next=${encodeURIComponent(back)}`);
      return;
    }
    setPlaying({
      source,
      season: mediaType === "tv" ? sel.season : undefined,
      episode: mediaType === "tv" ? sel.episode : undefined,
      resumeAt,
    });
  };

  // "Continue S1E3 from 12:31"
  const resumeHere =
    progress &&
    (mediaType === "movie" ||
      (progress.season === sel.season && progress.episode === sel.episode))
      ? progress
      : null;
  const resume = () => {
    if (!resumeHere || !sorted?.length) return;
    const same =
      sorted.find((s) => s.infoHash === resumeHere.infoHash) ??
      pickNextStream(sorted, {
        releaseGroup: sorted.find((s) => s.title === resumeHere.releaseName)?.releaseGroup ?? null,
      });
    if (same) start(toSource(same), resumeHere.position);
  };

  if (!imdbId) return null;

  const currentSeason = seasons.find((s) => s.seasonNumber === sel.season);
  const episodeCount = currentSeason?.episodeCount ?? 1;
  const activeQ = qualityCounts.some((x) => x.q === qFilter) ? qFilter : "all";
  const filtered = sorted
    ? activeQ === "all"
      ? sorted
      : sorted.filter((s) => s.quality === activeQ)
    : null;
  const list = filtered ? (expanded ? filtered : filtered.slice(0, VISIBLE)) : [];

  return (
    <section className="space-y-4" dir={locale === "fa" ? "rtl" : "ltr"}>
      {mediaType === "tv" && seasons.length > 0 && !selected && (
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">
            <span className="me-2 opacity-70">{t.season}</span>
            <select
              value={sel.season}
              onChange={(e) => select(Number(e.target.value), 1)}
              className="rounded-xl border border-white/10 bg-surface-2 px-3 py-2 text-white outline-none focus:border-accent/60"
            >
              {seasons.map((s) => (
                <option key={s.seasonNumber} value={s.seasonNumber}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="me-2 opacity-70">{t.episode}</span>
            <select
              value={sel.episode}
              onChange={(e) => select(sel.season, Number(e.target.value))}
              className="rounded-xl border border-white/10 bg-surface-2 px-3 py-2 text-white outline-none focus:border-accent/60"
            >
              {Array.from({ length: episodeCount }, (_, i) => i + 1).map((ep) => (
                <option key={ep} value={ep}>
                  {n(ep)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {resumeHere && sorted && sorted.length > 0 && (
        <button
          onClick={resume}
          className="bg-brand-gradient flex w-full items-center gap-3 rounded-2xl p-3 text-start font-bold text-black shadow-lg shadow-accent/20 transition hover:brightness-110 sm:w-auto sm:px-5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/85 text-white">▶</span>
          <span>
            {t.continueEp}
            {mediaType === "tv" && resumeHere.season
              ? ` · ${t.season} ${n(resumeHere.season)} ${t.episode} ${n(resumeHere.episode ?? 1)}`
              : ""}
            <span className="block text-xs font-medium opacity-80">
              {t.resumeFrom} {formatTime(resumeHere.position, locale)}
            </span>
          </span>
        </button>
      )}

      {directSources.length > 0 && (
        <div className="flex gap-2">
          {(["torrent", "direct"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${
                tab === k ? "bg-white text-black" : "bg-white/[0.07] text-white/70 ring-1 ring-white/10 hover:text-white"
              }`}
            >
              {k === "torrent" ? t.sourcesTorrent : t.sourcesDirect}
            </button>
          ))}
        </div>
      )}

      {tab === "direct" && directSources.length > 0 ? (
        <ul className="space-y-2">
          {directSources.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 ring-1 ring-white/[0.08] transition hover:bg-white/[0.07]">
              <QualityBadge q={d.quality} />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 text-sm font-medium text-white" dir="auto">{d.label}</p>
                <p className="text-xs text-white/50">
                  {d.kind === "dub" ? t.dubbed : d.kind === "sub" ? t.subbed : "CCloud"}
                </p>
              </div>
              <DownloadButton
                label={t.download}
                busy={downloading === d.id}
                failed={dlError === d.id}
                onClick={() => downloadDirect(d)}
              />
              <PlayButton
                label={t.play}
                onClick={() =>
                  start({ magnet: "", fileIdx: null, title: d.fileName, quality: d.quality, directId: d.id })
                }
              />
            </li>
          ))}
        </ul>
      ) : loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/[0.05]" />
          ))}
          <p className="text-sm text-white/50">{t.loadingSources}</p>
        </div>
      ) : list.length > 0 ? (
        <>
          {qualityCounts.length > 1 && (
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="tablist">
              {[{ q: "all", count: sorted?.length ?? 0 }, ...qualityCounts].map(({ q, count }) => (
                <button
                  key={q}
                  role="tab"
                  aria-selected={activeQ === q}
                  onClick={() => {
                    setQFilter(q);
                    setExpanded(false);
                  }}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                    activeQ === q
                      ? "bg-white text-black"
                      : "bg-white/[0.07] text-white/80 ring-1 ring-white/10 hover:bg-white/15"
                  }`}
                >
                  <span dir={/^[\x20-\x7e]+$/.test(qualityLabel(q, locale)) ? "ltr" : undefined}>{qualityLabel(q, locale)}</span>
                  <span className={`text-xs ${activeQ === q ? "text-black/55" : "text-white/45"}`}>{n(count)}</span>
                </button>
              ))}
            </div>
          )}
          <ul className="space-y-2">
            {list.map((s, i) => (
              <li
                key={`${s.infoHash}-${i}`}
                className={`flex items-center gap-3 rounded-2xl px-3 py-3 ring-1 transition hover:bg-white/[0.07] sm:px-4 ${
                  i === 0 ? "bg-accent/[0.07] ring-accent/50" : "bg-white/[0.04] ring-white/[0.08]"
                }`}
              >
                <QualityBadge q={s.quality} />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-medium text-white" dir="ltr" style={{ textAlign: locale === "fa" ? "right" : "left" }}>
                    {s.title}
                  </p>
                  <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-white/55">
                    {i === 0 && <span className="font-bold text-accent-2">★ {t.recommended}</span>}
                    {s.seeders != null && (
                      <span className="text-emerald-400">
                        ▲ {n(s.seeders)} {t.seeders}
                      </span>
                    )}
                    {s.size && <span dir="ltr">{s.size}</span>}
                    {s.source && <span>{s.source}</span>}
                    {!s.browserFriendly && <span className="text-amber-400">⚙ {t.needsConversion}</span>}
                  </p>
                </div>
                <DownloadButton
                  label={t.download}
                  busy={downloading === s.infoHash + (s.fileIdx ?? "")}
                  failed={dlError === s.infoHash + (s.fileIdx ?? "")}
                  onClick={() => downloadTorrent(s)}
                />
                <PlayButton label={t.play} onClick={() => start(toSource(s))} />
              </li>
            ))}
          </ul>
          {filtered && filtered.length > VISIBLE && (
            <button onClick={() => setExpanded((x) => !x)} className="text-sm font-semibold text-accent-2 hover:underline">
              {expanded ? t.showLess : `${t.showAll} (${n(filtered.length)})`}
            </button>
          )}
        </>
      ) : (
        <p className="rounded-2xl bg-white/[0.04] p-5 text-sm text-white/60 ring-1 ring-white/[0.06]">{t.noSources}</p>
      )}

      {playing && (
        <Player
          key={`${playing.source.magnet || playing.source.directId || playing.source.url}:${playing.season}:${playing.episode}`}
          source={playing.source}
          media={{
            tmdbId: info.tmdbId,
            mediaType,
            imdbId,
            title: info.title,
            posterUrl: info.posterUrl,
            backdropUrl: info.backdropUrl,
            logoUrl: info.logoUrl,
            season: playing.season,
            episode: playing.episode,
          }}
          locale={locale}
          resumeAt={playing.resumeAt}
          onClose={() => setPlaying(null)}
          hasNext={
            mediaType === "tv" &&
            playing.season != null &&
            !!nextOf(playing.season, playing.episode ?? 1)
          }
          onNext={playNext}
          alternatives={(playingList ?? []).slice(0, 25).map((s) => ({
            source: toSource(s),
            quality: s.quality,
            seeders: s.seeders,
            size: s.size,
            friendly: s.browserFriendly,
          }))}
          skipPreroll={playing.adSeen}
          onSwitchSource={(src, position) =>
            setPlaying((p) => (p ? { ...p, source: src, resumeAt: position, adSeen: true } : p))
          }
          seasons={seasons}
          onPickEpisode={pickEpisode}
        />
      )}
    </section>
  );
}

const QUALITY_ORDER = ["1080p", "720p", "SD", "CAM", "Other"];

function qualityLabel(q: string, locale: Locale): string {
  const fa = locale === "fa";
  switch (q) {
    case "all":
      return fa ? "همه" : "All";
    case "SD":
      return "480p";
    case "CAM":
      return fa ? "پرده‌ای (CAM)" : "CAM";
    case "Other":
      return fa ? "نامشخص" : "Unknown";
    default:
      return q;
  }
}

function toSource(s: StreamOption): PlayerSource {
  return {
    magnet: s.magnet,
    fileIdx: s.fileIdx,
    title: s.title,
    releaseGroup: s.releaseGroup,
    quality: s.quality,
  };
}

function QualityBadge({ q }: { q: string }) {
  const hi = q === "4K" || q === "1080p";
  return (
    <span
      className={`shrink-0 rounded-md px-2 py-1 text-xs font-extrabold ${
        hi ? "bg-brand-gradient text-black" : "bg-white/10 text-white"
      }`}
      dir="ltr"
    >
      {q}
    </span>
  );
}

function DownloadButton({
  label,
  busy,
  failed,
  onClick,
}: {
  label: string;
  busy: boolean;
  failed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      aria-label={label}
      title={label}
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-1 transition disabled:cursor-wait ${
        failed
          ? "bg-rose-500/15 text-rose-300 ring-rose-400/40"
          : "bg-white/[0.06] text-white/80 ring-white/15 hover:bg-white/15 hover:text-white"
      }`}
    >
      {busy ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/25 border-t-white" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
      )}
    </button>
  );
}

function PlayButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 rounded-full bg-white px-4 py-2 text-xs font-bold text-black transition hover:bg-accent hover:text-white focus-visible:ring-2 focus-visible:ring-accent"
    >
      ▶ {label}
    </button>
  );
}
