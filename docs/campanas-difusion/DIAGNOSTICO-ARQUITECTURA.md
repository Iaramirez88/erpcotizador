# Diagnóstico de Arquitectura — Módulo Campañas y Difusión (Joinclap)

**Fecha:** 2026-12-04
**Producto:** `cotizador-inteligente` (comercializado como Ordex / Joinclap)
**Alcance:** auditoría del código real para diseñar el módulo **Campañas y Difusión** sin duplicar infraestructura.

---

## 1. Resumen ejecutivo

Joinclap es un **monolito modular Next.js 16 (App Router)** con **PostgreSQL 16 vía Prisma 7** y **BullMQ + Redis** como cola de trabajos. El CRM ya cuenta con una **capa omnicanal productiva** (WhatsApp Cloud, Instagram DM, Messenger/Facebook), un **sistema de consentimiento** (`CrmContactConsent`), **secuencias de nutrición** (`CrmSequence*`), **workflows** (`Workflow*`) y **cuotas de mensajería** (`MessagingQuota*`).

El módulo de campañas **NO debe crear** una nueva conexión Meta ni duplicar consentimiento, bandeja o cuotas: debe **reutilizar** los componentes ya existentes y añadir únicamente las entidades de marketing (campaña, audiencia, destinatarios, plantillas, supresiones, eventos) por encima de `CrmContact`, `CrmChannelConnection` y `CrmContactConsent`.

---

## 2. Arquitectura general

| Aspecto | Hallazgo |
|---|---|
| Estilo | Monolito modular (una sola app Next.js), sin servidor separado |
| Backend | API Routes del App Router (`src/app/api/**/route.ts`, 384 rutas) |
| Frontend | React 19 + Tailwind v4 + Radix UI (kit tipo shadcn) + recharts + sonner |
| Estado | `fetch` manual (React Query instalado sin uso); Zustand marginal |
| Validación | Zod 4 (solo ~12 rutas) + parseo manual |
| ORM | Prisma 7 + adapter `@prisma/adapter-pg`; pool `pg` cacheado en `globalThis` |
| Multi-tenancy | BD compartida + esquema compartido, discriminado por `empresaId`/`sedeId` (sin RLS) |
| Autorización | RBAC v2 (`domain.subdomain.action` + scope) + legacy `ModuleKey`/`AccessLevel` + entitlements de plan |
| Asincronía | BullMQ + ioredis (hoy solo OCR); cron HTTP con `CRON_SECRET`/`ADMIN_API_KEY` |
| Testing | Inexistente en CI; scripts `tsx` manuales (smoke/ACL) |
| Entrega | Docker Compose + Caddy en VPS |

Referencias: `ARCHITECTURE.md`, `CRM-ARQUITECTURA.md`, `GUIA-CONEXION-CANALES-CRM.md`.

---

## 3. Stack y convenciones

- **Framework:** Next.js `16.2.1` (App Router). `dev` con `--webpack`; React Compiler activo.
- **Lenguaje:** TypeScript `5.x` `strict: true`; alias `@/*` → `src/*`.
- **DB:** PostgreSQL 16; Prisma 7 (`prisma/schema.prisma` único, 205 modelos / 131 enums / 158 migraciones).
- **Migraciones:** `prisma/migrations/YYYYMMDDHHMMSS_nombre/migration.sql` (selladas con `prisma migrate dev`). En prod `migrate deploy`.
- **Colas:** BullMQ `5.61.0` + ioredis `5.11.1` (ya en `dependencies`).
- **UI:** Tailwind v4 CSS-first; componentes base con `cva`; `lucide-react`; toasts `sonner`.
- **i18n:** sistema propio `src/lib/i18n/messages.ts` (diccionario único `Record<string,string>`).
- **Respuestas API:** conviven `{ success: true }` y `{ ok: true }`; errores `{ error: string }` con 400/401/403/404/500.
- **Guards:** `requireCapabilityAccess({ domain, subdomain, action, scope })` (RBAC v2) o `requireApiAccess({ module, level })` (legacy). Ejemplo: `api/crm/sequences/route.ts`.

---

## 4. Modelo de datos relevante (reutilizable)

### 4.1 Tenancy
- `Empresa` (tenant/facturación) → `Sede` (N) → `SedeMembership` (usuario↔sede).
- `User` (identidad, `empresaId` nullable para SUPER_ADMIN).

