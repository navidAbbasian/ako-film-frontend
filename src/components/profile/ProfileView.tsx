"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Dict, Locale } from "@/lib/i18n";
import { formatDate, formatNumber } from "@/lib/format";
import { container } from "@/lib/ui";
import {
  continueWatching,
  getWatchlist,
  removeProgress,
  setInWatchlist,
  type Progress,
  type WatchlistEntry,
} from "@/lib/library";
import { getHistory, getLikes, getStats, setLiked, type ProfileStats } from "@/lib/profile";
import { Avatar } from "../Avatar";
import { MediaCard } from "../MediaCard";
import { useRequireUser } from "./useRequireUser";
import type { ProfileTab } from "./tabs";


interface Data {
  stats: ProfileStats;
  watchlist: WatchlistEntry[];
  likes: WatchlistEntry[];
  continue: Progress[];
  history: Progress[];
}

const FINISHED = 0.92;
const keyOf = (x: { mediaType: string; tmdbId: number }) => `${x.mediaType}-${x.tmdbId}`;

export function ProfileView({ locale, dict, tab }: { locale: Locale; dict: Dict; tab: ProfileTab }) {
  const p = dict.profile;
  const { user } = useAuth();
  const ready = useRequireUser(locale);
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    Promise.all([
      getStats().catch((): ProfileStats => ({ watchlist: 0, likes: 0, watched: 0 })),
      getWatchlist().catch(() => []),
      getLikes().catch(() => []),
      continueWatching().catch(() => []),
      getHistory().catch(() => []),
    ]).then(([stats, watchlist, likes, cont, history]) => {
      if (!cancelled) setData({ stats, watchlist, likes, continue: cont, history });
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);

  if (!ready || !user) return <ProfileSkeleton />;

  const n = (x: number) => formatNumber(x, locale);
  const heroImg = data?.history.find((h) => h.backdropUrl)?.backdropUrl;

  // ---- removals (optimistic) ----
  const drop = <K extends "watchlist" | "likes" | "continue" | "history">(
    k: K,
    item: { mediaType: "movie" | "tv"; tmdbId: number },
    stat?: keyof ProfileStats,
  ) =>
    setData((d) =>
      d
        ? {
            ...d,
            [k]: (d[k] as { mediaType: string; tmdbId: number }[]).filter(
              (x) => keyOf(x) !== keyOf(item),
            ),
            stats: stat ? { ...d.stats, [stat]: Math.max(0, d.stats[stat] - 1) } : d.stats,
          }
        : d,
    );

  const tabs: { key: ProfileTab; label: string; count?: number }[] = [
    { key: "watchlist", label: p.tabs.watchlist, count: data?.watchlist.length },
    { key: "likes", label: p.tabs.likes, count: data?.likes.length },
    { key: "continue", label: p.tabs.continue, count: data?.continue.length },
    { key: "history", label: p.tabs.history, count: data?.history.length },
  ];

  return (
    <div>
      {/* ---------- Hero ---------- */}
      <section className="relative isolate -mt-16 overflow-hidden pt-24 pb-8 sm:pt-32 sm:pb-10">
        {heroImg ? (
          <Image src={heroImg} alt="" fill preload sizes="100vw" className="-z-20 scale-110 object-cover opacity-35 blur-2xl" />
        ) : (
          <div className="bg-brand-gradient absolute -top-32 left-1/2 -z-20 h-80 w-[70%] -translate-x-1/2 rounded-full opacity-25 blur-3xl" aria-hidden />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-black/50 via-background/70 to-background" />

        <div className={`${container} flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between`}>
          <div className="flex items-center gap-4 sm:gap-6">
            <Avatar
              avatar={user.avatar}
              name={user.displayName}
              size={112}
              className="shadow-2xl shadow-black/60 ring-4 ring-white/10 max-sm:!h-[84px] max-sm:!w-[84px] max-sm:!text-3xl"
            />
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-black tracking-tight sm:text-4xl">{user.displayName}</h1>
              <p className="mt-1 truncate text-sm text-white/55" dir="ltr">
                <span className="ltr:text-left rtl:text-right">{user.email}</span>
              </p>
              <p className="mt-1 text-xs text-white/40">
                {p.memberSince} {formatDate(user.createdAt.slice(0, 10), locale)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {(["watchlist", "likes", "watched"] as const).map((k) => (
              <div
                key={k}
                className="glass min-w-0 flex-1 rounded-2xl px-4 py-3 text-center sm:min-w-[104px] sm:flex-none"
              >
                <p className="font-display text-2xl font-black">
                  {data ? n(data.stats[k]) : <span className="inline-block h-7 w-8 animate-pulse rounded bg-white/10 align-middle" />}
                </p>
                <p className="mt-0.5 text-xs text-white/55">{p.stats[k]}</p>
              </div>
            ))}
            <Link
              href={`/${locale}/profile/settings`}
              aria-label={p.settings}
              title={p.settings}
              className="glass flex h-[68px] w-12 shrink-0 items-center justify-center rounded-2xl text-white/80 transition hover:bg-white/15 hover:text-white"
            >
              <GearIcon />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Tabs ---------- */}
      <nav className="sticky top-16 z-30 border-b border-white/[0.06] bg-background/85 backdrop-blur-xl">
        <div className="scroller mx-auto flex max-w-[1600px] gap-1 px-4 sm:px-8 lg:px-12" role="tablist">
          {tabs.map((t) => {
            const active = t.key === tab;
            return (
              <Link
                key={t.key}
                href={`/${locale}/profile?tab=${t.key}`}
                scroll={false}
                role="tab"
                aria-selected={active}
                className={`relative flex shrink-0 items-center gap-2 px-4 py-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active ? "text-white" : "text-white/50 hover:text-white/80"
                }`}
              >
                {t.label}
                {t.count != null && (
                  <span className={`rounded-full px-1.5 text-[11px] ${active ? "bg-white/15" : "bg-white/[0.06]"}`}>
                    {n(t.count)}
                  </span>
                )}
                {active && <span className="bg-brand-gradient absolute inset-x-3 bottom-0 h-0.5 rounded-full" />}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ---------- Content ---------- */}
      <div className={`${container} py-6 sm:py-8`}>
        {!data ? (
          <GridSkeleton />
        ) : tab === "watchlist" || tab === "likes" ? (
          <PosterList
            items={data[tab]}
            locale={locale}
            removeLabel={p.remove}
            empty={<Empty text={p.empty[tab]} cta={p.empty.cta} href={`/${locale}/movie`} icon={tab} />}
            onRemove={(item) => {
              drop(tab, item, tab);
              (tab === "watchlist" ? setInWatchlist(item, false) : setLiked(item, false)).catch(() => undefined);
            }}
          />
        ) : (
          <ProgressList
            items={data[tab]}
            locale={locale}
            dict={dict}
            history={tab === "history"}
            empty={<Empty text={p.empty[tab]} cta={p.empty.cta} href={`/${locale}/movie`} icon={tab} />}
            onRemove={(item) => {
              drop("continue", item);
              drop("history", item);
              removeProgress(item.mediaType, item.tmdbId).catch(() => undefined);
            }}
          />
        )}
      </div>
    </div>
  );
}

function PosterList({
  items,
  locale,
  removeLabel,
  empty,
  onRemove,
}: {
  items: WatchlistEntry[];
  locale: Locale;
  removeLabel: string;
  empty: React.ReactNode;
  onRemove: (item: WatchlistEntry) => void;
}) {
  if (items.length === 0) return <>{empty}</>;
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-7 min-[480px]:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {items.map((w) => (
        <div key={keyOf(w)} className="group/item relative">
          <MediaCard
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
          <RemoveButton label={removeLabel} onClick={() => onRemove(w)} />
        </div>
      ))}
    </div>
  );
}

function ProgressList({
  items,
  locale,
  dict,
  history,
  empty,
  onRemove,
}: {
  items: Progress[];
  locale: Locale;
  dict: Dict;
  history: boolean;
  empty: React.ReactNode;
  onRemove: (item: Progress) => void;
}) {
  const p = dict.profile;
  if (items.length === 0) return <>{empty}</>;
  const n = (x: number) => formatNumber(x, locale);
  return (
    <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {items.map((it) => {
        const pct = it.duration ? Math.min(100, (it.position / it.duration) * 100) : 0;
        const finished = pct >= FINISHED * 100;
        const left = Math.max(0, Math.round((it.duration - it.position) / 60));
        const img = it.backdropUrl ?? it.posterUrl;
        const ep =
          it.mediaType === "tv" && it.season
            ? `${p.seasonShort} ${n(it.season)} · ${p.episodeShort} ${n(it.episode ?? 1)}`
            : null;
        return (
          <div key={keyOf(it)} className="group/item relative">
            <Link href={finished ? `/${locale}/${it.mediaType}/${it.tmdbId}` : it.mediaType === "tv" ? `/${locale}/tv/${it.tmdbId}?ep=${it.season ?? 1}-${it.episode ?? 1}#episodes` : `/${locale}/movie/${it.tmdbId}#watch`} className="group block">
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface-2 ring-1 ring-white/[0.06] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_18px_40px_-12px_rgba(255,79,121,0.45)] group-hover:ring-accent/50">
                {img && (
                  <Image
                    src={img}
                    alt={it.title}
                    fill
                    sizes="(max-width: 640px) 100vw, 400px"
                    className="object-cover transition duration-500 group-hover:scale-[1.04]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                {finished ? (
                  <span className="absolute top-2.5 start-2.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[11px] font-bold text-black">
                    ✓ {p.finished}
                  </span>
                ) : (
                  <span className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-black opacity-0 shadow-xl transition group-hover:opacity-100">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 translate-x-px" fill="currentColor" aria-hidden>
                      <path d="M8 5.5v13l11-6.5z" />
                    </svg>
                  </span>
                )}
                <div className="absolute inset-x-4 bottom-3">
                  <p className="font-display line-clamp-1 text-lg font-bold text-white rtl:text-right" dir="auto">
                    {it.title}
                  </p>
                  <p className="text-xs text-white/70">
                    {[ep, finished ? null : `${n(left)} ${p.left}`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                  <div
                    className={`h-full ltr:rounded-r-full rtl:rounded-l-full ${finished ? "bg-emerald-400" : "bg-brand-gradient"}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </Link>
            {history && it.updatedAt && (
              <p className="mt-2 px-1 text-xs text-white/40">{formatDate(it.updatedAt.slice(0, 10), locale)}</p>
            )}
            <RemoveButton label={p.remove} onClick={() => onRemove(it)} />
          </div>
        );
      })}
    </div>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="absolute end-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white ring-1 ring-white/15 backdrop-blur-md transition hover:bg-rose-500 sm:opacity-0 sm:group-hover/item:opacity-100 focus-visible:opacity-100"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden>
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  );
}

const EMPTY_ICONS: Record<ProfileTab, string> = {
  watchlist: "M6 3h12v18l-6-4-6 4z",
  likes:
    "M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.4 1.1 4.9 2.9 1.5-1.8 2.9-2.9 4.9-2.9 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z",
  continue: "M8 5.5v13l11-6.5z",
  history: "M12 7v5l3 2M21 12a9 9 0 1 1-3-6.7M21 4v5h-5",
};

function Empty({ text, cta, href, icon }: { text: string; cta: string; href: string; icon: ProfileTab }) {
  return (
    <div className="flex flex-col items-center gap-5 rounded-3xl bg-white/[0.03] px-6 py-16 text-center ring-1 ring-white/[0.06]">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/[0.06] text-white/60">
        <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d={EMPTY_ICONS[icon]} />
        </svg>
      </span>
      <p className="max-w-sm leading-7 text-white/60">{text}</p>
      <Link
        href={href}
        className="bg-brand-gradient rounded-xl px-6 py-3 font-bold text-black shadow-lg shadow-accent/20 transition hover:brightness-110"
      >
        {cta}
      </Link>
    </div>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.6 7.6 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.6 7.6 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" />
    </svg>
  );
}

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 min-[480px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-white/[0.05]" />
      ))}
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className={`${container} py-10`}>
      <div className="flex items-center gap-5">
        <div className="h-[84px] w-[84px] animate-pulse rounded-full bg-white/[0.07] sm:h-28 sm:w-28" />
        <div className="space-y-3">
          <div className="h-7 w-48 animate-pulse rounded bg-white/[0.07]" />
          <div className="h-4 w-36 animate-pulse rounded bg-white/[0.05]" />
        </div>
      </div>
    </div>
  );
}
