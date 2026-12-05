# Modelo de Datos — Campañas y Difusión

Migración: `prisma/migrations/20261204120000_marketing_campaigns/migration.sql`.

## Enums nuevos

| Enum | Valores |
|---|---|
| `MarketingChannel` | `WHATSAPP`, `INSTAGRAM`, `MESSENGER` |
| `MarketingCampaignStatus` | `DRAFT`, `IN_REVIEW`, `SCHEDULED`, `PREPARING`, `SENDING`, `PAUSED`, `COMPLETED`, `CANCELLED`, `FAILED` |
| `MarketingCommunicationType` | `GENERAL_INFO`, `IMPORTANT_NOTICE`, `PROMOTION`, `NEWS`, `REMINDER`, `COMMERCIAL_FOLLOWUP`, `CUSTOMER_REACTIVATION` |
| `MarketingRecipientStatus` | `PENDING`, `QUEUED`, `SENDING`, `SENT`, `DELIVERED`, `READ`, `FAILED`, `REPLIED`, `EXCLUDED`, `CANCELLED` |
| `MarketingTemplateStatus` | `PENDING`, `APPROVED`, `REJECTED`, `PAUSED`, `DISABLED` |
| `MarketingCampaignEventType` | `CREATED`, `SCHEDULED`, `STARTED`, `PAUSED`, `RESUMED`, `COMPLETED`, `FAILED`, `CANCELLED`, `MESSAGE_SENT`, `MESSAGE_DELIVERED`, `MESSAGE_READ`, `MESSAGE_FAILED`, `MESSAGE_REPLIED`, `RECIPIENT_EXCLUDED` |

## Enum ampliado (aditivo)

`CrmContactChannel` + `INSTAGRAM`, `MESSENGER` (para consentimiento de canales nuevos).

## Tablas nuevas

- `marketing_campaigns` — campaña (`empresaId`, `sedeId?`, `channel`, `accountId` → `CrmChannelConnection`, `status`, `scheduledAt`, `timezone`, `messageJson`, `filtersJson`, `templateId?`).
- `marketing_campaign_audiences` — snapshot de audiencia (`campaignId` único, conteos, `filtersJson`, `snapshotAt`).
- `marketing_campaign_recipients` — destinatario (`@@unique([campaignId, contactId])`, `recipientIdentifier`, `status`, `metaMessageId`, timestamps, `attempts`, `errorCode/errorMessage`).
- `marketing_message_templates` — plantillas WhatsApp (`@@unique([empresaId, accountId, metaTemplateId])`).
- `marketing_suppressions` — lista de exclusión (`@@unique([empresaId, contactId, channel])`).
- `marketing_campaign_events` — auditoría de eventos (`dedupeKey` único, `eventDataJson`).

## Relaciones inversas añadidas

`Empresa`, `Sede`, `User` y `CrmContact` reciben back-relations a las tablas de marketing (aditivo).

## Índices / restricciones

Índices compuestos por `empresaId + status/channel + createdAt` para listados; únicos para idempotencia y aislamiento. FK con `ON DELETE CASCADE` (audiencia/destinatarios/eventos) y `SET NULL` (cuenta Meta / contacto).

## Aislamiento multiempresa

Toda consulta del módulo incluye `empresaId` como filtro obligatorio; ninguna ruta opera sin pasar por el guard `requireCapabilityAccess`.
