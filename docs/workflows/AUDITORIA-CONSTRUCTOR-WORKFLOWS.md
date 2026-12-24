# Auditoría y plan — Constructor de workflows (Joinclap)

> Fase 1 (auditoría). **No se modificó código de la aplicación.** Este documento es el
> entregable para revisión y aprobación antes de implementar.
>
> Fecha: 2026-12-24 · Alcance: frontend, API, motor, modelos Prisma, servicios reutilizables,
> RBAC y programación (cron/colas).
>
> **Nota de vigencia:** este documento se conserva como **evidencia de la Fase 1 (auditoría)**.
> Las secciones **§6 (diseño propuesto)** y **§8 (plan por fases)** quedan **reemplazadas** por
> `docs/workflows/ARQUITECTURA-CONSTRUCTOR-WORKFLOWS.md` (decisiones D1–D8, arquitectura objetivo,
> contrato de extensión, seguridad, plan F0–F8, decisiones pendientes P1–P12 y anexo de operaciones).
> El resto de secciones (§0–§5 y §7, anexos A–C) sigue siendo la referencia de hallazgos y evidencias.

## 0. Resumen ejecutivo

| Área | Estado | Comentario |
|---|---|---|
| CRUD de workflows + lienzo visual | 🟢 Operativo | Canvas con drag, conexión y etiquetas Sí/No; modal dinámico por tipo de nodo. |
| Motor de ejecución | 🟡 Básico y frágil | `if/else` monolítico, **síncrono dentro del request**, sin reintentos, sin cancelación, sin esperas persistentes. |
| Trigger webhook | 🟡 Parcial | Solo `POST`, token en la URL, sin firma, sin headers/query, sin respuesta configurable, sin log de solicitudes, sin rate limit. |
| HTTP Request | 🟢/🟡 | Método, URL, headers, query, body, Bearer/Basic, timeout y variable de respuesta. Falta API Key explícita, headers de respuesta, reintentos y rama de error. |
| Condición | 🟡 Parcial | 10 operadores; faltan `starts_with`, `ends_with`, `exists`, `not_exists`, AND/OR y tipado. `stopWhenFalse` por defecto **detiene** el flujo si no hay rama "No". |
| Espera (Delay) | 🔴 Bloqueante | `setTimeout` dentro del request, tope 1 h, sin unidad "días", sin persistencia. |
| Acciones internas | 🟡 7 de ~22 | Catálogo plano (sin categoría → operación); varias escriben directo con Prisma saltando servicios/RBAC. |
| Variables / contexto | 🟡 Parcial | Interpolación `{{path}}` operativa; sin selector visual; salidas de acciones no se exponen al contexto; el payload del webhook **sobrescribe** las variables del workflow. |
| Publicación / versiones / pruebas | 🔴 Inexistente | Solo `DRAFT/ACTIVE/PAUSED/ARCHIVED`; una sola URL; sin historial de versiones; sin URL de pruebas. |
| Historial de ejecuciones (UI) | 🟡 Existe pero desconectado | `WorkflowRunsClient` vive en `/dashboard/crm/workflows/[id]`, ruta **no enlazada** desde ningún componente en uso (solo desde `workflows-client.tsx`, que es código muerto). |
| Tests del módulo | 🔴 Inexistente | No hay pruebas unitarias ni e2e de workflows. |

**Conclusión:** el módulo es un prototipo funcional con buena base de datos y UI, pero el motor
no es extensible (agregar un nodo/acción obliga a editar un `if/else` de 240 líneas) y hay
riesgos P0 de seguridad (secretos en claro, contexto con PII en cada paso, `userId` arbitrario
en notificaciones/tareas, SSRF con sobrescritura de variables por payload).

## 1. Funcionalidades existentes y operativas

### 1.1 Modelo de datos (`prisma/schema.prisma:4648-4727`)
- `Workflow`: `empresaId`, `name`, `description`, `status` (`DRAFT|ACTIVE|PAUSED|ARCHIVED`),
  `triggerJson` (`{ kind, cronExpression, eventName }`), `definitionJson` (`{ nodes, edges, variables }`),
  `webhookToken` único, `createdById`, `lastRunAt`.
- `WorkflowRun`: `status` (`RUNNING|SUCCEEDED|FAILED`), `triggerKind`, `triggerPayloadJson`,
  `outputJson`, `errorMessage`, `startedAt`, `finishedAt`.
- `WorkflowRunStep`: `nodeId`, `nodeKind`, `status`, `inputJson`, `outputJson`, `errorMessage`,
  `durationMs`, `startedAt`, `finishedAt`.
- Migraciones: `20261116000000_add_workflows`, `20261116010000_add_workflow_last_run_at`.
- **No** existen: versiones, log de solicitudes webhook, esperas programadas, contexto persistido.

### 1.2 API (RBAC `CAPTACION / WORKFLOWS`, `scope: 'SEDE'`)
| Endpoint | Archivo | Notas |
|---|---|---|
| `GET/POST /api/workflows` | `src/app/api/workflows/route.ts` | Lista con `_count.runs`; devuelve `definitionJson` completo (incluye secretos de nodos). |
| `GET/PATCH/DELETE /api/workflows/[id]` | `src/app/api/workflows/[id]/route.ts` | `PATCH` acepta `definitionJson` **sin validación de esquema**. |
| `POST /api/workflows/[id]/run` | `src/app/api/workflows/[id]/run/route.ts` | Ejecución manual síncrona; `422` si el run falla. |
| `GET /api/workflows/[id]/runs` | `src/app/api/workflows/[id]/runs/route.ts` | Últimas 50 ejecuciones. |
| `GET /api/workflows/runs/[runId]` | `src/app/api/workflows/runs/[runId]/route.ts` | Detalle con pasos. |
| `POST /api/workflows/webhook/[token]` | `src/app/api/workflows/webhook/[token]/route.ts` | Público; exige `status = ACTIVE`; responde `{ success, runId }`. |
| `GET /api/cron/workflows` | `src/app/api/cron/workflows/route.ts` | `CRON_SECRET` o super admin; `dryRun` por defecto; `matchesCronExpression` (5 campos); ventana anti-repetición de 60 s vía `lastRunAt`. |
| Trigger por evento | `src/lib/marketing/events.ts:66-99` | `dispatchCampaignWorkflowTriggers` ejecuta workflows `ACTIVE` cuyo `triggerJson.eventName` coincide con `campaign.*`. |

Capacidad declarada en `src/lib/rbac-v2-catalog.ts:71` (`READ, CREATE, UPDATE, DELETE, EXECUTE`),
catálogo de permisos `src/lib/dashboard-permission-catalog.ts:139-144`, entrada de menú
`src/components/dashboard/sidebar.tsx:542-545`.

### 1.3 Motor (`src/lib/workflows.ts`)
- `executeWorkflowRun` (línea 178): crea el `WorkflowRun`, arma el grafo (`incomingCount` para
  detectar raíces; si no hay aristas, recorrido lineal por índice) y procesa en BFS con `visited`.
