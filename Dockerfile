## syntax=docker/dockerfile:1.7

FROM node:20-bookworm-slim AS base

WORKDIR /app

# Prisma en imÃ¡genes slim suele requerir OpenSSL presente.
RUN apt-get update \
	&& apt-get install -y --no-install-recommends openssl ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

# Copiamos lo mÃ­nimo necesario para que Prisma tenga schema disponible durante la instalaciÃ³n.
COPY package.json package-lock.json* prisma.config.ts ./
COPY prisma ./prisma

# Instalar deps (incluye devDeps porque necesitamos prisma CLI/tsx para worker)
# Evitamos scripts para que `postinstall` no falle durante el build.
FROM base AS deps
RUN --mount=type=cache,target=/root/.npm \
	npm ci --include=dev --ignore-scripts

FROM deps AS source

# Copiar cÃ³digo
COPY . .

# Prisma generate requiere un DATABASE_URL presente (no necesariamente vÃ¡lido) para resolver env().
ENV DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/placeholder
RUN npx prisma generate

# Imagen web: solo esta etapa compila Next.js
FROM source AS web

# NOTA: no se define NEXT_DISABLE_BUILD_CHECKS. El build DEBE fallar si hay
# errores de tipos o de lint (ver PLAN-MAESTRO-REFACTORIZACION.md Â§4.9, tarea 1.3).
ENV CI=1
ENV NEXT_TELEMETRY_DISABLED=1

# Memoria del build. `next build` (Next 16 + Turbopack) compila y despuÃ©s corre
# el chequeo de tipos en un worker que hereda NODE_OPTIONS; con menos de ~2 GB
# ese worker muere con `Reached heap limit Allocation failed - JavaScript heap
# out of memory` (visto en VPS Kamatera con 1024/1536 MB). 4096 es el mismo
# valor que usa CI (.github/workflows/ci.yml).
# En VPS con poca RAM: verifica `free -h` y la swap antes de subir el valor
# (ver DEPLOY-KAMATERA.md, secciÃ³n "Build en VPS pequeÃ±os").
ARG BUILD_MAX_OLD_SPACE_SIZE=4096
ENV NODE_OPTIONS=--max-old-space-size=${BUILD_MAX_OLD_SPACE_SIZE}
ARG NEXT_PUBLIC_WEBSITE_BASE_DOMAIN
ENV NEXT_PUBLIC_WEBSITE_BASE_DOMAIN=${NEXT_PUBLIC_WEBSITE_BASE_DOMAIN}
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY}
RUN --mount=type=cache,target=/app/.next/cache \
	node -e "const v8=require('node:v8');const mb=(n)=>Math.round(n/1048576);console.log('[build] NODE_OPTIONS='+(process.env.NODE_OPTIONS||'(sin definir)')+' heap_limit='+mb(v8.getHeapStatistics().heap_size_limit)+'MB');" \
	&& npm run build

ENV NODE_ENV=production
EXPOSE 3000

# Ejecutar como usuario no-root (Trivy DS-0002) y healthcheck (DS-0026).
# Se hace chown de las rutas de escritura: volÃºmenes montados + .next + backups.
RUN mkdir -p /app/.runtime-data /app/public/scans /app/public/uploads /app/public/soportes /app/storage/backups \
  && chown -R node:node /app/.next /app/.runtime-data /app/public/scans /app/public/uploads /app/public/soportes /app/storage/backups
USER node

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "require('net').createConnection({port:3000}).on('connect',()=>process.exit(0)).on('error',()=>process.exit(1))"

CMD ["npm", "run", "start"]

# Imagen worker: reutiliza dependencias y cÃ³digo, pero evita el build de Next.
FROM source AS worker

ENV NODE_ENV=production

# Ejecutar como usuario no-root (Trivy DS-0002).
RUN mkdir -p /app/.runtime-data /app/public/scans \
  && chown -R node:node /app/.runtime-data /app/public/scans
USER node

CMD ["npm", "run", "worker:ocr"]

# Imagen migrate: solo necesita Prisma CLI y schema.
FROM source AS migrate

ENV NODE_ENV=production

USER node

CMD ["npx", "prisma", "migrate", "deploy"]
