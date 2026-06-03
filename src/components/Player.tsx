"use client";

import { useEffect, useRef, useState } from "react";
import {
  fetchPlayStatus,
  playUrl,
  resolveStream,
  type PlayStatus,
  type ResolveResult,
} from "@/lib/api";
import type { Dict } from "@/lib/i18n";

export function Player({
  magnet,
  fileIdx,
  title,
  dict,
  onClose,
}: {
  magnet: string;
  fileIdx: number | null;
  title: string;
  dict: Dict;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<"resolving" | "playing" | "error">(
    "resolving",
  );
  const [resolved, setResolved] = useState<ResolveResult | null>(null);
  const [status, setStatus] = useState<PlayStatus | null>(null);
  const cancelled = useRef(false);

  // Resolve the torrent (fetch metadata) when opened.
  useEffect(() => {
    cancelled.current = false;
    resolveStream(magnet, fileIdx)
      .then((r) => {
        if (cancelled.current) return;
        setResolved(r);
        setPhase("playing");
      })
      .catch(() => !cancelled.current && setPhase("error"));
    return () => {
      cancelled.current = true;
    };
  }, [magnet, fileIdx]);

  // Poll download status while playing.
  useEffect(() => {
    if (!resolved) return;
    const id = setInterval(() => {
      fetchPlayStatus(resolved.infoHash)
        .then(setStatus)
        .catch(() => undefined);
    }, 2000);
    return () => clearInterval(id);
  }, [resolved]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="line-clamp-1 text-sm text-foreground/90">{title}</p>
          <button
            onClick={onClose}
            className="rounded-full border border-border px-3 py-1 text-sm hover:border-accent"
          >
            ✕ {dict.player.close}
          </button>
        </div>

        <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
          {phase === "resolving" && (
            <Overlay>
              <Spinner />
              <p className="mt-3 text-sm text-muted">{dict.player.preparing}</p>
            </Overlay>
          )}

          {phase === "error" && (
            <Overlay>
              <p className="text-sm text-accent-soft">{dict.player.error}</p>
            </Overlay>
          )}

          {phase === "playing" && resolved && (
            <video
              key={resolved.infoHash}
              src={playUrl(resolved.infoHash, resolved.fileIdx)}
              controls
              autoPlay
              className="h-full w-full"
            />
          )}
        </div>

        {/* Status bar */}
        {resolved && (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span
              className={
                resolved.mode === "direct"
                  ? "text-emerald-400"
                  : "text-amber-400"
              }
            >
              {resolved.mode === "direct"
                ? `⤢ ${dict.player.seekNote}`
                : `⚙ ${dict.player.remuxNote}`}
            </span>
            {status && (
              <>
                <span>
                  ▲ {status.numPeers} {dict.player.peers}
                </span>
                <span>
                  {(status.downloadSpeed / 1e6).toFixed(2)} MB/s
                </span>
                <span>{(status.downloaded / 1e6).toFixed(0)} MB</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center">
      {children}
    </div>
  );
}

function Spinner() {
  return (
    <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-accent" />
  );
}