- Contexto inicial: `{ ...definition.variables, ...triggerPayload, trigger: kind }` (línea 193).
- Interpolación `{{ a.b.c }}` con `interpolateWorkflowVariables` (líneas 113-119), regex `[a-zA-Z0-9_.-]+`.
- Registro de paso con `WorkflowRunStep` (líneas 417-431): `inputJson` = **contexto completo**,
  `outputJson` = resultado del nodo, duración, estado.
- Nodos soportados: `HTTP_REQUEST`, `CONDITION`, `DELAY`, `ACTION`, y `NOTE`/`TRIGGER` como no-op.
- Enrutamiento (líneas 436-458): tras un nodo normal encola **todas** las aristas salientes;
  en `CONDITION` decide por la etiqueta de la arista (`true`/`false`/sin etiqueta).
- Errores: cualquier `stepError` lanza excepción → run `FAILED`, se pierden los pasos posteriores.
- Fin de run: `outputJson = contexto completo` (línea 463).

### 1.4 Nodos implementados en detalle
- **HTTP_REQUEST** (229-282): método libre, URL interpolada, headers/query como JSON string,
  body solo en POST/PUT/PATCH, auth `none|bearer|basic`, timeout 1-120 s, `responseVariable`
  guarda texto y `${var}Status`. `output = { status, ok, body(4000 chars) }`. No-2xx ⇒ error.
- **CONDITION** (283-290): operadores `eq, neq, gt, gte, lt, lte, contains, not_contains, empty, not_empty`.
  `stopWhenFalse ?? true`.
- **DELAY** (291-297): `value` + `unit` (`seconds|minutes|hours`), tope 3.600.000 ms, `await setTimeout`.
- **ACTION** (298-412): `create_lead`, `create_opportunity`, `send_email`, `send_whatsapp`,
  `send_notification`, `create_task`, `set_variable` (detalle en Anexo A).
- **NOTE / TRIGGER** (413-415): devuelven `{ node: label }` y **se registran como pasos**.

### 1.5 Servicios reutilizables ya disponibles en el repo
`upsertLeadFromInbound` / `findMatchingLead` (`src/lib/crm-lead-capture.ts:233/82`),
`ensureContactIdentity` (`src/lib/crm-contact-identity.ts:262`), `applyAssignmentRules`
(`src/lib/crm-assignment.ts`), `applyOpportunityStageAutomation` (`src/lib/crm.ts:260`),
`sendEmail` (`src/lib/email.ts:71`) y `renderEmail` (`src/lib/email-template.ts`),
`sendWhatsAppTextMessage`/`sendWhatsAppMediaMessage` (`src/lib/crm-whatsapp.ts:58/109`),
`sendCampaignMessage` con plantillas aprobadas (`src/lib/marketing/adapters.ts:97`, plantilla en 36),
`syncWhatsAppTemplates` (`src/lib/marketing/templates.ts:81`), `checkOutboundQuota` /
`recordOutboundUsageEvent` / `releaseOutboundQuota` (`src/lib/messaging-quota.ts:279/397/364`),
`createManualWorkOrder` (`src/lib/work-orders.ts:132`), `createInternalTaskForWorkOrder`
(`src/lib/work-order-task-sync.ts:135`), cola de notificaciones (`src/lib/notification-queue.ts`),
cola BullMQ (`src/lib/marketing/queue.ts`), patrón de espera persistente por `nextRunAt`
(`src/app/api/cron/crm-sequences/route.ts`), rate limiting Redis (`src/lib/public-form-security.ts:169`),
gating de módulos (`src/lib/plan-modules.ts:21`).

### 1.6 Interfaz
- `/dashboard/crm/workflows` → `WorkflowsCanvasClient` (`src/components/workflows/workflows-canvas-client.tsx`):
  lienzo (`workflow-canvas.tsx`) con arrastre, conexión por handle inferior, conmutador Sí/No en
  aristas de condición, zoom y minimapa; panel derecho con plantillas y lista; modal de nodo
  (`workflow-node-modal.tsx` + `workflow-node-config-fields.tsx`).
- `/dashboard/crm/workflows/[id]` → `WorkflowEditorClient` (vista lista/lienzo) + `WorkflowRunsClient`
  (historial con payload, pasos y entrada/salida).
- Catálogo de acciones/campos en `src/components/workflows/workflow-node-catalog.ts` (**vive en
  `src/components`**, duplicando a mano las claves que el motor interpreta).
- Plantillas: `src/lib/workflow-templates.ts` (5 plantillas). **Defecto:** la plantilla
  `lookup-api` (líneas 49-65) define la condición como `config: { text: 'status == 200' }`, que el
  motor evalúa como `'' eq ''` → siempre verdadero.
- Textos en español hardcodeados: el módulo no usa `useI18n`.
- Código muerto: `src/components/workflows/workflows-client.tsx` (196 líneas) no tiene importadores;
  es el único lugar que enlaza a `/dashboard/crm/workflows/[id]`, por lo que **el historial de
  ejecuciones es inalcanzable desde la navegación actual**.

## 2. Funcionalidades parcialmente implementadas

### 2.1 TRIGGER — Recibir webhook
| Requisito | Estado | Evidencia |
|---|---|---|
| Método GET / POST / PUT | 🔴 Solo POST | `webhook/[token]/route.ts:13` |
| URL pública única por workflow | 🟢 | `webhookToken` (`schema.prisma:4664`), `buildWorkflowWebhookUrl` (`workflows.ts:98`, **sin uso**) |
| Autenticación por token o firma | 🟡 Solo token en path | Sin HMAC, sin header de auth, sin timestamp/anti-replay |
| Headers, query params y body | 🔴 | Solo `await request.json()`; se descartan headers, query e IP |
| Validación del JSON | 🔴 | `request.json().catch(() => null)` → body inválido se ejecuta con `{}` |
| Captura del payload | 🟡 | Se guarda el body en `WorkflowRun.triggerPayloadJson`, sin headers/query/método |
| Respuesta HTTP configurable | 🔴 | Respuesta fija `{ success, runId }` con 200/422/404 |
| Registro de solicitudes recibidas | 🔴 | No hay tabla de solicitudes; si el workflow no está `ACTIVE` responde 404 sin rastro |
| Nodo TRIGGER real | 🟡 | El nodo `TRIGGER` existe en UI/plantillas con `config: {}`; la configuración real vive en `triggerJson` del workflow, no en el nodo |

