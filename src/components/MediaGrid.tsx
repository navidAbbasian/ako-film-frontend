import type { MediaSummary } from "@/lib/api";
import type { Locale } from "@/lib/i18n";
import { MediaCard } from "./MediaCard";

export function MediaGrid({
  items,
  locale,
}: {
  items: MediaSummary[];
  locale: Locale;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-7 min-[480px]:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {items.map((media) => (
        <MediaCard
          key={`${media.mediaType}-${media.id}`}
          media={media}
          locale={locale}
        />
      ))}
    </div>
  );
}
