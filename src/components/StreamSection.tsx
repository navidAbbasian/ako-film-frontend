"use client";

import { useEffect, useState } from "react";
import {
  fetchMovieStreams,
  fetchSeriesStreams,
  type Season,
  type StreamOption,
} from "@/lib/api";
import type { Dict } from "@/lib/i18n";
import { Player } from "./Player";

export function StreamSection({
  mediaType,
  imdbId,
  seasons,
  dict,
}: {
  mediaType: "movie" | "tv";
  imdbId: string | null;
  seasons: Season[];
  dict: Dict;
}) {
  const [season, setSeason] = useState(seasons[0]?.seasonNumber ?? 1);
  const [episode, setEpisode] = useState(1);
  const [result, setResult] = useState<{
    key: string;
    data: StreamOption[];
  } | null>(null);
  const [playing, setPlaying] = useState<StreamOption | null>(null);

  // Movies: load once. Series: reload when season/episode changes.
  const key = `${mediaType}:${imdbId}:${season}:${episode}`;
  const loading = !!imdbId && result?.key !== key;
  const streams = result?.key === key ? result.data : null;

  useEffect(() => {
    if (!imdbId) return;
    let cancelled = false;
    const request =
      mediaType === "movie"
        ? fetchMovieStreams(imdbId)
        : fetchSeriesStreams(imdbId, season, episode);
    request
      .catch((): StreamOption[] => [])
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      });
    return () => {
      cancelled = true;
    };
  }, [imdbId, mediaType, season, episode, key]);

  if (!imdbId) return null;

  const currentSeason = seasons.find((s) => s.seasonNumber === season);
  const episodeCount = currentSeason?.episodeCount ?? 1;

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-bold">{dict.streams.title}</h2>

      {mediaType === "tv" && seasons.length > 0 && (
        <div className="flex flex-wrap gap-3">
          <label className="text-sm">
            <span className="me-2 text-muted">{dict.streams.season}</span>
            <select
              value={season}
              onChange={(e) => {
                setSeason(Number(e.target.value));
                setEpisode(1);
              }}
              className="rounded-lg border border-border bg-surface px-3 py-1.5"
            >
              {seasons.map((s) => (
                <option key={s.seasonNumber} value={s.seasonNumber}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="me-2 text-muted">{dict.streams.episode}</span>
            <select
              value={episode}
              onChange={(e) => setEpisode(Number(e.target.value))}
              className="rounded-lg border border-border bg-surface px-3 py-1.5"
            >
              {Array.from({ length: episodeCount }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {loading ? (
        <p className="text-muted">{dict.streams.loading}</p>
      ) : streams && streams.length > 0 ? (
        <ul className="space-y-2">
          {streams.map((s, i) => (
            <StreamRow
              key={`${s.infoHash}-${i}`}
              stream={s}
              dict={dict}
              onPlay={() => setPlaying(s)}
            />
          ))}
        </ul>
      ) : (
        <p className="text-muted">{dict.streams.none}</p>
      )}

      {playing && (
        <Player
          magnet={playing.magnet}
          fileIdx={playing.fileIdx}
          title={playing.title}
          dict={dict}
          onClose={() => setPlaying(null)}
        />
      )}
    </section>
  );
}

function StreamRow({
  stream,
  dict,
  onPlay,
}: {
  stream: StreamOption;
  dict: Dict;
  onPlay: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(stream.magnet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3">
      <span className="rounded bg-accent/20 px-2 py-0.5 text-xs font-bold text-accent-soft">
        {stream.quality}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-sm">{stream.title}</p>
        <p className="text-xs text-muted">
          {stream.seeders != null && (
            <span className="text-emerald-400">
              ▲ {stream.seeders} {dict.streams.seeders}
            </span>
          )}
          {stream.size && <span> · {stream.size}</span>}
          {stream.source && <span> · {stream.source}</span>}
        </p>
      </div>
      <button
        onClick={onPlay}
        className="shrink-0 rounded-full bg-accent px-4 py-1 text-xs font-semibold text-white hover:bg-accent-soft"
      >
        ▶ {dict.player.play}
      </button>
      <button
        onClick={copy}
        className="shrink-0 rounded-full border border-border px-3 py-1 text-xs hover:border-accent"
      >
        {copied ? dict.streams.copied : dict.streams.copyMagnet}
      </button>
    </li>
  );
}
