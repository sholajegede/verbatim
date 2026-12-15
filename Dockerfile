# Verbatim for a court's own server. Build once, run anywhere Docker runs.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data \
    NEXT_TELEMETRY_DISABLED=1
RUN useradd --system --uid 1001 verbatim && mkdir -p /data && chown verbatim /data
COPY --from=build --chown=verbatim /app/package.json ./
COPY --from=build --chown=verbatim /app/node_modules ./node_modules
COPY --from=build --chown=verbatim /app/.next ./.next
USER verbatim
VOLUME /data
EXPOSE 3000
CMD ["npx", "next", "start", "-H", "0.0.0.0"]
