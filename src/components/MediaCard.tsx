import Image from "next/image";
import Link from "next/link";
import type { MediaSummary } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import { formatYear } from "@/lib/format";
import { ScoreBadge } from "./ScoreRing";

const typeLabel = (m: MediaSummary, locale: Locale) =>
  m.mediaType === "tv" ? (locale === "fa" ? "سریال" : "Series") : locale === "fa" ? "فیلم" : "Movie";

/**
 * Poster card: big rounded poster with hover lift + glow, score badge,
 * original title (Latin display font) and year underneath.
 * `variant="row"` has a fixed width for scrollers; `"grid"` fills its cell.
 */
export function MediaCard({
  media,
  locale,
  variant = "grid",
  priority,
}: {
  media: MediaSummary;
  locale: Locale;
  variant?: "row" | "grid";
  priority?: boolean;
}) {
  const href = `/${locale}/${media.mediaType}/${media.id}`;
  const year = formatYear(media.releaseDate, locale);
  return (
    <Link
      href={href}
      title={media.title}
      className={`group block snap-start outline-none ${
        variant === "row" ? "w-[148px] shrink-0 sm:w-[184px] lg:w-[208px]" : "min-w-0"
      }`}
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-surface-2 ring-1 ring-white/[0.06] transition duration-300 ease-out group-hover:-translate-y-1.5 group-hover:shadow-[0_18px_40px_-12px_rgba(255,79,121,0.45)] group-hover:ring-accent/50 group-focus-visible:ring-2 group-focus-visible:ring-accent">
        {media.posterUrl ? (
          <Image
            src={media.posterUrl}
            alt={media.title}
            fill
            preload={priority}
            sizes="(max-width: 640px) 148px, (max-width: 1024px) 184px, 208px"
            className="object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="font-display flex h-full items-center justify-center p-3 text-center text-sm text-muted" dir="auto">
            {media.title}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        <span className="absolute inset-0 m-auto flex h-12 w-12 scale-75 items-center justify-center rounded-full bg-white/90 text-black opacity-0 shadow-xl transition duration-300 group-hover:scale-100 group-hover:opacity-100">
          <svg viewBox="0 0 24 24" className="h-5 w-5 translate-x-px" fill="currentColor" aria-hidden>
            <path d="M8 5.5v13l11-6.5z" />
          </svg>
        </span>
        <ScoreBadge voteAverage={media.voteAverage} locale={locale} className="absolute top-2 start-2" />
      </div>
      <div className="mt-2.5 px-0.5">
        <p className="font-display line-clamp-1 text-[15px] font-semibold text-white/95 transition-colors group-hover:text-white rtl:text-right" dir="auto">
          {media.title}
        </p>
        <p className="mt-0.5 text-xs text-muted">
          {[year, typeLabel(media, locale)].filter(Boolean).join(" · ")}
        </p>
      </div>
    </Link>
  );
}

/** Wide landscape card (backdrop) with title over a scrim. */
export function BackdropCard({
  media,
  locale,
  subtitle,
}: {
  media: MediaSummary;
  locale: Locale;
  subtitle?: string;
}) {
  const href = `/${locale}/${media.mediaType}/${media.id}`;
  const img = media.backdropUrl ?? media.posterUrl;
  const year = formatYear(media.releaseDate, locale);
  return (
    <Link
      href={href}
      title={media.title}
      className="group block w-[78vw] max-w-[300px] shrink-0 snap-start outline-none sm:w-[340px] sm:max-w-none lg:w-[392px]"
    >
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface-2 ring-1 ring-white/[0.06] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_18px_40px_-12px_rgba(255,79,121,0.45)] group-hover:ring-accent/50 group-focus-visible:ring-2 group-focus-visible:ring-accent">
        {img && (
          <Image
            src={img}
            alt={media.title}
            fill
            sizes="(max-width: 640px) 78vw, 392px"
            className="object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
        <ScoreBadge voteAverage={media.voteAverage} locale={locale} className="absolute top-2.5 end-2.5" />
        <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4">
          <p className="font-display line-clamp-1 text-lg font-bold text-white drop-shadow sm:text-xl rtl:text-right" dir="auto">
            {media.title}
          </p>
          <p className="mt-0.5 line-clamp-1 text-xs text-white/70">
            {[subtitle, year].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
    </Link>
  );
}

/** Top-10 card: giant outlined rank number tucked behind the poster. */
export function RankCard({
  media,
  locale,
  rank,
}: {
  media: MediaSummary;
  locale: Locale;
  rank: number;
}) {
  const href = `/${locale}/${media.mediaType}/${media.id}`;
  return (
    <Link
      href={href}
      title={media.title}
      className="group flex shrink-0 snap-start items-end outline-none"
    >
      <span
        className="rank-number -me-4 text-[104px] select-none sm:-me-6 sm:text-[150px]"
        dir="ltr"
        aria-hidden
      >
        {rank}
      </span>
      <div className="relative z-10 aspect-[2/3] w-[118px] overflow-hidden rounded-xl bg-surface-2 shadow-2xl shadow-black/60 ring-1 ring-white/[0.08] transition duration-300 group-hover:-translate-y-1.5 group-hover:ring-accent/50 sm:w-[160px]">
        {media.posterUrl && (
          <Image
            src={media.posterUrl}
            alt={media.title}
            fill
            sizes="160px"
            className="object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        )}
        <ScoreBadge voteAverage={media.voteAverage} locale={locale} className="absolute top-2 start-2" />
      </div>
    </Link>
  );
}
