import Image from "next/image";
import type { CastMember } from "@/lib/api";
import { Scroller } from "./MediaRow";

/** "Top billed cast": horizontal row of round portraits. */
export function CastScroller({ cast }: { cast: CastMember[] }) {
  return (
    <Scroller gap="gap-4 sm:gap-6">
      {cast.map((p, i) => (
        <div key={`${p.name}-${i}`} className="w-[96px] shrink-0 snap-start text-center sm:w-[128px]">
          <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-full bg-surface-2 ring-2 ring-white/[0.08]">
            {p.profileUrl ? (
              <Image src={p.profileUrl} alt={p.name} fill sizes="128px" className="object-cover object-top" />
            ) : (
              <svg viewBox="0 0 24 24" className="absolute inset-0 m-auto h-12 w-12 text-white/20" fill="currentColor" aria-hidden>
                <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v2h16v-2c0-2.8-3.6-5-8-5Z" />
              </svg>
            )}
          </div>
          <p className="font-display mt-2.5 line-clamp-2 text-sm leading-snug font-semibold" dir="auto">
            {p.name}
          </p>
          {p.character && (
            <p className="mt-0.5 line-clamp-2 text-xs text-muted" dir="auto">
              {p.character}
            </p>
          )}
        </div>
      ))}
    </Scroller>
  );
}
