import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fetchDetail } from "@/lib/api";
import { getDictionary, isLocale } from "@/lib/i18n";

export default async function DetailPage({
  params,
}: PageProps<"/[locale]/[mediaType]/[id]">) {
  const { locale, mediaType, id } = await params;
  if (!isLocale(locale)) notFound();
  if (mediaType !== "movie" && mediaType !== "tv") notFound();
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  const dict = getDictionary(locale);

  let media;
  try {
    media = await fetchDetail(mediaType, numericId, locale);
  } catch {
    notFound();
  }

  const year = media.releaseDate?.slice(0, 4);

  return (
    <article className="space-y-8">
      {/* Backdrop hero */}
      <div className="relative -mx-4 -mt-6 h-[42vh] min-h-64 overflow-hidden">
        {media.backdropUrl && (
          <Image
            src={media.backdropUrl}
            alt={media.title}
            fill
            priority
            sizes="100vw"
            className="object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/10" />
      </div>

      <div className="flex flex-col gap-6 sm:flex-row">
        {media.posterUrl && (
          <div className="relative -mt-28 hidden aspect-[2/3] w-44 shrink-0 overflow-hidden rounded-lg border border-border sm:block">
            <Image
              src={media.posterUrl}
              alt={media.title}
              fill
              sizes="176px"
              className="object-cover"
            />
          </div>
        )}

        <div className="flex-1 space-y-4">
          <div>
            <h1 className="text-2xl font-extrabold sm:text-3xl">
              {media.title}
            </h1>
            {media.tagline && (
              <p className="text-muted italic">{media.tagline}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="font-medium text-amber-400">
              ★ {media.voteAverage.toFixed(1)}
            </span>
            {year && (
              <span>
                {dict.detail.released}: {year}
              </span>
            )}
            {media.runtime ? (
              <span>
                {dict.detail.runtime}: {media.runtime} {dict.detail.minutes}
              </span>
            ) : null}
            {media.genres.length > 0 && <span>{media.genres.join(" · ")}</span>}
          </div>

          {/* Play CTA — wired in Phase 3 (torrent engine) */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              disabled
              title={dict.detail.playSoon}
              className="cursor-not-allowed rounded-full bg-accent/60 px-6 py-2 font-semibold text-white"
            >
              ▶ {dict.detail.play}
            </button>
            {media.trailerKey && (
              <a
                href={`https://www.youtube.com/watch?v=${media.trailerKey}`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-full border border-border px-5 py-2 text-sm hover:border-accent"
              >
                {dict.detail.trailer}
              </a>
            )}
          </div>
          <p className="text-xs text-muted">{dict.detail.playSoon}</p>

          {media.overview && (
            <div>
              <h2 className="mb-1 text-lg font-bold">{dict.detail.overview}</h2>
              <p className="leading-relaxed text-foreground/90">
                {media.overview}
              </p>
            </div>
          )}
        </div>
      </div>

      {media.cast.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">{dict.detail.cast}</h2>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-6">
            {media.cast.map((person) => (
              <div key={person.name} className="text-center">
                <div className="relative mx-auto mb-1 aspect-square w-20 overflow-hidden rounded-full bg-surface-2">
                  {person.profileUrl && (
                    <Image
                      src={person.profileUrl}
                      alt={person.name}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  )}
                </div>
                <p className="line-clamp-1 text-xs font-medium">
                  {person.name}
                </p>
                <p className="line-clamp-1 text-xs text-muted">
                  {person.character}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <Link
        href={`/${locale}`}
        className="inline-block text-sm text-muted hover:text-foreground"
      >
        ← {dict.detail.back}
      </Link>
    </article>
  );
}
