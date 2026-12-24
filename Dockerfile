# syntax=docker/dockerfile:1.7
# ---------- deps: full dependency tree (also used by the migrator target)
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---------- build
FROM deps AS build
WORKDIR /app
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Build-time placeholders only; real values come from the runtime environment.
RUN DATABASE_URL=postgres://build:build@localhost:5432/build \
    AUTH_SECRET=build-time-placeholder-secret-not-used-at-runtime \
    npm run build
# Self-contained migrate/seed bundles for hosts that run them from the runtime image (Railway pre-deploy).
RUN npx esbuild scripts/migrate.ts scripts/seed.ts --bundle --platform=node --target=node22 --format=esm \
    --outdir=ops --out-extension:.js=.mjs --external:@node-rs/argon2 --external:pg-native --log-level=warning \
    "--banner:js=import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"

# ---------- migrator: applies DB migrations + ensures the super admin, then exits
FROM deps AS migrator
WORKDIR /app
COPY drizzle ./drizzle
COPY scripts ./scripts
COPY src/lib/db ./src/lib/db
COPY tsconfig.json ./
CMD ["sh", "-c", "npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts"]

# ---------- runtime: minimal standalone server, non-root
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app && mkdir -p /app/uploads && chown app:app /app/uploads
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/drizzle ./drizzle
COPY --from=build --chown=app:app /app/ops ./ops
COPY --from=build --chown=app:app /app/scripts/start.sh ./ops/start.sh
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
