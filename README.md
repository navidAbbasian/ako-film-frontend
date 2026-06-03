# Ako Film — Frontend 🎬

Next.js web app for **Ako Film**, a no-archive movie & series streaming site.
Bilingual (English / فارسی) with full RTL support.

> Backend API lives in a separate repo: **ako-film-backend**.

## Stack

- **Next.js 16** (App Router, Turbopack) + React 19 + TypeScript
- **Tailwind CSS v4** — cinematic dark theme
- **i18n** via `[locale]` routing (`/en`, `/fa`) + Proxy redirect
- JWT auth against the backend (client session in `localStorage`)

## Features (Phase 1)

- Home with **trending** movies & series (live TMDB metadata)
- **Search** (movies + series)
- **Detail** page: backdrop, poster, cast, genres, trailer link
  (Play button wired in Phase 3)
- **Login / Register** with bilingual forms
- Language switcher (en ⇄ fa) with automatic RTL/LTR

## Dev quick start

```bash
# backend must be running first (see ako-film-backend)
pnpm install
pnpm dev          # http://localhost:3000  → redirects to /en
```

Config: `NEXT_PUBLIC_API_BASE` in `.env.local` (defaults to
`http://localhost:4000/api`).

## Notes (Next.js 16)

- Middleware is now **Proxy** (`src/proxy.ts`) — used for locale redirects.
- Route `params` are async (`await params`); typed via `PageProps` / `LayoutProps`.
