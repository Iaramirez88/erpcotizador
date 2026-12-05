# Seguridad y Consentimiento — Campañas y Difusión

## Consentimiento (reutiliza `CrmContactConsent`)

- Canal de consentimiento: `CrmContactChannel` (ampliado con `INSTAGRAM`, `MESSENGER`).
- Estados: `UNKNOWN`, `GRANTED`, `REVOKED`.
- La elegibilidad de una campaña exige, según canal y tipo de mensaje:
  - WhatsApp **plantilla**: consentimiento `GRANTED`.
  - WhatsApp **sesión**: consentimiento `GRANTED` o interacción reciente (ventana 24h).
  - Instagram/Messenger: interacción previa (hilo) + consentimiento `GRANTED`.
- **Tener teléfono o seguir una cuenta no equivale a autorización.**

## Lista de exclusión (`MarketingSuppression`)

El opt-out ejecuta: revocación de consentimiento + supresión + actividad en el CRM. El contacto queda excluido de futuras campañas del canal.

## Multi-tenancy y autorización

- Toda consulta filtra por `empresaId`; la autorización es backend (`requireCapabilityAccess`).
- No hay acceso a campañas/audiencias/respuestas de otra empresa (sin IDOR).

## Protección de datos (Ley 1581 de 2012, Colombia)

- Finalidad, autorización previa, revocación y evidencia (`CrmContactConsent.source/evidenceJson`, `grantedAt/revokedAt`).
- No se registran datos personales innecesarios en logs.

## Tokens

- Los tokens Meta se almacenan cifrados (AES-256-GCM) en `CrmChannelConnection.settingsJson`, vía `crm-channel-secrets.ts`.
- Nunca se exponen en frontend ni logs; `getMetaAccessToken` solo se usa en servidor.
