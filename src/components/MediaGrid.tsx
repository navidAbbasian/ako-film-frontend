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
    <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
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
