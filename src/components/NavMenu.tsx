"use client";

import Link from "next/link";
import { useRef } from "react";
import type { MediaType } from "@/lib/api";
import type { Dict, Locale } from "@/lib/i18n";
import { LISTS, MENU_GENRES, listHref } from "@/lib/lists";

function Chevron({ open, className = "" }: { open: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""} ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** The three menu columns (lists / world / genres) for one media type. */
function menuColumns(type: MediaType, locale: Locale, dict: Dict) {
  const names = dict.lists[type];
  const link = (d: (typeof LISTS)[MediaType][number]) => ({
    key: d.key,
    href: listHref(locale, type, d.query),
    label: names[d.key].label,
    strong: d.key === "top250",
  });
  return [
    {
      title: dict.lists.menuLists,
      links: LISTS[type].filter((d) => d.group === "lists").map(link),
    },
    {
      title: type === "movie" ? dict.lists.menuMovieWorld : dict.lists.menuTvWorld,
      links: LISTS[type].filter((d) => d.group === "world").map(link),
    },
    {
      title: dict.lists.menuGenres,
      links: [
        ...MENU_GENRES[type].map((id) => ({
          key: `g${id}`,
          href: listHref(locale, type, { genre: id }),
          label: dict.lists.genreNames[String(id)] ?? String(id),
          strong: false,
        })),
        { key: "all", href: `/${locale}/${type}`, label: `${dict.lists.allGenres} ›`, strong: false },
      ],
    },
  ];
}

/**
 * Desktop mega-menu: opens on hover (with a short close delay) or on the
 * chevron click; the label itself still navigates to the popular list.
 */
export function MegaMenu({
  type,
  label,
  locale,
  dict,
  open,
  active,
  onOpenChange,
}: {
  type: MediaType;
  label: string;
  locale: Locale;
  dict: Dict;
  open: boolean;
  active: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };
  const columns = menuColumns(type, locale, dict);

  return (
    <div
      className="relative"
      onMouseEnter={() => {
        cancelClose();
        onOpenChange(true);
      }}
      onMouseLeave={() => {
        cancelClose();
        closeTimer.current = setTimeout(() => onOpenChange(false), 160);
      }}
      onKeyDown={(e) => e.key === "Escape" && onOpenChange(false)}
    >
      <div
        className={`flex items-center rounded-full transition-colors ${
          active || open ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white"
        }`}
      >
        <Link href={`/${locale}/${type}`} className="py-1.5 ps-4 pe-1" onClick={() => onOpenChange(false)}>
          {label}
        </Link>
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-expanded={open}
          aria-haspopup="true"
          aria-label={label}
          className="py-1.5 ps-0.5 pe-3"
        >
          <Chevron open={open} />
        </button>
      </div>

      {open && (
        <div className="absolute start-0 top-full z-50 pt-3">
          <div className="grid w-[680px] grid-cols-3 gap-6 rounded-2xl bg-[#14141d]/95 p-6 shadow-2xl shadow-black/60 ring-1 ring-white/10 backdrop-blur-xl">
            {columns.map((col) => (
              <div key={col.title}>
                <p className="mb-3 text-xs font-bold tracking-wide text-white/40">{col.title}</p>
                <ul className="space-y-0.5">
                  {col.links.map((l) => (
                    <li key={l.key}>
                      <Link
                        href={l.href}
                        onClick={() => onOpenChange(false)}
                        className={`-mx-2 block rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-white/[0.07] hover:text-white ${
                          l.strong ? "text-brand-gradient font-bold" : "font-medium text-white/80"
                        }`}
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Mobile drawer: expandable section with the same lists. */
export function MobileNavSection({
  type,
  label,
  locale,
  dict,
  expanded,
  onToggle,
  onNavigate,
}: {
  type: MediaType;
  label: string;
  locale: Locale;
  dict: Dict;
  expanded: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}) {
  const columns = menuColumns(type, locale, dict);
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between text-start"
      >
        {label}
        <Chevron open={expanded} className="text-white/50" />
      </button>
      {expanded && (
        <div className="mt-3 space-y-4 border-s border-white/10 ps-4">
          {columns.map((col) => (
            <div key={col.title}>
              <p className="mb-1.5 text-xs font-bold text-white/40">{col.title}</p>
              <ul className="grid grid-cols-2 gap-x-3">
                {col.links.map((l) => (
                  <li key={l.key}>
                    <Link
                      href={l.href}
                      onClick={onNavigate}
                      className={`block py-1.5 text-sm ${
                        l.strong ? "text-brand-gradient font-bold" : "font-medium text-white/75"
                      }`}
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
