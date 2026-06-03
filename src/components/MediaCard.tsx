import Image from "next/image";
import Link from "next/link";
import type { MediaSummary } from "@/lib/api";
import type { Locale } from "@/lib/i18n";

export function MediaCard({
  media,
  locale,
}: {
  media: MediaSummary;
  locale: Locale;
}) {
  const year = media.releaseDate?.slice(0, 4);
  return (
    <Link
      href={`/${locale}/${media.mediaType}/${media.id}`}
      className="group block"
    >
      <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-surface-2">
        {media.posterUrl ? (
          <Image
            src={media.posterUrl}
            alt={media.title}
            fill
            sizes="(max-width: 768px) 33vw, 16vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted text-sm">
            {media.title}
          </div>
        )}
        <span className="absolute top-2 end-2 rounded bg-black/70 px-1.5 py-0.5 text-xs font-medium text-amber-400">
          ★ {media.voteAverage.toFixed(1)}
        </span>
      </div>
      <div className="mt-2">
        <p className="line-clamp-1 text-sm font-medium">{media.title}</p>
        <p className="text-xs text-muted">
          {year ?? "—"} · {media.mediaType === "tv" ? "TV" : "Movie"}
        </p>
      </div>
    </Link>
  );
}
