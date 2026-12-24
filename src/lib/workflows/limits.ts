/**
 * Límites del módulo Workflows (P11: fuente única).
 *
 * Regla: el motor, la validación, las rutas y las pruebas importan SIEMPRE estos
 * valores; ninguno los redefine ni los duplica. Si un límite cambia, cambia aquí
 * y en `docs/workflows/ARQUITECTURA-CONSTRUCTOR-WORKFLOWS.md` §4.3.
 */

/** Máximo de nodos procesados por ejecución (excluye NOTE/TRIGGER en F2). */
export const MAX_STEPS = 50

/** Timeout duro por nodo (aplica a DELAY y a operaciones de negocio). */
export const NODE_TIMEOUT_MS = 20_000

/** Timeout duro de una llamada HTTP_REQUEST (techo de `config.timeoutSeconds`). */
export const HTTP_TIMEOUT_MS = 15_000

/** Contención F0 para DELAY (la espera persistente llega en F4). */
export const DELAY_MAX_MS = 60_000

/** Presupuesto máximo de la ejecución en línea dentro del request. */
export const RUN_REQUEST_TIMEOUT_MS = 25_000

/** Máximo de llamadas HTTP_REQUEST por ejecución. */
export const HTTP_MAX_CALLS_PER_RUN = 5

/** Cuerpo máximo aceptado por el webhook (antes de parsear JSON). */
export const WEBHOOK_MAX_BODY_BYTES = 256 * 1024

/** Entrada guardada en `WorkflowRunStep.inputJson` (redactada + truncada). */
export const STEP_INPUT_MAX_BYTES = 8 * 1024

/** Salida guardada en `WorkflowRunStep.outputJson`. */
export const STEP_OUTPUT_MAX_BYTES = 16 * 1024

/** Contexto guardado en `WorkflowRun.outputJson`. */
export const RUN_OUTPUT_MAX_BYTES = 16 * 1024

/** Payload del run guardado en `WorkflowRun.triggerPayloadJson`. */
export const RUN_TRIGGER_PAYLOAD_MAX_BYTES = 8 * 1024

/** Cuerpo del webhook guardado en `WorkflowWebhookRequest.bodyJson`. */
export const WEBHOOK_LOG_BODY_MAX_BYTES = 16 * 1024

/** Cabeceras del webhook conservadas en el log (se redactan las sensibles). */
export const WEBHOOK_LOG_MAX_HEADERS = 32
export const WEBHOOK_LOG_HEADER_MAX_LENGTH = 512

/** Retención (P2). La purga se implementa en F7. */
export const RUN_RETENTION_DAYS = 30
export const WEBHOOK_LOG_RETENTION_DAYS = 7

/** Rate limit del webhook (por token+IP por minuto y por empresa+IP por hora). */
export const WEBHOOK_RATE_LIMIT_PER_MINUTE = 60
export const WEBHOOK_RATE_LIMIT_EMPRESA_PER_HOUR = 600

/** Reintentos de recuperación de runs con lease vencido (P4, se activa en F4/F7). */
export const MAX_RUN_ATTEMPTS = 3

/** TTL del lease de ejecución (propiedad exclusiva del run, P4). */
export const LEASE_TTL_MS = 5 * 60 * 1000

/** Tamaño máximo del texto de respuesta HTTP guardado en el paso. */
export const HTTP_RESPONSE_MAX_CHARS = 4_000

export function clampHttpTimeoutMs(rawTimeoutSeconds: unknown): number {
  const seconds = Number(rawTimeoutSeconds)
  const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? seconds : HTTP_TIMEOUT_MS / 1000
  return Math.min(Math.round(safeSeconds * 1000), HTTP_TIMEOUT_MS)
}

export function clampDelayMs(rawMs: number): number {
  if (!Number.isFinite(rawMs) || rawMs <= 0) return 0
  return Math.min(Math.round(rawMs), DELAY_MAX_MS)
}

export function positiveEnvInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}
