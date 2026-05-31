# syntax=docker/dockerfile:1.7
# ── Build stage ───────────────────────────────────────────────────────
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json ./
RUN --mount=type=cache,target=/root/.npm \
    npm install --no-audit --no-fund --omit=dev

# ── Runtime stage ─────────────────────────────────────────────────────
FROM node:22-alpine AS runtime
WORKDIR /app

# Drop priviliges. node:22-alpine ships a 'node' user with uid 1000.
RUN apk add --no-cache wget tini

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node openapi.yaml ./
COPY --chown=node:node src ./src

ENV NODE_ENV=production \
    PORT=3050 \
    SHUTDOWN_TIMEOUT_MS=20000

USER node
EXPOSE 3050

HEALTHCHECK --interval=15s --timeout=3s --retries=20 --start-period=15s \
    CMD wget --quiet --tries=1 --spider http://127.0.0.1:3050/health/ready || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "src/server.js"]
