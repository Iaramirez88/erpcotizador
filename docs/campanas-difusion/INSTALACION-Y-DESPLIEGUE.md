# Instalación y Despliegue — Campañas y Difusión

## Migración

```bash
npx prisma migrate deploy      # producción (contenedor "migrate")
npx prisma migrate dev         # desarrollo
npx prisma generate            # regenerar cliente
```

## Dependencias nuevas

Ninguna: se reutilizan `bullmq` e `ioredis` ya presentes.

## Variables de entorno nuevas

| Variable | Propósito | Default |
|---|---|---|
| `MARKETING_WORKER_CONCURRENCY` | Concurrencia del worker de campañas | `5` |

Se reutilizan `DATABASE_URL`, `REDIS_URL`, `CRM_CHANNEL_SECRET` (y fallback `NEXTAUTH_SECRET`), `META_*` (ya existentes).

## Docker Compose

`docker-compose.prod.yml` agrega el servicio `marketing-worker` (comando `npm run worker:marketing`). El worker depende de `postgres` (healthy), `redis` y `migrate` (completado).

## Scripts npm

- `npm run worker:marketing` — arranca el worker BullMQ.
- `npm run typecheck` — validación de tipos (debe pasar).

## Orden de despliegue

1. `postgres` / `redis` up.
2. `migrate` (aplica la migración de marketing).
3. `app` + `worker` (OCR) + `marketing-worker`.
4. `caddy` publica TLS.
