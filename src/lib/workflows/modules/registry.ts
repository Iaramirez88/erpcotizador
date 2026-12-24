import type { ModuleKey } from '@prisma/client'
import type { WorkflowCapability } from '@/lib/workflows/capabilities'
import { formatCapabilityId } from '@/lib/workflows/capabilities'

/**
 * Registro declarativo de operaciones de Workflows (F2).
 *
 * Cada módulo (`crm`, `email`, `whatsapp`, `notifications`, `variables`, …)
 * registra aquí sus operaciones con `key` estable, `legacyKeys` (compatibilidad
 * v1), `capability` (RBAC v2), `requiredModules`, `sideEffects`, `idempotency`
 * y un `handler`. El motor (`engine.ts`) resuelve la operación por key/legacy y
 * delega al handler: **no conoce nombres de operaciones de negocio**.
 */

export type WorkflowOperationContext = {
  empresaId: string
  sedeId: string | null
  runId: string
  nodeId: string
  /** Campos crudos del nodo (config.fields). */
  fields: Record<string, unknown>
  /** Interpola `{{...}}` contra el contexto de ejecución. */
  interpolate: (template: string) => string
  /** Usuario responsable de datos (creador en SYSTEM, sesión en MANUAL). */
  requireDataOwner: () => Promise<string>
  /** Valida que un userId pertenezca a la empresa/sede efectiva del run. */
  requireUserInEmpresaSede: (userId: string) => Promise<void>
  /** Escribe una variable interna en `vars` (rechaza claves reservadas). */
  setVariable: (key: string, value: unknown) => boolean
}

export type WorkflowOperationHandler = (
  context: WorkflowOperationContext,
) => Promise<Record<string, unknown>>

/** Declaración de un campo configurable de operación (fuente de la UI, F3). */
export type WorkflowFieldDefinition = {
  key: string
  label: string
  placeholder?: string
  multiline?: boolean
  type?: 'text' | 'email' | 'number' | 'password' | 'json' | 'boolean' | 'select' | 'date'
  required?: boolean
  options?: Array<{ value: string; label: string }>
}

export type WorkflowOperationDefinition = {
  key: string
  legacyKeys: string[]
  category: string
  label: string
  /** F8: clave i18n opcional (`labelKey`); la UI usa `label` como fallback en español. */
  labelKey?: string
  capability: WorkflowCapability
  requiredModules: ModuleKey[]
  sideEffects: 'read' | 'write' | 'send' | 'none'
  idempotency: { strategy: 'run-node' | 'business-key' | 'none'; keys?: string[] }
  /** Campos configurables (F3): alimentan el formulario dinámico y la validación. */
  fields: WorkflowFieldDefinition[]
  /** Claves de salida expuestas como `{{steps.<nodeId>.<clave>}}` (F3). */
  outputKeys: string[]
  handler: WorkflowOperationHandler
}

const operationsByKey = new Map<string, WorkflowOperationDefinition>()
const operationsByLegacyKey = new Map<string, WorkflowOperationDefinition>()

export function registerOperation(definition: WorkflowOperationDefinition): void {
  const existingKey = operationsByKey.get(definition.key)
  if (existingKey) {
    throw new Error(`[workflows:registry] Operación duplicada por key: "${definition.key}"`)
  }
  for (const legacy of definition.legacyKeys) {
    const existingLegacy = operationsByLegacyKey.get(legacy)
    if (existingLegacy) {
      throw new Error(
        `[workflows:registry] legacyKey "${legacy}" ya está asignada a "${existingLegacy.key}"`,
      )
    }
  }

  operationsByKey.set(definition.key, definition)
  for (const legacy of definition.legacyKeys) {
    operationsByLegacyKey.set(legacy, definition)
  }
}

export function getOperationByKey(key: string): WorkflowOperationDefinition | null {
  return operationsByKey.get(key) ?? null
}

export function resolveOperation(keyOrLegacy: string): WorkflowOperationDefinition | null {
  return operationsByKey.get(keyOrLegacy) ?? operationsByLegacyKey.get(keyOrLegacy) ?? null
}

export function listOperations(): WorkflowOperationDefinition[] {
  return [...operationsByKey.values()]
}

/** Capacidad por key/legacy, para gating de publicación/ejecución. */
export function getCapabilityForActionKey(keyOrLegacy: string): WorkflowCapability | null {
  return resolveOperation(keyOrLegacy)?.capability ?? null
}

export function listDefinitionCapabilities(definition: unknown): WorkflowCapability[] {
  const keys = collectDefinitionActionKeys(definition)
  const seen = new Map<string, WorkflowCapability>()
  for (const key of keys) {
    const operation = resolveOperation(key)
    if (!operation) continue
    seen.set(formatCapabilityId(operation.capability), operation.capability)
  }
  return [...seen.values()]
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function collectDefinitionActionKeys(definition: unknown): string[] {
  const raw = asRecord(definition)
  const nodes = Array.isArray(raw?.nodes) ? raw.nodes : []
  const keys = new Set<string>()

  for (const node of nodes) {
    const item = asRecord(node)
    if (!item || String(item.kind).toUpperCase() !== 'ACTION') continue
    const config = asRecord(item.config)
    if (!config) continue
    const action = typeof config.action === 'string' ? config.action.trim() : ''
    const operationKey = typeof config.operationKey === 'string' ? config.operationKey.trim() : ''
    if (action) keys.add(action)
    if (operationKey) keys.add(operationKey)
  }
  return [...keys]
}

/** Picker de campos con interpolación y fallback (comportamiento v1). */
export function makeFieldPicker(
  fields: Record<string, unknown>,
  interpolate: (template: string) => string,
) {
  return (key: string, fallback = '') => {
    const raw = fields[key]
    const template = typeof raw === 'string' && raw.trim() ? raw.trim() : fallback
    const value = interpolate(template)
    return value === '' || value === null || value === undefined ? null : value
  }
}
