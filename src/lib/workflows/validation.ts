import { normalizeString } from '@/lib/crm'
import {
  WORKFLOW_NODE_KINDS,
  WORKFLOW_TRIGGER_KINDS,
  asRecord,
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
  }

  if (raw?.variables !== undefined && raw?.variables !== null && !asRecord(raw.variables)) {
    fail('INVALID_VARIABLES', 'Las variables deben ser un objeto JSON.', 'variables')
  }

  return parseWorkflowDefinitionJson(value)
}