### 2.2 HTTP REQUEST
Operativo: nombre, método, timeout (1-120 s), URL, auth Bearer/Basic, headers JSON, query JSON,
body texto/JSON, `responseVariable`, `status/ok/body`, error y timeout capturados.
Faltante o parcial: **API Key** como tipo de auth (hoy solo como header manual), **headers de
respuesta**, cuerpo parseado a JSON, **reintentos**, rama de error (un 4xx/5xx aborta el run),
timeout por encima de 120 s, límite de tamaño de respuesta (solo trunca a 4000 chars el output),
escritura de la respuesta en el contexto como objeto consultable (`{{respuesta.campo}}`), y
`responseVariable` no admite interpolación ni se expone al contexto estructurado.
Riesgo: URL arbitraria sin allowlist → SSRF (ver §4).

### 2.3 CONDITION
Operativo: nombre, campo/variable, operador, valor, `stopWhenFalse`, salidas visuales Sí/No en el
lienzo y conexión independiente por arista etiquetada.
Faltante: operadores `starts_with`, `ends_with`, `exists`, `not_exists`; **AND/OR** (una sola
comparación por nodo); comparación tipada (hoy `String()`/`Number()`: `Number('') === 0`, fechas
comparadas como texto, booleanos como `'true'/'false'`); el interruptor `stopWhenFalse`
**reemplaza** de facto a la bifurcación: si no existe arista etiquetada `false` y el switch está en
true (valor por defecto), el flujo se detiene en lugar de continuar sin la rama falsa; y no hay
validación de que el nodo tenga al menos una salida.

### 2.4 DELAY / Espera
Operativo: nombre, valor, unidad (segundos, minutos, horas).
Faltante: unidad **días**, espera **persistente** (hoy `await new Promise(setTimeout)` dentro de la
petición HTTP; el webhook no responde hasta terminar; tope 1 h; en serverless corta el run),
reanudación desde el nodo siguiente, cancelación, estado "en espera" en `WorkflowRunStatus`
(no existe `WAITING`), manejo de errores tras reanudar.

### 2.5 NOTE
Operativo: nombre, texto. Faltante: color y formato básico. Además hoy la nota **sí** participa del
run (crea `WorkflowRunStep` y consume un paso del presupuesto), cuando la especificación pide que
no altere el estado de ejecución.

### 2.6 ACTION
El selector es un `Select` plano de 7 operaciones (`workflow-node-config-fields.tsx:262-274`), sin
categoría previa. Matriz completa en el **Anexo A**. Notas de reutilización:
- `create_lead` reutiliza `upsertLeadFromInbound` (correcto) pero **siempre** actualiza si existe;
  no hay opción "crear siempre / buscar por email o teléfono / no duplicar", ni pipeline/etapa/responsable.
- `create_opportunity` usa `prisma.crmOpportunity.create` directo, **no interpola `stage`**
  (`workflows.ts:329`: `parseOpportunityStage(fields.stage)` con el texto crudo) y asigna siempre al
  creador; no usa `applyOpportunityStageAutomation`.
- `send_email` usa `sendEmail` sin plantilla, sin `fromName/fromEmail/replyTo/attachments` y sin
  escapar HTML.
- `send_whatsapp` envía **solo texto plano** al primer canal activo; no usa `sendCampaignMessage`
  (plantillas aprobadas / media), no verifica `CrmContactConsent` ni `MarketingSuppression` ni
  ventana de 24 h; duplica a mano la lógica de cuota de `marketing/processor.ts`.
- `send_notification` acepta `userId` arbitrario sin validar pertenencia a la empresa/sede, no
  cubre "notificar equipo/responsable", no usa la cola de notificaciones.
- `create_task` no fija vencimiento, estado, vínculo a lead/oportunidad/cliente ni responsable validado.
- `set_variable` es la única acción cuya salida entra al contexto (`context[key] = value`); el resto
  **no** expone su resultado (`leadId`, `taskId`, …) a nodos posteriores.

### 2.7 Sistema de variables
- Existe interpolación `{{ruta.con.puntos}}` reutilizable (no hay que inventar sintaxis).
- Contexto: `definition.variables` + payload del trigger + `trigger` + lo que escriban
  `responseVariable` y `set_variable`. **No** se exponen `steps.<nodeId>.*` ni el resultado
  estructurado de acciones.
- **El payload del webhook se esparce después de `definition.variables`** (línea 193): un campo
  `echoUrl` en el body pisa la variable `echoUrl` usada como URL de un `HTTP_REQUEST` → un tercero
  con el token puede redirigir llamadas (SSRF / exfiltración).
- No hay selector visual de variables, ni vista previa de datos, ni validación de rutas.

### 2.8 Motor de ejecución
Operativo: secuencial, bifurcación por aristas, registro por nodo, `empresaId` tomado del workflow
(no del payload), timeout HTTP, `lastRunAt` para cron.
Faltante: reintentos, timeout por nodo no-HTTP, límite de pasos, cancelación, esperas programadas,
prevención de ejecuciones duplicadas (webhook sin idempotencia), estados `WAITING/CANCELED`,
ejecución fuera del request, política de errores configurable (detener/continuar/reintentar) y
manejo de nodos con dos padres (`visited` descarta la segunda entrada sin avisar).

### 2.9 Publicación y pruebas
Operativo: estados `DRAFT/ACTIVE/PAUSED/ARCHIVED`, historial de ejecuciones y errores por run.
Faltante: separación **Borrador / Pruebas / Publicado**, URL de pruebas vs producción, historial de
**versiones** del grafo, protección del endpoint público (firma/rate limit), límites de solicitudes
y visibilidad del historial en la UI (ruta no enlazada).

### 2.10 Interfaz
Operativo: constructor visual (lista y lienzo), formularios por tipo, conexiones, modal de nodo,
plantillas, ejecución manual, "Ejecutar" y "Guardar".
Faltante: selector de variables, validación de configuración por nodo (hoy se guarda cualquier
cosa), vista previa de datos, ejecución paso a paso, indicadores de estado por nodo en el lienzo y
unificación de las dos UIs duplicadas (canvas principal vs editor `[id]`).

## 3. Funcionalidades inexistentes

**Datos/DB:** `WorkflowVersion` (historial de versiones), `WorkflowWebhookRequest` (log de
solicitudes), `WorkflowSchedule`/esperas persistentes (o `resumeAt` + `contextJson` en el run),
`WorkflowTestSession` (paso a paso), idempotencia de webhook, límites de tasa por token.
**Enums:** `WorkflowRunStatus` sin `WAITING`/`CANCELED`; `WorkflowStatus` sin `TESTING/PUBLISHED`;
`WorkflowTriggerKind` sin `WEBHOOK_GET/WEBHOOK_PUT` (o config de método en `triggerJson`).
**Motor:** reintentos, backoff, timeout por nodo, límite de pasos, política de error, rama de
error, paralelismo controlado, cancelación, ejecución asíncrona, deduplicación.
**Trigger:** GET/PUT, firma HMAC, auth por header, captura de headers/query/IP, validación de JSON
y tamaño, respuesta configurable, rate limit, token de pruebas vs producción.
**HTTP:** API Key, headers de respuesta, respuesta JSON estructurada, reintentos, allowlist/SSRF.
**Condición:** `starts_with`, `ends_with`, `exists`, `not_exists`, AND/OR, tipado de valores y
operadores de fecha.
**Acciones:** ver Anexo A (15 de ~22 operaciones inexistentes).
**Variables:** `steps.*`, selector visual, vista previa, validación.
**Publicación:** borrador/pruebas/publicado, URL de pruebas, versiones, límites.
**UI:** estado por nodo, ejecución paso a paso, validación inline, historial accesible.
**Calidad:** pruebas unitarias/e2e del módulo (no existe ninguna).

