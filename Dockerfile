# Coolify / any Docker host. Build: docker build -t app . · Run: docker run -p 3000:3000 --env-file .env app
FROM node:22-alpine AS deps
WORKDIR /app
COPY .npmrc package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm test && npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY --from=build /app/docs ./docs
COPY --from=build /app/scripts/require-postgres.cjs /app/scripts/check-health.mjs ./scripts/
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD ["node", "./scripts/check-health.mjs", "--container"]
CMD ["node", "--require", "./scripts/require-postgres.cjs", "server.js"]
