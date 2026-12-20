FROM node:20-alpine

WORKDIR /app

# Install OpenSSL needed by Prisma engines on Alpine
RUN apk add --no-cache openssl

COPY backend/package*.json ./backend/
RUN npm --prefix backend ci

COPY backend ./backend
COPY src/data/bikeData.js ./src/data/bikeData.js

WORKDIR /app/backend
RUN npx prisma generate

ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