## 4. Problemas de arquitectura

### P0 — Seguridad y riesgo operativo
1. **Ejecución síncrona dentro del request** (`webhook`, `cron`, `run`): un `DELAY` bloquea la
   petición hasta 1 h (`workflows.ts:296`); timeouts de plataforma; `dispatchCampaignWorkflowTriggers`
   (`marketing/events.ts:86`) espera cada run y frena el flujo de campañas.
2. **Secretos en claro y expuestos**: `authToken`/`authPassword` viven en `definitionJson` y
   `GET /api/workflows` los devuelve a cualquier usuario con `READ`.
3. **Contexto completo en cada paso**: `WorkflowRunStep.inputJson` guarda el contexto entero
   (payload + respuestas HTTP + variables) sin redacción ni límite de tamaño → PII duplicada N veces
   por ejecución y crecimiento no acotado de la BD. `WorkflowRun.outputJson` guarda todo el contexto.
4. **Sobrescritura de variables por payload** (`workflows.ts:193`) → el llamante controla URLs y
   destinos que el workflow use como variables; combinado con `HTTP_REQUEST` libre = SSRF/exfiltración.
5. **Identificadores de usuario sin validar**: `send_notification` (`workflows.ts:383`) y
   `create_task` (`workflows.ts:396`) aceptan `userId`/`assignedToUserId` arbitrarios; no se valida
   pertenencia a la empresa/sede → posible escritura cruzada entre tenants.
6. **Endpoint público sin protección**: sin firma, sin rate limit, sin límite de tamaño, sin
   validación de JSON; un token filtrado permite ejecuciones ilimitadas (con costo de correo/WhatsApp).
7. **Webhook/cron no validan módulo ni vigencia del plan**: no se llama `isModuleEnabledForEmpresa`
   ni se revisa `planValidUntil` (a diferencia de otros flujos), así que una empresa suspendida
   seguiría ejecutando acciones.

### P1 — Extensibilidad y corrección
8. **Motor monolítico**: `executeWorkflowRun` es un `if/else` de ~240 líneas; agregar un nodo o una
   acción implica editar el motor. No hay registro de handlers ni contrato por nodo. No cumple
   "agregar nodos y operaciones sin reescribir el motor".
9. **Catálogo duplicado y en el lugar equivocado**: `src/components/workflows/workflow-node-catalog.ts`
   (cliente) define acciones/campos que el motor reimplementa a mano; cualquier acción nueva exige
   tocar 3 archivos (catálogo, formulario, motor).
10. **Sin validación de esquema**: `PATCH /api/workflows/[id]` guarda cualquier `definitionJson`;
    nodos inválidos se degradan silenciosamente (`kind` desconocido → `NOTE`, acción desconocida →
    éxito con `{ node: label }`), lo que hace que un workflow roto se vea "verde".
11. **Semántica de CONDITION confusa**: `stopWhenFalse` por defecto true detiene el flujo si no hay
    rama "No"; no se distingue "no hay rama" de "detener".
12. **`visited` descarta padres múltiples** sin aviso (un nodo alcanzado por dos ramas se ejecuta
    solo la primera vez).
13. **`parseWorkflowDefinitionJson` / `parseWorkflowTriggerJson` degradan en silencio**: un
    `triggerKind` desconocido se convierte en `WEBHOOK`; un `nodeKind` desconocido en `NOTE`.
14. **`cron/workflows`**: carga todos los workflows `ACTIVE` de todas las empresas con `take: limit`
    y filtra `CRON` en memoria → con muchas empresas puede no alcanzar a los workflows cron;
    `matchesCronExpression` usa hora del servidor (sin zona horaria); ventana fija de 60 s.
15. **`dispatchCampaignWorkflowTriggers`** carga todos los workflows `ACTIVE` de la empresa y filtra
    `eventName` en memoria; ejecución en serie.
16. **Duplicación de UI**: `workflows-canvas-client.tsx` (lienzo principal) y
    `workflow-editor-client.tsx` (editor de `[id]`) replican estado, guardado, ejecución y modal;
    `workflows-client.tsx` es código muerto.
17. **Historial de ejecuciones inaccesible**: la única ruta a `/dashboard/crm/workflows/[id]` está
    en el componente muerto.
18. **`send_whatsapp` ignora consentimiento/supresión/ventana 24 h** (a diferencia de
    `marketing/processor.ts`), con riesgo de bloqueo de plantilla/número por política Meta.
19. **Lógica de cuota duplicada** entre `workflows.ts` y `marketing/processor.ts` (divergencia futura).
20. **`sedeId` ausente en entidades creadas por workflows** (leads, tareas, oportunidades,
    notificaciones): quedan fuera de las vistas filtradas por sede (p. ej. `/api/ordenes` filtra por
    `sedeId`; `/api/crm/leads` permite filtrar por sede). RBAC declara `scope: 'SEDE'` pero el
    recurso es de empresa: un usuario limitado a una sede puede leer/ejecutar workflows de toda la
    empresa.

### P2 — Menores
21. `NOTE`/`TRIGGER` se registran como pasos ejecutados (ruido y peso en BD).
22. `create_opportunity` no interpola `stage`; `assignedToUserId` siempre el creador.
23. `buildWorkflowWebhookUrl` (`workflows.ts:98`) sin uso en servidor (la URL se arma en el cliente).
24. Plantilla `lookup-api` con configuración de condición inválida (siempre true).
25. Fechas/horas mostradas con `Intl` es-CO solo en runs; el resto de la UI sin i18n.
26. Sin paginación real del historial (últimos 50 runs; detalle con todos los pasos).
27. `WorkflowRun` huérfanos si el proceso muere (queda `RUNNING` para siempre; no hay recuperación).

## 5. Archivos involucrados

**Motor y dominio**
- `src/lib/workflows.ts` (520 líneas): parseo, interpolación, evaluación, `executeWorkflowRun`, cron.
- `src/lib/workflow-templates.ts`: 5 plantillas (una con condición inválida).
- `src/lib/marketing/events.ts`: disparo por evento de campaña.

**API**
- `src/app/api/workflows/route.ts`
- `src/app/api/workflows/[id]/route.ts`
- `src/app/api/workflows/[id]/run/route.ts`
- `src/app/api/workflows/[id]/runs/route.ts`
- `src/app/api/workflows/runs/[runId]/route.ts`
- `src/app/api/workflows/webhook/[token]/route.ts`
- `src/app/api/cron/workflows/route.ts`

