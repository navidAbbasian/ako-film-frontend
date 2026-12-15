import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Metadata } from "next";
import { fetchDetail, type MediaDetail } from "@/lib/api";
import { getDictionary, isLocale } from "@/lib/i18n";
import { formatNumber, formatRuntime, formatYear } from "@/lib/format";
import { container } from "@/lib/ui";
import { StreamSection } from "@/components/StreamSection";
import { EpisodeSelectionProvider } from "@/components/EpisodeSelection";
import { TvEpisodes } from "@/components/TvEpisodes";
import { ScoreRing } from "@/components/ScoreRing";
import { TrailerButton } from "@/components/TrailerButton";
import { WatchlistButton } from "@/components/WatchlistButton";
import { LikeButton } from "@/components/LikeButton";
import { CastScroller } from "@/components/CastScroller";
import { MediaRow } from "@/components/MediaRow";

type Params = PageProps<"/[locale]/[mediaType]/[id]">;

// De-duplicate the fetch between generateMetadata and the page render
const getDetail = cache(fetchDetail);

async function load(params: Params["params"]) {
  const { locale, mediaType, id } = await params;
  if (!isLocale(locale)) notFound();
  if (mediaType !== "movie" && mediaType !== "tv") notFound();
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();
  let media: MediaDetail;
  try {
    media = await getDetail(mediaType, numericId, locale);
  } catch {
    notFound();
  }
  return { locale, mediaType: mediaType as "movie" | "tv", media };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  try {
    const { locale, media } = await load(params);
    const year = formatYear(media.releaseDate, locale);
    return {
      title: year ? `${media.title} (${year})` : media.title,
      description: media.overview.slice(0, 200),
    };
  } catch {
    return {};
  }
}

