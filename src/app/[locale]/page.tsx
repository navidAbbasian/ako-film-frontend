import { notFound } from "next/navigation";
import {
  fetchFeatured,
  fetchList,
  fetchPopular,
  fetchTopRated,
  fetchTrending,
  fetchTrendingType,
  type FeaturedItem,
  type MediaSummary,
} from "@/lib/api";
import { getDictionary, isLocale } from "@/lib/i18n";
import { LibraryRows } from "@/components/LibraryRows";
import { HeroCarousel } from "@/components/HeroCarousel";
import { MediaRow } from "@/components/MediaRow";

/** Resolve a list, degrading to [] so one failing row never breaks the page. */
async function safe<T>(p: Promise<T[]>): Promise<T[]> {
  try {
    return await p;
  } catch {
    return [];
  }
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const dict = getDictionary(locale);

  // Every list is Redis-cached on the backend, so fetching all tabs is cheap.
  const [
    featured,
    trendingDay,
    trendingWeek,
    top10Movies,
    top10Tv,
    popularMovies,
    popularTv,
    topMovies,
    topTv,
    nowPlaying,
    upcoming,
    onTheAir,
  ] = await Promise.all([
    safe<FeaturedItem>(fetchFeatured(locale)),
    safe<MediaSummary>(fetchTrending(locale, "day")),
    safe<MediaSummary>(fetchTrending(locale, "week")),
    safe<MediaSummary>(fetchTrendingType("movie", locale, "week")),
    safe<MediaSummary>(fetchTrendingType("tv", locale, "week")),
    safe<MediaSummary>(fetchPopular("movie", locale)),
    safe<MediaSummary>(fetchPopular("tv", locale)),
    safe<MediaSummary>(fetchTopRated("movie", locale)),
    safe<MediaSummary>(fetchTopRated("tv", locale)),
    safe<MediaSummary>(fetchList("now-playing", locale)),
    safe<MediaSummary>(fetchList("upcoming", locale)),
    safe<MediaSummary>(fetchList("on-the-air", locale)),
  ]);

  const empty = dict.home.error;

  return (
    <div className="pb-4">
      <HeroCarousel items={featured} locale={locale} dict={dict} />

      {/* Pull the first rows up over the hero's bottom fade */}
      <div className="relative z-10 -mt-6 sm:-mt-10">
        <LibraryRows locale={locale} />

        <MediaRow
          title={dict.home.trending}
          locale={locale}
          emptyText={empty}
          tabs={[
            { key: "day", label: dict.home.today, items: trendingDay },
            { key: "week", label: dict.home.thisWeek, items: trendingWeek },
          ]}
        />

        <MediaRow
          title={dict.home.top10}
          locale={locale}
          emptyText={empty}
          variant="top10"
          tabs={[
            { key: "movie", label: dict.home.movies, items: top10Movies },
            { key: "tv", label: dict.home.tv, items: top10Tv },
          ]}
        />

        <MediaRow
          title={dict.home.popular}
          locale={locale}
          emptyText={empty}
          tabs={[
            { key: "movie", label: dict.home.movies, items: popularMovies },
            { key: "tv", label: dict.home.tv, items: popularTv },
          ]}
        />

        <MediaRow
          title={dict.home.newEpisodes}
          locale={locale}
          emptyText={empty}
          variant="backdrop"
          subtitle={dict.home.newEpisode}
          seeAll={{ href: `/${locale}/tv`, label: dict.home.seeAll }}
          tabs={[{ key: "tv", label: dict.home.tv, items: onTheAir }]}
        />

        <MediaRow
          title={dict.home.inTheaters}
          locale={locale}
          emptyText={empty}
          tabs={[
            { key: "now", label: dict.home.nowPlaying, items: nowPlaying },
            { key: "upcoming", label: dict.home.upcoming, items: upcoming },
          ]}
        />

        <MediaRow
          title={dict.home.topRated}
          locale={locale}
          emptyText={empty}
          seeAll={{ href: `/${locale}/movie?sort=rating`, label: dict.home.seeAll }}
          tabs={[
            { key: "movie", label: dict.home.movies, items: topMovies },
            { key: "tv", label: dict.home.tv, items: topTv },
          ]}
        />
      </div>
    </div>
  );
}
