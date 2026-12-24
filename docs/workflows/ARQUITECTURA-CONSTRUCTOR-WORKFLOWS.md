# Arquitectura y plan — Motor de automatización (Workflows) de Joinclap

> **Estado:** decisiones D1–D8 y P1–P12 **aprobadas** (2026-12-24) con los ajustes de P1/P4/P11/P12/D1
> y Anexo A incorporados en este documento. **F0–F8 implementadas** (F6: 22/22 operaciones del
> Anexo A, WhatsApp por el camino de campañas con `requireConsent` configurable; F3: selector visual
> de variables con búsqueda y vista previa; F7: producción ejecuta la versión publicada vía
> `versioning.ts`; F8: lienzo unificado, badges por nodo, aristas Sí/No/Error, depuración paso a
> paso, ayuda contextual e historial con filtros/paginación). Queda pendiente la verificación
> manual en navegador con sesión autenticada.
> Documento vivo: reemplaza §6 y §8 de `AUDITORIA-CONSTRUCTOR-WORKFLOWS.md` (que queda como
> evidencia de la Fase 1). **No se modificó código de la aplicación.**
>
> Fecha: 2026-12-24 · Alcance: motor, contexto/variables, nodos, catálogo de operaciones por módulo,
> seguridad, persistencia, colas, API, UI, pruebas.

## 0. Decisiones aprobadas (ADR)

| ID | Decisión | Consecuencia de diseño |
|---|---|---|
| **D1** | Los workflows pertenecen a la **empresa**; cada workflow puede fijar una **sede** (`Workflow.sedeId`) y cada **ejecución** registra la sede efectiva. Se respetan permisos y aislamiento empresa/sede. | `Workflow.empresaId` es el dueño. **`Workflow.sedeId = null` ⇒ workflow de toda la empresa**: administrarlo o ejecutarlo exige alcance `EMPRESA` (super admin, rol `ADMIN` de sede o grant v2 `scopeType='EMPRESA'` con `scopeValue=empresaId`). **`Workflow.sedeId = X` ⇒ solo usuarios con acceso a la sede X o alcance `EMPRESA`**; una ejecución desde otra sede se **rechaza** (`WORKFLOW_SEDE_FORBIDDEN`) salvo esa autorización explícita. Ni `access.sedeId` ni un `trigger.sedeId`/`sedeId` del payload pueden sobrescribir la sede configurada: se ignoran y se registra `sedeSource` (`WORKFLOW` \| `USER` \| `SYSTEM` \| `NONE`). Cada operación declara `requiresSede` y consume la **sede efectiva del run**; si falta y la operación la exige ⇒ error de validación claro antes de escribir. Los workflows existentes sin sede se backfillean con la sede del creador (si es determinable) para no perder acceso. |
| **D2** | Ejecución asíncrona y esperas programadas con **BullMQ** (persistencia en BD + cron como recuperación). | Colas `workflows-run` y `workflows-resume` (`src/lib/workflows/queue.ts`), worker `scripts/workflows-worker.ts` (`worker:workflows`), y `GET /api/cron/workflows` + `.../resume` como red de seguridad para `WAITING` vencidos y `RUNNING` huérfanos. |
| **D3** | Se conserva la sintaxis `{{campo}}` y se añade contexto estructurado. **El payload externo nunca sobrescribe variables internas ni credenciales.** | Contexto `{ trigger, steps, vars, meta }`; la interpolación resuelve primero `vars`, luego `steps`, luego `trigger.body/query/headers`, y **las claves de `vars` y los secretos son inmutables desde el trigger**. |
| **D4** | CONDITION con ramas Sí/No, múltiples reglas AND/OR y opción explícita de detener el flujo, **desactivada por defecto** en nodos nuevos. | Grupos `{ logic, rules[] }` (compatibilidad con la forma plana de una regla); `stopWhenFalse` con valor efectivo persistido (`true` en nodos v1 existentes, `false` por defecto en nodos nuevos). |
| **D5** | Se conserva `ACTIVE`; se agregan `TESTING` y versionamiento sin romper workflows existentes. | `WorkflowStatus { DRAFT, TESTING, ACTIVE, PAUSED, ARCHIVED }`, `WorkflowVersion` (snapshot publicable), `WorkflowRun.workflowVersionId`. Webhook de producción ejecuta la versión publicada; el token de pruebas ejecuta el borrador. |
| **D6** | Todas las acciones de WhatsApp reutilizan **campañas, cuotas, consentimiento, supresión y plantillas aprobadas**. | Handlers de WhatsApp llaman a `sendCampaignMessage`/`marketing/adapters.ts`, `marketing/consent.ts`, `messaging-quota.ts` y `marketing/templates.ts`. Prohibido reimplementar cuota o envío. |
| **D7** | El **cifrado de credenciales y secretos** se implementa desde la **primera fase de seguridad**. | Fase **F0**: AES-256-GCM (`src/lib/workflows/secrets.ts`, patrón de `crm-channel-secrets.ts`), máscaras en `GET`, redacción en pasos/runs, backfill de datos existentes. |
| **D8** | El plan se reordena para **corregir primero los riesgos P0**. | Orden **F0 Seguridad → F1 Higiene/tests → F2 Motor por registro → F3 Contexto/validación → F4 Condiciones/esperas → F5 Webhooks/async → F6 Acciones → F7 Versiones/idempotencia → F8 UI avanzada**. |

### 0.1 Ajustes funcionales incorporados en el diseño