**UI**
- `src/app/dashboard/crm/workflows/page.tsx`
- `src/app/dashboard/crm/workflows/[id]/page.tsx`
- `src/components/workflows/workflows-canvas-client.tsx`
- `src/components/workflows/workflow-editor-client.tsx`
- `src/components/workflows/workflow-canvas.tsx`
- `src/components/workflows/workflow-node-modal.tsx`
- `src/components/workflows/workflow-node-config-fields.tsx`
- `src/components/workflows/workflow-node-catalog.ts`
- `src/components/workflows/workflow-runs-client.tsx`
- `src/components/workflows/workflows-client.tsx` (**código muerto**)

**Datos/RBAC/navegación**
- `prisma/schema.prisma` (4648-4727, enums `Workflow*`)
- `prisma/migrations/20261116000000_add_workflows/`, `20261116010000_add_workflow_last_run_at/`
- `src/lib/rbac-v2-catalog.ts:71`, `src/lib/dashboard-permission-catalog.ts:139-144`,
  `src/components/dashboard/sidebar.tsx:542-545`, `src/lib/product-architecture.ts:72`

**Servicios a reutilizar (no modificar salvo extracción mínima)**
- `src/lib/crm-lead-capture.ts`, `src/lib/crm-contact-identity.ts`, `src/lib/crm-assignment.ts`,
  `src/lib/crm.ts`, `src/lib/crm-follow-up.ts`
- `src/lib/email.ts`, `src/lib/email-template.ts`
- `src/lib/crm-whatsapp.ts` + `src/lib/marketing/adapters.ts` + `src/lib/marketing/templates.ts`
  + `src/lib/marketing/consent.ts` + `src/lib/marketing/processor.ts`
- `src/lib/messaging-quota.ts`
- `src/lib/work-orders.ts`, `src/lib/work-order-task-sync.ts`
- `src/lib/notification-queue.ts`, `src/lib/marketing/queue.ts`
- `src/lib/public-form-security.ts` (rate limit), `src/lib/plan-modules.ts` (gating),
  `src/lib/api-rbac.ts` (`requireCapabilityAccess`)

## 6. Cambios necesarios (diseño propuesto)

### 6.1 Motor extensible por registro (base de todo)
Nueva carpeta `src/lib/workflows/` (el actual `src/lib/workflows.ts` queda como fachada que
re-exporta para no romper imports):
- `types.ts`: `WorkflowNode`, `WorkflowEdge`, `WorkflowDefinition` (con `schemaVersion: 2`),
  `WorkflowExecutionContext`, `NodeHandler`, `NodeResult`.
- `context.ts`: `createContext({ workflow, trigger, payload, headers, query, method, ip })` con
  forma `{ trigger: {...}, steps: { [nodeId]: output }, vars: {...}, meta: { empresaId, sedeId, runId } }`;
  `resolvePath`, `interpolate` (conserva `{{a.b.c}}`) y **compatibilidad**: resolución de
  `{{nombre}}` en `vars` → `steps` → `trigger.body` → `trigger.query` para no romper workflows.
- `conditions.ts`: tabla de operadores (`eq, neq, contains, not_contains, starts_with, ends_with,
  empty, not_empty, exists, not_exists, gt, gte, lt, lte`), tipado (`number|string|boolean|date`),
  evaluador de grupos `{ logic: 'AND'|'OR', rules: [...] }` con **compatibilidad** de la forma plana
  `{ field, operator, value }` (se envuelve en grupo AND de una regla).
- `registry.ts`: `nodeHandlers: Record<WorkflowNodeKind, NodeHandler>`; `registerNode(kind, handler)`;
  el engine solo recorre el grafo y delega (`handler.execute(ctx, node, helpers)`).
- `nodes/http-request.ts`, `nodes/condition.ts`, `nodes/delay.ts`, `nodes/note.ts`, `nodes/action.ts`.
- `actions/catalog.ts` (isomorfo, sin `'use client'`): categorías → operaciones → campos,
  `dedupeMode`, validaciones; lo consume el formulario y el backend (`zod`).
- `actions/*.ts`: un archivo por categoría (`crm.ts`, `email.ts`, `whatsapp.ts`, `notifications.ts`,
  `tasks.ts`, `variables.ts`); cada handler llama a los servicios existentes.
- `engine.ts`: bucle con `maxSteps`, política de error (`stop|continue|retry`), timeout por nodo,
  registro de pasos **sin** duplicar el contexto completo (guardar salida + contexto solo si
  `run.debug`) y soporte de `waiting` (6.3).

### 6.2 Trigger webhook completo
- `triggerJson` extendido (compatible): `{ kind:'WEBHOOK', method:'POST'|'GET'|'PUT',
  auth:{ mode:'token'|'header'|'hmac', headerName?, secret? }, response:{ status, headers, bodyTemplate },
  capture:{ headers:boolean, query:boolean }, tokenMode:'test'|'prod' }`.
- Ruta `src/app/api/workflows/webhook/[token]/route.ts`: exporta `GET/POST/PUT`; lee headers,
  query y body (JSON validado; `GET` sin body), IP; verifica auth (`crypto.timingSafeEqual` para
  token/HMAC); rate limit con Redis (patrón `public-form-security.ts`); registra
  `WorkflowWebhookRequest` (método, headers, query, body redactado, ip, status, runId) **antes** de
  ejecutar; responde con la configuración del trigger (por defecto `202` + `runId`) y ejecuta de
  forma asíncrona.
- Token de pruebas separado (`webhookTestToken`) para invocar borradores; el token de producción
  solo resuelve versiones `PUBLISHED`.

### 6.3 Espera persistente
- `enum WorkflowRunStatus { RUNNING, WAITING, SUCCEEDED, FAILED, CANCELED }`.
- En `WorkflowRun`: `resumeAt DateTime?`, `resumeNodeId String?`, `contextJson Json?`,
  `idempotencyKey String?` (`@@unique([empresaId, idempotencyKey])`).
- `DELAY` handler: no usa `setTimeout`; calcula `resumeAt` (unidades `seconds|minutes|hours|days`),
  persiste `contextJson` + `resumeNodeId` (nodos siguientes del grafo) y marca `WAITING`.
- Reanudación: `GET /api/cron/workflows/resume` (patrón `cron/crm-sequences`: query por
  `resumeAt <= now`, `limit`, `dryRun`, `CRON_SECRET`) reanuda desde `resumeNodeId`. Alternativa
  BullMQ con job delayed (`marketing/queue.ts`); el cron queda como red de seguridad.
- Cancelación: `POST /api/workflows/runs/[runId]/cancel` → `CANCELED`; el resume ignora cancelados.

