"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 404 — language from the URL (not-found pages get no params). */
export default function NotFound() {
  const fa = !(usePathname() ?? "").startsWith("/en");
  return (
    <div dir={fa ? "rtl" : "ltr"} className="flex min-h-[80svh] flex-col items-center justify-center gap-5 px-6 pt-16 text-center">
      <p className="text-brand-gradient text-8xl font-black sm:text-9xl">۴۰۴</p>
      <h1 className="text-2xl font-extrabold sm:text-3xl">{fa ? "این صفحه پیدا نشد" : "Page not found"}</h1>
      <p className="max-w-md leading-8 text-white/60">
        {fa ? "شاید آدرس اشتباه است یا این صفحه دیگر وجود ندارد." : "The address may be wrong, or the page no longer exists."}
      </p>
      <div className="flex gap-3">
        <Link href={fa ? "/fa" : "/en"} className="bg-brand-gradient rounded-xl px-6 py-3 font-extrabold text-black">
          {fa ? "صفحه اول" : "Home"}
        </Link>
        <Link href={fa ? "/fa/search" : "/en/search"} className="rounded-xl bg-white/10 px-6 py-3 font-bold ring-1 ring-white/15">
          {fa ? "جستجو" : "Search"}
        </Link>
      </div>
    </div>
  );
}
