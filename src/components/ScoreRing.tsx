import type { Locale } from "@/lib/i18n";
import { formatNumber, scorePercent } from "@/lib/format";

/**
 * TMDB-style circular "user score": navy disc, coloured progress ring,
 * percentage in the middle. Pure SVG, works in server components.
 */
export function ScoreRing({
  voteAverage,
  locale,
  size = 38,
  className = "",
}: {
  voteAverage: number;
  locale: Locale;
  size?: number;
  className?: string;
}) {
  const rated = voteAverage > 0;
  const pct = scorePercent(voteAverage);
  const color = !rated
    ? "#666"
    : pct >= 70
      ? "#21d07a"
      : pct >= 40
        ? "#d2d531"
        : "#db2360";
  const track = !rated
    ? "#444"
    : pct >= 70
      ? "#204529"
      : pct >= 40
        ? "#423d0f"
        : "#571435";

  const stroke = size * 0.08;
  const r = (size - stroke) / 2 - size * 0.06;
  const c = 2 * Math.PI * r;

  return (
    <div
      className={`relative shrink-0 rounded-full bg-[#081c22] ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={rated ? `${pct}%` : "NR"}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        // Start the arc at 12 o'clock; mirror stays clockwise in both directions
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={track}
          strokeWidth={stroke}
        />
        {rated && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct / 100)}
          />
        )}
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-bold text-white"
        style={{ fontSize: size * 0.3 }}
        dir="ltr"
      >
        {rated ? formatNumber(pct, locale) : "NR"}
        {rated && (
          <sup style={{ fontSize: size * 0.15 }} className="ms-px">
            {locale === "fa" ? "٪" : "%"}
          </sup>
        )}
      </span>
    </div>
  );
}

/** Compact glass pill "★ 7.8" used on cards. */
export function ScoreBadge({
  voteAverage,
  locale,
  className = "",
}: {
  voteAverage: number;
  locale: Locale;
  className?: string;
}) {
  if (!(voteAverage > 0)) return null;
  const pct = scorePercent(voteAverage);
  const color = pct >= 70 ? "text-emerald-400" : pct >= 50 ? "text-amber-300" : "text-rose-400";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-bold text-white ring-1 ring-white/15 backdrop-blur-md ${className}`}
    >
      <svg viewBox="0 0 24 24" className={`h-3 w-3 ${color}`} fill="currentColor" aria-hidden>
        <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
      </svg>
      {formatNumber(Math.round(voteAverage * 10) / 10, locale, 1)}
    </span>
  );
}
