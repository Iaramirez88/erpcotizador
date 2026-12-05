# API Endpoints — Campañas y Difusión

Base: `/api/crm/campaigns`. Todas requieren sesión y el capability `CAPTACION/CAMPAIGNS` (scope `SEDE`).

| Método | Ruta | Acción | Descripción |
|---|---|---|---|
| GET | `/api/crm/campaigns` | READ | Listar campañas |
| POST | `/api/crm/campaigns` | CREATE | Crear borrador |
| GET | `/api/crm/campaigns/dashboard` | READ | Métricas agregadas |
| GET | `/api/crm/campaigns/accounts` | READ | Cuentas Meta conectadas elegibles |
| GET | `/api/crm/campaigns/templates?accountId=` | READ | Plantillas WhatsApp sincronizadas |
| POST | `/api/crm/campaigns/templates` | READ | Sincronizar plantillas desde Meta |
| GET | `/api/crm/campaigns/suppressions` | READ | Lista de exclusión |
| POST | `/api/crm/campaigns/suppressions` | UPDATE | Registrar opt-out (revoca consentimiento + supresión + actividad) |
| DELETE | `/api/crm/campaigns/suppressions` | UPDATE | Quitar supresión |
| GET | `/api/crm/campaigns/:id` | READ | Detalle |
| PATCH | `/api/crm/campaigns/:id` | UPDATE | Editar borrador |
| DELETE | `/api/crm/campaigns/:id` | DELETE | Eliminar borrador |
| POST | `/api/crm/campaigns/:id/audience` | READ | Vista previa de audiencia |
| POST | `/api/crm/campaigns/:id/confirm` | EXECUTE | Congelar audiencia + programar/ejecutar |
| POST | `/api/crm/campaigns/:id/status` | EXECUTE | `{ action: pause \| resume \| cancel }` |
| POST | `/api/crm/campaigns/:id/duplicate` | CREATE | Duplicar campaña |
| GET | `/api/crm/campaigns/:id/recipients?status=&page=` | READ | Listar destinatarios |
| GET | `/api/crm/campaigns/:id/stats` | READ | Estadísticas de la campaña |

## Convenciones

- Respuestas `{ success: true, data }` y errores `{ error }` con 400/403/404/500.
- `message` = diseño del mensaje (`kind: SESSION|TEMPLATE`, `text`, `templateName`, `templateLanguage`, `media`, `interactive`).
- `filters` = `{ mode: ALL|CONTACTS|FILTERS, contactIds?, logic: AND|OR, conditions? }`.
