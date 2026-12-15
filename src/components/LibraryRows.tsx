"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import {
  LIBRARY_EVENT,
  continueWatching,
  getWatchlist,
  removeProgress,
  type Progress,
  type WatchlistEntry,
} from "@/lib/library";
import { MediaCard } from "./MediaCard";
import { Scroller } from "./MediaRow";
import { container } from "@/lib/ui";

const L = {
  fa: {
    continue: "ادامه تماشا",
    watchlist: "لیست تماشای من",
    remove: "حذف",
    season: "فصل",
    episode: "قسمت",
    left: "دقیقه مانده",
  },
  en: {
    continue: "Continue watching",
    watchlist: "My watchlist",
    remove: "Remove",
    season: "S",
    episode: "E",
    left: "min left",
  },
};

const fd = (s: string | number, fa: boolean) =>
  fa ? String(s).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : String(s);

/** Home-page rows from the user's library (server for users, local for guests). */
export function LibraryRows({ locale }: { locale: Locale }) {
  const t = L[locale];
  const fa = locale === "fa";
  const { user, loading } = useAuth();
  const [items, setItems] = useState<Progress[]>([]);
  const [list, setList] = useState<WatchlistEntry[]>([]);

  const load = useCallback(() => {
    void continueWatching().then(setItems);
    void getWatchlist().then(setList);
  }, []);

  useEffect(() => {
    if (loading) return;
    load();
    window.addEventListener(LIBRARY_EVENT, load);
    return () => window.removeEventListener(LIBRARY_EVENT, load);
  }, [load, loading, user]);

  return (
    <>
      {items.length > 0 && (
        <section className="py-5 sm:py-7">
          <RowTitle>{t.continue}</RowTitle>
          <Scroller>
            {items.map((p) => {
              const pct = p.duration ? Math.min(100, (p.position / p.duration) * 100) : 0;
              const left = Math.max(0, Math.round((p.duration - p.position) / 60));
              const img = p.backdropUrl ?? p.posterUrl;
              return (
                <div key={`${p.mediaType}-${p.tmdbId}`} className="group relative w-[78vw] max-w-[300px] shrink-0 snap-start sm:w-[340px] sm:max-w-none lg:w-[380px]">
                  <Link href={p.mediaType === "tv" ? `/${locale}/tv/${p.tmdbId}?ep=${p.season ?? 1}-${p.episode ?? 1}#episodes` : `/${locale}/movie/${p.tmdbId}#watch`} className="block">
                    <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface-2 ring-1 ring-white/[0.06] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_18px_40px_-12px_rgba(255,79,121,0.45)] group-hover:ring-accent/50">
                      {img && (
                        <Image src={img} alt={p.title} fill sizes="300px" className="object-cover transition-transform group-hover:scale-105" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                      <span className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-black shadow-xl transition group-hover:scale-110">
                        <svg viewBox="0 0 24 24" className="h-6 w-6 translate-x-px" fill="currentColor" aria-hidden>
                          <path d="M8 5.5v13l11-6.5z" />
                        </svg>
                      </span>
                      <div className="absolute inset-x-4 bottom-3 text-white">
                        <p className="font-display line-clamp-1 text-lg font-bold rtl:text-right" dir="auto">{p.title}</p>
                        <p className="text-xs text-white/80">
                          {p.mediaType === "tv" && p.season
                            ? `${t.season} ${fd(p.season, fa)} · ${t.episode} ${fd(p.episode ?? 1, fa)} · `
                            : ""}
                          {fd(left, fa)} {t.left}
                        </p>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                        <div className="bg-brand-gradient h-full ltr:rounded-r-full rtl:rounded-l-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  </Link>
                  <button
                    onClick={() => removeProgress(p.mediaType, p.tmdbId)}
                    aria-label={t.remove}
                    title={t.remove}
                    className="absolute end-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-sm text-white ring-1 ring-white/15 backdrop-blur-md transition-opacity hover:bg-black/80 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </Scroller>
        </section>
      )}
      {list.length > 0 && (
        <section className="py-5 sm:py-7">
          <RowTitle>{t.watchlist}</RowTitle>
          <Scroller>
            {list.map((w) => (
              <MediaCard
                key={`${w.mediaType}-${w.tmdbId}`}
                variant="row"
                locale={locale}
                media={{
                  id: w.tmdbId,
                  mediaType: w.mediaType,
                  title: w.title,
                  overview: "",
                  posterUrl: w.posterUrl ?? null,
                  backdropUrl: null,
                  releaseDate: w.releaseDate ?? null,
                  voteAverage: w.voteAverage ?? 0,
                }}
              />
            ))}
          </Scroller>
        </section>
      )}
    </>
  );
}

function RowTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className={`${container} flex items-center gap-2.5 text-xl font-extrabold tracking-tight sm:text-2xl`}>
      <span className="bg-brand-gradient h-6 w-1.5 rounded-full" aria-hidden />
      {children}
    </h2>
  );
}