### 6.4 Acciones: catálogo por categorías reutilizando servicios
Forma del nodo (compatible con lo actual): `config: { category, action, fields, dedupeMode? }`;
`action` conserva las claves actuales (`create_lead`, `send_email`, …) y agrega nuevas.
Cada operación: campos con `fixed|variable` (el valor es texto con `{{}}`; el selector de variables
inserta la ruta), `outputKeys` para el selector aguas abajo, validación y handler.

- **CRM** — reutiliza `crm-lead-capture.ts`, `crm.ts`, `crm-assignment.ts`:
  `create_lead` (ampliado: pipeline/etapa/responsable; `dedupeMode`: `always_create` | `upsert`
  (actual) | `match_email_phone` | `skip_if_exists`; `source` configurable), `update_lead`,
  `search_lead` (`findMatchingLead`, devuelve `leadId`/campos), `create_cliente`/`update_cliente`
  (modelo `Cliente`: `documento` único — buscar antes de crear; extraer servicio a
  `src/lib/crm-clientes.ts` si no existe), `create_opportunity` (corregir interpolación de `stage`,
  `leadId`, `pipelineId`, `assignedToUserId`), `change_opportunity_stage`
  (`applyOpportunityStageAutomation` + `probabilityPct`), `assign_advisor` (validar
  `SedeMembership`/empresa; `applyAssignmentRules`), `create_activity` (`crmActivity` con
  `eventKey = wf:<runId>:<nodeId>` para idempotencia).
- **Correo** — `send_email` (ampliado con `fromName/fromEmail/replyTo/attachments/cc/bcc`),
  `send_email_template` (`renderEmail` de `email-template.ts`), `notify_internal` (notificación +
  correo interno con `EMAIL_FROM`).
- **WhatsApp** — `send_whatsapp` (texto), `send_whatsapp_template` (`sendCampaignMessage` con
  `kind:'TEMPLATE'` + `MarketingMessageTemplate` `APPROVED`), `send_whatsapp_document`
  (`sendCampaignMessage` con `media.type` documento). Todas: selección de canal opcional, cuota
  (`checkOutboundQuota`), consentimiento/supresión (`marketing/consent.ts`), registrar uso.
- **Notificaciones** — `notify_user`, `notify_team` (miembros de la sede/rol), `notify_owner`
  (responsable del lead/oportunidad); usar `notification-queue.ts` para push.
- **Tareas y operaciones** — `create_task` (ampliado: `dueAt`, `status`, `leadId/opportunityId/clienteId`,
  `workspaceId`, responsable validado), `assign_task`, `update_task_status`, `create_work_order`
  (`createManualWorkOrder` en transacción; requiere `sedeId` + `clienteId` + `items`; alternativa
  `ensureWorkOrderFromQuote` si viene `cotizacionId`).
- **Variables** — `set_variable` (actual), `update_variable`, `combine_text` (plantilla con varios
  `{{}}`), `convert_format` (`number|string|boolean|date`), `calc` (`sum|subtract|multiply|divide|round`).

Además, todas las salidas de acciones se registran en `context.steps[nodeId]` para encadenar nodos
(`{{steps.n-abc.leadId}}`), manteniendo `{{leadId}}` en `vars` solo si el usuario lo pide.

### 6.5 Variables, validación, UI y publicación
- **Selector de variables**: en el modal, lista derivada de `trigger` (body/query/headers de ejemplo),
  `vars` del workflow y `outputKeys` de los nodos anteriores alcanzables en el grafo; inserta
  `{{ruta}}` en el campo enfocado.
- **Validación**: `zod` por nodo desde `actions/catalog.ts`, aplicada en `PATCH /api/workflows/[id]`
  y en la UI (errores inline, nodo en rojo, botón Guardar deshabilitado si hay errores).
- **Lienzo**: color por tipo, badge de estado del último run por nodo, validación visual de aristas
  de condición (rama `true`/`false`), y unificación del lienzo principal con el editor `[id]`
  (eliminar duplicación y enlazar el historial de ejecuciones desde el panel).
- **Ejecución paso a paso**: `POST /api/workflows/[id]/run` con `{ mode:'debug', stopAfterNodeId }`
  devolviendo el contexto por nodo; la UI muestra resultado parcial y permite continuar.
- **Publicación/versiones**: `WorkflowVersion { id, empresaId, workflowId, version, status
  DRAFT|PUBLISHED, definitionJson, triggerJson, createdById, publishedAt }`; `Workflow.status`
  pasa a `DRAFT|TESTING|PUBLISHED|PAUSED|ARCHIVED` (mapear `ACTIVE` → `PUBLISHED` en migración);
  `WorkflowRun.workflowVersionId`; endpoint `POST /api/workflows/[id]/publish` y
  `GET /api/workflows/[id]/versions`; el webhook de producción resuelve la versión publicada y el
  de pruebas el borrador.
- **Reintentos/idempotencia**: `config.retry = { attempts, backoffMs }` por nodo; webhook acepta
  `Idempotency-Key` (o `x-event-id`) y deduplica por `(empresaId, idempotencyKey)`.
- **Seguridad**: cifrar `authToken`/`authPassword`/secretos de trigger en reposo y no devolverlos en
  `GET` (enmascarar); `HTTP_REQUEST` con allowlist opcional por empresa y bloqueo de IP privadas;
  redactar `inputJson` de pasos; validar `userId`/`assignedToUserId` contra la empresa/sede.

## 7. Riesgos de compatibilidad y multiempresa

**Compatibilidad**
1. **Contexto e interpolación**: hoy `{{nombre}}`, `{{echoUrl}}` y `{{respuesta}}` resuelven en un
   objeto plano. El nuevo contexto anidado debe mantener esa resolución (fallback
   `vars → steps → trigger.body → trigger.query`) o migrar todas las plantillas y workflows guardados.
2. **Bypass de variables por payload**: al separar `trigger.body` de `vars`, los workflows existentes
   que dependían de que el payload pisara una variable cambiarán de comportamiento. Conviene
   documentarlo como corrección de seguridad y avisar en la UI (o mantener el override solo para
   claves no usadas como URL/credenciales).
3. **`definitionJson` sin versión**: introducir `schemaVersion: 2` y **migración perezosa** en
   `parseWorkflowDefinitionJson` (aceptar v1 tal cual, sin reescribir filas). No romper
   `WorkflowEdge.label` (`true`/`false`/null) ni `config.position` (usado por el lienzo).
4. **`CONDITION`**: `stopWhenFalse` debe seguir funcionando con el default actual hasta que el
   usuario lo cambie; si se cambia el default a `false` (bifurcación pura), los workflows guardados
   que confían en el default cambiarían. Mitigación: persistir el valor efectivo en el nodo al
   guardar (`stopWhenFalse: true` explícito en v1) y solo cambiar el default en nodos nuevos.
