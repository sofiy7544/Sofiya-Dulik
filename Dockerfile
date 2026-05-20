# --- Build stage ---
FROM node:20-alpine AS builder

WORKDIR /app

# Install OpenSSL for Prisma engines on Alpine
RUN apk add --no-cache openssl libc6-compat

COPY package*.json ./
COPY tsconfig.json ./
COPY prisma ./prisma

RUN npm install --no-audit --no-fund

COPY src ./src

RUN npx prisma generate \
 && npm run build \
 && npm prune --omit=dev

# --- Runtime stage ---
FROM node:20-alpine AS runtime

WORKDIR /app

RUN apk add --no-cache openssl libc6-compat tini \
 && addgroup -S app && adduser -S app -G app

ENV NODE_ENV=production

COPY --from=builder --chown=app:app /app/node_modules ./node_modules
COPY --from=builder --chown=app:app /app/dist ./dist
COPY --from=builder --chown=app:app /app/prisma ./prisma
COPY --from=builder --chown=app:app /app/package.json ./package.json

USER app

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
