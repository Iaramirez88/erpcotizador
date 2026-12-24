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

/** Etiqueta legible de una categoría (fallback en español, F8). */
export function categoryLabel(category: string): string {
  const labels: Record<string, string> = {
    crm: 'CRM',
    email: 'Email',
    whatsapp: 'WhatsApp',
    notifications: 'Notificaciones',
    tasks: 'Tareas',
    variables: 'Variables',
  }
  return labels[category] ?? category
}
