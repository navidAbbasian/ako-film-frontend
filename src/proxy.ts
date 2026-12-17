import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { locales, defaultLocale } from "@/lib/i18n";

// Next.js 16: Middleware is now "Proxy". Redirects locale-less paths to a locale.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const hasLocale = locales.some(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`),
  );
  if (hasLocale) return;

  // Persian-first: most of our users browse with English-UI phones/browsers,
  // so we don't trust Accept-Language here. English is one click away (/en).
  const preferred = defaultLocale;

  request.nextUrl.pathname = `/${preferred}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // Skip Next internals and static assets
  matcher: ["/((?!api|grafana|_next|favicon.ico|.*\\..*).*)"],
};
