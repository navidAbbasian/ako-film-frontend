"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FeaturedItem } from "@/lib/api";
import type { Dict, Locale } from "@/lib/i18n";
import { formatYear } from "@/lib/format";
import { container } from "@/lib/ui";
import { ScoreBadge } from "./ScoreRing";

const INTERVAL = 7000;

/**
 * Full-bleed, auto-rotating featured carousel (home). Backdrop with layered
 * scrims, English title logo (or Latin title), meta, overview and
 * Watch / Details buttons. Dots with progress, arrows on desktop, swipe on
 * touch; pauses on hover and while the tab is hidden.
 */
export function HeroCarousel({
  items,
  locale,
  dict,
}: {
  items: FeaturedItem[];
  locale: Locale;
  dict: Dict;
}) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const count = items.length;

  const go = (i: number) => setIndex(((i % count) + count) % count);

  useEffect(() => {
    if (paused || count < 2) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => clearTimeout(t);
  }, [index, paused, count]);

  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  if (count === 0) return <div className="h-24" />;

  const rtl = locale === "fa";
  const near = (i: number) => {
    const d = Math.abs(i - index);
    return d <= 1 || d === count - 1;
  };

  return (
    <section
      className="relative -mt-16 h-[74svh] min-h-[500px] w-full overflow-hidden bg-black sm:h-[86vh] sm:max-h-[920px] sm:min-h-[560px]"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) < 50) return;
        // Swiping against reading direction = next
        go(index + ((dx < 0) !== rtl ? 1 : -1));
      }}
    >
      {items.map((m, i) => {
        const active = i === index;
        return (
          <div
            key={`${m.mediaType}-${m.id}`}
            className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
              active ? "z-10 opacity-100" : "z-0 opacity-0"
            }`}
            aria-hidden={!active}
            role="group"
            aria-roledescription="slide"
          >
            {m.backdropUrl && near(i) && (
              <Image
                src={m.backdropUrl}
                alt=""
                fill
                preload={i === 0}
                sizes="100vw"
                className={`object-cover object-[center_25%] transition-transform duration-[8000ms] ease-out ${
                  active ? "scale-100" : "scale-110"
                }`}
              />
            )}
            {/* Scrims: top (header), reading side, bottom fade into page */}
            <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/70 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-transparent rtl:bg-gradient-to-l" />
            <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-background via-background/60 to-transparent" />

            {active && <Slide m={m} locale={locale} dict={dict} />}
          </div>
        );
      })}

      {/* Controls */}
      {count > 1 && (
        <>
          <div className={`${container} absolute inset-x-0 bottom-6 z-20 flex items-center gap-2 sm:bottom-10`}>
            {items.map((m, i) => (
              <button
                key={m.id}
                type="button"
                onClick={() => go(i)}
                aria-label={`${i + 1}`}
                aria-current={i === index}
                className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-500 ${
                  i === index ? "w-10 bg-white/25" : "w-4 bg-white/30 hover:bg-white/60"
                }`}
              >
                {i === index && (
                  <span
                    key={`${index}-${paused}`}
                    className="bg-brand-gradient absolute inset-0 origin-left rtl:origin-right"
                    style={{
                      animation: `hero-progress ${INTERVAL}ms linear both`,
                      animationPlayState: paused ? "paused" : "running",
                    }}
                  />
                )}
              </button>
            ))}
            <div className="ms-auto hidden gap-2 md:flex">
              <HeroArrow side="start" onClick={() => go(index - 1)} />
              <HeroArrow side="end" onClick={() => go(index + 1)} />
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function Slide({ m, locale, dict }: { m: FeaturedItem; locale: Locale; dict: Dict }) {
  const href = `/${locale}/${m.mediaType}/${m.id}`;
  const year = formatYear(m.releaseDate, locale);
  const type = m.mediaType === "tv" ? dict.common.tv : dict.common.movie;
  return (
    <div className={`${container} absolute inset-x-0 bottom-14 z-10 sm:bottom-24`}>
      <div className="animate-hero-in max-w-xl space-y-4 sm:space-y-5">
        {m.logoUrl ? (
          <div className="relative h-20 w-[78%] max-w-[440px] sm:h-32">
            <Image
              src={m.logoUrl}
              alt={m.title}
              fill
              sizes="440px"
              className="object-contain drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)] ltr:object-left-bottom rtl:object-right-bottom"
            />
          </div>
        ) : (
          <h2 className="font-display text-4xl leading-[1.05] font-black tracking-tight text-white drop-shadow-lg sm:text-6xl" dir="ltr">
            <span className="block ltr:text-left rtl:text-right">{m.title}</span>
          </h2>
        )}
        {locale === "fa" && m.localTitle && (
          <p className="text-sm font-semibold text-white/70">{m.localTitle}</p>
        )}

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm text-white/85">
          <ScoreBadge voteAverage={m.voteAverage} locale={locale} className="!text-xs" />
          {year && <span className="font-semibold">{year}</span>}
          <span className="rounded border border-white/30 px-1.5 text-[11px] leading-5 text-white/80">{type}</span>
          {m.genres.length > 0 && <span className="text-white/70">{m.genres.join(" • ")}</span>}
        </div>

        {m.overview && (
          <p className="line-clamp-2 max-w-lg text-sm leading-7 text-white/75 sm:line-clamp-3 sm:text-base sm:leading-8">
            {m.overview}
          </p>
        )}

        <div className="flex gap-3 pt-1">
          <Link
            href={`${href}#${m.mediaType === "tv" ? "episodes" : "watch"}`}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-7 py-3 font-bold text-black shadow-xl transition hover:bg-white/85 sm:flex-none"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
            {dict.detail.watch}
          </Link>
          <Link
            href={href}
            className="glass inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-6 py-3 font-bold text-white transition hover:bg-white/20 sm:flex-none"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5M12 8h.01" strokeLinecap="round" />
            </svg>
            {dict.home.details}
          </Link>
        </div>
      </div>
    </div>
  );
}

function HeroArrow({ side, onClick }: { side: "start" | "end"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "start" ? "Previous" : "Next"}
      className="glass flex h-11 w-11 items-center justify-center rounded-full text-white/80 transition hover:scale-110 hover:bg-white/20 hover:text-white"
    >
      <svg
        viewBox="0 0 24 24"
        className={`h-5 w-5 ${side === "start" ? "rotate-180 rtl:rotate-0" : "rtl:rotate-180"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m9 5 7 7-7 7" />
      </svg>
    </button>
  );
}