### 4.2 CRM (entidades comerciales)
- `CrmLead` (con `lifecycleStatus`, `source`, `ownerUserId`, `sedeId`, `campaignName`, `contactId`).
- `CrmContact` (con `clienteId`, `emailNormalized`, `phoneNormalized`, `status` = `ACTIVE|INACTIVE|DO_NOT_CONTACT`, `ciudad`, `departamento`, `tags`, `ownerUserId`, `lastInteractionAt`).
- `CrmOpportunity` (etapa `CrmOpportunityStage`, `pipelineId`, `contactId`, `clienteId`, `assignedToUserId`).
- `Cliente` (ERP; `documento` único, `ciudad`, `departamento`, `sedeId`).
- `CrmPipeline` (`stagesJson`), `CrmStageSetting`.

### 4.3 Omnicanal
- `CrmChannelConnection` (`provider`, `externalAccountId/externalPageId/externalPhoneNumberId`, `settingsJson` con tokens cifrados, `verifyToken`).
- `CrmConversation` (inbox; `channelConnectionId`, `externalThreadId`, `contactId/leadId/clienteId`, `assignedToUserId`, `status`).
- `CrmMessage` (`providerMessageId`, `direction`, `status` = `RECEIVED|QUEUED|SENT|DELIVERED|READ|FAILED`, `bodyText`, `payloadJson`).
- `CrmLeadCapture` (origen técnico + UTM + `consentJson`).

### 4.4 Consentimiento (YA EXISTE)
- `CrmContactConsent` (`contactId`, `channel: CrmContactChannel`, `status: CrmConsentStatus`, `source`, `grantedAt`, `revokedAt`, `evidenceJson`).
- Enums: `CrmConsentStatus = UNKNOWN|GRANTED|REVOKED`; `CrmContactChannel = EMAIL|WHATSAPP|SMS|CALL`.
- **Gap:** el enum de canal no contempla `INSTAGRAM` ni `MESSENGER`. Se ampliará de forma aditiva.

### 4.5 Secuencias (similar a campañas, NO reemplazar)
- `CrmSequence`, `CrmSequenceStep`, `CrmSequenceEnrollment`, `CrmSequenceSend`.
- Es un motor de **nutrición 1:1 por contacto** (email/WhatsApp/tarea/espera), no una difusión masiva por lotes. Convive con el nuevo módulo.

### 4.6 Workflows (YA EXISTE)
- `Workflow` (`triggerJson` con `eventName`), `WorkflowRun`, `WorkflowRunStep`.
- El motor actual ejecuta nodos `HTTP_REQUEST`; `EVENT` es un trigger reservado. Los eventos de campaña deben publicarse hacia este motor.

### 4.7 Cuotas / rate limiting (YA EXISTE)
- `MessagingQuotaPolicy`, `MessagingUsageCounter`, `MessagingUsageEvent`.
- `messaging-quota.ts` expone `resolveMessagingQuota`, `checkOutboundQuota` (reserva atómica `FOR UPDATE`), `releaseOutboundQuota`, `recordOutboundUsageEvent`, `reconcileUsageCounters`. Reutilizar **obligatorio**.

---

## 5. Integraciones Meta existentes

| Componente | Archivo | Capacidad |
|---|---|---|
| OAuth Meta (state firmado, token largo, scopes por provider) | `src/lib/crm-meta.ts`, `crm-meta-oauth.ts` | `v23.0`, `buildMetaOAuthUrl`, `exchangeMetaCode`, `syncMetaConnection` (páginas + WABAs + phone numbers) |
| Envío WhatsApp Cloud | `src/lib/crm-whatsapp.ts` | `getWhatsAppDispatchConfig`, `sendWhatsAppTextMessage`, `sendWhatsAppMediaMessage`, `normalizeWhatsAppRecipient` |
| Envío Messenger/IG (Send API) | `src/lib/crm-meta.ts` | `getMetaMessagingDispatchConfig`, `sendMetaTextMessage`, `sendMetaMediaMessage` |
| Cifrado de tokens | `src/lib/crm-channel-secrets.ts` | AES-256-GCM (`encryptChannelSecret`/`decryptChannelSecret`), state firmado |
| Normalización de webhooks | `src/lib/crm-webhook-normalizer.ts` | `normalizeWebhookInboundPayload` → eventos + `statusUpdates` (SENT/DELIVERED/READ/FAILED) |
| Procesamiento de webhooks | `src/app/api/webhooks/meta/route.ts` | `applyMessageStatusUpdate` actualiza `CrmMessage` por `providerMessageId` |
| Cuotas | `src/lib/messaging-quota.ts` | reserva atómica + eventos de consumo |

**Versión Graph API:** `v23.0` (constante `META_GRAPH_VERSION` en `crm-meta.ts`). Compatible con WhatsApp Cloud API y Send API (Messenger/IG). Se mantiene sin cambios.

**Tokens:** se guardan cifrados dentro de `CrmChannelConnection.settingsJson` (`metaAccessTokenEncrypted`, `metaPageAccessTokenEncrypted`). Reutilizar este mecanismo; **no exponer en frontend ni logs**.

