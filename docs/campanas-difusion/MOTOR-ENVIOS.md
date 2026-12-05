# Motor de Envíos — Campañas y Difusión

## Arquitectura

```
Campaña → Audiencia (snapshot) → Destinatarios → Cola BullMQ → Worker
  → Adaptador (WhatsApp/Instagram/Messenger) → Meta API → Webhooks → Estadísticas
```

## Cola y worker

- Cola BullMQ: `marketing-campaigns` (`src/lib/marketing/queue.ts`).
- Worker: `scripts/marketing-worker.ts` (concurrencia `MARKETING_WORKER_CONCURRENCY`, default 5).
- Job por destinatario: `{ campaignId, empresaId, recipientId }` con `jobId = recipientId` (idempotencia).

## Características

| Requisito | Implementación |
|---|---|
| Procesamiento por lotes | Confirmación encola todos los `PENDING`/`QUEUED` |
| Control de concurrencia | `MARKETING_WORKER_CONCURRENCY` |
| Rate limiting por cuenta/canal | `checkOutboundQuota` (reserva atómica `FOR UPDATE`) |
| Reintentos | `attempts: 5` + `backoff: exponential` en BullMQ |
| Backoff exponencial | `{ type: 'exponential', delay: 5000 }` |
| Errores permanentes vs temporales | `isTemporaryError` (rate limit/network/timeout); permanentes se marcan `FAILED` sin reintentar |
| Idempotencia | `jobId = recipientId` + `@@unique([campaignId, contactId])` + `dedupeKey` en eventos |
| Prevención de duplicados | `createMany skipDuplicates` + jobId único |
| Pausar / reanudar | `POST /:id/status` (`pause`/`resume`); el worker valida `status === SENDING` |
| Cancelar | `POST /:id/status` (`cancel`) marca destinatarios `CANCELLED` |
| Recuperación ante reinicio | BullMQ persiste en Redis; estados en PostgreSQL |

## Cuotas

Reutiliza `messaging-quota.ts`: reserva antes de enviar, libera en error, registra evento de consumo. No se usan velocidades arbitrarias.
