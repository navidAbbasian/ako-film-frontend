"use client";

/* eslint-disable @next/next/no-img-element -- stills/backdrops inside the player are decorative */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Locale } from "@/lib/i18n";
import { fetchSeason, type Season, type SeasonDetail } from "@/lib/api";
import {
  ApiError,
  downloadUrl,
  liveUrl,
  subtitleSrtUrl,
  parseSubtitleFile,
  playStatus,
  probe as probeApi,
  rawUrl,
  hlsUrl,
  shouldUseHls,
  isAppleBrowser,
  seekPoint,
  resolve as resolveApi,
  resolveDirect,
  searchSubtitles,
  subtitleCues,
  type Cue,
  type PlayStatus,
  type Probe,
  type Resolved,
  type SubtitleOption,
} from "@/lib/play-api";
import { saveProgress } from "@/lib/library";
import { formatTime, playerDict, toFaDigits, type PlayerDict } from "@/lib/player-i18n";
import { reportClientError } from "@/lib/report-error";
import { adMediaUrl, fetchAdConfig, fetchAds, reportAdEvent, type Ad, type AdConfig } from "@/lib/ads";

export interface PlayerSource {
  magnet: string;
  fileIdx: number | null;
  title: string; // release / file name
  releaseGroup?: string | null;
  quality?: string;
  /** Plain HTTP video URL (played as-is) instead of a torrent. */
  url?: string;
  /** Direct (CCloud) source id — played through /api/direct/:id/*. */
  directId?: string;
}

export interface PlayerAlternative {
  source: PlayerSource;
  quality: string;
  seeders: number | null;
  size: string | null;
  friendly: boolean;
}

export interface PlayerMedia {
  tmdbId: number;
  mediaType: "movie" | "tv";
  imdbId: string | null;
  title: string;
  posterUrl?: string | null;
  backdropUrl?: string | null;
  logoUrl?: string | null;
  season?: number;
  episode?: number;
}

type Phase = "resolving" | "probing" | "ready" | "error";
type Page = "root" | "speed" | "subs" | "subStyle" | "audio" | "source" | "info" | "download";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SUB_SIZES = [0.8, 1, 1.25, 1.5, 1.8];
const SUB_COLORS = ["#ffffff", "#ffe066", "#7df9ff", "#b8f5a0", "#ffb3c7"];
const PREFS_KEY = "ako_player_prefs";

interface Prefs {
  size?: number;
  color?: string;
  bg?: boolean;
  volume?: number;
  rate?: number;
}
function loadPrefs(): Prefs {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Prefs;
  } catch {
    return {};
  }
}

/**
 * Full-screen web player.
 * - direct: <video> on the raw torrent file (native Range seeking)
 * - remux/transcode: ffmpeg fMP4 from `offset`; seeking reloads at a new
 *   offset, so the real time = offset + video.currentTime
 * Subtitles are drawn by us so sync/size/color work with that offset.
 */
