"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { fetchSuggest, type MediaSummary } from "@/lib/api";
import { getDictionary, type Locale } from "@/lib/i18n";
import { formatYear } from "@/lib/format";
import { ScoreBadge } from "./ScoreRing";

const DEBOUNCE_MS = 250;
const MIN_CHARS = 2;

type State =
  | { status: "idle" }
  | { status: "loading"; items: MediaSummary[] }
  | { status: "done"; items: MediaSummary[] }
  | { status: "error" };

/**
 * Search box with Steam-style live suggestions.
 *  - `hero`:    big glass box (search page), dropdown floats under it
 *  - `bar`:     header strip (desktop), dropdown floats under it
 *  - `overlay`: mobile full-screen search, suggestions listed inline
 * Debounced (250ms, ≥2 chars), stale requests aborted, ↑/↓/Enter/Esc.
 */
export function SearchBar({
  locale,
  placeholder,
  initialQuery = "",
  variant = "bar",
  submitLabel,
  autoFocus,
  onSubmitted,
}: {
  locale: Locale;
  placeholder: string;
  initialQuery?: string;
  variant?: "hero" | "bar" | "overlay";
  submitLabel?: string;
  autoFocus?: boolean;
  /** Called after navigating away (e.g. to close the header search). */
  onSubmitted?: () => void;
}) {
  const router = useRouter();
  const dict = getDictionary(locale);
  const listId = useId();
  const rootRef = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abort = useRef<AbortController | null>(null);

  const [value, setValue] = useState(initialQuery);
  const [state, setState] = useState<State>({ status: "idle" });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const items = state.status === "loading" || state.status === "done" ? state.items : [];
  const q = value.trim();
  const showPanel = open && q.length >= MIN_CHARS && state.status !== "idle";

  // Cleanup on unmount
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      abort.current?.abort();
    },
    [],
  );

  // Click outside closes the dropdown
  useEffect(() => {
    if (!open || variant === "overlay") return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, variant]);

  function onChange(next: string) {
    setValue(next);
    setActive(-1);
    setOpen(true);
    if (timer.current) clearTimeout(timer.current);
    const term = next.trim();
    if (term.length < MIN_CHARS) {
      abort.current?.abort();
      setState({ status: "idle" });
      return;
    }
    setState((s) => ({
      status: "loading",
      items: s.status === "loading" || s.status === "done" ? s.items : [],
    }));
    timer.current = setTimeout(() => {
      abort.current?.abort();
      const ctrl = new AbortController();
      abort.current = ctrl;
      fetchSuggest(term, ctrl.signal).then(
        (res) => {
          if (!ctrl.signal.aborted) setState({ status: "done", items: res });
        },
        () => {
          if (!ctrl.signal.aborted) setState({ status: "error" });
        },
      );
    }, DEBOUNCE_MS);
  }

  function go(href: string) {
    setOpen(false);
    router.push(href);
    onSubmitted?.();
  }

  const detailHref = (m: MediaSummary) => `/${locale}/${m.mediaType}/${m.id}`;
  const searchHref = `/${locale}/search?q=${encodeURIComponent(q)}`;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (open && active >= 0 && items[active]) return go(detailHref(items[active]));
    if (q) go(searchHref);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
      return;
    }
    if (!items.length) return;
    // +1 slot for the "see all results" row
    const n = items.length + 1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1 >= n ? -1 : a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a <= -1 ? n - 1 : a - 1));
    }
  }

  const loading = state.status === "loading";
  const inline = variant === "overlay";

  const input = (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => setOpen(true)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      autoFocus={autoFocus}
      enterKeyHint="search"
      autoComplete="off"
      role="combobox"
      aria-expanded={showPanel}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
      className={
        variant === "hero"
          ? "h-14 min-w-0 flex-1 bg-transparent px-4 text-base text-white outline-none placeholder:text-white/45"
          : "h-12 min-w-0 flex-1 bg-transparent text-base text-white outline-none placeholder:text-white/45"
      }
    />
  );

  const spinner = loading && (
    <span
      className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-accent"
      aria-label={dict.search.searching}
    />
  );

  const panel = showPanel && (
    <div
      className={
        inline
          ? "mt-3"
          : "absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl bg-[#14141d]/[0.98] shadow-2xl shadow-black/60 ring-1 ring-white/10 backdrop-blur-xl"
      }
    >
      {state.status === "error" ? (
        <p className="px-4 py-5 text-center text-sm text-white/50">{dict.common.error}</p>
      ) : items.length === 0 ? (
        <p className="px-4 py-5 text-center text-sm text-white/50">
          {loading ? dict.search.searching : dict.search.noSuggestions}
        </p>
      ) : (
        <ul id={listId} role="listbox" className={inline ? "space-y-1" : "max-h-[calc(100svh-9rem)] overflow-y-auto p-1.5"}>
          {items.map((m, i) => (
            <li
              key={`${m.mediaType}-${m.id}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
            >
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(detailHref(m))}
                className={`flex w-full items-center gap-3 rounded-xl p-2 text-start transition-colors ${
                  i === active ? "bg-white/10" : "hover:bg-white/[0.06]"
                }`}
              >
                <span className="relative aspect-[2/3] w-10 shrink-0 overflow-hidden rounded-md bg-surface-2">
                  {m.posterUrl && (
                    <Image src={m.posterUrl} alt="" fill sizes="40px" className="object-cover" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className="font-display line-clamp-1 font-semibold text-white rtl:text-right"
                    dir="auto"
                  >
                    {m.title}
                  </span>
                  <span className="mt-1 flex items-center gap-2 text-xs text-white/50">
                    <span className="rounded border border-white/20 px-1.5 text-[10px] leading-4 text-white/70">
                      {m.mediaType === "tv" ? dict.common.tv : dict.common.movie}
                    </span>
                    {formatYear(m.releaseDate, locale)}
                  </span>
                </span>
                <ScoreBadge voteAverage={m.voteAverage} locale={locale} className="shrink-0" />
              </button>
            </li>
          ))}
          <li id={`${listId}-${items.length}`} role="option" aria-selected={active === items.length}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(items.length)}
              onClick={() => go(searchHref)}
              className={`mt-1 flex w-full items-center justify-center gap-2 rounded-xl border-t border-white/[0.06] px-3 py-3 text-sm font-semibold transition-colors ${
                active === items.length ? "bg-white/10 text-white" : "text-accent-soft hover:bg-white/[0.06]"
              }`}
            >
              <SearchIcon className="h-4 w-4" />
              <span className="min-w-0 truncate">
                {dict.search.seeAll} <bdi>«{q}»</bdi>
              </span>
            </button>
          </li>
        </ul>
      )}
    </div>
  );

  if (variant === "hero") {
    return (
      <form ref={rootRef} onSubmit={submit} role="search" className="relative w-full">
        <div className="glass flex w-full items-center rounded-2xl shadow-2xl shadow-black/40">
          <SearchIcon className="ms-5 h-5 w-5 shrink-0 text-white/60" />
          {input}
          {spinner}
          <button
            type="submit"
            className="bg-brand-gradient ms-3 me-2 h-10 shrink-0 rounded-xl px-6 font-bold text-black transition hover:brightness-110"
          >
            {submitLabel}
          </button>
        </div>
        {panel}
      </form>
    );
  }

  return (
    <form ref={rootRef} onSubmit={submit} role="search" className="relative w-full">
      <div className="flex w-full items-center gap-3 rounded-full border border-white/10 bg-white/[0.07] px-5 transition focus-within:border-accent/60 focus-within:bg-white/10">
        <SearchIcon className="h-5 w-5 shrink-0 text-white/60" />
        {input}
        {spinner}
      </div>
      {panel}
    </form>
  );
}

export function SearchIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </svg>
  );
}
