"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";

export function SearchBar({
  locale,
  placeholder,
  initialQuery = "",
}: {
  locale: Locale;
  placeholder: string;
  initialQuery?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim();
    if (q) router.push(`/${locale}/search?q=${encodeURIComponent(q)}`);
  }

  return (
    <form onSubmit={submit} className="w-full">
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-full border border-border bg-surface px-5 py-2.5 text-sm outline-none placeholder:text-muted focus:border-accent"
      />
    </form>
  );
}
