# syntax=docker/dockerfile:1
FROM node:22.22.1-bookworm-slim AS build
WORKDIR /app
ENV HUSKY=0 NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY web/package.json web/package-lock.json ./web/
RUN npm ci && npm ci --prefix web
COPY src ./src
COPY data/catalog ./data/catalog
COPY web ./web
RUN npm run build --prefix web

FROM node:22.22.1-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY web/package.json web/package-lock.json ./web/
RUN npm ci --omit=dev --ignore-scripts && \
    npm ci --prefix web --omit=dev --ignore-scripts && \
    npm cache clean --force
COPY --from=build --chown=node:node /app/web/.next ./web/.next
COPY --from=build --chown=node:node /app/web/public ./web/public
COPY --from=build /app/web/next.config.mjs ./web/next.config.mjs
WORKDIR /app/web
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "-H", "0.0.0.0", "-p", "3000"]