5. **Enum `WorkflowRunStatus`**: agregar `WAITING`/`CANCELED` (aditivo). Actualizar `STATUS_BADGE` en
   `workflow-runs-client.tsx` y los filtros.
6. **`Workflow.status`**: `ACTIVE` se usa en webhook, cron y `marketing/events`. Cualquier renombre
   (`PUBLISHED`) requiere migración de datos + actualizar los 3 puntos y la UI.
7. **Ejecución asíncrona**: hoy `POST /api/workflows/[id]/run` devuelve el resultado y el webhook
   responde `{ success, runId }` tras terminar. Pasar a `202 + runId` cambia el contrato de la API:
   conservar la respuesta síncrona para `triggerKind=MANUAL` (desde la UI) y hacer asíncrono solo
   webhook/cron/evento, o versionar la respuesta.
8. **`marketing/events.ts`** espera cada run con `await`; si el motor encola, revisar que el
   `publishCampaignEvent` no dependa del resultado (hoy es best-effort con `.catch`).
9. **Cron**: `lastRunAt` + ventana de 60 s se mantiene; si el run pasa a asíncrono, actualizar
   `lastRunAt` al encolar (no al terminar) para evitar dobles disparos.
10. **Plantillas**: corregir `lookup-api` y revisar que las 5 plantillas sigan siendo válidas con el
    nuevo esquema (`{{echoUrl}}` etc. deben resolver igual).

**Multiempresa / multi-sede**
1. **`empresaId` siempre desde el workflow** (ya se hace). Nunca aceptar `empresaId` del payload.
2. **Sede**: `Workflow` no tiene `sedeId`, pero RBAC exige `scope: 'SEDE'`. Definir el modelo:
   (a) workflows de empresa con `sedeId` opcional en el run para las acciones, o (b) workflows por
   sede. Mientras tanto, las acciones deben usar `access.sedeId` cuando el run sea manual y
   `trigger.sedeId` (si viene validado) o `null` en webhook/cron; documentar que las vistas filtradas
   por sede (p. ej. `/api/ordenes`) no mostrarán registros con `sedeId = null`.
3. **Validación de usuarios destino**: `userId` (notificación) y `assignedToUserId` (tarea,
   oportunidad, orden) deben validarse contra `SedeMembership`/empresa; hoy permiten IDs de otra
   empresa (riesgo de fuga entre tenants).
4. **Rate limit y cuotas por empresa**: el webhook debe limitar por `workflowToken` y por
   `empresaId` (no solo por IP); las acciones de mensajería ya usan `MessagingQuota` por empresa.
5. **Gating de plan/módulo**: chequear `isModuleEnabledForEmpresa({ empresaId, module: 'CRM' })` y
   `planValidUntil` antes de ejecutar acciones de CRM/correo/WhatsApp; hoy no se hace.
6. **`scope` del RBAC**: la capacidad `CAPTACION/WORKFLOWS` recomienda `SEDE` y `EMPRESA`
   (`rbac-v2-catalog.ts:71`), pero el recurso es de empresa. Decidir si se cambia a `EMPRESA` para
   evitar que un usuario sede-scoped liste/ejecute workflows de toda la empresa (hoy puede).
7. **Secretos**: cifrarlos en reposo; si se encriptan, definir clave (`WORKFLOW_SECRET_KEY`) y
   migración; los runs históricos (`inputJson`) también deben redactarse.
8. **Log de solicitudes webhook**: guardar headers/query puede capturar tokens de terceros; redactar
   `authorization`, `cookie`, `x-api-key` antes de persistir.
9. **Orden de trabajo**: `createManualWorkOrder` exige `sedeId` y `clienteId` válidos de la empresa;
   en un run sin sede habrá que resolver la sede (p. ej. la del asesor o la primera activa) o
   bloquear la acción con un error claro.

## 8. Plan de implementación por fases

| Fase | Alcance | Días aprox. | Migración DB | Riesgo |
|---|---|---|---|---|
| **F0. Higiene** | Corregir plantilla `lookup-api`; eliminar `workflows-client.tsx` o enlazarlo; enlazar historial de runs desde el canvas; tests unitarios del motor actual (condiciones, interpolación, grafo) | 0,5-1 | No | Bajo |
| **F1. Motor por registro** | `src/lib/workflows/*`: types, context con compatibilidad, registry de handlers, engine con `maxSteps`/timeout/errores; `workflows.ts` como fachada; paridad verificada con tests | 2-3 | No | Medio (refactor núcleo) |
| **F2. Contexto y variables** | `{ trigger, steps, vars }` + fallback v1; `steps.*` disponible; selector visual de variables; vista previa; validación `zod` en PATCH | 2 | No | Bajo |
| **F3. CONDITION + DELAY persistente** | Operadores faltantes, AND/OR, tipado; ramas `true/false` validadas y `stopWhenFalse` opcional; `WAITING/CANCELED`, `resumeAt`, `contextJson`, unidad días, cron de reanudación, endpoint de cancelación | 3-4 | Sí (aditiva) | Medio |
| **F4. TRIGGER webhook** | GET/POST/PUT, headers/query/body/ip, validación JSON/tamaño, auth token/header/HMAC, respuesta configurable, `WorkflowWebhookRequest`, rate limit, token de pruebas, ejecución asíncrona | 3-4 | Sí (aditiva) | Medio-alto |
| **F5. ACTION por categorías** | Catálogo `actions/catalog.ts` + handlers; CRM, correo, WhatsApp (texto/plantilla/documento con consentimiento y cuota), notificaciones, tareas (incl. orden de trabajo), variables. Incremental por categoría con tests | 4-6 | No (reutiliza modelos) | Medio |
| **F6. Publicación, versiones, reintentos** | `WorkflowVersion`, estados DRAFT/TESTING/PUBLISHED, URLs test/prod, `workflowVersionId` en runs, `publish`/`versions`, reintentos/backoff, idempotencia de webhook | 3-4 | Sí (aditiva) | Medio |
| **F7. UI avanzada** | Estado por nodo en el lienzo, ejecución paso a paso, validación inline, unificación del editor, historial accesible | 3-5 | No | Bajo |

**Orden recomendado:** F0 → F1 → F2 → F3 → F4 → F5 → F6 → F7.
F1 y F2 son la base de extensibilidad; F3/F4 desbloquean el trigger y la espera reales; F5 es
incremental y puede entregarse por categorías; F6 cierra publicación y pruebas.

**Estrategia de no regresión:** todas las migraciones son aditivas; `parseWorkflowDefinitionJson`
acepta v1 y v2; pruebas unitarias por operador/acción/nodo y una prueba de humo de las 5 plantillas
antes de cada fase. No se elimina ninguna funcionalidad existente sin verificar uso (único código
muerto confirmado: `workflows-client.tsx`).

## Anexo A — Matriz de ACTION solicitadas vs. existentes

Leyenda: ✅ existe · 🟡 parcial · ❌ no existe.

