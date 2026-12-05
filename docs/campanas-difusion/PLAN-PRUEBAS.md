# Plan de Pruebas — Campañas y Difusión

## Pruebas unitarias (sin BD, `tsx`)

`npm run test:marketing` ejecuta `scripts/test-marketing-pure.ts`:

1. `buildAudienceWhere` (ALL / CONTACTS / FILTERS con AND/OR).
2. `resolveBodyText` (interpolación de variables válidas e inválidas).
3. `isTemporaryError` / `extractErrorCode`.
4. `providerToMarketingChannel` y `marketingChannelToConsentChannel`.
5. `resolveRecipientIdentifier` (normalización WhatsApp; IG/Messenger exige hilo).

## Pruebas de integración (requieren entorno)

| # | Escenario |
|---|---|
| 1 | Crear campaña (borrador). |
| 2 | Editar borrador. |
| 3 | Vista previa de audiencia. |
| 4 | Aplicar filtros combinados. |
| 5 | Excluir contactos sin consentimiento / DO_NOT_CONTACT / suprimidos. |
| 6 | Validar plantillas WhatsApp (`templates/sync`). |
| 7 | Validar elegibilidad Instagram (requiere hilo previo). |
| 8 | Programar campaña. |
| 9 | Ejecutar campaña (encola destinatarios). |
| 10 | Procesar destinatarios (worker). |
| 11 | Prevenir duplicados (idempotencia). |
| 12 | Reintentar errores temporales. |
| 13 | Procesar webhooks (delivered/read/failed/replied). |
| 14 | Actualizar estadísticas. |
| 15–17 | Pausar / reanudar / cancelar. |
| 18 | Aislamiento entre empresas. |
| 19 | Validación de permisos (capability). |
| 20 | Recuperación de jobs tras reinicio del worker. |

**Regla:** usar mocks para automatización y credenciales de prueba para integración. Nunca contactos reales para envíos masivos.
