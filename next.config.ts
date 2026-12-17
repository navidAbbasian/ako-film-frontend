import type { NextConfig } from "next";

// The browser only ever talks to this Next server; /api/* is proxied to the
// NestJS backend so a single public origin serves pages, API and video.
const BACKEND = process.env.BACKEND_URL ?? "http://localhost:4000";
// Monitoring UI (Grafana) — optional; absent in setups without the monitoring stack.
const GRAFANA = process.env.GRAFANA_URL ?? "http://localhost:3002";

const nextConfig: NextConfig = {
  // Don't generate AGENTS.md — one project document lives in the backend repo.
  agentRules: false,
  // …and no AGENTS.md either (upgrade reminders are part of the same file).
  experimental: { agentUpgrade: false },
  // Self-contained server for the Docker image (see Dockerfile).
  output: "standalone",
  // The dev badge sits on top of the player's play button.
  devIndicators: false,
  // Dev only: allow the workspace preview domain (comma-separated in env).
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "*.codesa.ir")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  images: {
    // TMDB posters/backdrops/profiles are served from here
    remotePatterns: [{ protocol: "https", hostname: "image.tmdb.org" }],
  },
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: `${BACKEND}/api/:path*` },
        { source: "/grafana", destination: `${GRAFANA}/grafana/` },
        { source: "/grafana/:path*", destination: `${GRAFANA}/grafana/:path*` },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
