# ─── Stage 1: Build ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Installa dipendenze prima di copiare il codice (ottimizza layer cache)
COPY package*.json ./
RUN npm ci --frozen-lockfile --legacy-peer-deps

# Copia sorgenti e genera Prisma client
COPY prisma ./prisma
RUN npx prisma generate

COPY . .
RUN npm run build

# ─── Stage 2: Production ─────────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

ENV NODE_ENV=production

# Solo dipendenze di produzione
COPY package*.json ./
RUN npm ci --frozen-lockfile --omit=dev --legacy-peer-deps

# Copia artefatti di build e Prisma client generato
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY prisma ./prisma

EXPOSE 3000

# Esegue migration e avvia il server
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
