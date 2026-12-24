import { normalizeString } from '@/lib/crm'
import {
  WORKFLOW_NODE_KINDS,
  WORKFLOW_TRIGGER_AUTH_MODES,
  WORKFLOW_TRIGGER_KINDS,
  WORKFLOW_TRIGGER_METHODS,
  asRecord,
  isValidWorkflowEdgeLabel,
  parseWorkflowDefinitionJson,
  parseWorkflowTriggerJson,
  type WorkflowDefinition,
  type WorkflowTriggerConfig,
} from '@/lib/workflows/definition'
import { resolveOperation } from '@/lib/workflows/modules'

/**
 * Validación estricta de guardado/publicación (F1).
 *
 * A diferencia de los parsers de `definition.ts` (que son tolerantes para leer
 * workflows v1), estas funciones rechazan con error tipado y `path` los
 * nodos/operaciones/aristas/triggers inválidos, para no degradar silenciosamente
 * una definición al guardarla.
 */

export const WORKFLOW_SCHEMA_VERSION = 2

export class WorkflowValidationError extends Error {
  readonly code: string
  readonly path: string
  readonly status = 400

  constructor(code: string, message: string, path: string) {
    super(message)
    this.name = 'WorkflowValidationError'
    this.code = code
    this.path = path
  }
}

function fail(code: string, message: string, path: string): never {
  throw new WorkflowValidationError(code, message, path)
}

function validateActionNode(config: unknown, path: string): void {
  const record = asRecord(config) ?? {}
  const action = normalizeString(record.action)
  const operationKey = normalizeString(record.operationKey)
  const key = action || operationKey

  if (!key) {
    fail('MISSING_OPERATION', 'La acción no declara operación (action u operationKey).', path)
  }
  // F2/F3: la operación se resuelve contra el registro (key o legacyKey).
  const operation = resolveOperation(key)
  if (!operation) {
    fail('UNKNOWN_OPERATION', `La operación "${key}" no está registrada.`, path)
  }

  // F3: validación de campos requeridos por operación (detalle por nodo).
  const fields = asRecord(record.fields) ?? {}
  for (const field of operation.fields) {
    if (!field.required) continue
    const value = normalizeString(fields[field.key])
    if (!value) {
      fail(
        'MISSING_REQUIRED_FIELD',
        `El campo "${field.label}" es obligatorio en la operación "${key}".`,
        `${path}.fields.${field.key}`,
      )
    }
  }
}

export function validateWorkflowTrigger(value: unknown): WorkflowTriggerConfig {
  const raw = asRecord(value)
  const kind = normalizeString(raw?.kind).toUpperCase()

  if (kind && !(WORKFLOW_TRIGGER_KINDS as readonly string[]).includes(kind)) {
    fail('INVALID_TRIGGER_KIND', `El tipo de disparador "${kind}" no es válido.`, 'trigger.kind')
  }

  const parsed = parseWorkflowTriggerJson(value)
  if (parsed.kind === 'CRON' && !parsed.cronExpression) {
    fail('MISSING_CRON_EXPRESSION', 'El disparador CRON requiere una expresión cron.', 'trigger.cronExpression')
  }
  if (parsed.kind === 'EVENT' && !parsed.eventName) {
    fail('MISSING_EVENT_NAME', 'El disparador EVENT requiere un nombre de evento.', 'trigger.eventName')
  }

  // F5: método HTTP del webhook.
  const methodRaw = normalizeString(raw?.method).toUpperCase()
  if (methodRaw && !(WORKFLOW_TRIGGER_METHODS as readonly string[]).includes(methodRaw)) {
    fail(
      'INVALID_TRIGGER_METHOD',
      `El método "${methodRaw}" no es válido para el webhook (usa GET, POST o PUT).`,
      'trigger.method',
    )
  }

  // F5: autenticación del webhook (token en URL, firma HMAC o secreto en cabecera).
  const rawAuth = asRecord(raw?.auth)
  if (rawAuth) {
    const mode = normalizeString(rawAuth.mode).toLowerCase()
    if (mode && !(WORKFLOW_TRIGGER_AUTH_MODES as readonly string[]).includes(mode)) {
      fail(
        'INVALID_TRIGGER_AUTH_MODE',
        `El modo de autenticación "${mode}" no es válido (usa token, hmac o header).`,
        'trigger.auth.mode',
      )
    }
    if (mode === 'hmac' || mode === 'header') {
      const secret = typeof rawAuth.secret === 'string' ? rawAuth.secret.trim() : ''
      if (!secret) {
        fail(
          'MISSING_TRIGGER_SECRET',
          mode === 'hmac'
            ? 'La autenticación HMAC requiere un secreto compartido.'
            : 'La autenticación por cabecera requiere un secreto compartido.',
          'trigger.auth.secret',
        )
      }
    }
  }

  // F5: captura de headers/query (booleanos opcionales).
  const rawCapture = asRecord(raw?.capture)
  if (rawCapture) {
    for (const key of ['headers', 'query'] as const) {
      const value = rawCapture[key]
      if (value !== undefined && value !== null && typeof value !== 'boolean') {
        fail(
          'INVALID_TRIGGER_CAPTURE',
          `El campo "capture.${key}" debe ser booleano.`,
          `trigger.capture.${key}`,
        )
      }
    }
  }

  // F5: respuesta HTTP configurable.
  const rawResponse = asRecord(raw?.response)
  if (
    rawResponse &&
    rawResponse.status !== undefined &&
    rawResponse.status !== null &&
    String(rawResponse.status).trim() !== ''
  ) {
    const status = Number(rawResponse.status)
    if (!Number.isInteger(status) || status < 200 || status >= 600) {
      fail(
        'INVALID_TRIGGER_RESPONSE_STATUS',
        'El estado de respuesta del webhook debe ser un entero entre 200 y 599.',
        'trigger.response.status',
      )
    }
  }

  return parsed
}