### CRM
| Operación | Estado | Nota |
|---|---|---|
| Crear lead | ✅/🟡 | `create_lead` vía `upsertLeadFromInbound`; campos: nombre, empresa, correo, teléfono, documento, ciudad, producto/interés, mensaje. Falta pipeline, etapa, responsable y modo de duplicados. |
| Actualizar lead | 🟡 | Solo como efecto secundario del upsert; no hay actualización explícita por `leadId`. |
| Buscar lead | ❌ | Existe `findMatchingLead` reutilizable; no hay acción. |
| Crear cliente | ❌ | Modelo `Cliente` (documento único); sin acción ni servicio propio. |
| Actualizar cliente | ❌ | — |
| Crear oportunidad | ✅/🟡 | `create_opportunity`; no interpola `stage`, no vincula `leadId`/`clienteId`. |
| Cambiar etapa | ❌ | Reutilizable `applyOpportunityStageAutomation` (`src/lib/crm.ts:260`). |
| Asignar asesor | ❌ | Reutilizable `applyAssignmentRules` + validación de sede. |
| Crear actividad comercial | ❌ | `CrmActivity` con `eventKey` de idempotencia. |
| Fuente / pipeline / etapa / responsable en lead | ❌ | `source` fijo `'API'`; sin `pipelineId`/`pipelineStageId`/`ownerUserId`. |
| Modos de duplicado (siempre / actualizar / buscar email-teléfono / no duplicar) | ❌ | Hoy siempre upsert. |

### Correo
| Operación | Estado |
|---|---|
| Enviar correo | ✅ (`send_email`) |
| Enviar correo con plantilla | ❌ (reutilizable `renderEmail`) |
| Enviar notificación interna | 🟡 (`send_notification` crea `Notification`; no envía correo interno) |

### WhatsApp
| Operación | Estado |
|---|---|
| Enviar mensaje (texto) | ✅ (`send_whatsapp`) |
| Enviar plantilla aprobada | ❌ (reutilizable `sendCampaignMessage` con `kind:'TEMPLATE'` + `MarketingMessageTemplate`) |
| Enviar documento | ❌ (reutilizable `sendCampaignMessage` con `media`) |
| Consentimiento / supresión / ventana 24 h | ❌ (existe en `marketing/consent.ts`) |

### Notificaciones
| Operación | Estado |
|---|---|
| Notificar usuario | 🟡 (`send_notification`, con `userId` sin validar) |
| Notificar equipo | ❌ |
| Notificar responsable | ❌ |

### Tareas y operaciones
| Operación | Estado |
|---|---|
| Crear tarea | ✅ (`create_task`; falta `dueAt`, `status`, vínculos) |
| Asignar responsable | ❌ (parcial: `assignedToUserId` al crear) |
| Actualizar estado | ❌ |
| Crear orden de trabajo | ❌ (reutilizable `createManualWorkOrder`, requiere `sedeId` + `clienteId` + items) |

### Variables
| Operación | Estado |
|---|---|
| Crear variable | ✅ (`set_variable`) |
| Actualizar variable | ❌ |
| Combinar textos | ❌ (la interpolación en campos ya permite concatenar texto fijo + `{{}}`) |
| Convertir formatos | ❌ |
| Realizar cálculos | ❌ |

## Anexo B — Decisiones que necesito confirmar antes de implementar

1. **Alcance de la sede**: ¿los workflows son de empresa (con `sedeId` opcional en cada run/acción)
   o por sede? Afecta `Workflow.sedeId`, RBAC y visibilidad de leads/tareas creados.
2. **Ejecución asíncrona**: ¿aceptamos que el webhook responda `202 + runId` (y la UI de ejecución
   manual siga siendo síncrona)? ¿Preferimos cron de reanudación (patrón `crm-sequences`) o BullMQ
   con jobs retardados para `DELAY`?
3. **Compatibilidad de `{{campo}}`**: ¿mantenemos la resolución plana `vars → steps → trigger.body`
   (recomendado) o forzamos la migración a `{{trigger.body.campo}}` con `schemaVersion: 2`?
4. **`stopWhenFalse`**: ¿dejamos de usarlo como mecanismo de parada y lo convertimos en
   "detener si no se cumple esta rama" desactivado por defecto para nodos nuevos?
5. **Publicación**: ¿aceptamos renombrar `ACTIVE` → `PUBLISHED` con migración de datos o preferimos
   conservar `ACTIVE` y agregar `TESTING` + `WorkflowVersion`?
6. **WhatsApp**: ¿adoptamos el mismo camino que campañas (`sendCampaignMessage` +
   consentimiento/supresión + cuota) para todas las acciones de WhatsApp?
7. **Secretos**: ¿definimos `WORKFLOW_SECRET_KEY` para cifrar credenciales de nodos y enmascararlas
   en la API, o lo dejamos para una fase posterior?
8. **Orden del plan**: ¿aprobamos F0 → F7 tal cual o priorizamos otra secuencia (p. ej. F4 antes
   de F3)?

## Anexo C — Evidencias clave (ruta:línea)

- Motor: `src/lib/workflows.ts:178` (run), `:193` (contexto), `:113-119` (interpolación),
  `:138-162` (condiciones), `:229-282` (HTTP), `:291-297` (delay bloqueante), `:298-412` (acciones),
  `:436-458` (enrutamiento), `:461-474` (cierre).
- Webhook: `src/app/api/workflows/webhook/[token]/route.ts:13-22` (solo POST, sin auth adicional).
- Cron: `src/app/api/cron/workflows/route.ts:47-73`.
- Eventos: `src/lib/marketing/events.ts:66-99`.
- Modelos: `prisma/schema.prisma:4648-4727`.
- Servicios reutilizables: `src/lib/crm-lead-capture.ts:233`, `src/lib/marketing/adapters.ts:36/97`,
  `src/lib/marketing/consent.ts`, `src/lib/messaging-quota.ts:279`, `src/lib/work-orders.ts:132`,
  `src/lib/work-order-task-sync.ts:135`, `src/lib/crm.ts:260`, `src/lib/email.ts:71`,
  `src/lib/notification-queue.ts`, `src/lib/marketing/queue.ts`, `src/lib/public-form-security.ts:169`,
  `src/lib/plan-modules.ts:21`.
- UI: `src/components/workflows/workflow-node-catalog.ts` (catálogo en cliente),
  `src/components/workflows/workflow-node-config-fields.tsx:262-274` (acciones planas),
  `src/components/workflows/workflow-runs-client.tsx` (historial),
  `src/components/workflows/workflows-client.tsx` (código muerto),
  `src/components/workflows/workflows-canvas-client.tsx` y `workflow-editor-client.tsx` (duplicación).
- RBAC/navegación: `src/lib/rbac-v2-catalog.ts:71`, `src/lib/dashboard-permission-catalog.ts:139-144`,
  `src/components/dashboard/sidebar.tsx:542-545`.
