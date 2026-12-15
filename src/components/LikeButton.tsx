"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { getDictionary, type Locale } from "@/lib/i18n";
import type { WatchlistEntry } from "@/lib/library";
import { getLikes, setLiked } from "@/lib/profile";

/**
 * ♥ toggle on the title page. Optimistic; guests are sent to login and
 * brought back here afterwards.
 */
export function LikeButton({
  item,
  locale,
  className = "",
}: {
  item: WatchlistEntry;
  locale: Locale;
  className?: string;
}) {
  const dict = getDictionary(locale).profile;
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [liked, setLikedState] = useState<{ key: string; on: boolean } | null>(null);
  const [pop, setPop] = useState(0);
  const key = `${user?.id}:${item.mediaType}:${item.tmdbId}`;
  const on = liked?.key === key ? liked.on : false;

  useEffect(() => {
    if (loading || !user) return;
    let cancelled = false;
    getLikes()
      .then((l) => {
        if (!cancelled)
          setLikedState({
            key,
            on: l.some((x) => x.mediaType === item.mediaType && x.tmdbId === item.tmdbId),
          });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [loading, user, key, item.mediaType, item.tmdbId]);

  async function toggle() {
    if (!user) {
      router.push(`/${locale}/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const next = !on;
    setLikedState({ key, on: next }); // optimistic
    if (next) setPop((p) => p + 1);
    try {
      await setLiked(item, next);
    } catch {
      setLikedState({ key, on: !next }); // revert
    }
  }

  const label = !user ? dict.loginToLike : on ? dict.liked : dict.like;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`${className} ${on ? "!text-accent" : ""}`}
    >
      <svg
        key={pop}
        viewBox="0 0 24 24"
        className={`h-6 w-6 ${pop && on ? "animate-[like-pop_0.35s_ease-out]" : ""}`}
        fill={on ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.6 4.5 7.1 4.5c2 0 3.4 1.1 4.9 2.9 1.5-1.8 2.9-2.9 4.9-2.9 3.5 0 5.7 3.5 4.4 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z" />
      </svg>
    </button>
  );
}
