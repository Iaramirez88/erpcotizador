# Integración Meta — Campañas y Difusión

Se **reutiliza** la integración existente (`crm-meta.ts`, `crm-whatsapp.ts`, `crm-channel-secrets.ts`, `crm-webhook-normalizer.ts`). Versión Graph API: `v23.0`.

## WhatsApp Cloud API

- Cuenta: `CrmChannelConnection` con `provider = WHATSAPP_CLOUD` (o `WHATSAPP_SANDBOX` en pruebas).
- Envío: `/{phoneNumberId}/messages` vía `sendWhatsAppTextMessage` / `sendWhatsAppMediaMessage` / template (`adapters.ts`).
- **Mensaje de sesión (SESSION):** permitido dentro de la ventana de 24h (interacción previa) o con consentimiento `GRANTED`.
- **Plantilla (TEMPLATE):** requiere plantilla aprobada por Meta + consentimiento `GRANTED`. Nunca se envía texto libre fuera de condiciones permitidas.
- Plantillas: `GET /{wabaId}/message_templates` sincroniza `MarketingMessageTemplate`.

## Instagram DM

- Cuenta: `provider = INSTAGRAM_DM`.
- Envío: Send API `me/messages` con `recipient.id = IGSID` (hilo existente).
- **Solo mensajes individuales** a destinatarios con interacción previa (hilo `CrmConversation.externalThreadId`). No hay difusión masiva a seguidores.

## Messenger / Facebook Page

- Cuenta: `provider = MESSENGER | FACEBOOK_PAGE`.
- Envío: Send API con `messaging_type` correspondiente y PSID del hilo existente.

## Webhooks

`POST /api/webhooks/meta` normaliza y, además de actualizar `CrmMessage`, ahora actualiza `MarketingCampaignRecipient` por `metaMessageId` (`delivered/read/failed`) y marca `replied` cuando entra un mensaje inbound en un hilo de campaña.

## Política

Las capacidades no habilitadas por Meta se muestran como **no disponibles** con su requisito; no se simulan.
