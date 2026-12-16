"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** Unexpected error inside a page — keep the header/footer, offer a retry. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const fa = !(usePathname() ?? "").startsWith("/en");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div dir={fa ? "rtl" : "ltr"} className="flex min-h-[80svh] flex-col items-center justify-center gap-5 px-6 pt-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/15 text-3xl text-rose-400 ring-1 ring-rose-400/40">!</div>
      <h1 className="text-2xl font-extrabold sm:text-3xl">{fa ? "مشکلی پیش آمد" : "Something went wrong"}</h1>
      <p className="max-w-md leading-8 text-white/60">
        {fa ? "لطفاً دوباره تلاش کنید. اگر مشکل ادامه داشت، کمی بعد سر بزنید." : "Please try again. If it keeps happening, come back a bit later."}
      </p>
      {error.digest && <p className="text-xs text-white/30" dir="ltr">ref: {error.digest}</p>}
      <div className="flex gap-3">
        <button onClick={reset} className="bg-brand-gradient rounded-xl px-6 py-3 font-extrabold text-black">
          {fa ? "تلاش دوباره" : "Try again"}
        </button>
        <Link href={fa ? "/fa" : "/en"} className="rounded-xl bg-white/10 px-6 py-3 font-bold ring-1 ring-white/15">
          {fa ? "صفحه اول" : "Home"}
        </Link>
      </div>
    </div>
  );
}