export function Player({
  source,
  media,
  locale,
  resumeAt = 0,
  onClose,
  onNext,
  hasNext = false,
  alternatives = [],
  onSwitchSource,
  seasons = [],
  onPickEpisode,
  skipPreroll = false,
}: {
  source: PlayerSource;
  media: PlayerMedia;
  locale: Locale;
  resumeAt?: number;
  onClose: () => void;
  onNext?: () => void;
  hasNext?: boolean;
  alternatives?: PlayerAlternative[];
  onSwitchSource?: (source: PlayerSource, position: number) => void;
  seasons?: Season[];
  onPickEpisode?: (season: number, episode: number) => void;
  /** Don't show the pre-roll again (e.g. when switching source mid-playback). */
  skipPreroll?: boolean;
}) {
  const t = playerDict(locale);
  const fa = locale === "fa";
  const n = useCallback((x: number | string) => (fa ? toFaDigits(x) : String(x)), [fa]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [prefs] = useState(loadPrefs);

  const [phase, setPhase] = useState<Phase>(source.url ? "ready" : "resolving");
  const [errorMsg, setErrorMsg] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [res, setRes] = useState<Resolved | null>(null);
  const [info, setInfo] = useState<Probe | null>(
    source.url ? { duration: 0, video: null, audio: [], mode: "direct", ffmpeg: false } : null,
  );
  const [status, setStatus] = useState<PlayStatus | null>(null);

  const [offset, setOffset] = useState(0);
  const [audioIdx, setAudioIdx] = useState(0);
  const [forceLive, setForceLive] = useState(false);
  const [src, setSrc] = useState<string | null>(source.url ?? null);

  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(prefs.volume ?? 1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(prefs.rate ?? 1);
  const [showUi, setShowUi] = useState(true);
  const [menu, setMenu] = useState<Page | null>(null);
  const [episodesOpen, setEpisodesOpen] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [hover, setHover] = useState<{ x: number; time: number } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const [ripple, setRipple] = useState<{ side: "l" | "r"; id: number } | null>(null);

  // Subtitles
  const [subs, setSubs] = useState<SubtitleOption[] | null>(null);
  const [subId, setSubId] = useState<string | null>(null);
  const [cues, setCues] = useState<Cue[] | null>(null);
  const [subErr, setSubErr] = useState(false);
  const [subDelay, setSubDelay] = useState(0);
  const [subSize, setSubSize] = useState(prefs.size ?? 1);
  const [subColor, setSubColor] = useState(prefs.color ?? SUB_COLORS[0]);
  const [subBg, setSubBg] = useState(prefs.bg ?? true);
  const [nextCountdown, setNextCountdown] = useState<number | null>(null);

  // Ads: a pre-roll video before the main video starts (skippable after
  // `skipAfterSeconds`), and closable banner cards over the video.
  const [prerollAd, setPrerollAd] = useState<Ad | null>(null);
  const [adTime, setAdTime] = useState(0);
  const [adDuration, setAdDuration] = useState(0);
  const [adBlocked, setAdBlocked] = useState(false); // autoplay was refused → show a play button
  const adVideoRef = useRef<HTMLVideoElement>(null);
  const adImpression = useRef(false);
  const [banners, setBanners] = useState<Ad[]>([]);
  /** Banner cards currently on screen (one square + one rectangle at most). */
  const [shownBanners, setShownBanners] = useState<Ad[]>([]);
  const [closedBanners, setClosedBanners] = useState<string[]>([]);
  /**
   * Banners are scheduled by the viewer's *watch time* (seconds actually
   * played), not by the film position: seeking never changes the countdown.
   * `nextBannerAt` = watch time at which the next banner appears;
   * null = not scheduled (waiting for the current banner to be closed / off).
   */
  const [watchTime, setWatchTime] = useState(0);
  const watchTimeRef = useRef(0);
  const nextBannerAt = useRef<number | null>(null);
  const adConfigRef = useRef<AdConfig>({
    prerollEnabled: true,
    bannersEnabled: true,
    squareBannersEnabled: true,
    rectangleBannersEnabled: true,
    bannerIntervalMinutes: 0,
    bannerDurationSeconds: 0,
  });
  // The main video waits while ads are being fetched / the pre-roll is playing.
  const blockMainRef = useRef(true);
  const mainReadyRef = useRef(false);
  const adRef = useRef<Ad | null>(null);
  useEffect(() => {
    adRef.current = prerollAd;
  }, [prerollAd]);

  // HLS (iOS/Safari or forced): the player seeks natively on a full
  // timeline, so it's not "live" (no offset bookkeeping).
  const [useHls, setUseHls] = useState(false);
  const live = !!info && !useHls && (info.mode !== "direct" || forceLive);
  const restoreAt = useRef<number | null>(null);
  // Safari/iOS play HLS themselves; elsewhere (testing / later rollout) hls.js.
  const [nativeHls] = useState(
    () =>
      typeof document !== "undefined" &&
      isAppleBrowser() &&
      document.createElement("video").canPlayType("application/vnd.apple.mpegurl") !== "",
  );

  useEffect(() => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ size: subSize, color: subColor, bg: subBg, volume, rate }),
    );
  }, [subSize, subColor, subBg, volume, rate]);

  const flash = useCallback((text: string) => setToast({ text, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 900);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (!ripple) return;
    const id = setTimeout(() => setRipple(null), 600);
    return () => clearTimeout(id);
  }, [ripple]);

  // Start the main video once metadata is in and no ad is in the way.
  const maybeStartMain = useCallback(() => {
    if (blockMainRef.current) return;
    const v = videoRef.current;
    if (!v || !mainReadyRef.current) return;
    v.play().catch(() => setPlaying(false));
  }, []);

  // Load ad settings + ads once when the player opens.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const cfg = await fetchAdConfig();
      if (cancelled) return;
      adConfigRef.current = cfg;
      // Banners right at the start (interval 0, for testing) or every N
      // minutes of watch time.
      const interval = cfg.bannerIntervalMinutes;
      if (cfg.bannersEnabled && (cfg.squareBannersEnabled || cfg.rectangleBannersEnabled)) {
        nextBannerAt.current = interval > 0 ? interval * 60 : 0;
      }
      const list = await fetchAds("banner");
      if (cancelled) return;
      setBanners(list);
      if (skipPreroll) {
        blockMainRef.current = false;
        maybeStartMain();
        return;
      }
      const prerolls = cfg.prerollEnabled ? await fetchAds("preroll") : [];
      if (cancelled) return;
      if (prerolls.length) {
        blockMainRef.current = true;
        videoRef.current?.pause(); // in case it already started
        setPrerollAd(prerolls[0]);
      } else {
        blockMainRef.current = false;
        maybeStartMain();
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per player
  }, []);

  const finishAd = useCallback((type: "skip" | "complete") => {
    const ad = adRef.current;
    if (!ad) return;
    reportAdEvent(ad.id, type);
    adRef.current = null;
    setPrerollAd(null);
    blockMainRef.current = false;
    maybeStartMain();
  }, [maybeStartMain]);

  // ---- 1. resolve torrent → 2. probe codecs ----
  useEffect(() => {
    if (source.url) return;
    let cancelled = false;
    (source.directId
      ? resolveDirect(source.directId)
      : resolveApi({
          magnet: source.magnet,
          fileIdx: source.fileIdx,
          season: media.season,
          episode: media.episode,
        })
    )
      .then(async (r) => {
        if (cancelled) return;
        setRes(r);
        setPhase("probing");
        const p = await probeApi(r);
        if (cancelled) return;
        setInfo(p);
        if (p.duration) setDuration(p.duration);
        const start = Math.max(0, resumeAt - 3);
        if (p.mode === "direct") {
          setOffset(0);
          setSrc(rawUrl(r));
        } else if (shouldUseHls(p)) {
          setUseHls(true);
          setOffset(0);
          setSrc(hlsUrl(r, 0));
        } else {
          const real = await seekPoint(r, start);
          if (cancelled) return;
          setOffset(real);
          setTime(real);
          setSrc(liveUrl(r, real, 0));
        }
        setPhase("ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const st = err instanceof ApiError ? err.status : 0;
        setErrorMsg(
          st === 401
            ? t.needLogin
            : st === 429
              ? t.tooMany
              : st === 503 && /busy/i.test((err as Error).message)
                ? t.busy
                : source.directId
                  ? t.unreachable
                  : t.error,
        );
        setPhase("error");
        if (st !== 401 && st !== 429) {
          reportClientError(`play failed (${st || "network"}): ${(err as Error).message}`, "player", { url: source.title });
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only on a new source/retry
  }, [source.magnet, source.fileIdx, source.url, source.directId, media.season, media.episode, attempt]);

  const resumed = useRef(false);

  // Stall guard: playing, data buffered ahead, but the clock hasn't moved
  // for ~3 s (seen with some MSE/HLS decoders) → nudge it forward a hair.
  useEffect(() => {
    if (phase !== "ready") return;
    let last = -1;
    let still = 0;
    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.paused || v.seeking || v.ended) {
        still = 0;
        return;
      }
      const t = v.currentTime;
      let ahead = 0;
      for (let i = 0; i < v.buffered.length; i++) {
        if (v.buffered.start(i) <= t + 0.3 && v.buffered.end(i) > t) ahead = v.buffered.end(i) - t;
      }
      still = Math.abs(t - last) < 0.01 && ahead > 1 ? still + 1 : 0;
      last = t;
      if (still >= 3) {
        still = 0;
        v.currentTime = t + 0.1;
      }
    }, 1000);
    return () => clearInterval(id);
  }, [phase, src]);

  // hls.js for browsers without native HLS (loaded only when needed).
  useEffect(() => {
    if (!useHls || nativeHls || !src) return;
    const v = videoRef.current;
    if (!v) return;
    let cancelled = false;
    let instance: { destroy(): void } | null = null;
    void import("hls.js").then(({ default: Hls }) => {
      if (cancelled) return;
      if (!Hls.isSupported()) {
        v.src = src;
        return;
      }
      const h = new Hls({ maxBufferLength: 30, backBufferLength: 60 });
      instance = h;
      h.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          h.recoverMediaError();
          return;
        }
        const code = (data.response as { code?: number } | undefined)?.code;
        setErrorMsg(code === 503 ? t.busy : t.error);
        setPhase("error");
        reportClientError(`hls ${data.type}: ${data.details ?? code ?? 'fatal'}`, "player", { url: source.title });
      });
      h.loadSource(src);
      h.attachMedia(v);
    });
    return () => {
      cancelled = true;
      instance?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- t is stable per locale
  }, [useHls, nativeHls, src]);
  const seekReq = useRef(0);
  const [pendingSeek, setPendingSeek] = useState<number | null>(null);

  // ---- download status ----
  useEffect(() => {
    if (!res) return;
    const tick = () => playStatus(res).then(setStatus).catch(() => undefined);
    tick();
    const id = setInterval(tick, 2500);
    return () => clearInterval(id);
  }, [res]);

  // ---- subtitles ----
  const ready = !!res || (!!source.url && phase === "ready");
  useEffect(() => {
    if (!ready || !media.imdbId) return;
    let cancelled = false;
    searchSubtitles({
      type: media.mediaType === "tv" ? "series" : "movie",
      imdbId: media.imdbId,
      season: media.season,
      episode: media.episode,
      release: res?.fileName ?? source.title,
      langs: fa ? "fa,en" : "en,fa",
    })
      .then(({ subtitles }) => {
        if (cancelled) return;
        setSubs(subtitles);
        const best = subtitles.find((s) => s.lang === (fa ? "fa" : "en"));
        if (best) setSubId(best.id);
      })
      .catch(() => !cancelled && setSubs([]));
    return () => {
      cancelled = true;
    };
  }, [ready, res, source.title, media.imdbId, media.mediaType, media.season, media.episode, fa]);

  const chooseSub = (id: string | null) => {
    setSubId(id);
    setCues(null);
    setSubErr(false);
  };
  useEffect(() => {
    if (!subId || subId === "local") return;
    let cancelled = false;
    subtitleCues(subId)
      .then((c) => !cancelled && setCues(c))
      .catch(() => !cancelled && setSubErr(true));
    return () => {
      cancelled = true;
    };
  }, [subId]);

  // ---- progress saving ----
  const timeRef = useRef(0);
  const durRef = useRef(0);
  useEffect(() => {
    timeRef.current = time;
    durRef.current = duration;
  }, [time, duration]);
  const persist = useCallback(() => {
    if (!ready) return;
    void saveProgress({
      mediaType: media.mediaType,
      tmdbId: media.tmdbId,
      imdbId: media.imdbId,
      title: media.title,
      posterUrl: media.posterUrl,
      backdropUrl: media.backdropUrl,
      season: media.season ?? null,
      episode: media.episode ?? null,
      position: timeRef.current,
      duration: durRef.current,
      infoHash: res?.infoHash ?? null,
      releaseName: source.title,
    });
  }, [ready, res, media, source.title]);
  useEffect(() => {
    if (!ready) return;
    const id = setInterval(persist, 15000);
    return () => {
      clearInterval(id);
      persist();
    };
  }, [ready, persist]);

  // ---- video events ----
  const onTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    if (pendingSeek !== null) return; // ignore the old position until the seek lands
    setTime(offset + v.currentTime);
    if (v.buffered.length) setBufferedEnd(offset + v.buffered.end(v.buffered.length - 1));
    if (!info?.duration && Number.isFinite(v.duration)) setDuration(v.duration);
  };
  const onLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    if (restoreAt.current != null) {
      v.currentTime = restoreAt.current; // e.g. after switching the HLS audio track
      restoreAt.current = null;
    } else if (!live && !resumed.current && resumeAt > 5) v.currentTime = Math.max(0, resumeAt - 3);
    resumed.current = true;
    setPendingSeek(null); // new stream is in (even if autoplay gets blocked)
    v.volume = volume;
    v.muted = muted;
    v.playbackRate = rate;
    mainReadyRef.current = true;
    maybeStartMain();
  };
  const onEnded = () => {
    persist();
    if (hasNext && onNext) setNextCountdown(8);
  };

  // Watch time: only counts while the main video is really playing (not
  // paused, not buffering, not during the pre-roll) — seeking doesn't touch it.
  useEffect(() => {
    if (phase !== "ready" || prerollAd || !playing) return;
    const id = setInterval(() => {
      const v = videoRef.current;
      if (!v || v.paused || v.seeking || v.readyState < 3) return;
      watchTimeRef.current += 1;
      setWatchTime(watchTimeRef.current);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, prerollAd, playing]);

  // When every banner on screen is closed → hide it and restart the timer
  // for the next banner (counted in watch time from now).
  useEffect(() => {
    if (!shownBanners.length) return;
    if (!shownBanners.every((b) => closedBanners.includes(b.id))) return;
    const interval = adConfigRef.current.bannerIntervalMinutes;
    nextBannerAt.current = interval > 0 ? watchTimeRef.current + interval * 60 : null;
    queueMicrotask(() => setShownBanners([]));
  }, [closedBanners, shownBanners]);

  // Banners appear once the accumulated watch time reaches `bannerIntervalMinutes`
  // (0 = right at the start, for testing): one square card (bottom-left) and
  // one wide bar (bottom).
  useEffect(() => {
    if (phase !== "ready" || prerollAd || !banners.length) return;
    const cfg = adConfigRef.current;
    const bannersOn = (cfg.squareBannersEnabled || cfg.rectangleBannersEnabled) && cfg.bannersEnabled;
    if (!bannersOn || nextBannerAt.current == null || watchTime < nextBannerAt.current) return;
    if (shownBanners.length) return;
    nextBannerAt.current = null; // restarted when the banner is closed
    // each banner shape can be switched off on its own in the admin panel
    const square = cfg.squareBannersEnabled ? (banners.find((b) => b.placement === "square") ?? null) : null;
    const rectangle = cfg.rectangleBannersEnabled ? (banners.find((b) => b.placement !== "square") ?? null) : null;
    const pick = [square, rectangle].filter((b): b is Ad => b !== null);
    if (!pick.length) return;
    // (deferred: the state update happens outside this effect's synchronous body)
    queueMicrotask(() => {
      setClosedBanners([]);
      setShownBanners(pick);
    });
  }, [watchTime, phase, prerollAd, banners, shownBanners.length]);

  // Each time a banner is put on screen it counts as one impression.
  useEffect(() => {
    for (const b of shownBanners) reportAdEvent(b.id, "impression");
  }, [shownBanners]);

  // Optional auto-hide (settings.bannerDurationSeconds; 0 = until closed).
  useEffect(() => {
    if (!shownBanners.length) return;
    const secs = adConfigRef.current.bannerDurationSeconds;
    if (secs <= 0) return;
    const id = setTimeout(() => {
      const interval = adConfigRef.current.bannerIntervalMinutes;
      nextBannerAt.current = interval > 0 ? watchTimeRef.current + interval * 60 : null;
      setShownBanners([]);
    }, secs * 1000);
    return () => clearTimeout(id);
  }, [shownBanners]);

  useEffect(() => {
    if (nextCountdown == null) return;
    const id = setTimeout(() => {
      if (nextCountdown <= 1) {
        setNextCountdown(null);
        onNext?.();
      } else setNextCountdown(nextCountdown - 1);
    }, 1000);
    return () => clearTimeout(id);
  }, [nextCountdown, onNext]);

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.volume = volume;
      v.muted = muted;
      v.playbackRate = rate;
    }
    const a = adVideoRef.current;
    if (a) {
      a.volume = volume;
      a.muted = muted;
    }
  }, [volume, muted, rate, src, prerollAd]);

  // ---- controls ----
  const seekTo = useCallback(
    (target: number) => {
      const v = videoRef.current;
      if (!v) return;
      target = Math.max(0, Math.min(target, (duration || Infinity) - 1));
      setTime(target);
      // Hold the bar at the new spot until the video really plays from there
      // (the old stream keeps sending timeupdates meanwhile).
      setPendingSeek(target);
      if (!live) {
        v.currentTime = target;
        return;
      }
      const rel = target - offset;
      for (let i = 0; i < v.buffered.length; i++) {
        if (rel >= v.buffered.start(i) && rel <= v.buffered.end(i)) {
          v.currentTime = rel;
          return;
        }
      }
      if (!res) return;
      setWaiting(true);
      v.pause(); // stop the old position's picture/sound while the new one loads
      // Ask where the stream will really start (keyframe), then load it there.
      const req = ++seekReq.current;
      void seekPoint(res, target).then((real) => {
        if (req !== seekReq.current) return; // a newer seek superseded this one
        setOffset(real);
        setTime(real);
        setPendingSeek(real);
        setSrc(liveUrl(res, real, audioIdx));
      });
    },
    [res, live, offset, duration, audioIdx],
  );

  const togglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  }, []);

  const toggleFullscreen = useCallback(() => {
    const box = boxRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (box?.requestFullscreen) {
      box
        .requestFullscreen()
        .then(() => {
          // Phones: rotate to landscape where allowed.
          const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
          o.lock?.("landscape").catch(() => undefined);
        })
        .catch(() => v?.webkitEnterFullscreen?.());
    } else {
      v?.webkitEnterFullscreen?.();
    }
  }, []);
  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const togglePip = async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await v.requestPictureInPicture();
    } catch {
      /* unsupported */
    }
  };
  const pipSupported = typeof document !== "undefined" && "pictureInPictureEnabled" in document;

  const chooseAudio = (idx: number) => {
    if (!res) return;
    if (info && (useHls || shouldUseHls({ ...info, mode: "remux" }))) {
      // HLS: same timeline, new audio rendition — reload and come back here.
      setAudioIdx(idx);
      setUseHls(true);
      setMenu(null);
      setWaiting(true);
      restoreAt.current = time;
      setOffset(0);
      setSrc(hlsUrl(res, idx));
      return;
    }
    setAudioIdx(idx);
    setForceLive(true);
    setWaiting(true);
    setMenu(null);
    const req = ++seekReq.current;
    void seekPoint(res, time).then((real) => {
      if (req !== seekReq.current) return;
      setOffset(real);
      setTime(real);
      setSrc(liveUrl(res, real, idx));
    });
  };

  const onUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const c = await parseSubtitleFile(file);
      setSubId("local");
      setCues(c);
      setSubErr(false);
      setMenu(null);
    } catch {
      setSubErr(true);
    }
  };

  const changeVolume = useCallback(
    (v: number) => {
      const x = Math.max(0, Math.min(1, v));
      setVolume(x);
      setMuted(x === 0);
      flash(`${t.volume} ${n(Math.round(x * 100))}٪`.replace("٪", fa ? "٪" : "%"));
    },
    [flash, n, t.volume, fa],
  );

  // Auto-hide controls
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wake = useCallback(() => {
    setShowUi(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setShowUi(false), 3500);
  }, []);
  useEffect(() => {
    hideTimer.current = setTimeout(() => setShowUi(false), 3500);
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  // Keyboard + TV remote
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "SELECT") return;
      const onButton = tag === "BUTTON";
      wake();
      if (adRef.current && e.key !== "f" && e.key !== "m") return; // the ad overlay handles input
      switch (e.key) {
        case " ":
        case "k":
        case "MediaPlayPause":
          if (onButton && e.key === " ") return;
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          if (onButton || menu) return;
          e.preventDefault();
          seekTo(time - 10);
          setRipple({ side: "l", id: Date.now() });
          break;
        case "ArrowRight":
          if (onButton || menu) return;
          e.preventDefault();
          seekTo(time + 10);
          setRipple({ side: "r", id: Date.now() });
          break;
        case "ArrowUp":
          if (menu) return;
          e.preventDefault();
          changeVolume(volume + 0.1);
          break;
        case "ArrowDown":
          if (menu) return;
          e.preventDefault();
          changeVolume(volume - 0.1);
          break;
        case "f":
          toggleFullscreen();
          break;
        case "m":
          setMuted((x) => !x);
          break;
        case "c":
          if (subId) chooseSub(null);
          else if (subs?.[0]) chooseSub(subs[0].id);
          break;
        case "n":
          if (hasNext) onNext?.();
          break;
        case "Escape":
        case "Backspace":
        case "BrowserBack":
          if (menu) setMenu(null);
          else if (episodesOpen) setEpisodesOpen(false);
          else if (!document.fullscreenElement) onClose();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Lock page scroll while open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Tap handling: single tap = toggle UI (touch) / play (mouse);
  // double tap on a side = ±10s.
  const lastTap = useRef<{ t: number; x: number } | null>(null);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSurfacePointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== "ready") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const now = Date.now();
    const prev = lastTap.current;
    if (prev && now - prev.t < 300 && Math.abs(prev.x - x) < 0.2 && (x < 0.4 || x > 0.6)) {
      if (tapTimer.current) clearTimeout(tapTimer.current);
      lastTap.current = null;
      const side = x < 0.5 ? "l" : "r";
      seekTo(time + (side === "l" ? -10 : 10));
      setRipple({ side, id: now });
      return;
    }
    lastTap.current = { t: now, x };
    if (tapTimer.current) clearTimeout(tapTimer.current);
    const touch = e.pointerType !== "mouse";
    tapTimer.current = setTimeout(() => {
      if (menu || episodesOpen) {
        setMenu(null);
        setEpisodesOpen(false);
      } else if (touch) {
        if (showUi) setShowUi(false);
        else wake();
      } else togglePlay();
    }, touch ? 260 : 200);
  };

  // ---- current subtitle line ----
  const cueText = useMemo(() => {
    if (!cues || !subId) return null;
    const at = time - subDelay;
    let lo = 0;
    let hi = cues.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (cues[mid].s <= at) {
        idx = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    const lines: string[] = [];
    for (let i = idx; i >= 0 && i > idx - 4; i--) {
      if (cues[i].s <= at && cues[i].e >= at) lines.unshift(cues[i].t);
    }
    return lines.length ? lines.join("\n") : null;
  }, [cues, subId, time, subDelay]);

  const shown = dragging ?? pendingSeek ?? time;
  const pct = duration ? Math.min(100, (shown / duration) * 100) : 0;
  const bufPct = duration ? Math.min(100, (bufferedEnd / duration) * 100) : 0;
  const uiVisible = showUi || !playing || menu !== null || episodesOpen || phase !== "ready";
  const modeLabel = info
    ? live && info.mode === "direct"
      ? t.modeRemux
      : { direct: t.modeDirect, remux: t.modeRemux, transcode: t.modeTranscode }[info.mode]
    : "";
  const currentSub = subs?.find((s) => s.id === subId);
  const episodeLabel =
    media.mediaType === "tv" && media.season && media.episode
      ? `${t.season} ${n(media.season)} · ${t.episode} ${n(media.episode)}`
      : null;
  const loadingText =
    phase === "resolving" ? t.connecting : phase === "probing" ? t.probing : t.buffering;

  // Portal to <body>: an ancestor with a transform (e.g. the episode side
  // panel) would otherwise turn `fixed inset-0` into "fill that ancestor".
  return createPortal(
    <div
      ref={boxRef}
      data-ako-player
      className="fixed inset-0 z-[100] select-none overflow-hidden bg-black text-white"
      onMouseMove={wake}
      dir="ltr"
      style={{ cursor: uiVisible ? "default" : "none" }}
    >
      {/* Backdrop while loading */}
      {phase !== "ready" && media.backdropUrl && (
        <img
          src={media.backdropUrl}
          alt=""
          className="absolute inset-0 h-full w-full scale-105 object-cover opacity-40 blur-sm"
        />
      )}

      {src && (
        <video
          key={src}
          ref={videoRef}
          src={useHls && !nativeHls ? undefined : src}
          className="absolute inset-0 h-full w-full"
          playsInline
          onTimeUpdate={onTimeUpdate}
          onProgress={onTimeUpdate}
          onLoadedMetadata={onLoadedMetadata}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onWaiting={() => setWaiting(true)}
          onPlaying={() => {
            setWaiting(false);
            setPendingSeek(null);
          }}
          onSeeked={() => setPendingSeek(null)}
          onCanPlay={() => setWaiting(false)}
          onEnded={onEnded}
          onError={() => {
            if (phase === "ready") {
              setErrorMsg(t.error);
              setPhase("error");
              reportClientError(`video element error ${videoRef.current?.error?.code ?? "?"} (${videoRef.current?.error?.message ?? ""})`, "player", { url: source.title });
            }
          }}
        />
      )}

      {/* Tap surface (above video, below controls) */}
      <div
        className="absolute inset-0"
        onPointerUp={onSurfacePointer}
        onDoubleClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - rect.left) / rect.width;
          if (x > 0.35 && x < 0.65) toggleFullscreen();
        }}
      />

      {/* Double-tap ripples */}
      {ripple && (
        <div
          key={ripple.id}
          className={`pointer-events-none absolute inset-y-0 flex w-2/5 items-center justify-center ${
            ripple.side === "l" ? "left-0 rounded-r-[50%]" : "right-0 rounded-l-[50%]"
          } animate-[ako-fade_0.6s_ease-out_forwards] bg-white/10`}
        >
          <div className="flex flex-col items-center gap-1 text-sm font-bold">
            <Icon name={ripple.side === "l" ? "rewind" : "forward"} className="h-9 w-9" />
            {n(10)} {t.sec}
          </div>
        </div>
      )}

      {/* Toast (volume / speed…) */}
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-none absolute left-1/2 top-[18%] -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-sm font-semibold backdrop-blur"
          dir={fa ? "rtl" : "ltr"}
        >
          {toast.text}
        </div>
      )}

      {/* Subtitle overlay */}
      {cueText && phase === "ready" && !prerollAd && (
        <div
          className={`pointer-events-none absolute inset-x-0 flex justify-center px-4 transition-[bottom] duration-300 ${
            uiVisible ? "bottom-[118px] sm:bottom-32" : "bottom-8 sm:bottom-12"
          }`}
        >
          <p
            dir="auto"
            className={`max-w-[92%] whitespace-pre-line rounded-lg px-3 py-1 text-center font-bold leading-[1.6] ${
              subBg ? "bg-black/60" : ""
            } [text-shadow:0_1px_2px_#000,0_0_8px_rgba(0,0,0,.9)]`}
            style={{
              color: subColor,
              fontSize: `calc(clamp(17px, 2.5vw, 36px) * ${subSize})`,
              fontFamily: "var(--font-vazirmatn), Vazirmatn, Tahoma, sans-serif",
            }}
            dangerouslySetInnerHTML={{ __html: sanitizeCue(cueText) }}
          />
        </div>
      )}

      {/* Loading */}
      {phase !== "error" && !prerollAd && (phase !== "ready" || waiting) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-5">
          {phase !== "ready" && (
            <div className="mb-2 flex flex-col items-center gap-2 px-6 text-center">
              {media.logoUrl ? (
                <img src={media.logoUrl} alt={media.title} className="max-h-24 max-w-[70vw] object-contain drop-shadow-2xl" />
              ) : (
                <p className="text-3xl font-black tracking-tight drop-shadow-2xl sm:text-5xl">{media.title}</p>
              )}
              {episodeLabel && <p className="text-sm text-white/80" dir={fa ? "rtl" : "ltr"}>{episodeLabel}</p>}
            </div>
          )}
          <Spinner />
          <div className="text-center" dir={fa ? "rtl" : "ltr"}>
            <p className="text-sm font-medium text-white/90">{loadingText}</p>
            {status && (
              <p className="mt-1 text-xs text-white/60">
                {n(status.numPeers)} {t.peers} · {n((status.downloadSpeed / 1e6).toFixed(1))} MB/s
              </p>
            )}
          </div>
        </div>
      )}

      {/* Big center play button when paused */}
      {phase === "ready" && !prerollAd && !playing && !waiting && nextCountdown == null && (
        <button
          onClick={togglePlay}
          aria-label={t.play}
          className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 shadow-2xl ring-1 ring-white/30 backdrop-blur-md transition hover:scale-110 hover:bg-white/25"
        >
          <Icon name="play" className="h-9 w-9 translate-x-0.5" />
        </button>
      )}

      {/* Error */}
      {phase === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-black/60 p-6 text-center backdrop-blur-sm" dir={fa ? "rtl" : "ltr"}>
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-red-500/15 text-3xl text-red-400 ring-1 ring-red-400/40">!</div>
          <p className="max-w-md text-base leading-relaxed">{errorMsg}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={() => {
                setPhase(source.url ? "ready" : "resolving");
                setSrc(source.url ?? null);
                setAttempt((a) => a + 1);
              }}
              className="rounded-full bg-white px-6 py-2.5 text-sm font-bold text-black hover:bg-white/90"
            >
              {t.retry}
            </button>
            {alternatives.length > 1 && onSwitchSource && (
              <button
                onClick={() => {
                  setPhase("ready");
                  setMenu("source");
                }}
                className="rounded-full bg-white/15 px-6 py-2.5 text-sm font-bold ring-1 ring-white/30 hover:bg-white/25"
              >
                {t.quality}
              </button>
            )}
            {errorMsg === t.needLogin && (
              <a
                href={`/${locale}/login?next=${encodeURIComponent(
                  typeof window === "undefined" ? `/${locale}` : `${window.location.pathname}#watch`,
                )}`}
                className="rounded-full bg-white px-6 py-2.5 text-sm font-bold text-black hover:bg-white/90"
              >
                {fa ? "ورود دوباره" : "Log in again"}
              </a>
            )}
            {res?.fallbackUrl && (
              <a
                href={res.fallbackUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full bg-white/15 px-6 py-2.5 text-sm font-bold ring-1 ring-white/30 hover:bg-white/25"
              >
                {t.externalPlayer}
              </a>
            )}
            <button onClick={onClose} className="rounded-full px-6 py-2.5 text-sm ring-1 ring-white/30 hover:bg-white/10">
              {t.close}
            </button>
          </div>
        </div>
      )}

      {/* Next episode card */}
      {nextCountdown != null && (
        <div className="absolute bottom-28 right-4 w-72 overflow-hidden rounded-2xl bg-zinc-900/95 shadow-2xl ring-1 ring-white/10 sm:right-8" dir={fa ? "rtl" : "ltr"}>
          <div className="h-1 bg-white/10">
            <div className="h-full bg-white transition-[width] duration-1000 ease-linear" style={{ width: `${((8 - nextCountdown) / 8) * 100}%` }} />
          </div>
          <div className="p-4">
            <p className="text-xs text-white/60">{t.nextIn} {n(nextCountdown)} {t.seconds}</p>
            <p className="mt-1 font-bold">{t.nextEpisode}</p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => {
                  setNextCountdown(null);
                  onNext?.();
                }}
                className="flex-1 rounded-full bg-white py-2 text-sm font-bold text-black"
              >
                ▶ {t.play}
              </button>
              <button onClick={() => setNextCountdown(null)} className="rounded-full px-4 py-2 text-sm ring-1 ring-white/30">
                {t.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Top bar ===== */}
      <div
        className={`absolute inset-x-0 top-0 flex items-start gap-3 bg-gradient-to-b from-black/85 via-black/40 to-transparent px-3 pb-12 pt-3 transition-opacity duration-300 sm:px-6 sm:pt-5 ${
          uiVisible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <IconButton label={t.back} onClick={onClose}>
          <Icon name="back" />
        </IconButton>
        <div className="min-w-0 flex-1 pt-1">
          <p className="truncate text-base font-bold sm:text-xl">{media.title}</p>
          <p className="truncate text-xs text-white/65 sm:text-sm" dir={fa ? "rtl" : "ltr"} style={{ textAlign: "left" }}>
            {episodeLabel ? `${episodeLabel} · ` : ""}
            <span dir="ltr">{source.quality ? `${source.quality} · ` : ""}{source.title}</span>
          </p>
        </div>
        {phase === "ready" && modeLabel && (
          <span className="mt-1 hidden rounded-full bg-white/10 px-3 py-1 text-xs ring-1 ring-white/15 backdrop-blur sm:inline" dir={fa ? "rtl" : "ltr"}>
            {modeLabel}
          </span>
        )}
      </div>

      {/* ===== Bottom controls ===== */}
      {phase === "ready" && (
        <div
          className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-16 transition-opacity duration-300 sm:px-6 sm:pb-5 ${
            uiVisible ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          {/* time row + seek bar */}
          <div className="mb-1 flex items-center justify-between px-1 text-xs font-medium tabular-nums text-white/85 sm:text-sm">
            <span>{formatTime(shown, locale)}</span>
            <span className="text-white/60">-{formatTime(Math.max(0, duration - shown), locale)}</span>
          </div>
          <SeekBar
            pct={pct}
            buffered={bufPct}
            onScrub={(p) => setDragging(p * duration)}
            onCommit={(p) => {
              setDragging(null);
              seekTo(p * duration);
            }}
            onHover={(p, x) => setHover(p == null ? null : { x, time: p * duration })}
            hoverLabel={hover ? formatTime(hover.time, locale) : null}
            hoverX={hover?.x ?? 0}
          />

          <div className="mt-2 flex items-center gap-0.5 sm:gap-2">
            <IconButton label={playing ? t.pause : t.play} onClick={togglePlay} big>
              <Icon name={playing ? "pause" : "play"} className="h-7 w-7 sm:h-8 sm:w-8" />
            </IconButton>
            <IconButton label={t.back10} onClick={() => seekTo(time - 10)}>
              <Icon name="rewind" />
            </IconButton>
            <IconButton label={t.fwd10} onClick={() => seekTo(time + 10)}>
              <Icon name="forward" />
            </IconButton>
            <div className="group/vol hidden items-center sm:flex">
              <IconButton label={muted ? t.unmute : t.mute} onClick={() => setMuted((m) => !m)}>
                <Icon name={muted || volume === 0 ? "muted" : volume < 0.5 ? "volLow" : "volHigh"} />
              </IconButton>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value));
                  setMuted(false);
                }}
                className="ako-range w-0 opacity-0 transition-all duration-200 group-hover/vol:w-24 group-hover/vol:opacity-100 focus:w-24 focus:opacity-100"
                style={{ ["--p" as string]: `${(muted ? 0 : volume) * 100}%` }}
                aria-label={t.volume}
              />
            </div>

            <div className="min-w-0 flex-1 truncate px-2 text-center text-sm font-semibold text-white/80 max-sm:hidden" dir={fa ? "rtl" : "ltr"}>
              {episodeLabel ?? ""}
            </div>
            <div className="flex-1 sm:hidden" />

            {hasNext && onNext && (
              <IconButton label={t.nextEpisode} onClick={onNext}>
                <Icon name="next" />
              </IconButton>
            )}
            {media.mediaType === "tv" && seasons.length > 0 && onPickEpisode && (
              <IconButton label={t.episodes} onClick={() => { setMenu(null); setEpisodesOpen((o) => !o); }} active={episodesOpen}>
                <Icon name="episodes" />
              </IconButton>
            )}
            {res && (
              <IconButton
                label={t.download}
                onClick={() => { setEpisodesOpen(false); setMenu(menu === "download" ? null : "download"); }}
                active={menu === "download"}
              >
                <Icon name="download" />
              </IconButton>
            )}
            <IconButton
              label={t.subtitles}
              onClick={() => { setEpisodesOpen(false); setMenu(menu === "subs" ? null : "subs"); }}
              active={!!subId}
            >
              <Icon name="cc" />
            </IconButton>
            <IconButton label={t.settings} onClick={() => { setEpisodesOpen(false); setMenu(menu ? null : "root"); }} active={menu !== null && menu !== "subs" && menu !== "download"}>
              <Icon name="gear" className={`h-6 w-6 transition-transform duration-300 ${menu && menu !== "subs" && menu !== "download" ? "rotate-45" : ""}`} />
            </IconButton>
            {pipSupported && (
              <span className="max-sm:hidden">
                <IconButton label={t.pip} onClick={togglePip}>
                  <Icon name="pip" />
                </IconButton>
              </span>
            )}
            <IconButton label={fullscreen ? t.exitFullscreen : t.fullscreen} onClick={toggleFullscreen}>
              <Icon name={fullscreen ? "shrink" : "expand"} />
            </IconButton>
          </div>
        </div>
      )}

      {/* ===== Settings menu ===== */}
      {menu && (
        <Sheet onClose={() => setMenu(null)} fa={fa}>
          {menu === "root" && (
            <div className="py-2">
              <MenuRow icon="speed" label={t.speed} value={rate === 1 ? t.normal : `${n(rate)}×`} onClick={() => setMenu("speed")} />
              <MenuRow
                icon="cc"
                label={t.subtitles}
                value={subId === "local" ? "📄" : currentSub ? (currentSub.lang === "fa" ? "فارسی" : currentSub.lang.toUpperCase()) : t.subsOff}
                onClick={() => setMenu("subs")}
              />
              <MenuRow
                icon="audio"
                label={t.audio}
                value={
                  info?.audio.length
                    ? trackLabel(info.audio.find((a) => a.index === audioIdx) ?? info.audio[0], t, n)
                    : "—"
                }
                onClick={() => setMenu("audio")}
              />
              {alternatives.length > 0 && onSwitchSource && (
                <MenuRow icon="hd" label={t.quality} value={source.quality ?? ""} onClick={() => setMenu("source")} />
              )}
              <MenuRow icon="info" label={t.info} value={modeLabel} onClick={() => setMenu("info")} />
            </div>
          )}

          {menu === "download" && res && (
            <div className="py-2">
              <p className="px-5 pb-1 pt-2 text-sm font-bold">{t.download}</p>
              <a
                href={downloadUrl(res)}
                onClick={() => setMenu(null)}
                className="flex w-full items-start gap-3 px-5 py-3.5 text-start text-sm hover:bg-white/10"
              >
                <Icon name="download" className="mt-0.5 h-5 w-5 shrink-0 text-white/80" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{t.downloadVideo}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-white/45" dir="ltr" style={{ textAlign: fa ? "right" : "left" }}>
                    {res.fileName}
                    {res.fileSize ? ` · ${(res.fileSize / 1024 ** 3).toFixed(2)} GB` : ""}
                  </span>
                </span>
              </a>
              {subId && subId !== "local" ? (
                <a
                  href={subtitleSrtUrl(subId, res.fileName ?? source.title, subDelay)}
                  onClick={() => setMenu(null)}
                  className="flex w-full items-start gap-3 px-5 py-3.5 text-start text-sm hover:bg-white/10"
                >
                  <Icon name="cc" className="mt-0.5 h-5 w-5 shrink-0 text-white/80" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{t.downloadSub}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-white/45" dir="auto">
                      {currentSub ? `${currentSub.lang === "fa" ? "فارسی" : currentSub.lang.toUpperCase()} · ${currentSub.label}` : ""}
                    </span>
                  </span>
                </a>
              ) : (
                <div className="flex w-full items-start gap-3 px-5 py-3.5 text-sm opacity-50">
                  <Icon name="cc" className="mt-0.5 h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{t.downloadSub}</span>
                    <span className="mt-0.5 block text-[11px]">{fa ? "اول یک زیرنویس انتخاب کنید" : "Pick a subtitle first"}</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {menu === "speed" && (
            <SubPage title={t.speed} onBack={() => setMenu("root")} fa={fa}>
              {SPEEDS.map((s) => (
                <Choice
                  key={s}
                  selected={rate === s}
                  onClick={() => {
                    setRate(s);
                    flash(`${n(s)}×`);
                    setMenu("root");
                  }}
                >
                  {s === 1 ? t.normal : `${n(s)}×`}
                </Choice>
              ))}
            </SubPage>
          )}

          {menu === "audio" && (
            <SubPage title={t.audio} onBack={() => setMenu("root")} fa={fa}>
              {!info?.audio.length && <p className="px-5 py-3 text-sm text-white/60">—</p>}
              {info?.audio.map((a) => (
                <Choice
                  key={a.index}
                  selected={a.index === audioIdx}
                  disabled={info.audio.length < 2 || !info.ffmpeg}
                  onClick={() => chooseAudio(a.index)}
                  hint={`${a.codec.toUpperCase()}${a.channels > 2 ? ` · ${a.channels === 6 ? "5.1" : a.channels === 8 ? "7.1" : `${a.channels}ch`}` : ""}`}
                >
                  {trackLabel(a, t, n)}
                </Choice>
              ))}
              {info && info.audio.length === 1 && <p className="px-5 pb-3 text-xs text-white/45">{t.only}</p>}
            </SubPage>
          )}

          {menu === "source" && (
            <SubPage title={t.quality} onBack={() => setMenu("root")} fa={fa}>
              {alternatives.map((a, i) => {
                const cur = a.source.magnet === source.magnet && a.source.fileIdx === source.fileIdx;
                return (
                  <Choice
                    key={`${a.source.magnet}-${i}`}
                    selected={cur}
                    onClick={() => {
                      if (cur) return setMenu(null);
                      onSwitchSource?.(a.source, time);
                    }}
                    hint={[
                      a.seeders != null ? `▲ ${n(a.seeders)}` : "",
                      a.size ?? "",
                      a.friendly ? "" : `⚙ ${t.needsConversion}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  >
                    <span className="me-2 rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-extrabold" dir="ltr">
                      {a.quality}
                    </span>
                    <span className="break-all text-xs text-white/80" dir="ltr">{a.source.title}</span>
                  </Choice>
                );
              })}
            </SubPage>
          )}

          {menu === "info" && (
            <SubPage title={t.info} onBack={() => setMenu("root")} fa={fa}>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 px-5 py-3 text-sm">
                <InfoRow k={t.mode} v={modeLabel} />
                {info?.video && <InfoRow k={t.resolution} v={<span dir="ltr">{info.video.width}×{info.video.height}</span>} />}
                {info?.video && <InfoRow k={t.videoCodec} v={<span dir="ltr">{info.video.codec.toUpperCase()}{info.video.tenBit ? " 10-bit" : ""}</span>} />}
                {status && <InfoRow k={t.peers} v={n(status.numPeers)} />}
                {status && <InfoRow k={t.downloadSpeed} v={<span dir="ltr">{(status.downloadSpeed / 1e6).toFixed(1)} MB/s</span>} />}
                {status && <InfoRow k={t.downloaded} v={<span dir="ltr">{(status.downloaded / 1e9).toFixed(2)} GB</span>} />}
                <InfoRow k={t.source} v={<span className="break-all text-xs" dir="ltr">{res?.fileName ?? source.title}</span>} />
              </dl>
              <p className="px-5 pb-3 pt-1 text-[11px] leading-6 text-white/45">
                {t.shortcuts}: Space · ← → · ↑ ↓ · F · M · C · N
              </p>
            </SubPage>
          )}

          {(menu === "subs" || menu === "subStyle") && (
            <SubPage
              title={menu === "subs" ? t.subtitles : t.styleSub}
              onBack={() => setMenu(menu === "subStyle" ? "subs" : "root")}
              fa={fa}
              action={
                menu === "subs" ? (
                  <button onClick={() => setMenu("subStyle")} className="rounded-full bg-white/10 px-3 py-1 text-xs hover:bg-white/20">
                    {t.styleSub}
                  </button>
                ) : null
              }
            >
              {menu === "subStyle" ? (
                <div className="space-y-4 px-5 py-3 text-sm">
                  <div className="rounded-xl bg-black/40 p-4 text-center">
                    <span
                      className={`rounded px-2 py-0.5 font-bold ${subBg ? "bg-black/60" : ""}`}
                      style={{ color: subColor, fontSize: 16 * subSize }}
                    >
                      {fa ? "نمونه زیرنویس" : "Sample subtitle"}
                    </span>
                  </div>
                  <Field label={t.subsSync}>
                    <div className="flex items-center gap-1" dir="ltr">
                      <Pill onClick={() => setSubDelay((d) => +(d - 0.5).toFixed(1))}>−</Pill>
                      <span className="w-20 text-center tabular-nums">
                        {n(subDelay > 0 ? `+${subDelay}` : subDelay)} {t.sec}
                      </span>
                      <Pill onClick={() => setSubDelay((d) => +(d + 0.5).toFixed(1))}>+</Pill>
                    </div>
                  </Field>
                  <Field label={t.subsSize}>
                    <div className="flex gap-1">
                      {SUB_SIZES.map((s) => (
                        <Pill key={s} active={s === subSize} onClick={() => setSubSize(s)}>
                          <span style={{ fontSize: 9 + s * 5 }}>{fa ? "آ" : "A"}</span>
                        </Pill>
                      ))}
                    </div>
                  </Field>
                  <Field label={t.subsColor}>
                    <div className="flex gap-2">
                      {SUB_COLORS.map((c) => (
                        <button
                          key={c}
                          aria-label={c}
                          onClick={() => setSubColor(c)}
                          className={`h-7 w-7 rounded-full ring-2 ring-offset-2 ring-offset-zinc-900 ${c === subColor ? "ring-white" : "ring-transparent"}`}
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                  </Field>
                  <Field label={t.background}>
                    <Pill active={subBg} onClick={() => setSubBg((b) => !b)}>
                      {subBg ? t.on : t.off}
                    </Pill>
                  </Field>
                </div>
              ) : (
                <>
                  <Choice selected={!subId} onClick={() => chooseSub(null)}>
                    {t.subsOff}
                  </Choice>
                  {subId === "local" && <Choice selected onClick={() => undefined}>📄 {t.subsUpload}</Choice>}
                  {subs === null && <p className="px-5 py-3 text-sm text-white/60">{t.subsLoading}</p>}
                  {subs?.length === 0 && <p className="px-5 py-3 text-sm text-white/60">{t.subsNone}</p>}
                  {subs?.map((s) => (
                    <Choice
                      key={s.id}
                      selected={s.id === subId}
                      onClick={() => chooseSub(s.id)}
                      hint={`${s.provider}${s.match >= 5 ? ` · ✓ ${t.subsMatch}` : ""}`}
                    >
                      <span className="me-2 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">
                        {s.lang === "fa" ? "فارسی" : s.lang.toUpperCase()}
                      </span>
                      <span className="break-all text-xs" dir="auto">{s.label}</span>
                    </Choice>
                  ))}
                  {subErr && <p className="px-5 py-2 text-xs text-red-300">{t.subsFailed}</p>}
                  <label className="mx-4 my-3 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/25 px-3 py-3 text-xs text-white/80 hover:border-white/60 hover:bg-white/5">
                    <Icon name="upload" className="h-4 w-4" />
                    {t.subsUpload}
                    <input type="file" accept=".srt,.vtt,.ass,.ssa,.zip" className="hidden" onChange={(e) => onUpload(e.target.files?.[0])} />
                  </label>
                </>
              )}
            </SubPage>
          )}
        </Sheet>
      )}

      {/* ===== Pre-roll ad (video before the main video) ===== */}
      {prerollAd && (() => {
        const skipAfter = Math.max(0, prerollAd.skipAfterSeconds ?? 10);
        const canSkip = adBlocked || adTime >= skipAfter || (adDuration > 0 && adDuration <= skipAfter);
        const remaining = Math.max(0, Math.ceil(skipAfter - adTime));
        const pctAd = adDuration > 0 ? Math.min(100, (adTime / adDuration) * 100) : 0;
        return (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black" dir={fa ? "rtl" : "ltr"}>
            <video
              ref={adVideoRef}
              src={adMediaUrl(prerollAd.videoUrl)}
              className="absolute inset-0 h-full w-full object-contain"
              playsInline
              autoPlay
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                setAdDuration(Number.isFinite(v.duration) ? v.duration : 0);
                v.volume = volume;
                v.muted = muted;
                v.play().catch(() => setAdBlocked(true));
              }}
              onTimeUpdate={(e) => setAdTime(e.currentTarget.currentTime)}
              onPlaying={() => {
                setAdBlocked(false);
                if (!adImpression.current) {
                  adImpression.current = true;
                  reportAdEvent(prerollAd.id, "impression");
                }
              }}
              onEnded={() => finishAd("complete")}
              onError={() => finishAd("skip")}
            />

            {/* Badge + optional click-through */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-gradient-to-b from-black/70 to-transparent p-4">
              <span className="flex items-center gap-2">
                <span className="rounded-md bg-[#ffd400] px-2 py-0.5 text-xs font-extrabold text-black">{t.adBadge}</span>
                <span className="max-w-[60vw] truncate text-sm font-semibold text-white/90">{prerollAd.title}</span>
              </span>
              {prerollAd.linkUrl && (
                <a
                  href={prerollAd.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => reportAdEvent(prerollAd.id, "click")}
                  className="pointer-events-auto rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/25 backdrop-blur hover:bg-white/25"
                >
                  {fa ? "اطلاعات بیشتر" : "Learn more"}
                </a>
              )}
            </div>

            {/* Autoplay was refused → let the viewer start the ad */}
            {adBlocked && (
              <button
                onClick={() => {
                  setAdBlocked(false);
                  adVideoRef.current?.play().catch(() => setAdBlocked(true));
                }}
                className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 shadow-2xl ring-1 ring-white/30 backdrop-blur-md transition hover:scale-110 hover:bg-white/25"
                aria-label={t.play}
              >
                <Icon name="play" className="h-9 w-9 translate-x-0.5" />
              </button>
            )}

            {/* Thin ad progress line at the very bottom */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/20">
              <div className="h-full bg-[#ffd400] transition-[width] duration-300 ease-linear" style={{ width: `${pctAd}%` }} />
            </div>

            {/* Bottom controls: sound + fullscreen (start side), skip box (end side, like YouTube) */}
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
              <div className="flex items-center gap-2">
                <IconButton label={muted ? t.unmute : t.mute} onClick={() => setMuted((m) => !m)}>
                  <Icon name={muted || volume === 0 ? "muted" : "volHigh"} />
                </IconButton>
                <IconButton label={fullscreen ? t.exitFullscreen : t.fullscreen} onClick={toggleFullscreen}>
                  <Icon name={fullscreen ? "shrink" : "expand"} />
                </IconButton>
              </div>
              {canSkip ? (
                <button
                  onClick={() => finishAd("skip")}
                  className="flex h-11 items-center gap-2.5 rounded-md bg-black/70 pe-3 ps-4 text-sm font-extrabold text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-black/85 active:scale-95 sm:h-12 sm:text-base"
                >
                  <span>{t.skipAd}</span>
                  {adDuration > 0 && (
                    <span className="text-xs font-semibold tabular-nums text-white/70" dir="ltr">
                      {formatTime(Math.max(0, adDuration - adTime), locale)}
                    </span>
                  )}
                  <Icon name="skip" className={`h-5 w-5 ${fa ? "-scale-x-100" : ""}`} />
                </button>
              ) : (
                <button
                  onClick={() => {
                    // once the skip time is reached the round timer turns into the skip button
                    if (adTime >= skipAfter) finishAd("skip");
                  }}
                  className="relative flex h-12 w-12 cursor-default items-center justify-center"
                  aria-label={`${t.skipAdIn} ${n(remaining)} ${t.seconds}`}
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={skipAfter}
                  aria-valuenow={Math.min(skipAfter, Math.floor(adTime))}
                >
                  <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full -rotate-90">
                    <circle cx="24" cy="24" r="21" fill="rgba(0,0,0,.65)" stroke="rgba(255,255,255,.3)" strokeWidth="3" />
                    <circle
                      cx="24"
                      cy="24"
                      r="21"
                      fill="none"
                      stroke="#ffd400"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 21}
                      strokeDashoffset={2 * Math.PI * 21 * (1 - (skipAfter > 0 ? Math.min(1, adTime / skipAfter) : 1))}
                      className="transition-[stroke-dashoffset] duration-300 ease-linear"
                    />
                  </svg>
                  <span className="relative text-base font-extrabold tabular-nums text-white">{n(remaining)}</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* ===== Banner ads: square card (bottom-left) + wide bar (bottom) ===== */}
      {phase === "ready" && !prerollAd && (
        <>
          {shownBanners
            .filter((b) => b.placement === "square" && !closedBanners.includes(b.id))
            .map((b) => {
              // when the wide bar is also on screen, sit above it
              const rectShown = shownBanners.some((x) => x.placement !== "square" && !closedBanners.includes(x.id));
              return (
              <div
                key={b.id}
                className={`absolute left-3 z-30 w-28 overflow-hidden rounded-xl bg-zinc-900/95 shadow-2xl ring-1 ring-white/15 transition-[bottom] duration-300 sm:w-36 ${
                  rectShown
                    ? uiVisible
                      ? "bottom-[184px] sm:bottom-[216px]"
                      : "bottom-[88px] sm:bottom-[120px]"
                    : uiVisible
                      ? "bottom-[112px]"
                      : "bottom-4"
                }`}
              >
                <button
                  onClick={() => setClosedBanners((c) => [...c, b.id])}
                  aria-label={t.close}
                  className="absolute right-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/25 backdrop-blur hover:bg-black"
                >
                  <Icon name="close" className="h-3.5 w-3.5" />
                </button>
                <a
                  href={b.linkUrl ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => reportAdEvent(b.id, "click")}
                  className="block"
                >
                  {b.imageUrl ? (
                    <img src={adMediaUrl(b.imageUrl)} alt={b.title} className="aspect-square w-full object-cover" />
                  ) : (
                    <div className="aspect-square w-full bg-white/5" />
                  )}
                  <div className="flex items-center gap-1 px-2 py-1.5">
                    <span className="shrink-0 rounded bg-[#ffd400] px-1 text-[10px] font-extrabold text-black">{t.adBadge}</span>
                    <p className="line-clamp-1 text-[11px] font-semibold text-white/90" dir="auto">{b.title}</p>
                  </div>
                </a>
              </div>
              );
            })}

          {shownBanners
            .filter((b) => b.placement !== "square" && !closedBanners.includes(b.id))
            .map((b) => (
              <div
                key={b.id}
                className={`absolute left-1/2 z-30 flex h-16 w-[min(92vw,720px)] -translate-x-1/2 overflow-hidden rounded-xl bg-zinc-900/95 shadow-2xl ring-1 ring-white/15 transition-[bottom] duration-300 sm:h-24 ${
                  uiVisible ? "bottom-[112px]" : "bottom-4"
                }`}
                dir={fa ? "rtl" : "ltr"}
              >
                <a
                  href={b.linkUrl ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => reportAdEvent(b.id, "click")}
                  className="flex min-w-0 flex-1 items-center gap-3 pe-10"
                >
                  {b.imageUrl && (
                    <img src={adMediaUrl(b.imageUrl)} alt={b.title} className="h-full w-40 shrink-0 object-cover sm:w-56" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded bg-[#ffd400] px-1.5 text-[10px] font-extrabold text-black">{t.adBadge}</span>
                    <p className="mt-1 line-clamp-1 text-xs font-bold text-white/95 sm:text-sm" dir="auto">{b.title}</p>
                    {b.linkUrl && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-white/50" dir="ltr">{new URL(b.linkUrl).hostname}</p>
                    )}
                  </div>
                </a>
                <button
                  onClick={() => setClosedBanners((c) => [...c, b.id])}
                  aria-label={t.close}
                  className="absolute end-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white ring-1 ring-white/25 backdrop-blur hover:bg-black"
                >
                  <Icon name="close" className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
        </>
      )}

      <style>{PLAYER_CSS}</style>

      {/* ===== Episodes drawer ===== */}
      {episodesOpen && onPickEpisode && (
        <EpisodesDrawer
          tvId={media.tmdbId}
          seasons={seasons}
          locale={locale}
          t={t}
          current={{ season: media.season ?? 1, episode: media.episode ?? 1 }}
          onPick={(s, e) => {
            setEpisodesOpen(false);
            onPickEpisode(s, e);
          }}
          onClose={() => setEpisodesOpen(false)}
        />
      )}
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- pieces

const PLAYER_CSS = `
@keyframes ako-fade { 0% { opacity: 1 } 100% { opacity: 0 } }
.scrollbar-none { scrollbar-width: none }
.scrollbar-none::-webkit-scrollbar { display: none }
.ako-range { -webkit-appearance: none; appearance: none; height: 4px; border-radius: 9999px; cursor: pointer;
  background: linear-gradient(to right, #fff var(--p), rgba(255,255,255,.25) var(--p)) }
.ako-range::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; border-radius: 9999px; background: #fff }
.ako-range::-moz-range-thumb { width: 12px; height: 12px; border: 0; border-radius: 9999px; background: #fff }
`;

function trackLabel(
  a: { index: number; lang: string; title: string },
  t: PlayerDict,
  n: (x: number | string) => string,
): string {
  const LANG: Record<string, string> = { per: "فارسی", fas: "فارسی", fa: "فارسی", eng: "English", en: "English" };
  return a.title || LANG[a.lang] || a.lang.toUpperCase() || `${t.track} ${n(a.index + 1)}`;
}

/** Keep only <i>/<b>/<u> from cue text; escape everything else. */
function sanitizeCue(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/&lt;(\/?)(i|b|u)&gt;/g, "<$1$2>");
}

function Spinner() {
  return (
    <div className="relative h-14 w-14">
      <div className="absolute inset-0 rounded-full border-[3px] border-white/15" />
      <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-white" />
    </div>
  );
}

function SeekBar({
  pct,
  buffered,
  onScrub,
  onCommit,
  onHover,
  hoverLabel,
  hoverX,
}: {
  pct: number;
  buffered: number;
  onScrub: (p: number) => void;
  onCommit: (p: number) => void;
  onHover: (p: number | null, x: number) => void;
  hoverLabel: string | null;
  hoverX: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const at = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  };
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-valuenow={Math.round(pct)}
      className="group/seek relative flex h-6 cursor-pointer touch-none items-center"
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        setActive(true);
        onScrub(at(e.clientX));
      }}
      onPointerMove={(e) => {
        const p = at(e.clientX);
        const r = ref.current!.getBoundingClientRect();
        onHover(p, e.clientX - r.left);
        if (e.buttons) onScrub(p);
      }}
      onPointerLeave={() => onHover(null, 0)}
      onPointerUp={(e) => {
        setActive(false);
        onCommit(at(e.clientX));
      }}
    >
      {hoverLabel && (
        <div
          className="pointer-events-none absolute -top-9 -translate-x-1/2 rounded-md bg-white px-2 py-0.5 text-xs font-bold text-black shadow-lg"
          style={{ left: hoverX }}
        >
          {hoverLabel}
        </div>
      )}
      <div className={`relative w-full rounded-full bg-white/20 transition-all ${active ? "h-2" : "h-1 group-hover/seek:h-2"}`}>
        <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${buffered}%` }} />
        <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#e50914] to-[#ff5a5f]" style={{ width: `${pct}%` }} />
      </div>
      <div
        className={`absolute h-4 w-4 -translate-x-1/2 rounded-full bg-white shadow-[0_0_0_4px_rgba(229,9,20,.35)] transition-transform ${
          active ? "scale-125" : "scale-0 group-hover/seek:scale-100 max-sm:scale-100"
        }`}
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
  active,
  big,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  big?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`relative flex shrink-0 items-center justify-center rounded-full outline-none transition hover:bg-white/15 focus-visible:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/70 active:scale-90 ${
        big ? "h-11 w-11 sm:h-12 sm:w-12" : "h-10 w-10 sm:h-11 sm:w-11"
      }`}
    >
      {children}
      {active && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#e50914]" />}
    </button>
  );
}

/** Settings container: bottom sheet on phones, floating card on desktop. */
function Sheet({ children, onClose, fa }: { children: React.ReactNode; onClose: () => void; fa: boolean }) {
  return (
    <>
      <div className="absolute inset-0 bg-black/30 sm:bg-transparent" onClick={onClose} />
      <div
        dir={fa ? "rtl" : "ltr"}
        className="absolute inset-x-0 bottom-0 max-h-[70vh] overflow-y-auto rounded-t-3xl bg-zinc-900/95 pb-[env(safe-area-inset-bottom)] shadow-2xl ring-1 ring-white/10 backdrop-blur-xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[380px] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-white/25 sm:hidden" />
        {children}
      </div>
    </>
  );
}

function SubPage({
  title,
  onBack,
  children,
  fa,
  action,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
  fa: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div className="pb-2">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-white/10 bg-zinc-900/95 px-3 py-3 backdrop-blur">
        <button onClick={onBack} className="rounded-full p-1.5 hover:bg-white/10" aria-label="back">
          <Icon name="chevron" className={`h-5 w-5 ${fa ? "" : "rotate-180"}`} />
        </button>
        <p className="flex-1 font-bold">{title}</p>
        {action}
      </div>
      {children}
    </div>
  );
}

function MenuRow({ icon, label, value, onClick }: { icon: IconName; label: string; value: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-5 py-3.5 text-start text-sm hover:bg-white/10 focus-visible:bg-white/10">
      <Icon name={icon} className="h-5 w-5 text-white/80" />
      <span className="flex-1 font-medium">{label}</span>
      <span className="max-w-[45%] truncate text-white/55">{value}</span>
      <Icon name="chevron" className="h-4 w-4 rotate-180 text-white/40 rtl:rotate-0" />
    </button>
  );
}

function Choice({
  selected,
  onClick,
  children,
  hint,
  disabled,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex w-full items-start gap-3 px-5 py-3 text-start text-sm hover:bg-white/10 focus-visible:bg-white/10 disabled:cursor-default disabled:hover:bg-transparent"
    >
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
        {selected && <Icon name="check" className="h-5 w-5 text-[#ff5a5f]" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={selected ? "font-bold" : ""}>{children}</span>
        {hint && <span className="mt-0.5 block text-[11px] text-white/45">{hint}</span>}
      </span>
    </button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-white/70">{label}</span>
      {children}
    </div>
  );
}

function Pill({ onClick, children, active }: { onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-sm font-bold ${
        active ? "bg-white text-black" : "bg-white/10 hover:bg-white/20"
      }`}
    >
      {children}
    </button>
  );
}

function InfoRow({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <>
      <dt className="text-white/55">{k}</dt>
      <dd className="min-w-0 font-medium">{v}</dd>
    </>
  );
}

function EpisodesDrawer({
  tvId,
  seasons,
  locale,
  t,
  current,
  onPick,
  onClose,
}: {
  tvId: number;
  seasons: Season[];
  locale: Locale;
  t: PlayerDict;
  current: { season: number; episode: number };
  onPick: (season: number, episode: number) => void;
  onClose: () => void;
}) {
  const fa = locale === "fa";
  const n = (x: number | string) => (fa ? toFaDigits(x) : String(x));
  const [season, setSeason] = useState(current.season);
  const [data, setData] = useState<Record<number, SeasonDetail | "error">>({});
  const detail = data[season];

  useEffect(() => {
    if (data[season]) return;
    let cancelled = false;
    fetchSeason(tvId, season, locale)
      .then((d) => !cancelled && setData((x) => ({ ...x, [season]: d })))
      .catch(() => !cancelled && setData((x) => ({ ...x, [season]: "error" })));
    return () => {
      cancelled = true;
    };
  }, [tvId, season, locale, data]);

  return (
    <>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <aside
        dir={fa ? "rtl" : "ltr"}
        className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-zinc-950/95 shadow-2xl ring-1 ring-white/10 backdrop-blur-xl"
      >
        <div className="flex items-center gap-3 border-b border-white/10 p-4">
          <p className="flex-1 text-lg font-bold">{t.episodes}</p>
          <button onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label={t.close}>
            <Icon name="close" className="h-5 w-5" />
          </button>
        </div>
        <div className="scrollbar-none flex gap-2 overflow-x-auto border-b border-white/10 px-4 py-3">
          {seasons.map((s) => (
            <button
              key={s.seasonNumber}
              onClick={() => setSeason(s.seasonNumber)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${
                s.seasonNumber === season ? "bg-white text-black" : "bg-white/10 hover:bg-white/20"
              }`}
            >
              {t.season} {n(s.seasonNumber)}
            </button>
          ))}
        </div>
        <ul className="flex-1 space-y-1 overflow-y-auto p-2">
          {!detail && <li className="p-4 text-sm text-white/60">{t.loadingEps}</li>}
          {detail &&
            detail !== "error" &&
            detail.episodes.map((ep) => {
              const cur = season === current.season && ep.episodeNumber === current.episode;
              return (
                <li key={ep.episodeNumber}>
                  <button
                    onClick={() => onPick(season, ep.episodeNumber)}
                    className={`flex w-full gap-3 rounded-xl p-2 text-start hover:bg-white/10 ${cur ? "bg-white/10 ring-1 ring-white/25" : ""}`}
                  >
                    <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-white/5">
                      {ep.stillUrl && <img src={ep.stillUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
                      {cur && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                          <Icon name="play" className="h-6 w-6" />
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-bold">
                        {n(ep.episodeNumber)}. <span dir="auto">{ep.name}</span>
                      </p>
                      {ep.runtime ? <p className="text-[11px] text-white/50">{n(ep.runtime)} {fa ? "دقیقه" : "min"}</p> : null}
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-white/60" dir="auto">{ep.overview}</p>
                    </div>
                  </button>
                </li>
              );
            })}
        </ul>
      </aside>
    </>
  );
}

// ---------------------------------------------------------------- icons

type IconName =
  | "play" | "pause" | "rewind" | "forward" | "next" | "episodes" | "cc" | "gear"
  | "pip" | "expand" | "shrink" | "back" | "muted" | "volLow" | "volHigh" | "speed"
  | "audio" | "hd" | "info" | "chevron" | "check" | "upload" | "close" | "download" | "skip";

const PATHS: Record<IconName, { d: string; fill?: boolean }> = {
  play: { d: "M8 5.14v13.72a1 1 0 0 0 1.52.85l10.8-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z", fill: true },
  pause: { d: "M7 4.5h3.2v15H7zM13.8 4.5H17v15h-3.2z", fill: true },
  rewind: { d: "M12.5 8.5L9 12l3.5 3.5M3 12a9 9 0 1 0 3-6.7M3 3v4.5h4.5" },
  forward: { d: "M11.5 8.5L15 12l-3.5 3.5M21 12a9 9 0 1 1-3-6.7M21 3v4.5h-4.5" },
  next: { d: "M5 5.5v13l9.5-6.5zM18 5v14" },
  episodes: { d: "M4 6h11M4 12h11M4 18h7M18 9v9M15 15l3 3 3-3" },
  cc: { d: "M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5zM10.5 10.2a2.5 2.5 0 1 0 0 3.6M17 10.2a2.5 2.5 0 1 0 0 3.6" },
  gear: { d: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" },
  pip: { d: "M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5zM12 12h6v5h-6z" },
  expand: { d: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" },
  shrink: { d: "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" },
  back: { d: "M15 5l-7 7 7 7" },
  muted: { d: "M11 5L6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6" },
  volLow: { d: "M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7" },
  volHigh: { d: "M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" },
  speed: { d: "M12 21a9 9 0 1 1 9-9M12 12l4-4M21 21l-3-3" },
  audio: { d: "M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" },
  hd: { d: "M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5zM7 9v6M11 9v6M7 12h4M14 9v6h1.5a3 3 0 0 0 0-6z" },
  info: { d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01" },
  chevron: { d: "M9 5l7 7-7 7" },
  check: { d: "M5 12.5l4.5 4.5L19 7.5" },
  upload: { d: "M12 16V4M7 9l5-5 5 5M4 20h16" },
  close: { d: "M6 6l12 12M18 6L6 18" },
  skip: { d: "M5 5l10 7-10 7zM18 5v14", fill: true },
  download: { d: "M12 4v11M7 10l5 5 5-5M5 20h14" },
};

function Icon({ name, className = "h-6 w-6" }: { name: IconName; className?: string }) {
  const p = PATHS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={p.fill ? "currentColor" : "none"}
      stroke={p.fill ? "none" : "currentColor"}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={p.d} />
    </svg>
  );
}
