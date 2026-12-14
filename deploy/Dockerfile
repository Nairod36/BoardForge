# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS base
WORKDIR /app
ENV CI=true PNPM_HOME=/pnpm PATH=/pnpm:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates gzip \
    && rm -rf /var/lib/apt/lists/* && npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ./
COPY patches patches
COPY packages packages
COPY apps/api apps/api
COPY apps/multiplayer apps/multiplayer
COPY apps/web/package.json apps/web/package.json

FROM base AS server
RUN --mount=type=cache,id=boardforge-pnpm,target=/pnpm/store \
    pnpm --filter boardforge --filter @tableverse/api... --filter @tableverse/multiplayer... install --prod --frozen-lockfile \
    && ./node_modules/.bin/prisma generate --schema packages/database/prisma/schema.prisma && mkdir -p /var/lib/boardforge/rooms && chown node:node /var/lib/boardforge/rooms
USER node
ENV NODE_ENV=production HOST=0.0.0.0
CMD ["node","--import","tsx","apps/api/src/index.ts"]

FROM base AS build
RUN --mount=type=cache,id=boardforge-pnpm,target=/pnpm/store pnpm install --frozen-lockfile
COPY apps/web apps/web
COPY docs/discord/*.html docs/discord/
ENV VITE_ROOM_URL=/rooms
ARG BOARDFORGE_VERSION
RUN pnpm --filter @tableverse/web build \
    && cp apps/web/src/capture.js apps/web/dist/capture.js \
    && find apps/web/dist/assets -type f \( -name '*.js' -o -name '*.css' \) -exec gzip -9 -k '{}' +

FROM nginx:1.30-alpine AS web
COPY --from=build /app/apps/web/dist/ /usr/share/nginx/html/
COPY THIRD_PARTY_NOTICES.txt /usr/share/nginx/html/
COPY deploy/nginx/ /etc/boardforge/
ARG RELEASE
RUN test -n "$RELEASE" && printf '%s\n' "$RELEASE" > /usr/share/nginx/html/version.txt \
    && printf '{"release":"%s","builtAt":"%s"}\n' "$RELEASE" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
       > /usr/share/nginx/html/version.json
ENTRYPOINT ["sh","/etc/boardforge/start.sh"]
