FROM node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm db:generate && pnpm build

# A one-shot stage deploys migrations before the API starts.
FROM build AS migrate
ENV NODE_ENV=production
CMD ["pnpm", "run", "db:deploy"]

# Local demo data remains an explicit setup action.
FROM build AS migrator
ENV NODE_ENV=production
CMD ["sh", "-c", "pnpm run db:deploy && pnpm run db:seed"]

FROM build AS production-dependencies
RUN pnpm prune --prod

FROM node:24-alpine AS runtime
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production
RUN corepack enable
COPY --from=production-dependencies /app/package.json /app/pnpm-lock.yaml ./
COPY --from=production-dependencies /app/node_modules ./node_modules
COPY --from=production-dependencies /app/dist ./dist
COPY --from=production-dependencies /app/prisma ./prisma
EXPOSE 3000
CMD ["node", "dist/src/main.web.js"]
