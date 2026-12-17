"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-error";

/** Hooks window errors and unhandled promise rejections once per page load. */
export function ClientErrorReporter() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      if (!e.message || /ResizeObserver loop|Script error/i.test(e.message)) return;
      reportClientError(e.message, "page", { stack: e.error?.stack, url: e.filename || undefined });
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason as { message?: string; stack?: string } | string | undefined;
      const message = typeof r === "string" ? r : (r?.message ?? String(r ?? "unhandled rejection"));
      if (/AbortError|Failed to fetch|NetworkError|Load failed|The operation was aborted/i.test(message)) return; // offline/seek noise
      reportClientError(message, "page", { stack: typeof r === "object" ? r?.stack : undefined });
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
