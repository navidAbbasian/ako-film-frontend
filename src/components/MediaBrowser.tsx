"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  fetchDiscoverClient,
  fetchListClient,
  type DiscoverOpts,
  type FixedList,
  type MediaSummary,
  type MediaType,
} from "@/lib/api";
import type { Locale, Dict } from "@/lib/i18n";
import { formatNumber, formatYear } from "@/lib/format";
import { MediaGrid } from "./MediaGrid";
import { ScoreBadge } from "./ScoreRing";

const PAGE_SIZE = 20; // TMDB page size
const MAX_PAGE = 500; // TMDB hard limit

export type BrowseSource =
  | { kind: "discover"; opts: Omit<DiscoverOpts, "page"> }
  | { kind: "list"; list: FixedList };

/**
 * Grid (or ranked list) with a "load more" button. Page 1 is rendered by the
 * server; further pages are fetched client-side. Re-mount (via `key`) when
 * filters change so state resets. `max` caps the total (Top 250).
 */
export function MediaBrowser({
  type,
  locale,
  dict,
  source,
  initialItems,
  ranked,
  max,
}: {
  type: MediaType;
  locale: Locale;
  dict: Dict;
  source: BrowseSource;
  initialItems: MediaSummary[];
  ranked?: boolean;
  max?: number;
}) {
  const cap = max ?? Infinity;
  const [items, setItems] = useState(initialItems.slice(0, cap));
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [done, setDone] = useState(
    initialItems.length < PAGE_SIZE || initialItems.length >= cap,
  );

  async function loadMore() {
    setLoading(true);
    setError(false);
    try {
      const next = page + 1;
      const more =
        source.kind === "list"
          ? await fetchListClient(source.list, locale, next)
          : await fetchDiscoverClient(type, locale, { ...source.opts, page: next });
      // TMDB pages can overlap when popularity shifts; de-duplicate.
      // (Only one request runs at a time — the button is disabled meanwhile.)
      const seen = new Set(items.map((m) => m.id));
      const merged = [...items, ...more.filter((m) => !seen.has(m.id))].slice(0, cap);
      setItems(merged);
      setPage(next);
      if (more.length < PAGE_SIZE || next >= MAX_PAGE || merged.length >= cap) setDone(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return <p className="py-16 text-center text-muted">{dict.browse.empty}</p>;
  }

  return (
    <div className="space-y-8">
      {ranked ? (
        <RankedList items={items} locale={locale} dict={dict} />
      ) : (
        <MediaGrid items={items} locale={locale} />
      )}
      {error && <p className="text-center text-sm text-rose-400">{dict.common.error}</p>}
      {done ? (
        <p className="py-2 text-center text-sm text-muted">{dict.browse.noMore}</p>
      ) : (
        <button
          type="button"
          onClick={loadMore}
          disabled={loading}
          className="glass mx-auto block w-full max-w-sm rounded-full py-3.5 text-base font-bold text-white transition hover:bg-white/15 disabled:opacity-60"
        >
          {loading ? dict.common.loading : dict.browse.loadMore}
        </button>
      )}
    </div>
  );
}

/** IMDb-style ranked list: big rank number, poster, title, year, score. */
function RankedList({
  items,
  locale,
  dict,
}: {
  items: MediaSummary[];
  locale: Locale;
  dict: Dict;
}) {
  return (
    <ol className="grid gap-3 lg:grid-cols-2">
      {items.map((m, i) => {
        const href = `/${locale}/${m.mediaType}/${m.id}`;
        const year = formatYear(m.releaseDate, locale);
        return (
          <li key={`${m.mediaType}-${m.id}`}>
            <Link
              href={href}
              className="group flex items-center gap-3 rounded-2xl bg-white/[0.03] p-2.5 ring-1 ring-white/[0.07] transition hover:bg-white/[0.07] hover:ring-accent/40 sm:gap-4 sm:p-3"
            >
              <span
                className={`font-display w-10 shrink-0 text-center text-2xl font-black tabular-nums sm:w-14 sm:text-3xl ${
                  i < 3 ? "text-brand-gradient" : "text-white/35"
                }`}
                aria-label={`${dict.lists.rank} ${i + 1}`}
              >
                {formatNumber(i + 1, locale)}
              </span>
              <div className="relative aspect-[2/3] w-14 shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:w-[72px]">
                {m.posterUrl && (
                  <Image
                    src={m.posterUrl}
                    alt={m.title}
                    fill
                    sizes="72px"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="font-display line-clamp-1 text-base font-bold text-white sm:text-lg rtl:text-right"
                  dir="auto"
                >
                  {m.title}
                </p>
                {locale === "fa" && m.localTitle && (
                  <p className="line-clamp-1 text-xs text-white/45">{m.localTitle}</p>
                )}
                <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
                  <ScoreBadge voteAverage={m.voteAverage} locale={locale} />
                  {year && <span>{year}</span>}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