export function validateWorkflowDefinition(value: unknown): WorkflowDefinition {
  const raw = asRecord(value)
  const version = raw?.schemaVersion === undefined ? 1 : Number(raw?.schemaVersion)
  if (!Number.isInteger(version) || version < 1 || version > WORKFLOW_SCHEMA_VERSION) {
    fail('UNSUPPORTED_SCHEMA_VERSION', `La versión de definición ${version} no está soportada.`, 'schemaVersion')
  }

  const nodesRaw = Array.isArray(raw?.nodes) ? raw.nodes : []
  const seenIds = new Set<string>()

  for (const item of nodesRaw) {
    const node = asRecord(item)
    const id = normalizeString(node?.id)
    const kind = normalizeString(node?.kind).toUpperCase()
    const path = `nodes.${id || '?'}`

    if (!id) fail('INVALID_NODE', 'Un nodo no tiene id.', 'nodes')
    if (!(WORKFLOW_NODE_KINDS as readonly string[]).includes(kind)) {
      fail('UNKNOWN_NODE_KIND', `El tipo de nodo "${kind}" no es válido.`, path)
    }
    if (seenIds.has(id)) fail('DUPLICATE_NODE_ID', `El id de nodo "${id}" está duplicado.`, path)
    seenIds.add(id)

    if (kind === 'ACTION') validateActionNode(node?.config, path)
  }

  const edgesRaw = Array.isArray(raw?.edges) ? raw.edges : []
  for (const item of edgesRaw) {
    const edge = asRecord(item)
    const id = normalizeString(edge?.id) || '?'
    const from = normalizeString(edge?.from)
    const to = normalizeString(edge?.to)
    const path = `edges.${id}`

    if (from && !seenIds.has(from)) fail('INVALID_EDGE', `La arista apunta a un nodo origen inexistente ("${from}").`, path)
    if (to && !seenIds.has(to)) fail('INVALID_EDGE', `La arista apunta a un nodo destino inexistente ("${to}").`, path)
    // F8: la etiqueta de arista solo puede ser rama Sí/No (`true`/`false`) o rama de error (`error`).
    if (!isValidWorkflowEdgeLabel(edge?.label)) {
      fail(
        'INVALID_EDGE_LABEL',
        `La etiqueta de arista "${String(edge?.label)}" no es válida (usa true, false o error).`,
        path,
      )
    }
  }

  if (raw?.variables !== undefined && raw?.variables !== null && !asRecord(raw.variables)) {
    fail('INVALID_VARIABLES', 'Las variables deben ser un objeto JSON.', 'variables')
  }

  return parseWorkflowDefinitionJson(value)
}
