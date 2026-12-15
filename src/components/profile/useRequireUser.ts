"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import type { Locale } from "@/lib/i18n";

/**
 * Sends guests to login (and back here afterwards). Returns true once a
 * signed-in user is known.
 */
export function useRequireUser(locale: Locale): boolean {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || user) return;
    const next = pathname + window.location.search;
    router.replace(`/${locale}/login?next=${encodeURIComponent(next)}`);
  }, [loading, user, router, pathname, locale]);

  return !loading && !!user;
}
