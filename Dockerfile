# Stage 1 builds dist/ from content/ (no npm packages needed). Stage 2 is a plain Caddy serving it.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json site.config.json ./
COPY scripts scripts
COPY src src
COPY content content
RUN node scripts/build.mjs

FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
EXPOSE 8080
