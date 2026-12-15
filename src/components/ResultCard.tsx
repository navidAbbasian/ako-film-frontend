import Image from "next/image";
import Link from "next/link";
import type { MediaSummary } from "@/lib/api";
import type { Locale, Dict } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import { ScoreRing } from "./ScoreRing";

/** TMDB search-result row: small poster, title, date, 2-line overview. */
export function ResultCard({
  media,
  locale,
  dict,
}: {
  media: MediaSummary;
  locale: Locale;
  dict: Dict;
}) {
  const href = `/${locale}/${media.mediaType}/${media.id}`;
  const date = formatDate(media.releaseDate, locale);
  return (
    <article className="group flex overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/[0.07] transition hover:bg-white/[0.07] hover:ring-accent/40">
      <Link
        href={href}
        className="relative aspect-[2/3] w-[92px] shrink-0 overflow-hidden bg-surface-2 sm:w-[110px]"
      >
        {media.posterUrl && (
          <Image
            src={media.posterUrl}
            alt={media.title}
            fill
            sizes="110px"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href={href} className="font-display line-clamp-1 text-lg font-bold hover:text-accent-soft rtl:text-right" dir="auto">
            {media.title}
          </Link>
          <span className="shrink-0 rounded border border-white/20 px-1.5 text-[10px] leading-5 font-semibold text-white/60">
            {media.mediaType === "tv" ? dict.common.tv : dict.common.movie}
          </span>
        </div>
        {locale === "fa" && media.localTitle && (
          <p className="-mt-1 line-clamp-1 text-xs text-white/45">{media.localTitle}</p>
        )}
        <div className="flex items-center gap-2 text-sm text-muted">
          {media.voteAverage > 0 && (
            <ScoreRing voteAverage={media.voteAverage} locale={locale} size={26} />
          )}
          {date && <span>{date}</span>}
        </div>
        {media.overview && (
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-white/60">
            {media.overview}
          </p>
        )}
      </div>
    </article>
  );
}
