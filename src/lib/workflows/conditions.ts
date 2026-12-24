import { asRecord } from '@/lib/workflows/definition'

/**
 * Evaluación de condiciones de Workflows (F4).
 *
 * - 14 operadores: eq, neq, gt, gte, lt, lte, contains, not_contains,
 *   starts_with, ends_with, exists, not_exists, empty, not_empty.
 * - Tipado `string | number | boolean | date | json | auto` con coerción.
 * - Grupos `{ logic: 'AND' | 'OR', rules: [...] }` (reglas o subgrupos).
 * - Compatibilidad v1: la forma plana `{ field, operator, value }` se lee como
 *   un grupo de una sola regla (sin cambios de comportamiento).
 */

export type ConditionDataType = 'string' | 'number' | 'boolean' | 'date' | 'json' | 'auto'

export type ConditionOperator =
  | 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte'
  | 'contains' | 'not_contains' | 'starts_with' | 'ends_with'
  | 'exists' | 'not_exists' | 'empty' | 'not_empty'

export type ConditionRule = {
  field: string
  operator: ConditionOperator
  value?: unknown
  type?: ConditionDataType
}

export type ConditionGroup = {
  logic: 'AND' | 'OR'
  rules: Array<ConditionRule | ConditionGroup>
}

const OPERATORS = new Set<ConditionOperator>([
  'eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'contains', 'not_contains',
  'starts_with', 'ends_with', 'exists', 'not_exists', 'empty', 'not_empty',
])

export function isConditionOperator(value: unknown): value is ConditionOperator {
  return typeof value === 'string' && OPERATORS.has(value as ConditionOperator)
}

export function isConditionGroup(value: unknown): value is ConditionGroup {
  const record = asRecord(value)
  if (!record) return false
  return Array.isArray(record.rules)
}

/** Convierte un `config` de nodo CONDITION (plano v1 o grupo) a `ConditionGroup`. */
export function parseConditionConfig(config: unknown): ConditionGroup {
  const record = asRecord(config) ?? {}

  if (Array.isArray(record.rules)) {
    const logic = String(record.logic ?? 'AND').toUpperCase() === 'OR' ? 'OR' : 'AND'
    const rules = (record.rules as unknown[])
      .map((item): ConditionRule | ConditionGroup | null => {
        const rule = asRecord(item)
        if (!rule) return null
        if (Array.isArray(rule.rules)) return parseConditionConfig(rule)
        const operator = String(rule.operator ?? 'eq').toLowerCase() as ConditionOperator
        return {
          field: String(rule.field ?? ''),
          operator: isConditionOperator(operator) ? operator : 'eq',
          value: rule.value,
          type: (typeof rule.type === 'string' ? rule.type : undefined) as ConditionDataType | undefined,
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)

    return { logic, rules }
  }

  const operator = String(record.operator ?? 'eq').toLowerCase() as ConditionOperator
  return {
    logic: 'AND',
    rules: [
      {
        field: String(record.field ?? ''),
        operator: isConditionOperator(operator) ? operator : 'eq',
        value: record.value,
        type: (typeof record.type === 'string' ? record.type : undefined) as ConditionDataType | undefined,
      },
    ],
  }
}

function toComparable(value: unknown, type: ConditionDataType | undefined): string | number | boolean | null {
  if (value === undefined || value === null) return null

  switch (type) {
    case 'number': {
      const number = Number(value)
      return Number.isFinite(number) ? number : null
    }
    case 'boolean':
      return value === true || value === 'true' || value === 1 || value === '1'
    case 'date': {
      const timestamp = new Date(String(value)).getTime()
      return Number.isFinite(timestamp) ? timestamp : null
    }
    case 'json':
    case 'string':
    default:
      return typeof value === 'object' ? JSON.stringify(value) : String(value)
  }
}

function compareValues(left: string | number | boolean | null, right: string | number | boolean | null): number {
  if (left === null || right === null) return left === right ? 0 : -1
  if (typeof left === 'number' && typeof right === 'number') return left - right
  if (typeof left === 'boolean' && typeof right === 'boolean') return left === right ? 0 : left ? 1 : -1
  const a = String(left)
  const b = String(right)
  return a < b ? -1 : a > b ? 1 : 0
}

export function evaluateRule(rule: ConditionRule, getValue: (field: string) => unknown): boolean {
  const left = getValue(rule.field)
  const type = rule.type ?? 'auto'

  switch (rule.operator) {
    case 'exists':
      return left !== undefined && left !== null
    case 'not_exists':
      return left === undefined || left === null
    case 'empty':
      return left === undefined || left === null || String(left).trim() === ''
    case 'not_empty':
      return left !== undefined && left !== null && String(left).trim() !== ''
    default:
      break
  }

  const leftComparable = toComparable(left, type)
  const rightComparable = toComparable(rule.value, type)

  switch (rule.operator) {
    case 'neq':
      return compareValues(leftComparable, rightComparable) !== 0
    case 'gt':
      return compareValues(leftComparable, rightComparable) > 0
    case 'gte':
      return compareValues(leftComparable, rightComparable) >= 0
    case 'lt':
      return compareValues(leftComparable, rightComparable) < 0
    case 'lte':
      return compareValues(leftComparable, rightComparable) <= 0
    case 'contains': {
      if (leftComparable === null || rightComparable === null) return false
      return String(leftComparable).toLowerCase().includes(String(rightComparable).toLowerCase())
    }
    case 'not_contains': {
      if (leftComparable === null || rightComparable === null) return true
      return !String(leftComparable).toLowerCase().includes(String(rightComparable).toLowerCase())
    }
    case 'starts_with': {
      if (leftComparable === null || rightComparable === null) return false
      return String(leftComparable).toLowerCase().startsWith(String(rightComparable).toLowerCase())
    }
    case 'ends_with': {
      if (leftComparable === null || rightComparable === null) return false
      return String(leftComparable).toLowerCase().endsWith(String(rightComparable).toLowerCase())
    }
    case 'eq':
    default:
      return compareValues(leftComparable, rightComparable) === 0
  }
}

/** Evalúa un nodo CONDITION (plano v1 o grupo). Reglas vacías ⇒ `true`. */
export function evaluateCondition(config: unknown, getValue: (field: string) => unknown): boolean {
  const group = parseConditionConfig(config)
  const evaluateGroup = (current: ConditionGroup): boolean => {
    if (!current.rules.length) return true
    const results = current.rules.map((rule) =>
      isConditionGroup(rule) ? evaluateGroup(rule) : evaluateRule(rule, getValue),
    )
    return current.logic === 'OR' ? results.some(Boolean) : results.every(Boolean)
  }
  return evaluateGroup(group)
}

