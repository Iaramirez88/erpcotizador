# Arquitectura Técnica — Campañas y Difusión

Módulo **Campañas y Difusión** integrado al CRM de Joinclap. Sigue el patrón de **monolito modular Next.js 16** (App Router) + Prisma 7 + PostgreSQL + BullMQ/Redis, **sin** servidor separado ni nueva conexión Meta.

## Estructura del módulo

```
src/lib/marketing/
  types.ts         # constantes, enums de negocio y mapeos canal↔consentimiento↔provider
  campaigns.ts     # servicio CRUD + ciclo de vida (crear/editar/duplicar/confirmar)
  audiences.ts     # motor de segmentación (filtros → Prisma.where + elegibilidad paginada)
  consent.ts       # consentimiento (reutiliza CrmContactConsent) + supresiones + opt-out
  templates.ts     # sincronización de plantillas WhatsApp Cloud API
  events.ts        # registro de eventos con dedupe + disparo de workflows por evento
  analytics.ts     # métricas y tasas
  queue.ts         # cola BullMQ "marketing-campaigns"
  adapters.ts      # adaptadores de envío (WhatsApp / Instagram / Messenger)
  processor.ts     # procesamiento de un destinatario (worker) + transiciones de estado
  webhooks.ts      # actualización de destinatarios desde webhooks Meta + detección de respuestas

src/app/api/crm/campaigns/   # API REST del módulo
scripts/marketing-worker.ts  # worker BullMQ
```

## Flujo

```
UI (wizard) → POST /api/crm/campaigns (borrador)
           → POST /api/crm/campaigns/:id/audience (vista previa)
           → POST /api/crm/campaigns/:id/confirm (congela audiencia + programa/ejecuta)
Campaña → Audiencia (snapshot) → Destinatarios → Cola BullMQ → Worker
       → Adaptador (WhatsApp/Instagram/Messenger) → Meta API → Webhooks → Estadísticas
```

## Decisiones clave

- **Reutilización obligatoria:** conexiones `CrmChannelConnection`, consentimiento `CrmContactConsent`, cuotas `MessagingQuota*`, bandeja `CrmConversation`/`CrmMessage`, workflows `Workflow*`.
- **Nuevas entidades de marketing:** `MarketingCampaign`, `MarketingCampaignAudience`, `MarketingCampaignRecipient`, `MarketingMessageTemplate`, `MarketingSuppression`, `MarketingCampaignEvent`.
- **No se duplica** la integración Meta: los adaptadores llaman `crm-whatsapp.ts` y `crm-meta.ts`.
- **Asincronía:** los envíos nunca se ejecutan en la petición HTTP; la confirmación encola en Redis.
- **Idempotencia:** `jobId = recipientId` (BullMQ) + `@@unique([campaignId, contactId])` + `dedupeKey` único en eventos.
- **Multi-tenancy:** toda consulta filtra por `empresaId`; la autorización usa `requireCapabilityAccess({ domain:'CAPTACION', subdomain:'CAMPAIGNS', ... })`.

## Dependencias

Sin dependencias nuevas: se reutilizan `bullmq`, `ioredis` (ya presentes) y los helpers existentes del CRM.