---

## 6. Canales disponibles para campañas

| Canal | Provider(s) | Envío masivo permitido | Política Meta aplicable |
|---|---|---|---|
| WhatsApp Cloud | `WHATSAPP_CLOUD` (y `WHATSAPP_SANDBOX` para pruebas) | Sí, por lotes con rate limiting y cuotas | Ventana 24h (mensajes de sesión) o plantilla aprobada (`template`) fuera de ventana. Nunca mensajes libres fuera de condiciones permitidas. |
| Instagram DM | `INSTAGRAM_DM` | **No masivo.** Solo mensajes individuales a destinatarios con interacción previa que habilite mensajería | Prohibido broadcast indiscriminado a seguidores; respetar ventana/interacción previa. |
| Messenger | `MESSENGER` / `FACEBOOK_PAGE` | Solo bajo capacidades/permisos existentes de la página | Send API `messaging_type`; ventana 24h estándar o plantilla/etiqueta permitida. |

**Regla de producto:** las capacidades no habilitadas por Meta deben mostrarse como **no disponibles** con su requisito, no simularse.

---

## 7. Permisos (RBAC v2)

- Dominios: `CORE`, `CAPTACION`, `VENTAS`, `OPERACIONES`, `RECURSOS`, `FINANZAS`, `ANALITICA`, `IA`, `VERTICALES`.
- Catálogo: `src/lib/rbac-v2-catalog.ts` → `RBAC_V2_CAPABILITY_CATALOG` y `LEGACY_MODULE_TO_RBAC_V2`.
- `ModuleKey.CRM` mapea a subdominios de `CAPTACION` (INBOX, CHANNELS, LEADS, OPPORTUNITIES, CONTACTS, ACTIVITIES, AGENDA, COMMERCIAL_TASKS, SCORING, ASSIGNMENT_RULES, SEQUENCES, PIPELINES, WORKFLOWS).

**Cambio necesario (aditivo):** registrar `CAPTACION/CAMPAIGNS` (acciones READ/CREATE/UPDATE/DELETE/EXECUTE/APPROVE/EXPORT) y añadir `CAMPAIGNS` al mapeo legacy de `CRM`. Usar `requireCapabilityAccess({ domain:'CAPTACION', subdomain:'CAMPAIGNS', ... })` con `scope: 'SEDE'|'EMPRESA'`.

---

## 8. Navegación y menú

- Catálogo de navegación: `src/lib/product-architecture.ts` → `DASHBOARD_NAV_CATALOG` (sección `Captación` = menú CRM).
- Añadir item `{ href:'/dashboard/crm/campanas', label:'Campañas y Difusión', labelKey:'nav.crmCampaigns', section:'Captación', layer:'Captación', domain:'Marketing', moduleKey:'CRM' }`.
- Etiquetas i18n en `src/lib/i18n/messages.ts`.

---

## 9. Motor de envío (objetivo)

```
Campaña → Audiencia (snapshot) → Destinatarios → Cola BullMQ → Worker
  → Adaptador (WhatsApp/Instagram/Messenger) → Meta API → Webhooks → Estadísticas
```

- Cola: nueva cola BullMQ `marketing-campaigns` (por analogía con `ocr-queue.ts`), worker propio `scripts/marketing-worker.ts`.
- Concurrencia, reintentos con backoff exponencial, idempotencia por `recipientId`, pausa/reanudación/cancelación.
- Rate limiting **por cuenta y canal**: reutilizar `checkOutboundQuota` (reserva atómica) + velocidad configurable por lote.
- **No** ejecutar envíos dentro de la petición HTTP: la petición solo confirma y encola.

---

## 10. Hallazgos / riesgos

1. **Consentimiento** ya existe pero sin Instagram/Messenger → ampliar enum.
2. **No hay** entidades de marketing (campaña/audiencia/plantilla/supresión/evento) → crear (tabla propia, no duplicar CRM).
3. **Webhooks** ya actualizan `CrmMessage` → añadir hook para actualizar `MarketingCampaignRecipient` por `metaMessageId` y para detectar respuestas.
4. **Cuotas** ya existen → reutilizar para evitar exceder límites por cuenta/canal.
5. **Templates de WhatsApp**: no hay modelo persistente → crear `MarketingMessageTemplate` + sincronización vía Graph API (`/{wabaId}/message_templates`).
6. **Zona horaria** por empresa: usar `Empresa` (o default `America/Bogota`) — validar IANA.
7. **Testing:** no hay runner de tests; se proveerá script `tsx` de smoke/ACL siguiendo el patrón existente (no contactos reales).