export default async function DetailPage({ params }: Params) {
  const { locale, mediaType, media } = await load(params);
  const dict = getDictionary(locale);

  const year = formatYear(media.releaseDate, locale);
  const runtime = formatRuntime(media.runtime, locale, {
    hours: dict.detail.hours,
    minutes: dict.detail.minutes,
  });
  const seasonsLabel =
    mediaType === "tv" && media.seasons.length > 0
      ? `${formatNumber(media.seasons.length, locale)} ${dict.episodes.season}`
      : null;
  // Show the Persian title as a subtitle in the fa UI; the original title
  // (if it isn't English) in the en UI.
  const subtitle =
    locale === "fa"
      ? media.localTitle
      : media.originalTitle && media.originalTitle !== media.title
        ? media.originalTitle
        : null;

  return (
    <article>
      {/* ---------- Cinematic hero ---------- */}
      <section className="relative isolate -mt-16 overflow-hidden">
        <div className="absolute inset-x-0 top-0 -z-10 h-[64svh] sm:h-full">
          {media.backdropUrl && (
            <Image
              src={media.backdropUrl}
              alt=""
              fill
              preload
              sizes="100vw"
              className="object-cover object-[center_20%]"
            />
          )}
          <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/80 to-transparent" />
          <div className="absolute inset-0 hidden bg-gradient-to-r from-background via-background/70 to-background/10 sm:block rtl:bg-gradient-to-l" />
          <div className="absolute inset-x-0 -bottom-1 h-3/4 bg-gradient-to-t from-background from-[4%] via-background/75 to-transparent" />
        </div>

        <div
          className={`${container} flex gap-10 pt-[38svh] pb-6 sm:min-h-[86vh] sm:items-end sm:pt-36 sm:pb-14 lg:gap-14`}
        >
          {media.posterUrl && (
            <div className="relative hidden aspect-[2/3] w-[240px] shrink-0 overflow-hidden rounded-2xl shadow-2xl shadow-black/70 ring-1 ring-white/10 md:block lg:w-[300px]">
              <Image
                src={media.posterUrl}
                alt={media.title}
                fill
                preload
                sizes="300px"
                className="object-cover"
              />
            </div>
          )}

          <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-5">
            {media.logoUrl ? (
              <h1 className="relative h-24 w-[85%] max-w-[480px] sm:h-36">
                <Image
                  src={media.logoUrl}
                  alt={media.title}
                  fill
                  preload
                  sizes="480px"
                  className="object-contain drop-shadow-[0_4px_24px_rgba(0,0,0,0.7)] ltr:object-left-bottom rtl:object-right-bottom"
                />
              </h1>
            ) : (
              <h1
                className="font-display text-4xl leading-[1.05] font-black tracking-tight drop-shadow-lg sm:text-6xl"
                dir="auto"
              >
                {media.title}
              </h1>
            )}
            {subtitle && (
              <p className="-mt-2 text-sm font-semibold text-white/60" dir="auto">
                {subtitle}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/80">
              {year && <span className="font-bold text-white">{year}</span>}
              {runtime && <Sep>{runtime}</Sep>}
              {seasonsLabel && <Sep>{seasonsLabel}</Sep>}
              <span className="rounded border border-white/30 px-1.5 text-[11px] leading-5">
                {mediaType === "tv" ? dict.common.tv : dict.common.movie}
              </span>
            </div>
            {media.genres.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {media.genres.map((g, i) =>
                  media.genreIds[i] ? (
                    <Link
                      key={g}
                      href={`/${locale}/${mediaType}?genre=${media.genreIds[i]}`}
                      className="glass rounded-full px-3 py-1 text-xs font-semibold text-white/85 transition hover:bg-white/15 hover:text-white"
                    >
                      {g}
                    </Link>
                  ) : (
                    <span key={g} className="glass rounded-full px-3 py-1 text-xs font-semibold">
                      {g}
                    </span>
                  ),
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {media.imdbId && (
                <a
                  href={mediaType === "tv" ? "#episodes" : "#watch"}
                  className="bg-brand-gradient inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-8 py-3.5 text-lg font-extrabold text-black shadow-xl shadow-accent/25 transition hover:brightness-110 sm:flex-none"
                >
                  <PlayIcon />
                  {dict.detail.watch}
                </a>
              )}
              <WatchlistButton
                locale={locale}
                className="glass flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                item={{
                  mediaType,
                  tmdbId: media.id,
                  title: media.title,
                  posterUrl: media.posterUrl,
                  releaseDate: media.releaseDate,
                  voteAverage: media.voteAverage,
                }}
              />
              <LikeButton
                locale={locale}
                className="glass flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl text-white transition hover:bg-white/20"
                item={{
                  mediaType,
                  tmdbId: media.id,
                  title: media.title,
                  posterUrl: media.posterUrl,
                  releaseDate: media.releaseDate,
                  voteAverage: media.voteAverage,
                }}
              />
              {media.trailerKey && (
                <TrailerButton
                  trailerKey={media.trailerKey}
                  label={dict.detail.trailer}
                  closeLabel={dict.common.close}
                />
              )}
              <div className="ms-1 flex items-center gap-2.5">
                <ScoreRing voteAverage={media.voteAverage} locale={locale} size={52} />
                <span className="max-w-16 text-xs leading-tight font-bold text-white/80">
                  {dict.detail.userScore}
                </span>
              </div>
            </div>

            {media.tagline && (
              <p className="text-white/55 italic">«{media.tagline}»</p>
            )}

            <p className="max-w-2xl leading-8 text-white/80 sm:text-[17px]">
              {media.overview || dict.detail.noOverview}
            </p>

            {media.crew.length > 0 && (
              <ul className="flex flex-wrap gap-x-8 gap-y-3">
                {media.crew.map((c) => (
                  <li key={`${c.name}-${c.job}`}>
                    <p className="font-display font-semibold" dir="auto">
                      {c.name}
                    </p>
                    <p className="text-xs text-white/50">
                      {dict.detail.crew[c.job] ?? c.job}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <div className={`${container} space-y-12 py-6 sm:py-10`}>
        <EpisodeSelectionProvider seasons={media.seasons}>
          {/* ---------- Watch (movies; series use the episode panel) ---------- */}
          {mediaType === "movie" && media.imdbId && (
            <section
              id="watch"
              aria-labelledby="watch-title"
              className="relative scroll-mt-20 overflow-hidden rounded-3xl bg-surface/80 ring-1 ring-white/[0.07]"
            >
              <div className="bg-brand-gradient pointer-events-none absolute -top-24 h-48 w-2/3 opacity-[0.12] blur-3xl ltr:-left-10 rtl:-right-10" aria-hidden />
              <header className="relative flex items-center gap-3 px-4 pt-5 sm:px-7 sm:pt-7">
                <span className="bg-brand-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-black shadow-lg shadow-accent/25">
                  <PlayIcon />
                </span>
                <div>
                  <h2 id="watch-title" className="text-xl font-extrabold sm:text-2xl">
                    {dict.detail.watch}
                  </h2>
                  <p className="text-sm text-white/55">{dict.detail.watchHint}</p>
                </div>
              </header>
              <div className="relative p-4 sm:p-7">
                <StreamSection
                  mediaType={mediaType}
                  imdbId={media.imdbId}
                  seasons={media.seasons}
                  dict={dict}
                  media={{
                    tmdbId: media.id,
                    title: media.title,
                    originalTitle: media.originalTitle,
                    posterUrl: media.posterUrl,
                    backdropUrl: media.backdropUrl,
                    year: media.releaseDate?.slice(0, 4) ?? null,
                  }}
                />
              </div>
            </section>
          )}

          {/* ---------- Episodes (TV) ---------- */}
          {mediaType === "tv" && media.seasons.length > 0 && (
            <div id="episodes" className="scroll-mt-20">
              <Section title={dict.episodes.title}>
                <TvEpisodes
                  tvId={media.id}
                  imdbId={media.imdbId}
                  seasons={media.seasons}
                  locale={locale}
                  dict={dict}
                  media={{
                    tmdbId: media.id,
                    title: media.title,
                    originalTitle: media.originalTitle,
                    posterUrl: media.posterUrl,
                    backdropUrl: media.backdropUrl,
                    logoUrl: media.logoUrl,
                    year: media.releaseDate?.slice(0, 4) ?? null,
                  }}
                />
              </Section>
            </div>
          )}
        </EpisodeSelectionProvider>

        {/* ---------- Top billed cast ---------- */}
        {media.cast.length > 0 && (
          <Section title={dict.detail.topCast} bleed>
            <CastScroller cast={media.cast} />
          </Section>
        )}
      </div>

      {/* ---------- Recommendations ---------- */}
      {media.recommendations.length > 0 && (
        <MediaRow
          title={dict.detail.recommendations}
          locale={locale}
          tabs={[
            {
              key: "rec",
              label: dict.detail.recommendations,
              items: media.recommendations,
            },
          ]}
        />
      )}
    </article>
  );
}

function Section({
  title,
  children,
  bleed,
}: {
  title: string;
  children: React.ReactNode;
  /** Let horizontal scrollers run to the screen edge */
  bleed?: boolean;
}) {
  return (
    <section>
      <h2 className="mb-4 flex items-center gap-2.5 text-xl font-extrabold tracking-tight sm:text-2xl">
        <span className="bg-brand-gradient h-6 w-1.5 rounded-full" aria-hidden />
        {title}
      </h2>
      <div className={bleed ? "-mx-4 sm:-mx-8 lg:-mx-12" : undefined}>{children}</div>
    </section>
  );
}

function Sep({ children }: { children: React.ReactNode }) {
  return (
    <>
      <span className="h-1 w-1 rounded-full bg-white/40" aria-hidden />
      <span>{children}</span>
    </>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  );
}
