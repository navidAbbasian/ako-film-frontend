"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaSummary } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import { container } from "@/lib/ui";
import { BackdropCard, MediaCard, RankCard } from "./MediaCard";

export interface RowTab {
  key: string;
  label: string;
  items: MediaSummary[];
}

/**
 * Horizontal, snap-scrolling row with optional tab toggle and desktop arrow
 * buttons. Variants: poster cards, wide backdrop cards, or a Top-10 row.
 * All tab data comes from the server (Redis-cached) so switching is instant.
 */
export function MediaRow({
  title,
  tabs,
  locale,
  seeAll,
  emptyText,
  variant = "poster",
  subtitle,
  limit,
}: {
  title: string;
  tabs: RowTab[];
  locale: Locale;
  seeAll?: { href: string; label: string };
  emptyText?: string;
  variant?: "poster" | "backdrop" | "top10";
  /** Optional caption on backdrop cards (e.g. "New episode"). */
  subtitle?: string;
  limit?: number;
}) {
  const [active, setActive] = useState(tabs[0]?.key);
  const current = tabs.find((t) => t.key === active) ?? tabs[0];
  const items = (current?.items ?? []).slice(0, limit ?? (variant === "top10" ? 10 : 20));

  return (
    <section className="py-5 sm:py-7">
      <div className={`${container} flex flex-wrap items-center gap-x-4 gap-y-3`}>
        <h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight sm:text-2xl">
          <span className="bg-brand-gradient h-6 w-1.5 rounded-full" aria-hidden />
          {title}
        </h2>
        {tabs.length > 1 && (
          <TabToggle
            tabs={tabs.map((t) => ({ key: t.key, label: t.label }))}
            active={current?.key}
            onChange={setActive}
          />
        )}
        {seeAll && (
          <Link
            href={seeAll.href}
            className="ms-auto flex items-center gap-1 text-sm font-semibold text-white/60 transition-colors hover:text-white"
          >
            {seeAll.label}
            <span aria-hidden className="rtl:rotate-180">›</span>
          </Link>
        )}
      </div>

      {items.length > 0 ? (
        <Scroller key={current?.key}>
          {items.map((m, i) =>
            variant === "top10" ? (
              <RankCard key={`${m.mediaType}-${m.id}`} media={m} locale={locale} rank={i + 1} />
            ) : variant === "backdrop" ? (
              <BackdropCard key={`${m.mediaType}-${m.id}`} media={m} locale={locale} subtitle={subtitle} />
            ) : (
              <MediaCard key={`${m.mediaType}-${m.id}`} media={m} locale={locale} variant="row" />
            ),
          )}
        </Scroller>
      ) : (
        <p className={`${container} py-8 text-sm text-muted`}>{emptyText}</p>
      )}
    </section>
  );
}

/**
 * Snap scroller with prev/next arrows (desktop, on hover). Direction-aware:
 * in RTL "next" scrolls towards the left.
 */
export function Scroller({ children, gap = "gap-3 sm:gap-4" }: { children: React.ReactNode; gap?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // scrollLeft is 0..max in LTR and 0..-max in RTL (modern browsers)
    const pos = Math.abs(el.scrollLeft);
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: pos < 8, end: pos > max - 8 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // ResizeObserver also fires once on observe → initial edge state
    const ro = new ResizeObserver(update);
    ro.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [update]);

  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.85, behavior: "smooth" });
  };

  return (
    <div className="group/row relative">
      <div
        ref={ref}
        className={`scroller flex items-start ${gap} scroll-px-4 px-4 pt-4 pb-3 sm:scroll-px-8 sm:px-8 lg:scroll-px-12 lg:px-12`}
      >
        {children}
      </div>
      <ArrowButton side="start" hidden={edges.start} onClick={() => scroll(-1)} />
      <ArrowButton side="end" hidden={edges.end} onClick={() => scroll(1)} />
    </div>
  );
}

function ArrowButton({ side, hidden, onClick }: { side: "start" | "end"; hidden: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={-1}
      aria-hidden
      className={`absolute inset-y-0 z-20 hidden w-12 items-center justify-center text-white opacity-0 transition-opacity duration-300 group-hover/row:opacity-100 md:flex lg:w-14 ${
        side === "start"
          ? "start-0 bg-gradient-to-r from-background/95 to-transparent rtl:bg-gradient-to-l"
          : "end-0 bg-gradient-to-l from-background/95 to-transparent rtl:bg-gradient-to-r"
      } ${hidden ? "pointer-events-none !opacity-0" : ""}`}
    >
      <span className="glass flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-110">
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
      </span>
    </button>
  );
}

/** Segmented pill toggle on glass. */
export function TabToggle({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  active?: string;
  onChange: (key: string) => void;
}) {
  return (
    <div role="tablist" className="inline-flex rounded-full bg-white/[0.07] p-1 text-sm font-semibold ring-1 ring-white/10">
      {tabs.map((t) => {
        const selected = t.key === active;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(t.key)}
            className={`rounded-full px-4 py-1.5 transition-all duration-200 ${
              selected ? "bg-white text-black shadow" : "text-white/65 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
