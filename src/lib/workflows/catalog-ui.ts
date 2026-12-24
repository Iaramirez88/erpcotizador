/**
 * Estado/estilos compartidos de la UI de Workflows (F8).
 *
 * Módulo puro (sin React) para poder probarlo con vitest; los componentes
 * consumen estos mapas y el árbol de dos niveles del catálogo.
 */

export const RUN_STATUS_BADGE: Record<string, string> = {
  RUNNING: 'bg-amber-100 text-amber-800',
  SUCCEEDED: 'bg-emerald-100 text-emerald-800',
  FAILED: 'bg-rose-100 text-rose-800',
  WAITING: 'bg-sky-100 text-sky-800',
  CANCELED: 'bg-slate-200 text-slate-600',
  SKIPPED: 'bg-violet-100 text-violet-700',
}

export const STEP_STATUS_BADGE: Record<string, string> = {
  SUCCEEDED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-rose-100 text-rose-700',
  WAITING: 'bg-sky-100 text-sky-700',
  SKIPPED: 'bg-violet-100 text-violet-600',
}

/** Etiqueta corta del estado de un paso para el badge del nodo en el lienzo (F8). */
export const STEP_STATUS_SHORT: Record<string, string> = {
  RUNNING: 'EN CURSO',
  SUCCEEDED: 'OK',
  FAILED: 'FALLA',
  WAITING: 'ESPERA',
  SKIPPED: 'OMITIDO',
  CANCELED: 'CANCELADO',
}

export type WorkflowEdgeLabelValue = 'true' | 'false' | 'error' | null

/** Normaliza la etiqueta de arista a los valores canónicos (acepta alias v1). */
export function normalizeEdgeLabelValue(label: string | null | undefined): WorkflowEdgeLabelValue {
  const value = (label ?? '').trim().toLowerCase()
  if (!value) return null
  if (['true', 'verdadero', 'si', 'sí', 'yes'].includes(value)) return 'true'
  if (['false', 'falso', 'no', 'not'].includes(value)) return 'false'
  if (value === 'error') return 'error'
  return null
}

/**
 * Siguiente etiqueta al hacer clic en el badge de una arista (F8):
 * - Aristas de CONDITION: rama Sí → No → sin etiqueta.
 * - Resto de nodos: rama de error ↔ sin etiqueta.
 */
export function nextEdgeLabelValue(
  current: string | null | undefined,
  originKind: string,
): WorkflowEdgeLabelValue {
  const normalized = normalizeEdgeLabelValue(current)
  if (originKind === 'CONDITION') {
    if (normalized === 'true') return 'false'
    if (normalized === 'false') return null
    return 'true'
  }
  return normalized === 'error' ? null : 'error'
}

/** Texto visible de la etiqueta de arista. */
export function edgeLabelDisplay(label: string | null | undefined): string {
  switch (normalizeEdgeLabelValue(label)) {
    case 'true':
      return 'Sí'
    case 'false':
      return 'No'
    case 'error':
      return 'Error'
    default:
      return '…'
  }
}

/** Métodos HTTP aceptados por el webhook del disparador (F5). */
export const TRIGGER_METHODS = ['GET', 'POST', 'PUT'] as const

export type NodeKindAccent = { badge: string; node: string }

export const NODE_KIND_ACCENTS: Record<string, NodeKindAccent> = {
  TRIGGER: { badge: 'bg-slate-900 text-white', node: 'border-slate-400' },
  HTTP_REQUEST: { badge: 'bg-blue-100 text-blue-800', node: 'border-blue-300' },
  CONDITION: { badge: 'bg-amber-100 text-amber-800', node: 'border-amber-300' },
  DELAY: { badge: 'bg-purple-100 text-purple-800', node: 'border-purple-300' },
  NOTE: { badge: 'bg-slate-100 text-slate-700', node: 'border-slate-200' },
  ACTION: { badge: 'bg-emerald-100 text-emerald-800', node: 'border-emerald-300' },
}

export type CatalogOperation = {
  key: string
  legacyKeys: string[]
  category: string
  label: string
  labelKey?: string | null
  capability: string
  requiredModules: string[]
  sideEffects: string
  idempotency: { strategy: string; keys?: string[] }
  fields: Array<Record<string, unknown>>
  outputKeys: string[]
}

export type OperationCategoryNode = {
  category: string
  operations: CatalogOperation[]
}

/** Agrupa las operaciones del catálogo en categorías (dos niveles), ordenado. */
export function buildOperationTree(operations: CatalogOperation[]): OperationCategoryNode[] {
  const byCategory = new Map<string, CatalogOperation[]>()
  for (const operation of operations) {
    const list = byCategory.get(operation.category) ?? []
    list.push(operation)
    byCategory.set(operation.category, list)
  }
  return [...byCategory.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([category, list]) => ({
      category,
      operations: list.sort((a, b) => a.label.localeCompare(b.label)),
    }))
}

/** Etiqueta legible de una categoría (i18n opcional con fallback en español, F8). */
export function categoryLabel(category: string, translate?: (key: string) => string): string {
  const labels: Record<string, string> = {
    crm: 'CRM',
    email: 'Correo',
    whatsapp: 'WhatsApp',
    notifications: 'Notificaciones',
    tasks: 'Tareas',
    variables: 'Variables',
  }
  const fallback = labels[category] ?? category
  if (!translate) return fallback
  const key = `workflows.category.${category}`
  const translated = translate(key)
  return translated && translated !== key ? translated : fallback
}

/**
 * Etiqueta de una operación con `labelKey` i18n (F8) y fallback al `label`
 * en español cuando no hay traducción.
 */
export function resolveOperationLabel(
  operation: { label: string; labelKey?: string | null },
  translate?: (key: string) => string,
): string {
  if (translate && operation.labelKey) {
    const translated = translate(operation.labelKey)
    if (translated && translated !== operation.labelKey) return translated
  }
  return operation.label
}
