"use client";

import { createContext, useCallback, useContext, useState } from "react";
import type { Season } from "@/lib/api";
import type { Dict, Locale } from "@/lib/i18n";
import { EpisodeList } from "./EpisodeList";

type Sel = { season: number; episode: number };
const Ctx = createContext<{ sel: Sel; select: (s: number, e: number) => void } | null>(null);

/** Shares the chosen season/episode between the watch section and the episode list. */
export function EpisodeSelectionProvider({
  seasons,
  children,
}: {
  seasons: Season[];
  children: React.ReactNode;
}) {
  const [sel, setSel] = useState<Sel>({
    season: seasons[0]?.seasonNumber ?? 1,
    episode: 1,
  });
  const select = useCallback((season: number, episode: number) => {
    setSel({ season, episode });
  }, []);
  return <Ctx.Provider value={{ sel, select }}>{children}</Ctx.Provider>;
}

export const useEpisodeSelection = () => useContext(Ctx);

/** EpisodeList wired to the shared selection; picking an episode scrolls to "Watch". */
export function ConnectedEpisodeList(props: {
  tvId: number;
  seasons: Season[];
  locale: Locale;
  dict: Dict;
}) {
  const ctx = useEpisodeSelection();
  return (
    <EpisodeList
      {...props}
      selected={ctx?.sel}
      onSelect={(s, e) => {
        ctx?.select(s, e);
        document.getElementById("watch")?.scrollIntoView({ behavior: "smooth" });
      }}
    />
  );
}
