# syntax=docker/dockerfile:1
# ---------- build ----------
FROM node:26-bookworm-slim AS build
RUN npm i -g pnpm@12.29.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Only used for the /api rewrite fallback; in production the reverse proxy
# sends /api straight to the backend.
ARG BACKEND_URL=http://api:4000
ENV BACKEND_URL=$BACKEND_URL NEXT_TELEMETRY_DISABLED=1
RUN pnpm build \
  && cp -r public .next/standalone/ \
  && cp -r .next/static .next/standalone/.next/ \
  && rm -f .next/standalone/.env .next/standalone/.env.*

# ---------- runtime ----------
FROM node:26-bookworm-slim
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD node -e "fetch('http://127.0.0.1:3000/fa').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