| Nodo | Configuración exigida | Estado en el diseño |
|---|---|---|
| **NOTA** | Nombre, texto, color, formato básico. **No participa en la ejecución ni consume pasos.** | `nodes/note.ts` como nodo decorativo: no crea `WorkflowRunStep`, no cuenta en `maxSteps`, no intercepta aristas (se atraviesa). |
| **CONDICIÓN** | Nombre, campo/variable, operador, valor, tipo de dato, condiciones múltiples, agrupación AND/OR, ramas Sí/No, "detener si no se cumple" apagado por defecto. Operadores: igualdad, desigualdad, comparaciones numéricas, contiene, no contiene, comienza con, termina con, existe, no existe, vacío, no vacío. | `conditions.ts` con `eq, neq, gt, gte, lt, lte, contains, not_contains, starts_with, ends_with, exists, not_exists, empty, not_empty`; tipado `string|number|boolean|date|json`; `is_empty/not_empty` separados de `exists/not_exists` (diferencia entre ausente y `""`). |
| **DELAY** | Nombre, valor, unidad segundos/minutos/horas/**días**, soporte futuro de "hasta fecha/hora", espera **persistente** sin bloquear la petición. | `resumeAt` persistido + job delayed BullMQ + cron de recuperación; `config.until` (ISO/fecha interpolada) reservado y validado desde F4. |
| **ACTION** | Selección en dos niveles (categoría → operación), formulario dinámico con campos configurables, validaciones, valores fijos o variables y **resultados disponibles** para nodos siguientes. | `modules/registry.ts`: categoría → operaciones → campos; catálogo servido por API; `outputSchema` por operación expuesto en `{{steps.<nodeId>.<campo>}}`. |

## 1. Objetivo y principios de diseño

Objetivo: convertir el constructor en un **motor de automatización empresarial extensible** que
orqueste CRM, ERP (inventario, compras, ventas/POS, facturación/contabilidad), comunicaciones,
operaciones (órdenes de trabajo, proyectos) y, a futuro, **agentes de IA**, sin tocar el motor
central al agregar capacidades.

1. **El motor es agnóstico de dominio.** `engine.ts` solo recorre el grafo, gestiona estado,
   errores, tiempos y persistencia; no contiene `if` de negocio ni conoce CRM, WhatsApp o ERP.
2. **Registro declarativo como única fuente de verdad.** Cada módulo declara sus operaciones
   (campos, validaciones, permisos, módulos requeridos, resultados, idempotencia) y su handler.
   De ese registro salen: catálogo de la UI, validación de guardado, permisos de ejecución,
   selector de variables y documentación. **Nada se duplica en `src/components`.**
3. **Los servicios del módulo son la única vía de escritura.** Un handler no llama `prisma.x.create`
   si existe servicio de dominio; si el módulo aún no lo tiene (inventario, compras, POS), el
   requisito de incorporación es **extraer primero el servicio** (`src/lib/<modulo>/…`).
4. **Seguridad y aislamiento por diseño.** `empresaId` siempre del workflow; sede resuelta y
   validada; usuarios destino validados contra `SedeMembership`; secretos cifrados; redacción en
   logs; gating de módulo/vigencia del plan; SSRF bloqueado; permisos RBAC v2 por operación.
5. **Compatibilidad hacia atrás.** Migraciones aditivas, `schemaVersion` con lectura v1,
   contratos de API estables (respuesta síncrona solo para `MANUAL`), plantillas existentes válidas.
6. **Registro de ejecuciones con propósito, sin duplicar PII.** Los pasos guardan entrada
   **redactada y acotada**, salida estructurada y metadatos; el contexto completo solo se persiste
   cuando el run es de depuración o espera (`contextJson` cifrado si contiene secretos).

## 2. Arquitectura objetivo

```
┌──────────────────────────── API / Entradas ────────────────────────────┐
│ CRUD /workflows · PATCH validado · POST /run (manual)                  │
│ POST/GET/PUT /webhook/[token]  ·  cron /api/cron/workflows(/resume)    │
│ eventos internos (marketing/events.ts)                                 │
│ GET /api/workflows/catalog (+ /catalog/options)  ← registro de módulos  │
└───────────────┬────────────────────────────────────────────────────────┘
                │ (resuelve workflow, versión, sede, idempotencia)
        ┌───────▼────────┐    encola    ┌──────────────────────────────┐
        │  dispatcher.ts │─────────────►│ BullMQ: workflows-run        │
        │ (guard, plan,  │              │         workflows-resume     │
        │  idempotencia) │◄─────────────│ (delayed jobs de DELAY)      │
        └───────┬────────┘   fallback   └───────────────┬──────────────┘
                │  inline (solo MANUAL si Redis no está)  │
                ▼                                         ▼
        ┌────────────────────────────────────────────────────────────┐
        │ engine.ts  (grafo, maxSteps, timeout, política de error,    │
        │             pasos, WAITING/resume, cancelación, debug)      │
        └───────┬────────────────────────────────────────────────────┘
                │ delega por tipo de nodo
        ┌───────▼────────┐
        │ nodes/registry │──► http_request · condition · delay · note · trigger · action
        └───────┬────────┘
                │ action → operationKey
        ┌───────▼──────────────────┐
        │ modules/registry (catálogo│  crm · email · whatsapp · notifications ·
        │ + handler + validadores)  │  tasks · variables · (futuro) inventory · purchases ·
        └───────┬──────────────────┘  sales · billing · projects · ai
                │
        ┌───────▼────────────────────────────────────────────────────┐
        │ servicios de dominio existentes / extraídos por módulo      │
        └────────────────────────────────────────────────────────────┘

Worker: scripts/workflows-worker.ts  (worker:workflows)  ← consume workflows-run y workflows-resume
Cron de recuperación: /api/cron/workflows → re-encola WAITING con resumeAt≤now y RUNNING huérfanos
```

### 2.1 Estructura de archivos propuesta

```
src/lib/workflows.ts                 # FACHADA: solo re-exporta (mantiene imports @/lib/workflows)
src/lib/workflows/
  index.ts                           # API pública del motor (execute, enqueue, validate, catalog)
  types.ts                           # NodeDef, Edge, Definition v2, Context, NodeResult, RunMeta
  context.ts                         # createContext, resolvePath, interpolate (compat v1), mergeSteps
  conditions.ts                      # operadores + tipado + grupos AND/OR
  engine.ts                          # bucle de ejecución, políticas de error, pasos, resume/cancel
  dispatcher.ts                      # resuelve versión/sede/permisos, idempotencia, crea run, encola
  queue.ts                           # colas BullMQ, jobIds idempotentes, conexión (patrón marketing/queue)
  runner.ts                          # entrypoint del worker: processRunJob / processResumeJob
  secrets.ts                         # AES-256-GCM (WORKFLOW_SECRET_KEY), máscaras, redacción
  ssrf.ts                            # validación de URL/destino (allowlist, IP privadas, DNS)
  validation.ts                      # zod de definición y de nodo; chequeos de publicación
  limits.ts                          # maxSteps, tamaños, timeouts por defecto
  nodes/
    registry.ts                      # registerNode / getNodeHandler
    http-request.ts  condition.ts  delay.ts  note.ts  trigger.ts  action.ts
  modules/
    registry.ts                      # registerWorkflowModule, listOperations, getOperation
    index.ts                         # BARREL: única línea a tocar al habilitar un módulo
    crm/{catalog.ts,handlers.ts,resolvers.ts,validators.ts,__tests__/…}
    email/…  whatsapp/…  notifications/…  tasks/…  variables/…
scripts/workflows-worker.ts          # Worker BullMQ (patrón scripts/marketing-worker.ts)
src/app/api/workflows/catalog/route.ts
src/app/api/workflows/catalog/options/route.ts
src/app/api/workflows/runs/[runId]/cancel/route.ts
src/app/api/workflows/[id]/publish/route.ts
src/app/api/workflows/[id]/versions/route.ts
src/app/api/workflows/webhook/[token]/route.ts          # GET/POST/PUT + firma + log + async
src/app/api/cron/workflows/route.ts                     # cron + resume + recuperación de huérfanos
```

> **Nota técnica de resolución de módulos:** `@/lib/workflows` resuelve al archivo
> `src/lib/workflows.ts` antes que a la carpeta `src/lib/workflows/index.ts`; por eso la fachada
> debe ser un archivo que re-exporte `./workflows/index` explícitamente (sin *self-import* ambiguo).
> El barrel `modules/index.ts` importa los módulos de forma **estática** (no descubrimiento dinámico
> por filesystem) para ser compatible con el bundler de Next.js y con los tipos.

## 3. Modelo de datos (v2, todo aditivo)

### 3.1 Enums

| Enum | Cambio | Nota |
|---|---|---|
| `WorkflowStatus` | `+ TESTING` → `DRAFT, TESTING, ACTIVE, PAUSED, ARCHIVED` | **Se conserva `ACTIVE`** (D5). "Publicado" = `ACTIVE`; `TESTING` habilita token de pruebas y ejecución con borrador. |
| `WorkflowRunStatus` | `+ WAITING, CANCELED` → `RUNNING, WAITING, SUCCEEDED, FAILED, CANCELED` | Requiere actualizar `STATUS_BADGE` y filtros de `workflow-runs-client.tsx`. |
| `WorkflowTriggerKind` | **Sin cambios** (`WEBHOOK, CRON, MANUAL, EVENT`) | El método HTTP vive en `triggerJson.method` y en `WorkflowRun.triggerMethod`; no se crean `WEBHOOK_GET/PUT`. |
| `WorkflowNodeKind` | **Sin cambios** (`TRIGGER, HTTP_REQUEST, CONDITION, DELAY, NOTE, ACTION`) | Las operaciones de negocio siguen siendo `ACTION` con `category` + `action`; la extensibilidad vive en el registro, no en el enum. |
| `WorkflowActorKind` | **Nuevo** (`USER, SYSTEM`) | P1: `USER` = usuario de sesión (`MANUAL`); `SYSTEM` = actor de sistema para `WEBHOOK`/`CRON`/`EVENT`, con capacidades explícitas y auditables. |

### 3.2 Cambios por modelo

**`Workflow`** (aditivo)
- `sedeId String?` + relación `Sede` + índice `[empresaId, sedeId, status]`. `null` = workflow de
  empresa (exige scope `EMPRESA`); con valor = workflow de esa sede.
- `webhookTestToken String? @unique` (token de pruebas; se genera al entrar en `TESTING`).
- `publishedVersionId String?` → `WorkflowVersion` (versión que ejecuta el webhook de producción).
- `publishedById String?` + `publishedAt DateTime?` (P1: separa **creador** (`createdById`),
  **publicador** (`publishedById`/`publishedAt`) y **actor de ejecución**
  (`WorkflowRun.actorKind/actorUserId`)). Pasar a `ACTIVE` exige que quien publica tenga las
  capacidades RBAC de las operaciones del grafo; si el creador pierde permisos después, los runs
  `SYSTEM` siguen funcionando con el actor de sistema (capacidades explícitas), pero si el creador
  se **suspende o sale de la empresa/sede**, los runs `SYSTEM` que necesiten un usuario responsable
  se rechazan con `ACTOR_INVALID` (no se atribuyen datos a usuarios inactivos).
- `definitionJson`: `{ schemaVersion: 2, nodes, edges, variables }` (v1 se lee tal cual).
- `triggerJson` extendido (compatible): `{ kind, method, cronExpression, timezone, eventName, auth:{ mode:'token'|'header'|'hmac', headerName?, secretEnc? }, capture:{ headers, query }, response:{ status, headers?, bodyTemplate? }, testMode? }`.

**`WorkflowVersion`** (nuevo)
`id, empresaId, workflowId, version Int, status WorkflowVersionStatus (DRAFT|PUBLISHED|ARCHIVED),
definitionJson, triggerJson, changelog?, createdById, createdAt, publishedAt?`;
`@@unique([workflowId, version])`, `@@index([empresaId, workflowId])`.

**`WorkflowRun`** (aditivo)
- `sedeId String?`, `sedeSource String?` (`WORKFLOW|USER|SYSTEM|NONE`), `actorUserId String?`,
  `actorKind WorkflowActorKind?` (`USER|SYSTEM`; backfill de filas existentes:
  `triggerKind = 'MANUAL'` → `USER`, resto → `SYSTEM`).
- P4 (propiedad de ejecución, sin re-encolado ciego): `leaseOwner String?`,
  `leaseExpiresAt DateTime?`, `heartbeatAt DateTime?`. Un worker **solo** procesa el run si adquiere
  el lease (`leaseOwner = jobId`, `leaseExpiresAt = now + LEASE_TTL`); el engine renueva el
  heartbeat entre nodos. Un `RUNNING` sin heartbeat y con `leaseExpiresAt` vencido se puede tomar de
  nuevo **solo** con `UPDATE ... WHERE leaseExpiresAt < now()` condicional (nunca dos workers a la
  vez); `attempt` cuenta las tomas y al superar `MAX_RUN_ATTEMPTS` se marca `FAILED` (`RUN_STALE`).
  Los reintentos son seguros porque las operaciones externas/de escritura son idempotentes
  (`idempotency` del catálogo + `jobId`/registros de uso).
- `workflowVersionId String?`, `triggerMethod String?`. **Nota F8:** el modo debug se persiste en
  `resumeStateJson.debug = true` con `status = WAITING` y `resumeAt = null` (no requiere columna
  nueva; así el cron de `WAITING` con `resumeAt <= now` no reanuda pausas de depuración).
- `resumeAt DateTime?`, `resumeNodeId String?`, `resumeStateJson Json?` (cursores de aristas),
  `contextJson Json?` (solo en `WAITING`/`debug`; redactado y acotado).
- `idempotencyKey String?` con `@@unique([empresaId, idempotencyKey])` (Postgres admite varios NULL).
- `attempt Int @default(0)`, `jobId String?`, `canceledAt DateTime?`, `canceledById String?`.
- Índices nuevos: `[empresaId, status, resumeAt]`.

**`WorkflowRunStep`** (aditivo + cambio de semántica)
- `category String?`, `operationKey String?`, `attempt Int @default(0)`.
- `status`: `RUNNING|SUCCEEDED|FAILED|SKIPPED|WAITING` (string, sin romper filas existentes).
- `inputJson` pasa a guardar **entrada redactada y truncada** (no el contexto completo);
  `outputJson` acotado por `limits.ts`. `@@unique([runId, nodeId, attempt])` opcional para reintentos.

**`WorkflowWebhookRequest`** (nuevo)
`id, empresaId, workflowId?, tokenHash String, method, headersRedactedJson, queryJson, bodyJson?,
bodySize Int, ip?, userAgent?, authMode String, authOk Boolean, httpStatus Int, runId?,
errorMessage?, receivedAt, durationMs`; índices `[empresaId, receivedAt]` y `[workflowId, receivedAt]`.
Se escribe **antes** de ejecutar (incluye rechazos por token/firma/rate limit).

### 3.3 Secretos: cifrado en el propio `definitionJson`

Se cifran **en el lugar** con prefijo `enc:v1:` (AES-256-GCM, `src/lib/workflows/secrets.ts`,
patrón de `src/lib/crm-channel-secrets.ts`), aplicando cifrado a: `HTTP_REQUEST.authToken`,
`HTTP_REQUEST.authPassword`, `HTTP_REQUEST.headers` con nombres sensibles (`authorization`,
`x-api-key`, `cookie`), `triggerJson.auth.secret` y cualquier campo declarado `secret: true` por una
operación del catálogo.
- `GET /api/workflows` y `/workflows/[id]` devuelven `••••••` + `secretSet: true`; un `PATCH` con el
  valor enmascarado **conserva** el cifrado almacenado (no lo pisa).
- El motor descifra en memoria al ejecutar; nunca escribe el valor plano en `WorkflowRunStep`.
- Rotación: re-cifrado con `WORKFLOW_SECRET_KEY` nueva (script), sin tocar los workflows.
- **Backfill F0**: script `scripts/migrate-workflow-secrets.ts` (tsx) que cifra credenciales
  existentes y redacta `workflow_run_steps.inputJson` / `workflow_runs.outputJson` históricos según
  la política de retención que se apruebe (§10, P2).

### 3.4 Migraciones previstas (nombre orientativo)

1. `20261224120000_workflow_f0_security` (**F0**, aplicada en esta fase): `Workflow.sedeId`,
   `Workflow.publishedById`, `Workflow.publishedAt`; enum `WorkflowActorKind`;
   `WorkflowRun.actorKind/actorUserId/sedeId/sedeSource/triggerMethod`; tabla
   `WorkflowWebhookRequest`. Incluye backfill aditivo de `Workflow.sedeId` con la sede por defecto
   del creador (cuando existe `SedeMembership` en la misma empresa) y de `WorkflowRun.actorKind`.
2. `20261228xxxxxx_workflow_security_and_versions` — `Workflow.webhookTestToken`,
   `publishedVersionId`; `WorkflowStatus.TESTING`; `WorkflowRun.workflowVersionId`,
   `WorkflowRunStatus.WAITING/CANCELED`; `WorkflowVersion`.
3. `20261229xxxxxx_workflow_async_runtime` — `WorkflowRun.resumeAt/resumeNodeId/resumeStateJson/
   contextJson/idempotencyKey/attempt/jobId/canceledAt/canceledById/debug/leaseOwner/leaseExpiresAt/
   heartbeatAt`; `WorkflowRunStep.category/operationKey/attempt`; índices.
4. `20261230xxxxxx_workflow_run_step_uniqueness` — `@@unique([runId, nodeId, attempt])` (si se aprueba).

Todas son aditivas (columnas nullable con default o tablas/enums nuevos); ninguna reescribe filas
salvo el backfill de secretos, que es idempotente y re-ejecutable.

## 4. Motor de ejecución

### 4.1 Dispatcher vs. engine

- **`dispatcher.ts`** (fuera del request siempre que sea posible): resuelve workflow + versión
  (`publishedVersionId` en producción, borrador en `MANUAL`/token de pruebas), resuelve y valida
  `sedeId`, verifica módulo/vigencia del plan, calcula `idempotencyKey`, crea `WorkflowRun`
  (`RUNNING`), encola en `workflows-run` (`jobId = runId`) y responde.
  - `MANUAL` (botón "Ejecutar"): si Redis está disponible se encola y la UI hace *polling* de
    `GET /api/workflows/runs/[runId]`; si no hay Redis, ejecuta en línea y devuelve el resultado
    (compatibilidad con el contrato actual de la UI).
  - `WEBHOOK`/`CRON`/`EVENT`: encola y responde `202 { success, runId }` (webhook: respuesta
    configurable en `triggerJson.response`).
- **`engine.ts`**: consume un run (`runId`), reconstruye el contexto (desde `contextJson` si es
  reanudación), recorre el grafo y persiste pasos. Nunca conoce operaciones de negocio.
- **`runner.ts`**: `processRunJob(job)` / `processResumeJob(job)`; el worker
  (`scripts/workflows-worker.ts`, `worker:workflows`, patrón `marketing-worker.ts` con
  `lockDuration`, `concurrency` por env `WORKFLOWS_WORKER_CONCURRENCY`) los invoca.

### 4.2 Contexto y variables

```
WorkflowContext = {
  trigger: { kind: 'WEBHOOK'|'CRON'|'MANUAL'|'EVENT'; method?, body, query, headers, ip?, event? }
  steps: Record<nodeId, unknown>   // salida estructurada por nodo
  vars:  Record<string, unknown>   // variables internas (inmutables desde el trigger)
  meta:  { empresaId, sedeId, runId, workflowId, debug }
}
```

- **Interpolación compatible**: `{{a.b.c}}` se resuelve en este orden: `vars` → `steps` →
  `trigger.body` → `trigger.query` → `trigger.headers`. Si nada coincide, se conserva el texto
  literal (comportamiento actual) y se registra una advertencia de validación en modo edición.
- **Inmutabilidad del lado externo (D3)**: `vars` se inicializa con `definition.variables` y **no**
  se mezcla con el payload. El payload **solo** existe en `trigger.*`. `set_variable` y acciones que
  escriben variables lo hacen en `vars` (nunca sobrescriben `meta` ni secretos).
- **Salidas de nodos**: todo nodo devuelve `output` y el engine lo expone en `steps[nodeId]`.
  Una operación declara `outputSchema` (zod) y sus `outputKeys`, que alimentan el selector visual
  (`{{steps.<nodeId>.<campo>}}`). Se mantiene el alias plano `{{<responseVariable>}}` para
  workflows v1 (`HTTP_REQUEST.responseVariable` y `set_variable`).

### 4.3 Errores, reintentos y límites

- Política por nodo (`config.onError`): `stop` (default actual), `continue`, `retry`
  (`retry: { attempts, backoffMs, maxBackoffMs }`) y `errorBranch` (arista etiquetada `error` o
  `config.errorNodeId`). El error del nodo se persiste en el paso (`FAILED` + `errorMessage`).
- **`limits.ts` es la única fuente de límites** (P11): `MAX_STEPS = 50`, `NODE_TIMEOUT_MS = 20 s`,
  `HTTP_TIMEOUT_MS = 15 s` (techo duro del `timeoutSeconds` de cada nodo HTTP), `DELAY_MAX_MS = 60 s`
  (contención F0; en F4 pasa a espera persistente), `RUN_REQUEST_TIMEOUT_MS = 25 s`, cuerpo de
  webhook ≤ 256 KB, `HTTP_MAX_CALLS_PER_RUN = 5`, entrada de paso ≤ 8 KB y salida ≤ 16 KB. El motor,
  la validación y este documento consumen los mismos valores; ninguno los redefine.
- Reintentos de nivel de job (BullMQ `attempts/backoff`) solo para fallos de infraestructura; los
  reintentos de negocio los decide la política del nodo (los envíos de mensajería ya son
  idempotentes por `jobId`/registro de uso).
- **P4 — propiedad de ejecución (lease + heartbeat)**: un `RUNNING` **no** se re-encola solo por
  antigüedad. El run es propiedad de un `leaseOwner` con `leaseExpiresAt` y `heartbeatAt`
  renovado entre nodos; otro worker solo puede tomarlo con un `UPDATE` condicional
  (`leaseExpiresAt < now()`) y `attempt < MAX_RUN_ATTEMPTS (3)`; al agotar intentos se marca
  `FAILED` con `errorMessage = 'RUN_STALE'`. La recuperación por cron usa el mismo lease.

### 4.4 Convergencia de ramas

Hoy `visited` descarta la segunda entrada a un nodo con dos padres sin avisar. Diseño:
- Semántica por defecto **"una ejecución por nodo"**: la primera rama que llega ejecuta; las
  demás se registran como `SKIPPED` con motivo `DUPLICATE_JOIN` y sus salidas quedan en `steps`.
  Documentado en la ayuda del nodo en la UI.
- Si en el futuro se requiere *fan-in* con espera de todas las ramas, se habilita con
  `config.join: 'all'` (fuera de alcance de F0–F8; anotado como extensión).

### 4.5 Esperas persistentes (DELAY)

- `DELAY` **no** usa `setTimeout`: calcula `resumeAt` (`seconds|minutes|hours|days`, o `until` con
  fecha/hora ISO interpolada), guarda `resumeNodeId`/`resumeStateJson` (aristas salientes) y
  `contextJson` redactado, marca el run `WAITING`, encola `workflows-resume` con
  `delay = resumeAt - now` (`jobId = runId:resumeAt`) y termina el job actual.
- `processResumeJob` verifica en BD que el run siga `WAITING` y `resumeAt <= now` (protección ante
  dobles ejecuciones), lo pasa a `RUNNING` y continúa desde `resumeNodeId`.
- **Recuperación** (`/api/cron/workflows?mode=resume`): re-encola `WAITING` con `resumeAt <= now`
  sin job o con job perdido (Redis reiniciado), y `RUNNING` **con lease vencido y `attempt < 3`**
  (P4; nunca por simple antigüedad). Idempotente por `jobId`.
- **Cancelación**: `POST /api/workflows/runs/[runId]/cancel` → `CANCELED`; el resume ignora runs
  que no estén `WAITING`. Cancelación en vuelo: bandera en BD consultada entre pasos.
- Zona horaria: `triggerJson.timezone` (default `America/Bogota`) para cron y para `until`.

### 4.6 NOTE y TRIGGER

- `NOTE`: nodo decorativo. El engine lo atraviesa sin crear `WorkflowRunStep`, sin contar en
  `maxSteps` y sin interceptar aristas (continúa por sus salidas). Guarda `color` y `format`
  (`bold|italic|markdown|plain`) en `config` para el lienzo.
- `TRIGGER`: nodo informativo del lienzo; la configuración efectiva sigue en `triggerJson`. No
  consume paso.

### 4.7 Idempotencia

- **Webhook**: `Idempotency-Key` / `x-event-id` (o `idempotencyKey` declarado en `triggerJson` →
  campo del payload) → `WorkflowRun.idempotencyKey`; si existe un run con la misma clave en la
  empresa para el mismo workflow, se devuelve el `runId` existente sin re-ejecutar.
- **Acciones**: cada operación declara
  `idempotency: { strategy: 'run-node' | 'business-key' | 'none', keys?: string[] }`.
  `'run-node'` deriva `wf:<runId>:<nodeId>` (válido para `CrmActivity.eventKey` y similares);
  `'business-key'` usa campos del input (p. ej. documento) para deduplicar escrituras de negocio;
  `'none'` solo para lecturas.
- **Cron**: `lastRunAt` se actualiza **al encolar** (no al terminar) para no disparar dos veces.

### 4.8 Depuración y ejecución paso a paso

- `POST /api/workflows/[id]/run` acepta `{ mode: 'debug', stopAfterNodeId?, stepByStep?,
  inputOverride? }`: `debug` guarda el contexto redactado por paso (`contextJson`) y permite
  detener tras un nodo (`stopAfterNodeId`) o tras cada nodo ejecutable (`stepByStep`); las claves de
  control no entran al payload del disparador. La pausa deja el run en `WAITING` con
  `resumeAt = null`, `resumeNodeId` y `resumeStateJson.debug = true`.
- `POST /api/workflows/runs/[runId]/resume` continúa la pausa: `{ stepByStep?: boolean,
  stopAfterNodeId? }`; en una pausa de debug, sin opciones avanza un solo paso. La UI
  (`workflow-editor-client.tsx`) muestra el run y los pasos con entrada/salida redactada, y permite
  continuar un paso, reanudar hasta el final o cancelar.
- `WorkflowRunStep` en modo debug incluye `inputJson` redactado + `outputJson`; fuera de debug solo
  `outputJson` acotado + metadatos (`durationMs`).

## 5. Contrato de extensión: registro de módulos y operaciones

Esta es la pieza que permite que **cada módulo de Joinclap registre sus propias operaciones,
campos, validaciones, permisos y resultados sin modificar el motor central** (§6 evalúa el
alcance real para inventario, compras, ventas, facturación, órdenes, proyectos e IA).

### 5.1 Interfaces (`src/lib/workflows/modules/registry.ts`)

```ts
export type WorkflowFieldType =
  | 'text' | 'textarea' | 'number' | 'boolean' | 'date' | 'datetime'
  | 'select' | 'multiselect' | 'json' | 'secret'
  | 'entityRef' | 'fileRef'          // genéricos, resueltos por el módulo

export type WorkflowFieldDefinition = {
  key: string
  label: string
  labelKey?: string                  // i18n opcional; fallback label
  type: WorkflowFieldType
  required?: boolean
  defaultValue?: unknown
  helpText?: string
  supportsVariables?: boolean       // default true salvo entityRef/fileRef/secret
  secret?: boolean                  // se cifra y se enmascara (D7)
  min?: number; max?: number
  options?: Array<{ value: string; label: string }>        // estáticas
  optionsSource?: string            // id de resolver dinámico del módulo
  visibleWhen?: { field: string; equals: unknown[] }       // formulario condicional
  validate?: (value: unknown, input: Record<string, unknown>) => string | null
}

export type WorkflowOperationDefinition = {
  key: string                        // 'crm.lead.create' (namespaced); alias de compatibilidad v1
  legacyKeys?: string[]              // p.ej. ['create_lead']
  category: string                   // 'crm' | 'email' | 'whatsapp' | 'notifications' | 'tasks' | 'variables' | …
  label: string
  description?: string
  fields: WorkflowFieldDefinition[]
  inputSchema: z.ZodTypeAny          // se construye o se declara; valida en guardar y ejecutar
  outputSchema: z.ZodTypeAny         // salida estructurada → selector de variables
  outputKeys: Array<{ key: string; label: string; type: string }>
  permissions: {
    capability: { domain: RbacV2Domain; subdomain: string; action: RbacV2CapabilityAction }
    scope: 'EMPRESA' | 'SEDE' | 'OWN' | 'ASSIGNED'
    requiresSede?: boolean           // si falta sede resuelta → error de validación
  }
  requiredModules: ModuleKey[]       // gating con isModuleEnabledForEmpresa + planValidUntil
  sideEffects: 'read' | 'write' | 'send' | 'external'
  idempotency: { strategy: 'run-node' | 'business-key' | 'none'; keys?: string[] }
  limits?: { perRun?: number; perEmpresaPerHour?: number; timeoutMs?: number }
  deprecated?: { since: string; replacement?: string }
  handler: (ctx: OperationRuntime, input: OperationInput) => Promise<OperationResult>
}

export type WorkflowModuleDefinition = {
  key: string                        // 'crm', 'inventory', 'ai'…
  label: string
  moduleKeys: ModuleKey[]            // módulos que habilitan el registro en el catálogo
  categoryLabel: string
  operations: WorkflowOperationDefinition[]
  optionResolvers?: Record<string, (args: {
    empresaId: string; sedeId: string | null; query?: string; userId?: string
  }) => Promise<Array<{ value: string; label: string }>>>
}
```

`OperationRuntime` entrega al handler: `{ empresaId, sedeId, runId, nodeId, actorUserId,
logger, secrets (descifrado puntual), idempotencyKey(strategy), services }`. El handler **recibe el
input ya interpolado y validado** y **solo llama servicios**; nunca escribe en la BD del motor.

Ejemplo de registro (CRM, resumido):

```ts
registerWorkflowModule({
  key: 'crm', label: 'CRM', moduleKeys: ['CRM'], categoryLabel: 'CRM',
  operations: [
    {
      key: 'crm.lead.create', legacyKeys: ['create_lead'], category: 'crm',
      label: 'Crear o actualizar lead',
      fields: [
        { key: 'nombre', label: 'Nombre', type: 'text', required: true },
        { key: 'documento', label: 'Documento', type: 'text' },
        { key: 'pipelineId', label: 'Pipeline', type: 'select', optionsSource: 'crm.pipelines' },
        { key: 'pipelineStageId', label: 'Etapa', type: 'select', optionsSource: 'crm.stages' },
        { key: 'ownerUserId', label: 'Responsable', type: 'entityRef', optionsSource: 'core.users' },
        { key: 'dedupeMode', label: 'Duplicados', type: 'select', defaultValue: 'upsert',
          options: [ /* always_create|upsert|match_email_phone|skip_if_exists */ ] },
        { key: 'fuente', label: 'Fuente', type: 'select', optionsSource: 'crm.leadSources' },
      ],
      inputSchema: crmLeadCreateSchema, outputSchema: crmLeadOutputSchema,
      outputKeys: [ { key: 'leadId', label: 'ID del lead', type: 'string' },
                    { key: 'created', label: 'Creado', type: 'boolean' } ],
      permissions: { capability: { domain: 'CAPTACION', subdomain: 'LEADS', action: 'CREATE' }, scope: 'SEDE' },
      requiredModules: ['CRM'], sideEffects: 'write',
      idempotency: { strategy: 'business-key', keys: ['documento', 'email', 'phone'] },
      handler: async (rt, input) => { /* upsertLeadFromInbound / findMatchingLead / ensureContactIdentity */ },
    },
    // crm.lead.update · crm.lead.search · crm.customer.create · crm.customer.update
    // crm.opportunity.create · crm.opportunity.change_stage · crm.advisor.assign · crm.activity.create
  ],
  optionResolvers: {
    'crm.leadSources': async ({ empresaId }) => /* catálogo real de fuentes de la empresa */,
    'crm.stages': async ({ empresaId, sedeId }) => /* pipelines/etapas de la empresa */,
  },
})
```

### 5.2 Registro y consumo del catálogo

- `modules/registry.ts` expone: `registerWorkflowModule`, `listModules`, `listOperations`,
  `getOperation(keyOrLegacy)`, `getModuleByCategory`, `listOptionResolvers`.
- `modules/index.ts` es el **único punto de cambio** al habilitar un nuevo módulo:
  `import './crm'; import './email'; … import './inventory'`. El engine, los nodos, la API y la UI
  no cambian.
- **Catálogo para la UI**: `GET /api/workflows/catalog` devuelve, ya filtrado por los módulos
  activos de la empresa (`getEnabledModulesForEmpresa`) y por las capacidades del usuario
  (`requireCapabilityAccess`), la estructura `categorías → operaciones → campos → outputKeys`.
  `workflow-node-config-fields.tsx` deja de tener listas hardcodeadas y `workflow-node-catalog.ts`
  (en `src/components`) se elimina o pasa a ser un *hook* de carga del catálogo.
- **Opciones dinámicas**: `GET /api/workflows/catalog/options?source=crm.stages&q=…` ejecuta el
  `optionResolver` del módulo con `empresaId`/`sedeId` del usuario autenticado; los resolvers viven
  en el módulo y reutilizan sus servicios de listado.
- **Validación** (`validation.ts`): `PATCH /api/workflows/[id]` y `POST /publish` recorren los nodos,
  resuelven la operación (por `key` o `legacyKeys`) y corren `inputSchema`; nodos/operaciones
  desconocidos **son error de guardado/ejecución**, no degradación silenciosa. Las plantillas se
  validan en CI.
- **Permisos en ejecución** (`dispatcher.ts` → `authorizeOperation`):
  1. `requiredModules` ⊆ módulos activos de la empresa (`getEnabledModulesForEmpresa`) y
     `empresa.planValidUntil` vigente (si está definido).
  2. **Actor (P1)**: hay tres sujetos distintos — **creador** (`Workflow.createdById`), **publicador**
     (`Workflow.publishedById`, debe tener las capacidades de las operaciones al pasar a `ACTIVE`) y
     **actor de ejecución** (`WorkflowRun.actorKind/actorUserId`). En `MANUAL` el actor es el usuario
     de sesión y se validan sus capacidades (`CAPTACION.WORKFLOWS.EXECUTE` + las de cada operación).
     En `WEBHOOK`/`CRON`/`EVENT` el actor es `SYSTEM` (`actorKind = SYSTEM`, `actorUserId = null`),
     con una lista **explícita y auditable** de capacidades permitidas
     (`WORKFLOW_SYSTEM_ACTOR_CAPABILITIES` en `src/lib/workflows/authz.ts`), sin heredar los permisos
     del creador. El creador solo actúa como **responsable de datos** de las entidades creadas
     (`createdById`/`assignedToUserId`); si está suspendido o fuera de la empresa/sede, la ejecución
     falla con `ACTOR_INVALID` en lugar de atribuir datos a un usuario inactivo.
  3. `scope`: si la operación es `EMPRESA` y el actor solo tiene sede, se rechaza; si es `SEDE`, se
     compara contra `run.sedeId`.
  4. `requiresSede` y `sedeId` en `null` → error de validación explícito antes de escribir.
- **Resultados**: `outputSchema` se valida en el engine; el resultado se guarda en
  `steps[nodeId]` (y se acota por `limits.ts`). El selector visual de variables combina
  `trigger.*`, `vars.*` y `steps.<nodeId>.<outputKey>` de los nodos anteriores *alcanzables* en el
  grafo (no de todos).
- **Compatibilidad del catálogo**: las claves v1 (`create_lead`, `send_email`, …) siguen siendo
  válidas vía `legacyKeys`; se guardan nuevas como `crm.lead.create`, etc., y el motor acepta ambas.
  Una operación retirada queda `deprecated` (aviso en UI) y solo se elimina cuando no hay workflows
  activos que la usen (chequeo en migración/CI).
- **Pruebas**: cada módulo incluye `__tests__/` con (a) validación de campos y schema, (b) handler
  con servicios mockeados (vitest), (c) contrato de salida (`outputSchema`), (d) permisos/módulos
  (caso denegado) y (e) idempotencia. Se añade `test:workflows` a `package.json` con vitest.

### 5.3 Checklist para incorporar un módulo nuevo (sin tocar el motor)

1. Crear `src/lib/workflows/modules/<modulo>/` con `catalog.ts` (operaciones + campos),
   `handlers.ts`, `resolvers.ts`, `validators.ts`, `__tests__/`.
2. Reutilizar (o extraer primero) los servicios de dominio en `src/lib/<modulo>/`.
3. Registrar en `modules/index.ts` (una línea).
4. Declarar `permissions` (dominio/subdominio/acción RBAC v2 existentes) y `requiredModules`.
5. Listo: catálogo, formulario, validación, permisos, selector de variables y tests se derivan del
   registro. **No se modifica** `engine.ts`, `nodes/*`, `context.ts`, `conditions.ts`, `dispatcher.ts`
   ni la UI de configuración.

## 6. Evaluación de extensibilidad para otros módulos de Joinclap

Pregunta a responder: *¿la estructura propuesta permite agregar operaciones de inventario, compras,
ventas, facturación, órdenes de trabajo, proyectos y agentes de IA sin modificar el motor central?*
**Sí**, siempre que cada módulo registre sus operaciones mediante el contrato de §5 y se cumplan
dos condiciones: (a) el módulo debe tener servicios de dominio en `src/lib` (varios aún no los
tienen y hay que extraerlos como parte de su incorporación, no del motor) y (b) la capacidad RBAC v2
necesaria debe existir o declararse en el catálogo (`rbac-v2-catalog.ts`).

### 6.1 Mapa por módulo (piezas reales del repo)

| Módulo | `ModuleKey` | Capacidad RBAC v2 (dominio/subdominio) | Servicios/soporte existente | Operaciones ejemplo | Brecha principal |
|---|---|---|---|---|---|
| **Inventario** | `INVENTARIO`, `MATERIALES` | `RECURSOS.INVENTORY` (`READ, UPDATE, EXPORT`), `RECURSOS.TRANSFERS`, `RECURSOS.PRODUCTS` | Modelos `Remision`, `Compra` relacionadas; **sin servicio de movimientos en `src/lib`** | `inventory.stock.get`, `inventory.movement.create`, `inventory.transfer.create` | Extraer `src/lib/inventory.ts`; `INVENTORY` no declara acción `CREATE` (usar `UPDATE` o ampliar catálogo RBAC — P7) |
| **Compras** | `COMPRAS`, `PROVEEDORES` | `RECURSOS.PURCHASES` (`READ, CREATE, UPDATE, DELETE, APPROVE, EXPORT`), `RECURSOS.SUPPLIERS` | Modelos `Compra`, `CompraPago`, `CompraItem` (`schema.prisma:6289-6392`); plantillas PDF; **sin servicio** | `purchases.order.create`, `purchases.receipt.register`, `purchases.approve` | Extraer `src/lib/purchases.ts` (alta + ítems + pagos en transacción) |
| **Ventas / POS** | `POS`, `COTIZACIONES`, `REMISIONES`, `CLIENTES` | `VENTAS.POS` (`READ, CREATE, UPDATE, EXECUTE`), `VENTAS.QUOTES`, `VENTAS.DELIVERY_NOTES`, `VENTAS.CUSTOMERS` | `pos-finalization.ts`, `pos-numbering.ts`, `pos-payments.ts`, `pos-invoice-*.ts`, `remision-template.ts`, `cotizacion-template.ts` | `sales.quote.create`, `sales.delivery_note.create`, `sales.pos.sale.get` | Cotizaciones/remisiones no tienen servicio de creación extraído; los borradores PDF no sirven como servicio |
| **Facturación / Contabilidad** | `CONTABILIDAD` | `FINANZAS.ACCOUNTING` (`READ, CREATE, UPDATE, APPROVE, CLOSE, EXPORT`), `FINANZAS.INVOICING` | `src/lib/accounting/{engine,auto-post,base-plan}.ts` | `accounting.entry.create`, `accounting.auto_post.run`, `billing.invoice.issue` | `INVOICING` sin servicio de emisión fuera de POS; requiere habilitar por empresa |
| **Órdenes de trabajo** | `ORDENES` | `OPERACIONES.WORK_ORDERS` (`READ, CREATE, UPDATE, ASSIGN, EXECUTE, CLOSE`) | `work-orders.ts` (`createManualWorkOrder`, `ensureWorkOrderFromQuote`), `work-order-task-sync.ts` | `work_orders.create`, `work_orders.assign`, `work_orders.change_status`, `work_orders.task.add` | `requiresSede: true` (+ `clienteId`); ya cubierto por el contrato |
| **Proyectos / espacios** | `ORDENES` | `OPERACIONES.PROJECTS`, `OPERACIONES.TASK_WORKSPACES` | `crm-task-workspaces.ts`, `workspace-code.ts`, `company-task-settings.ts`, `task-workspace-api-access.ts` | `projects.workspace.create`, `projects.task.create`, `projects.task.update_status` | No existe modelo `Proyecto`: "proyecto" hoy = `TaskWorkspace`; aclarar alcance (P8) |
| **Notificaciones / soporte** | `NOTIFICACIONES`, `ORDENES` | `CORE.NOTIFICATIONS` (**propuesta, P12**), `OPERACIONES.HELP_TICKETS`, `OPERACIONES.INTERNAL_CHAT` | `notification-queue.ts`, `notification-delivery.ts`, `help-tickets.ts` | `notifications.user.send`, `notifications.owner.send`, `helpdesk.ticket.create` | F6 cubre las dos primeras (Anexo A.4); `helpdesk.ticket.create` queda para fase posterior; falta capacidad `CORE.NOTIFICATIONS` (P12) |
| **Agentes de IA** | (no hay `ModuleKey` propio; cubierto por `IA.*`) | `IA.COMMERCIAL_AI`, `IA.OPERATIONAL_AI`, `IA.CREATIVE_AI` (`READ, EXECUTE, AUDIT`) | `joinclap-ai-server.ts` (`getJoinclapAiStatus`, `chatWithJoinclapAgent`), `joinclap-ai-credits.ts` (`getAiCreditLimit`, `resolveAiUsage`, `recordAiUsage`), `crm-conversation-ai.ts`, `crm-response-email.ts`, `gantt-plan-ai.ts` | `ai.agent.chat`, `ai.email.draft`, `ai.plan.generate` | Requiere operaciones de larga duración (ya resueltas al ejecutar en worker), control de créditos por empresa, prompts versionados y aprobación de costo (P9) |

### 6.2 Qué del contrato ya cubre estos módulos (sin tocar el motor)

| Necesidad de un módulo ERP/IA | Pieza genérica del contrato |
|---|---|
| Selección de entidades propias (pipeline, etapa, bodega, proveedor, producto, cliente, usuario) | `type: 'entityRef'` + `optionsSource` + `optionResolvers` del módulo; el formulario no cambia |
| Validaciones propias (stock suficiente, documento único, transición de estado válida) | `inputSchema` (zod) + `validate()` por campo + validación en `handler` |
| Permisos distintos por operación (crear orden vs. aprobar compra) | `permissions.capability` (RBAC v2) + `scope` + `requiresSede` + `requiredModules` |
| Resultados para nodos siguientes (ordenId, saldo, número de factura) | `outputSchema` + `outputKeys` → `{{steps.nodeId.ordenId}}` |
| Evitar duplicados (una compra por documento, una factura por venta) | `idempotency: 'business-key'` con campos; `'run-node'` para efectos por nodo |
| Operaciones lentas o con costo (IA, generación de PDF, contabilidad) | ejecución en worker + `limits.timeoutMs` + `limits.perEmpresaPerHour` + créditos del módulo |
| Archivos (PDF de orden, comprobante) | `type: 'fileRef'` + `fileId`/URL firmada; se guarda solo la referencia, no el binario |
| Campos cifrados del módulo (p. ej. token de una API contable) | `secret: true` → cifrado `enc:v1:` y máscara en `GET` |
| Formulario condicional (ítems solo si tipo = "traslado") | `visibleWhen` en el campo |

### 6.3 Huecos a cubrir en el contrato durante F2/F6 (para que no haya que tocar el motor después)

1. **Resolución de "empresa/sede" para resolvers**: `optionResolvers` reciben `empresaId`/`sedeId`
   del contexto, pero necesitan también `userId` y modo (`edit` vs `run`) para filtrar por permisos
   (p. ej. usuarios asignables). Ya incluido en la firma; implementarlo desde F3.
2. **Acciones con costo/cuota por empresa**: `limits.perEmpresaPerHour` y `sideEffects: 'send'`
   deben consultar cuotas existentes (`messaging-quota.ts`, créditos IA) antes de ejecutar; el
   contrato debe permitir un `precheck` opcional en la operación (no en el engine).
3. **Respuestas de larga duración**: para IA/PDF conviene `sideEffects: 'external'` con polling
   opcional (`outputSchema` con `{ jobId }` y un nodo futuro "esperar operación"); se deja
   preparado con `DELAY until` y no se implementa en F0–F8.
4. **Catálogo RBAC faltante**: `RECURSOS.INVENTORY` no tiene `CREATE` (los movimientos son escritura
   nueva). Definir si se usa `UPDATE` o se agrega `CREATE` al catálogo RBAC (P7).
5. **Servicios de dominio inexistentes** en inventario, compras, cotizaciones y facturación: cada
   módulo debe extraer su servicio antes de registrar operaciones; eso **no** afecta al motor.

**Veredicto:** el diseño cumple el requisito de extensibilidad. El motor central no cambiará al
incorporar inventario, compras, ventas, facturación, órdenes, proyectos o IA; el trabajo por módulo
es de dominio (servicios + registro + pruebas) y de catálogo RBAC cuando falte la capacidad.

## 7. Seguridad (base de F0)

| Hallazgo P0 (auditoría §4) | Control que se implementa | Dónde |
|---|---|---|
| Ejecución síncrona en el request (DELAY hasta 1 h) | **Contención en F0**: `maxSteps` 50, `DELAY` ≤ 60 s y timeout duro por ejecución en request (25 s) con error explícito; la solución completa (worker + espera persistente + `202`) llega en F4/F5. | `limits.ts`, `validation.ts`, `engine.ts` |
| Secretos en claro y expuestos en `GET` | Cifrado `enc:v1:` (AES-256-GCM) + máscara `••••••`/`secretSet` en todas las respuestas + PATCH que preserva el valor enmascarado + backfill de datos existentes. Clave `WORKFLOW_SECRET_KEY` (con cadena de respaldo documentada, P3). | `secrets.ts`, `api/workflows/*`, `scripts/migrate-workflow-secrets.ts` |
| Contexto completo en cada `WorkflowRunStep.inputJson` | `inputJson` = resumen redactado y truncado; `outputJson` acotado; contexto completo solo en `debug`/`WAITING` y redactado; lista de claves sensibles (`authorization, cookie, x-api-key, password, token, secret`) | `secrets.ts` (`redact`), `engine.ts` |
| Payload sobrescribe variables (SSRF/exfiltración) | `vars` y `trigger` separados; el payload nunca escribe `vars`; interpolación con orden fijo (`vars → steps → trigger.body → trigger.query → trigger.headers`) | `context.ts` |
| `userId`/`assignedToUserId` sin validar (cruce de tenants) | Helper `assertUserInEmpresaSede(userId, empresaId, sedeId)` usado por notificaciones, tareas, oportunidades y cualquier `entityRef` de usuario | `src/lib/workflows/authz.ts` |
| Webhook público sin protección | Rate limit Redis por token y por empresa (patrón `public-form-security.ts`), límite de tamaño (p. ej. 256 KB), validación JSON estricta (`400` si inválido), `GET/POST/PUT`, registro en `WorkflowWebhookRequest` antes de ejecutar, `status = ACTIVE` (producción) o `TESTING` con token de pruebas; firma HMAC opcional | `webhook/[token]/route.ts`, `ssrf.ts` |
| Sin gating de módulo ni vigencia del plan | `assertEmpresaPuedeEjecutar(empresaId)` → `isModuleEnabledForEmpresa` por módulo de cada operación + `planValidUntil` vigente; se aplica en `dispatcher.ts` antes de crear el run y por operación | `dispatcher.ts`, `plan-modules.ts` |
| SSRF en `HTTP_REQUEST` | Bloqueo de IP privadas/loopback/link-local/metadata (`169.254.169.254`), resolución DNS previa, solo `http/https`, allowlist opcional por empresa (`triggerJson`/config de empresa) y redirecciones deshabilitadas | `ssrf.ts`, `nodes/http-request.ts` |
| RBAC `scope: 'SEDE'` sobre recurso de empresa | Regla D1: workflow con `sedeId = null` exige alcance `EMPRESA` (super admin, `ADMIN` de sede o grant v2 `EMPRESA`); con `sedeId` exige acceso a esa sede o alcance `EMPRESA`; una ejecución desde otra sede se rechaza (`WORKFLOW_SEDE_FORBIDDEN`). `access.sedeId`/`trigger.sedeId` no sobrescriben la sede configurada. Se evalúa en todas las rutas `/api/workflows*` y en la ejecución | `api/workflows/*`, `workflows/authz.ts` |
| Sin actor de ejecución definido (P1) | Tres sujetos separados: creador (`createdById`), publicador (`publishedById` al pasar a `ACTIVE`, validando sus capacidades) y actor del run (`WorkflowRun.actorKind/actorUserId`). `MANUAL` → `USER` (capacidades del ejecutor); `WEBHOOK`/`CRON`/`EVENT` → `SYSTEM` con `WORKFLOW_SYSTEM_ACTOR_CAPABILITIES` explícitas. Creador suspendido/fuera de empresa-sede ⇒ `ACTOR_INVALID` | `workflows/authz.ts`, `engine.ts`, `api/workflows/*` |
| Secretos en logs de ejecución | Logger del motor con `redact()`; nunca se registran headers de auth, tokens ni cuerpos de credenciales | `secrets.ts`, `engine.ts` |
| Límites contradictorios (P11) | `limits.ts` como única fuente: `MAX_STEPS 50`, nodo 20 s, HTTP 15 s, `DELAY ≤ 60 s`, request 25 s, webhook 256 KB, 5 llamadas HTTP/run, 8 KB/16 KB | `workflows/limits.ts` |
| Permisos de comunicaciones mezclados (P12) | Envíos **transaccionales** (1:1, disparados por un workflow) exigen `CAPTACION.CHANNELS.EXECUTE` + cuota; envíos **masivos/de campaña** exigen `CAPTACION.CAMPAIGNS.EXECUTE` y pasan por consentimiento, supresión y plantilla aprobada. La capacidad corresponde al tipo real de operación | `modules/email`, `modules/whatsapp`, `rbac-v2-catalog.ts` |

Criterio de salida de F0: ningún `GET` devuelve secretos; ningún paso guarda el contexto completo;
un payload no puede alterar una variable interna; un `userId` de otra empresa/sede es rechazado;
webhook con autenticación por token, rate limit, tamaño y JSON validados (y registrado en
`WorkflowWebhookRequest`); empresa sin módulo o con plan vencido no ejecuta (webhook, cron, manual y
eventos); `HTTP_REQUEST` no puede alcanzar direcciones internas (loopback, privadas, link-local,
metadata, IPv4/IPv6) ni seguir redirecciones; un workflow de otra sede rechaza la ejecución y un
workflow de empresa exige alcance `EMPRESA`; todas las rutas de ejecución registran `actorKind`.

## 8. Plan de implementación (F0–F8)

Reglas para todas las fases: migraciones **aditivas**; sin romper contratos de API existentes;
pruebas con **vitest** (`npm test`, nuevo `npm run test:workflows`); cada fase cierra con
`tsc --noEmit` + `next build` (o lint equivalente del repo) + pruebas del módulo; las plantillas
(`src/lib/workflow-templates.ts`) se validan en CI.

### F0 — Seguridad y corrección de vulnerabilidades P0 (aprobada, en ejecución)
- **Entregables:** `src/lib/workflows/secrets.ts` (AES-256-GCM `enc:v1:`, `WORKFLOW_SECRET_KEY` +
  `_PREVIOUS`, `redact`, `mask`, cifrado/descifrado/preservación de secretos en definición y trigger);
  `src/lib/workflows/authz.ts` (`assertUserInEmpresaSede`, `assertEmpresaPuedeEjecutar`, actor
  `USER`/`SYSTEM`, alcance D1 de sede/empresa, capacidades por operación al publicar/ejecutar);
  `src/lib/workflows/ssrf.ts` (esquema, credenciales en URL, IP literales, DNS, loopback/privadas/
  link-local/metadata IPv4+IPv6, redirecciones deshabilitadas); `src/lib/workflows/limits.ts`
  (fuente única P11); `src/lib/workflows/definition.ts` (parsers v1 sin cambios, compartidos);
  `src/lib/workflows/context.ts` (separación `vars`/`steps`/`trigger`, alias v1,
  inmutabilidad de `vars`, sanitización/truncado para pasos); `src/lib/workflows/capabilities.ts`
  (mapa operación → capacidad para las 7 operaciones v1 + `WORKFLOW_SYSTEM_ACTOR_CAPABILITIES`);
  `src/lib/workflows/webhook.ts` (lectura con límite, JSON estricto, hash del token, redacción de
  cabeceras/query, `WorkflowWebhookRequest`, rate limit); `src/lib/workflows/http.ts` (traducción de
  errores de autorización/secretos a HTTP); `src/lib/workflows/engine.ts` (motor: límites, actor,
  secretos, SSRF, pasos redactados, validación de usuarios/sede) y `src/lib/workflows.ts` como
  fachada; adaptación del motor `src/lib/workflows.ts` (límites, actor, secretos,
  SSRF, pasos redactados, validación de usuarios/sede); rutas: `GET/POST /api/workflows`,
  `GET/PATCH/DELETE /api/workflows/[id]` (máscara + preservación + validación de publicación),
  `POST /api/workflows/[id]/run` (actor `USER`, capacidades, alcance, gating),
  `[id]/runs` y `runs/[runId]` (respuestas saneadas), `webhook/[token]` (POST/PUT/GET, ratelimit,
  tamaño, JSON estricto, log, gating, actor `SYSTEM`), `cron/workflows` (gating + actor `SYSTEM`),
  `marketing/events.ts` (gating + actor `SYSTEM`); `rbac-v2-catalog.ts` (P12 aditivo:
  `CORE.NOTIFICATIONS`, `CAPTACION.CHANNELS.EXECUTE`, mapeo `NOTIFICACIONES`);
  `scripts/migrate-workflow-secrets.ts` (backfill idempotente + `--rotate` + redacción histórica).
- **Migración:** `20261224120000_workflow_f0_security` (§3.4).
- **Pruebas (`npm run test:workflows`):** secretos (cifra/descifra/máscara/rotación/backfill
  idempotente), redacción y truncado de pasos, payload que intenta pisar `vars` (no lo logra),
  interpolación v1 compatible, usuario de otra empresa/sede rechazado, alcance D1 (sede ajena y
  workflow de empresa), webhook con JSON inválido/oversize/rate-limited/token inválido, empresa sin
  módulo o plan vencido bloqueada en las 4 rutas, SSRF (loopback, privadas, link-local, metadata,
  IPv6, DNS interno, redirección), límites.
- **DoD:** criterios de salida de §7 cumplidos; ningún test existente roto; auditoría de que
  `grep` sobre `definitionJson` en respuestas no encuentra `authToken` plano; `tsc --noEmit` limpio.

### F1 — Higiene, correcciones actuales y pruebas iniciales ✅ (implementada)
- **Entregables:** corregir la plantilla `lookup-api` (condición inválida) y validar las 5
  plantillas; resolver `src/components/workflows/workflows-client.tsx` (eliminar o convertir en
  enlace al historial); enlazar `/dashboard/crm/workflows/[id]` desde el panel/lienzo;
  `parseWorkflowDefinitionJson`/`parseWorkflowTriggerJson` sin degradación silenciosa (error
  tipado + `schemaVersion`); `interpolateWorkflowVariables` extraída a `context.ts` con pruebas;
  `buildWorkflowWebhookUrl` usado en servidor; `NOTE`/`TRIGGER` sin `WorkflowRunStep`; corregir
  `create_opportunity` (interpolar `stage`); `cron/workflows` filtrando `CRON` en la consulta
  (no en memoria); `sedeId` en entidades creadas cuando la sede esté resuelta.
- **Pruebas:** primeras pruebas unitarias del módulo (interpolación, evaluación de condiciones,
  recorrido de grafo, parseo v1) + snapshot de plantillas.
- **DoD:** el módulo tiene suite base; el historial de ejecuciones es accesible desde la UI; la
  plantilla rota ya no existe.

### F2 — Motor extensible basado en registro de nodos y operaciones ✅ (implementada)
- **Entregables:** extracción a `src/lib/workflows/` con `engine.ts`, `types.ts`,
  `nodes/registry.ts`, handlers por nodo (`nodes/*.ts`) y **`modules/registry.ts` + barrel**;
  `src/lib/workflows.ts` queda como fachada; las 7 operaciones actuales se migran al registro con
  `legacyKeys` (`create_lead`, `send_email`, …) sin cambiar su comportamiento; `maxSteps` y
  política de error (`stop|continue`) en el engine; `SKIPPED` por convergencia (motivo
  `DUPLICATE_JOIN`); `validation.ts` resolviendo operación por key/legacy; `GET /api/workflows/catalog`
  básico (sin filtrado de permisos aún).
- **Pruebas:** motor con handlers falsos (sin BD); registro (colisiones de key, legacyKeys);
  compatibilidad de las 7 operaciones v1; grafo con ramas y convergencia.
- **DoD:** `engine.ts` no contiene nombres de operaciones de negocio; agregar una operación de
  prueba en un módulo no requiere tocar `engine.ts`; todos los workflows v1 se ejecutan igual.

### F3 — Contexto estructurado, variables, selector y validación ✅ (implementada; selector en `workflow-variable-picker.tsx`)
- **Entregables:** `context.ts` definitivo (`createContext`, `resolvePath`, `interpolate` con orden
  `vars → steps → trigger.*`, alias plano v1, `mergeSteps`); exposición de `steps.<nodeId>.*` y de
  `outputSchema`/`outputKeys` de cada operación; `validation.ts` con zod de definición completa y
  por nodo (guardar y publicar); `PATCH /api/workflows/[id]` validado (400 con detalle por nodo);
  `GET /api/workflows/catalog` filtrado por módulos activos + capacidades del usuario;
  `GET /api/workflows/catalog/options` (resolvers); selector visual de variables en
  `workflow-node-config-fields.tsx` (trigger/vars/steps alcanzables); `workflow-node-catalog.ts`
  eliminado o convertido en hook de catálogo; errores inline en el modal y nodo en rojo.
  **Nota:** el selector vive en `workflow-variable-picker.tsx` (búsqueda + vista previa con el
  contexto del último run) y se inserta en el último campo enfocado de HTTP/CONDICIÓN/ACCIÓN;
  `workflow-node-catalog.ts` se conserva como respaldo cuando `/catalog` no devuelve operaciones.
- **Pruebas:** resolución de rutas y alias v1; interpolación con `{{steps.x.y}}`; validación
  (definición válida/invalida por nodo, operación desconocida = error); catálogo filtrado.
- **DoD:** no queda ninguna lista de operaciones/campos escrita a mano en `src/components/workflows`;
  guardar un workflow con nodo inválido falla con mensaje claro.

### F4 — Condiciones avanzadas y esperas persistentes ✅ (implementada)
- **Entregables:** `conditions.ts` con los 14 operadores (incluye `starts_with`, `ends_with`,
  `exists`, `not_exists`, distinción `empty`/`exists`), tipado `string|number|boolean|date|json`,
  grupos `{ logic: 'AND'|'OR', rules[] }` con compatibilidad de la forma plana v1; ramas Sí/No por
  etiqueta de arista; `stopWhenFalse` con valor efectivo persistido (`true` en nodos v1,
  `false` en nodos nuevos); `DELAY` persistente (`resumeAt`, `resumeNodeId`, `resumeStateJson`,
  `contextJson`, unidad `days`, `until` con zona horaria); `WorkflowRunStatus.WAITING/CANCELED`;
  `queue.ts` BullMQ (`workflows-run`, `workflows-resume`), `runner.ts`,
  `scripts/workflows-worker.ts` + `worker:workflows`; `cron/workflows` con `mode=resume` y
  recuperación de huérfanos; `POST /api/workflows/runs/[runId]/cancel`; `maxSteps`/timeout por nodo.
- **Migración:** `workflow_async_runtime`.
- **Pruebas:** tabla de operadores (incluye nulos, fechas, booleanos, números como texto);
  AND/OR con 1..N reglas; `stopWhenFalse` on/off con y sin rama No; DELAY calcula `resumeAt` y
  reanuda (con reloj falso); resume no duplica si el run no está `WAITING`; cancelación; timeout de
  nodo; `maxSteps` corta bucles.
- **DoD:** un DELAY de días no bloquea ninguna petición HTTP; el run queda `WAITING` y se reanuda
  por job o por cron; condición con múltiples reglas y ramas funciona sin romper workflows v1.

### F5 — Webhooks completos y ejecución asíncrona ✅ (implementada)
- **Entregables:** `webhook/[token]` con `GET/POST/PUT`, captura de headers/query/IP/método,
  `triggerJson.auth` (`token|header|hmac` con `timingSafeEqual`), `triggerJson.response`
  (`status`, `headers`, `bodyTemplate`), token de pruebas (`TESTING` + `webhookTestToken`),
  `WorkflowWebhookRequest` completo (redacción de `authorization/cookie/x-api-key`), respuesta
  `202 { success, runId }` por defecto, idempotencia (`Idempotency-Key`/`x-event-id`) y rate limit
  por token/empresa; `dispatcher.ts` encolando `webhook/cron/event` y ejecutando en línea solo
  `MANUAL` cuando no hay Redis; `marketing/events.ts` encolando sin esperar el run;
  `cron/workflows` actualizando `lastRunAt` al encolar; `POST /api/workflows/[id]/run` con
  `mode:'debug'` y *polling* en la UI.
- **Pruebas:** HMAC válido/inválido, token de pruebas vs producción, `202` + `runId`, idempotencia
  (mismo `x-event-id` no crea segundo run), rate limit, log de rechazos, evento de campaña encola
  sin bloquear, cron no dispara dos veces.
- **DoD:** ningún webhook/cron/evento ejecuta el grafo dentro de la petición; `GET /run`
  (manual) sigue devolviendo resultado o `runId` con polling según disponibilidad de Redis.
- **Implementación:** `auth.mode='header'` valida un secreto en cabecera (por defecto
  `x-api-key`) con `verifyWorkflowHeaderSecret` (hash + `timingSafeEqual`); `triggerJson.capture`
  (`{ headers, query }`) decide si `trigger.headers`/`trigger.query` entran al contexto de ejecución
  (el log de solicitudes siempre guarda headers/query redactados); el registro usa el `authMode`
  real (`token|header|hmac`). El cuerpo de `triggerJson` usado para auth/captura/respuesta es el de
  la versión publicada cuando el token es de producción.

### F6 — Acciones por categorías (catálogo extensible) ✅ (implementada: 22/22 operaciones del Anexo A)
> CRM vida de lead/cliente/actividad, tareas, variables, correo (incl. `email.send_template` sobre
> `renderEmail`), notificaciones internas (incl. `notifications.owner.send`: creador + administradores
> validados) y WhatsApp completo (`whatsapp.text.send`, `whatsapp.template.send`,
> `whatsapp.document.send`) por el camino de campañas (D6): `sendCampaignMessage` +
> `marketing/consent.ts` (consentimiento/supresión) + `messaging-quota.ts` + plantilla `APPROVED`.
> Política de consentimiento: campo `requireConsent` por nodo (por defecto `false` = si existe
> `CrmContact` del número se validan consentimiento y supresión; `true` exige contacto con
> consentimiento `GRANTED`). Errores de negocio: `CONSENT_MISSING`, `QUOTA_EXCEEDED`,
> `TEMPLATE_NOT_APPROVED`, `CHANNEL_NOT_FOUND`/`CHANNEL_DISABLED`.
- **Entregables:** módulos `crm`, `email`, `whatsapp`, `notifications`, `tasks`, `variables` con
  catálogo, campos, `inputSchema`/`outputSchema`, permisos, idempotencia y handlers que **solo**
  llaman servicios existentes; operaciones del **Anexo A** de este documento; `send_whatsapp` y
  variantes reescritas sobre `sendCampaignMessage` + `marketing/consent.ts` + `messaging-quota.ts`
  (D6); validación de usuarios destino en todas las operaciones de asignación; `sedeId` propagado a
  las entidades creadas; `outputKeys` de cada operación disponibles en el selector.
- **Requisitos de dominio:** ampliar `create_lead` con los campos pedidos (nombre, empresa, correo,
  teléfono, documento, ciudad, producto/interés, mensaje/notas, pipeline, etapa, responsable,
  fuente) y `dedupeMode` (`always_create | upsert | match_email_phone | skip_if_exists`).
- **Pruebas:** por operación (validación, handler con servicios mockeados, `outputSchema`, permiso
  denegado, módulo inactivo, idempotencia); integración de una operación por categoría con BD de
  prueba; WhatsApp: consentimiento/supresión/cuota verificados antes de enviar.
- **DoD:** las ~22 operaciones del Anexo A registradas y visibles en el catálogo de dos niveles;
  ninguna operación escribe con `prisma.*` directo si existe servicio; todas devuelven salida
  estructurada.

### F7 — Publicación, versiones, reintentos e idempotencia ✅ (implementada)
- **Entregables:** `WorkflowVersion` (`DRAFT|PUBLISHED|ARCHIVED`) + `POST /api/workflows/[id]/publish`
  + `GET /api/workflows/[id]/versions`; `Workflow.status = TESTING` (token de pruebas) y
  `publishedVersionId` (webhook de producción ejecuta la versión publicada); `WorkflowRun.workflowVersionId`;
  reintentos por nodo (`config.retry`, backoff) y rama de error (`errorBranch`); idempotencia de
  acciones `business-key`/`run-node`; recuperación de `RUNNING` huérfanos y `STALE_MINUTES`;
  limpieza/retención (`WorkflowWebhookRequest`, runs y pasos antiguos según P2);
  `@@unique([runId, nodeId, attempt])`.
- **Migración:** `workflow_run_step_uniqueness` + índices de retención.
- **Pruebas:** publicar congela la definición; webhook de producción ignora borradores; token de
  pruebas ejecuta el borrador; reintento respeta `attempts`/backoff y registra `attempt`; rama de
  error se ejecuta solo al fallar; misma `Idempotency-Key` no duplica; limpieza borra solo lo vencido.
- **DoD:** `ACTIVE` sigue significando "publicado" para workflows existentes (migración de datos
  crea la versión 1 publicada); cambiar el borrador no altera lo que ejecuta producción.
- **Implementación:** `src/lib/workflows/versioning.ts` (`loadWorkflowVersionSnapshot` +
  `applyWorkflowVersion`) resuelve la versión publicada en el webhook de producción, el dispatcher
  (cron/evento) y el worker; el token de pruebas (`usePublishedVersion: false`) y `MANUAL` usan el
  borrador. El `WorkflowRun.workflowVersionId` queda registrado y se respeta al reanudar.

### F8 — Interfaz avanzada, depuración y seguimiento de ejecuciones ✅ (implementada)
- **Entregables:** unificación del lienzo principal y el editor `[id]` (una sola implementación);
  color por tipo de nodo, badge de estado del último run por nodo, validación visual de aristas
  Sí/No/error; selector de variables con búsqueda y vista previa de datos de ejemplo; panel de
  operaciones en dos niveles (categoría → operación) alimentado por `/catalog`; modo debug paso a
  paso (detener/continuar, ver entrada/salida redactada); historial con paginación, filtros por
  estado/fecha y enlace desde el panel; `labelKey` con i18n y fallback en español; ayuda contextual
  de nodos (incluye convergencia `DUPLICATE_JOIN`); estados `WAITING`/`CANCELED` en badges.
- **Pruebas:** lógica de componentes/estado con vitest (las que el repo ya utilice); pruebas de
  contrato de `/catalog`; verificación manual guiada de los flujos principales (webhook, delay,
  condición múltiple, acción CRM) documentada en el PR.
- **DoD:** el historial de ejecuciones y las versiones son alcanzables desde la navegación; no hay
  catálogos hardcodeados en la UI; los estados y errores por nodo se ven en el lienzo.
- **Implementación:** `/dashboard/crm/workflows` es listado/creación (`workflows-canvas-client.tsx`)
  y la edición vive solo en `[id]` (`workflow-editor-client.tsx`), con enlace `#historial` y
  «Versiones». El lienzo pinta badge por nodo desde `latestRun.steps` (`GET /api/workflows/[id]/runs`
  devuelve `latestRun` y acepta `status`, `from`, `to`, `page`, `limit`); las aristas ciclan
  Sí/No (CONDICIÓN) o Error (resto); `labelKey` se traduce con `useI18n()` y cae al `label` español;
  la ayuda contextual (`NODE_KIND_HELP`) incluye `DUPLICATE_JOIN`. El modo debug y su UI se detallan
  en §4.8.

### 8.1 Dependencias y orden

```
F0 ──► F1 ──► F2 ──► F3 ──► F4 ──► F5 ──► F7 ──► F8
                        └────► F6 ─────► F7 (idempotencia de acciones)
```

- **F0** es independiente y debe ir primero (P0). **F1** no depende de F0 pero se hace después para
  no tocar dos veces el motor.
- **F2/F3** son el cimiento del registro y del contexto; **F6** puede desarrollarse en paralelo a
  **F4/F5** una vez cerrado F3 (módulos independientes).
- **F7** depende de F5 (versiones/publicación) y de F6 (idempotencia de acciones).
- Cada fase se entrega con pruebas; **no se avanza** si la suite del módulo o `tsc` falla.

## 9. Trazabilidad requisito → fase

| Requisito (auditoría §3 / acuerdos) | Fase(s) |
|---|---|
| Selector de variables (trigger, vars, pasos previos, resultados estructurados) | F3 |
| Resultados estructurados por nodo disponibles en pasos siguientes | F2, F3 |
| Manejo de errores configurable (detener/continuar, rama de error) | F2 (`stop|continue`), F7 (reintentos + `errorBranch`) |
| Validación de nodos antes de guardar y antes de ejecutar | F3 |
| Registro de ejecuciones con depuración sin duplicar PII | F0 (redacción), F7 (retención), F8 (vista debug) |
| Seguridad: SSRF, aislamiento multiempresa/sede, permisos, gating de módulo | F0 |
| Idempotencia y reintentos | F4 (resume sin duplicar), F5 (`Idempotency-Key` de entrada), F7 (acciones) |
| Reutilizar servicios existentes (no reimplementar) | F2 (contrato), F6 (handlers) |
| Compatibilidad con workflows y API actuales | F0, F1, F2 (`legacyKeys`), F7 (migración a versión publicada) |
| Pruebas unitarias e integración por fase | F0–F8 |
| Ajustes funcionales: NOTA sin pasos; CONDICIÓN AND/OR/Sí-No/detener apagado por defecto; DELAY persistente en días; ACTION en dos niveles | F1 (NOTA), F4 (CONDICIÓN, DELAY), F3/F6/F8 (ACTION) |
| D1 empresa/sede · D2 BullMQ+cron · D3 `{{campo}}`+contexto · D4 CONDITION · D5 `ACTIVE`+`TESTING`+versiones · D6 WhatsApp por campañas · D7 cifrado en F0 · D8 orden P0 primero | F0, F4, F5, F7 (implementación) |

## 10. Decisiones técnicas pendientes (requieren aprobación)

**Estado: todas aprobadas (2026-12-24)**, con los ajustes de P1, P4, P11, P12 y Anexo A que se
indican en cada fila. Las fases de la última columna son las que implementan cada decisión.

| ID | Decisión | Recomendación por defecto | Fase |
|---|---|---|---|
| **P1** | Actor de ejecuciones no humanas (`WEBHOOK`, `CRON`, `EVENT`) | **Aprobada con ajuste.** Tres sujetos separados: creador (`Workflow.createdById`), publicador (`Workflow.publishedById`/`publishedAt`; publicar exige las capacidades RBAC de las operaciones del grafo) y actor del run (`WorkflowRun.actorKind` + `actorUserId`, columna nueva en el esquema). `MANUAL` → `actorKind = USER`, `actorUserId = usuario de sesión`; se validan `CAPTACION.WORKFLOWS.EXECUTE` y las capacidades de cada operación (`403` si faltan). `WEBHOOK`/`CRON`/`EVENT` → `actorKind = SYSTEM`, `actorUserId = null`, con `WORKFLOW_SYSTEM_ACTOR_CAPABILITIES` explícitas y auditables (no hereda permisos del creador). Si el creador se suspende o pierde la empresa/sede, los runs `SYSTEM` que requieren responsable de datos fallan con `ACTOR_INVALID`; si solo pierde permisos, siguen funcionando. | F0/F2 |
| **P2** | Retención y redacción de pasos/runs/webhook logs | Pasos: entrada redactada y truncada a 8 KB; salida a 16 KB. Retención: `WorkflowRun` y pasos **30 días**, `WorkflowWebhookRequest` **7 días** (configurable por env `WORKFLOW_RUN_RETENTION_DAYS`, `WORKFLOW_WEBHOOK_LOG_RETENTION_DAYS`); limpieza por cron. Runs `debug` con la misma retención (no se excluyen). | F0 (redacción) / F7 (purga) |
| **P3** | Rotación y cadena de claves de cifrado | `WORKFLOW_SECRET_KEY` (actual) + `WORKFLOW_SECRET_KEY_PREVIOUS` (opcional, solo descifra). `scripts/migrate-workflow-secrets.ts --rotate` re-cifra con la clave actual. Backfill idempotente: omite valores con prefijo `enc:v1:`. Sin clave configurada, el guardado de secretos falla con error explícito (no se guarda en claro). | F0 |
| **P4** | Runs `RUNNING` huérfanos | **Aprobada con ajuste.** No se re-encola por 10 minutos transcurridos. El run tiene **lease + heartbeat** (`leaseOwner`, `leaseExpiresAt`, `heartbeatAt`, `attempt`): el worker adquiere el lease y lo renueva entre nodos; otro worker solo toma el run con `UPDATE` condicional sobre lease vencido y `attempt < 3`; al agotar intentos se marca `FAILED` (`RUN_STALE`). Reintentos protegidos por idempotencia de operaciones externas/de escritura (`run-node`/`business-key` + `jobId`). | F4/F7 (columnas en F0) |
| **P5** | `src/components/workflows/workflows-client.tsx` (código muerto/no referenciado) | Eliminarlo **después** de comprobar con búsqueda global que no tiene referencias, y dejar una sola implementación de UI (la del editor), con enlace al historial. | F1 |
| **P6** | Modelo de token de pruebas | Un `webhookTestToken` por workflow (generado al pasar a `TESTING`), separado de `webhookToken` de producción. Peticiones con token de pruebas ejecutan el **borrador**; el token de producción ejecuta la **versión publicada**. Ambos con rate limit independiente. | F5/F7 |
| **P7** | `RECURSOS.INVENTORY` no declara acción `CREATE` (los movimientos son altas nuevas) | Agregar `CREATE` a `RECURSOS.INVENTORY` en `rbac-v2-catalog.ts` (cambio aditivo) **previa revisión de compatibilidad RBAC**: verificar `getLegacyModulesForCapability` y `LEGACY_MODULE_TO_RBAC_V2` (`INVENTARIO`) y que ninguna asignación existente se invalide. Si se prefiere no tocar RBAC, los movimientos usan `UPDATE` (menos preciso). | F6 / módulo inventario |
| **P8** | Alcance de "Proyectos": no existe modelo `Proyecto`; hoy es `TaskWorkspace` | Tratar "proyectos" como espacios de trabajo/tareas (`projects.workspace.*`, `projects.task.*`) y **no** registrar operaciones en F6; se agregan cuando el módulo de proyectos tenga modelo propio. | F6+ |
| **P9** | Alcance y costo de agentes de IA | Operaciones de IA **fuera de F0–F8** (solo se deja el contrato listo). Cuando se habiliten: solo `ai.agent.chat`/`ai.email.draft` con créditos verificados (`resolveAiUsage`/`recordAiUsage`), prompts versionados en el catálogo, `sideEffects: 'external'` y límite por empresa/hora. | F9 |
| **P10** | Semántica de convergencia de ramas (join) | "Primera llegada ejecuta, siguientes se registran `SKIPPED` con motivo `DUPLICATE_JOIN`" (comportamiento actual, ahora explícito). `joinMode: 'all'` (barrera) queda como extensión futura sin cambio de motor (campo en el nodo). | F2 |
| **P11** | Límites por ejecución y cuota por empresa | **Aprobada con ajuste.** Todos los valores viven **solo** en `src/lib/workflows/limits.ts` (motor, validación y documento los consumen; prohibido duplicarlos): `MAX_STEPS = 50`, `NODE_TIMEOUT_MS = 20 s`, `HTTP_TIMEOUT_MS = 15 s`, `DELAY_MAX_MS = 60 s`, `RUN_REQUEST_TIMEOUT_MS = 25 s`, payload de webhook ≤ 256 KB, `HTTP_MAX_CALLS_PER_RUN = 5`, `HTTP_RATE_LIMIT` y cuota configurable de runs por empresa/hora (`limits.perEmpresaPerHour`) con error `QUOTA_EXCEEDED`. | F0 (contención) / F4 (cuota) |
| **P12** | No existe capacidad RBAC v2 para notificaciones internas (`NOTIFICACIONES` solo mapea `CORE.DASHBOARD`) ni permisos diferenciados para comunicaciones | **Aprobada con ajuste.** (a) Agregar `CORE.NOTIFICATIONS` (`READ`, `CREATE`; scopes `EMPRESA`, `SEDE`) y mapearla para el módulo `NOTIFICACIONES`. (b) **Diferenciar por tipo real de operación**: envíos **transaccionales** 1:1 desde un workflow (`email.send`, `whatsapp.text.send`) ⇒ `CAPTACION.CHANNELS.EXECUTE` (acción nueva aditiva en `CAPTACION.CHANNELS`) + cuota de mensajería; envíos **masivos/de campaña** ⇒ `CAPTACION.CAMPAIGNS.EXECUTE` + consentimiento, supresión, cuota y plantilla aprobada (D6). Todo aditivo, sin romper asignaciones existentes. | F0 (catálogo) / F6 (operaciones) |

## 11. Compatibilidad, migración, despliegue y matriz de pruebas

### 11.1 Compatibilidad y migración de datos
- **Migraciones aditivas** (`20261228_workflow_security_and_versions`, `20261229_workflow_async_runtime`,
  `20261230_workflow_webhook_log`): solo `CREATE TYPE`/`ALTER TABLE ... ADD COLUMN` con valor por
  defecto o nulables; sin `DROP` ni renombres.
- **Definiciones v1** (`schemaVersion` ausente = 1) se leen y ejecutan sin cambios: `config` plano,
  `field/operator/value`, operaciones con `legacyKeys`, `stopWhenFalse` efectivo `true`.
- **`ACTIVE`** sigue significando "publicado": la migración de datos crea `WorkflowVersion` 1
  `PUBLISHED` para cada workflow `ACTIVE` existente y enlaza `publishedVersionId`.
- **Tokens de webhook** existentes siguen funcionando (producción) sin regenerar.
- **Variables** con `{{campo}}` existentes siguen resolviéndose igual (alias plano v1).
- **Rollback:** cada fase es reversible desactivando la flag de encolado (`WORKFLOW_ASYNC=false`
  ejecuta `MANUAL` en línea y webhook/cron con la contención de F0) sin revertir migraciones.

### 11.2 Despliegue
1. Aplicar migraciones (`prisma migrate deploy`) y ejecutar `scripts/migrate-workflow-secrets.ts`
   (idempotente) para cifrar secretos existentes.
2. Configurar env: `WORKFLOW_SECRET_KEY` (obligatoria si se guardan secretos),
   `WORKFLOW_SECRET_KEY_PREVIOUS` (opcional), `WORKFLOW_RUN_RETENTION_DAYS` (30),
   `WORKFLOW_WEBHOOK_LOG_RETENTION_DAYS` (7), `WORKFLOW_ASYNC` (`true|false`).
3. Levantar `npm run worker:workflows` (nuevo proceso; no reemplaza a los workers `ocr`,
   `marketing`, `notifications`).
4. Verificar `GET /api/cron/workflows` (recuperación) en el programador de cron existente.
5. Orden recomendado: migraciones → worker → deploy de la app → backfill → activar `WORKFLOW_ASYNC`.

### 11.3 Matriz de pruebas (vitest, `npm run test:workflows`)

| Tipo | Qué cubre | Fase |
|---|---|---|
| **Unitarias de seguridad** | cifrado/descifrado/máscara, redacción de claves sensibles, SSRF (IP privadas, DNS, esquemas), validación de usuario en empresa/sede, gating de módulo/plan | F0 |
| **Unitarias de motor** | `interpolate` (orden y alias v1), `resolvePath`, evaluación de condiciones (14 operadores × tipos), grafo con ramas y convergencia, `maxSteps`, política de error, `stopWhenFalse` | F1–F4 |
| **Unitarias de registro/catálogo** | colisiones de key, `legacyKeys`, `inputSchema`/`outputSchema`, filtrado por módulos/capacidades | F2/F3 |
| **Unitarias de dominio (handlers)** | cada operación del Anexo A con servicios mockeados; permiso denegado; módulo inactivo; idempotencia | F6 |
| **Integración con BD de prueba** | crear run → ejecutar pasos → `WAITING`/resume/cancel; webhook `202`+`runId`; versión publicada vs borrador; cron `mode=resume`; reintentos; log de webhook | F4/F5/F7 |
| **Aislamiento multiempresa** | workflow de empresa A no ve/ejecuta con recursos de B; webhook de A no crea entidades en B; `userId` de B rechazado; sede fuera de alcance rechazada | F0/F5 |
| **Compatibilidad** | workflows v1 de las 5 plantillas + 7 operaciones legacy se ejecutan sin cambios; `GET /api/workflows` mantiene forma de respuesta (secretos enmascarados) | F0–F2/F7 |
| **Contrato de API** | `/catalog`, `/catalog/options`, `/publish`, `/versions`, `/runs/[runId]/cancel`, `/webhook/[token]` (códigos, formas, errores) | F3/F5/F7 |
| **No regresión** | `npm test` existente, `tsc --noEmit`, build de Next | todas |

---

## Anexo A — Catálogo de operaciones de F6 (22 operaciones)

Convenciones: la **key** es la identificación estable (`module.entidad.accion`); `legacyKeys` son las
claves v1 que siguen aceptándose; la **capacidad** se declara con la estructura
`{ domain, subdomain, action }` del catálogo RBAC v2 (`rbac-v2-catalog.ts`, formato de id
`DOMINIO.SUBDOMINIO.ACCION`); **idempotencia** indica el modo de deduplicación; **salidas** son las
claves expuestas a `{{steps.<nodeId>.<clave>}}`.

### A.1 CRM (módulo `crm`; `moduleKeys: ['CRM']`, `requiredModules: ['CRM']`)

| Key | legacyKeys | Capacidad | Idempotencia | Salidas |
|---|---|---|---|---|
| `crm.lead.create` | `create_lead` | `CAPTACION.LEADS.CREATE` | `business-key` (`dedupeMode`: `always_create` \| `upsert` \| `match_email_phone` \| `skip_if_exists`) | `leadId`, `created`, `matchedBy` |
| `crm.lead.update` | — | `CAPTACION.LEADS.UPDATE` | `run-node` | `leadId`, `updatedFields` |
| `crm.lead.search` | — | `CAPTACION.LEADS.READ` | ninguna (lectura) | `leads[]`, `count` |
| `crm.lead.assign` | — | `CAPTACION.LEADS.ASSIGN` | `run-node` | `leadId`, `assignedToUserId` |
| `crm.lead.change_stage` | — | `CAPTACION.LEADS.UPDATE` | `run-node` | `leadId`, `stageId` |
| `crm.customer.create` | — | `VENTAS.CUSTOMERS.CREATE` | `business-key` (documento o `match_email_phone`) | `customerId`, `created` |
| `crm.opportunity.create` | `create_opportunity` | `CAPTACION.OPPORTUNITIES.CREATE` | `business-key` (`leadId` + `pipelineId`) | `opportunityId`, `stageId` |
| `crm.opportunity.change_stage` | — | `CAPTACION.OPPORTUNITIES.UPDATE` | `run-node` | `opportunityId`, `stageId` |
| `crm.activity.create` | — | `CAPTACION.ACTIVITIES.CREATE` | `run-node` | `activityId`, `assignedToUserId` |

Campos ampliados de `crm.lead.create`: `nombre`, `empresa`, `email`, `telefono`, `documento`,
`ciudad`, `productoInteres`, `mensaje`, `notas`, `pipelineId`, `stageId`, `assignedToUserId`,
`source`, `dedupeMode`. Resolvers: `pipelineId`/`stageId` desde `CAPTACION.PIPELINES`;
`assignedToUserId` validado con `assertUserInEmpresaSede`.

### A.2 Email (módulo `email`; `moduleKeys: ['CRM', 'NOTIFICACIONES']`; capacidad transaccional `CAPTACION.CHANNELS.EXECUTE`, P12)

| Key | legacyKeys | Idempotencia | Salidas |
|---|---|---|---|
| `email.send` | `send_email` | `run-node` | `messageId`, `status` |
| `email.send_template` | — | `business-key` (plantilla + destinatario + `runId`/referencia) | `messageId`, `templateId`, `status` |

Reutiliza el servicio de envío/campañas existente; si el envío es masivo debe pasar por campaña,
consentimiento y cuota (D6) y exige `CAPTACION.CAMPAIGNS.EXECUTE`. Los envíos 1:1 transaccionales
de estas operaciones usan `CAPTACION.CHANNELS.EXECUTE` (P12).

### A.3 WhatsApp (módulo `whatsapp`; `moduleKeys: ['CRM', 'NOTIFICACIONES']`; capacidad transaccional `CAPTACION.CHANNELS.EXECUTE`, P12)

| Key | legacyKeys | Idempotencia | Salidas |
|---|---|---|---|
| `whatsapp.text.send` | `send_whatsapp` | `run-node` | `messageId`, `status`, `quotaRemaining` |
| `whatsapp.template.send` | — | `business-key` (plantilla + destinatario + referencia) | `messageId`, `templateName`, `status` |
| `whatsapp.document.send` | — | `business-key` (documento + destinatario + referencia) | `messageId`, `status` |

Precondiciones obligatorias (D6): `sendCampaignMessage` (`src/lib/marketing/adapters.ts`, mismo
camino que `marketing/processor.ts`) + `marketing/consent.ts` (consentimiento y supresión) +
`messaging-quota.ts` (cuota) + plantilla aprobada en `marketing/templates.ts`. Si falla una
precondición, el nodo falla con error de negocio (`CONSENT_MISSING`, `QUOTA_EXCEEDED`,
`TEMPLATE_NOT_APPROVED`) y **no** envía.

### A.4 Notificaciones internas (módulo `notifications`; `moduleKeys: ['NOTIFICACIONES', 'CRM']`; capacidad `CORE.NOTIFICATIONS.CREATE`, P12)

| Key | legacyKeys | Idempotencia | Salidas |
|---|---|---|---|
| `notifications.user.send` | `send_notification` | `run-node` | `notificationIds[]`, `delivered` |
| `notifications.owner.send` | — | `run-node` | `notificationIds[]`, `recipientsCount` |

Reutiliza `notification-queue.ts`/`notification-delivery.ts`. Destinatarios validados con
`assertUserInEmpresaSede`; `notifications.owner.send` resuelve creador del workflow y
administradores de la empresa/sede.

### A.5 Tareas comerciales (módulo `tasks`; `moduleKeys: ['CRM']`; capacidades `CAPTACION.COMMERCIAL_TASKS.*`)

| Key | legacyKeys | Capacidad | Idempotencia | Salidas |
|---|---|---|---|---|
| `tasks.task.create` | `create_task` | `CAPTACION.COMMERCIAL_TASKS.CREATE` | `run-node` | `taskId`, `dueDate` |
| `tasks.task.assign` | — | `CAPTACION.COMMERCIAL_TASKS.ASSIGN` | `run-node` | `taskId`, `assignedToUserId` |
| `tasks.task.update_status` | — | `CAPTACION.COMMERCIAL_TASKS.UPDATE` | `run-node` | `taskId`, `status` |

### A.6 Variables (módulo `variables`; sin efecto externo; capacidad `CAPTACION.WORKFLOWS.EXECUTE` del usuario ejecutor)

| Key | legacyKeys | Idempotencia | Salidas |
|---|---|---|---|
| `variables.set` | — | `run-node` | `key`, `value` |
| `variables.text.combine` | — | `run-node` | `text` |
| `variables.calculate` | — | `run-node` | `result` |

Escriben únicamente en `context.vars` (nunca sobrescriben `trigger.*` ni credenciales, D3) y quedan
disponibles como `{{vars.<clave>}}` en pasos siguientes.

### A.7 Operaciones ya existentes que se conservan
Correspondencia **corregida** (aprobada 2026-12-24): `create_lead` → `crm.lead.create`;
`create_opportunity` → `crm.opportunity.create`; **`create_task` → `tasks.task.create`** (conserva
el comportamiento v1: crea `CrmTask`); `send_email` → `email.send`; `send_whatsapp` →
`whatsapp.text.send`; `send_notification` → `notifications.user.send`; y el nodo nativo
`HTTP_REQUEST` (no es operación de módulo). **`crm.activity.create` es una operación independiente**
(`CrmActivity`) y **no** recibe `create_task` como `legacyKeys`. Ninguna de las siete operaciones
legacy cambia de semántica al migrar al registro.

---

**Fin del documento.** Cualquier cambio a las decisiones D1–D8, a los ajustes funcionales de §0.1 o a
las decisiones pendientes P1–P12 de §10 debe reflejarse aquí antes de tocar código.
