# Stage 1: Build monorepo
FROM node:22-bookworm-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

RUN npm ci

COPY packages/shared packages/shared
COPY apps/server apps/server
COPY apps/web apps/web

RUN npm run build
RUN npm prune --omit=dev

# Stage 2: Minimal non-root runtime
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080 \
    DATABASE_PATH=/app/data/amigos.db \
    WEB_DIST_DIR=/app/apps/web/dist

RUN groupadd -g 10001 app && useradd -u 10001 -g 10001 -M -s /sbin/nologin app \
  && mkdir -p /app/data \
  && chown -R 10001:10001 /app

COPY --from=builder --chown=10001:10001 /app/package.json ./
COPY --from=builder --chown=10001:10001 /app/node_modules ./node_modules
COPY --from=builder --chown=10001:10001 /app/packages/shared/package.json ./packages/shared/
COPY --from=builder --chown=10001:10001 /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder --chown=10001:10001 /app/apps/server/package.json ./apps/server/
COPY --from=builder --chown=10001:10001 /app/apps/server/dist ./apps/server/dist
COPY --from=builder --chown=10001:10001 /app/apps/web/dist ./apps/web/dist

USER 10001:10001
EXPOSE 8080

CMD ["node", "apps/server/dist/index.js"]
