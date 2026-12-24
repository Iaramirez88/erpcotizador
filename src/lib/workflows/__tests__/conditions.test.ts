import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/crm', () => ({
  normalizeString: (value: unknown) => (typeof value === 'string' ? value.trim() : ''),
}))

import {
  evaluateCondition,
  evaluateRule,
  parseConditionConfig,
  type ConditionRule,
} from '@/lib/workflows/conditions'

const ctx = (values: Record<string, unknown>) => (field: string) => values[field]

describe('conditions — operadores (F4)', () => {
  const cases: Array<{ operator: ConditionRule['operator']; left: unknown; right: unknown; expected: boolean }> = [
    { operator: 'eq', left: 'a', right: 'a', expected: true },
    { operator: 'eq', left: 'a', right: 'b', expected: false },
    { operator: 'neq', left: 'a', right: 'b', expected: true },
    { operator: 'gt', left: 5, right: 3, expected: true },
    { operator: 'gte', left: 3, right: 3, expected: true },
    { operator: 'lt', left: 2, right: 3, expected: true },
    { operator: 'lte', left: 4, right: 4, expected: true },
    { operator: 'contains', left: 'Hola mundo', right: 'MUNDO', expected: true },
    { operator: 'not_contains', left: 'Hola', right: 'zzz', expected: true },
    { operator: 'starts_with', left: 'producto-123', right: 'PRODUCTO', expected: true },
    { operator: 'ends_with', left: 'archivo.pdf', right: '.pdf', expected: true },
  ]

  for (const item of cases) {
    it(`${item.operator}(${item.left}, ${item.right}) => ${item.expected}`, () => {
      expect(evaluateRule({ field: 'v', operator: item.operator, value: item.right }, ctx({ v: item.left }))).toBe(
        item.expected,
      )
    })
  }

  it('exists / not_exists / empty / not_empty distinguen ausencia de vacío', () => {
    const values = { presente: 'x', vacio: '', nulo: null }
    const getValue = ctx(values)

    expect(evaluateRule({ field: 'presente', operator: 'exists' }, getValue)).toBe(true)
    expect(evaluateRule({ field: 'ausente', operator: 'exists' }, getValue)).toBe(false)
    expect(evaluateRule({ field: 'ausente', operator: 'not_exists' }, getValue)).toBe(true)
    expect(evaluateRule({ field: 'nulo', operator: 'exists' }, getValue)).toBe(false)

    expect(evaluateRule({ field: 'vacio', operator: 'empty' }, getValue)).toBe(true)
    expect(evaluateRule({ field: 'nulo', operator: 'empty' }, getValue)).toBe(true)
    expect(evaluateRule({ field: 'presente', operator: 'empty' }, getValue)).toBe(false)
    expect(evaluateRule({ field: 'presente', operator: 'not_empty' }, getValue)).toBe(true)
    expect(evaluateRule({ field: 'vacio', operator: 'not_empty' }, getValue)).toBe(false)
  })

  it('tipado number, boolean y date', () => {
    expect(evaluateRule({ field: 'n', operator: 'gt', value: 10, type: 'number' }, ctx({ n: '15' }))).toBe(true)
    expect(evaluateRule({ field: 'b', operator: 'eq', value: true, type: 'boolean' }, ctx({ b: 'true' }))).toBe(true)
    expect(
      evaluateRule(
        { field: 'fecha', operator: 'lt', value: '2026-12-31', type: 'date' },
        ctx({ fecha: '2026-01-01' }),
      ),
    ).toBe(true)
  })
})

describe('conditions — grupos AND/OR (F4)', () => {
  it('AND exige todas; OR basta una; subgrupos anidan', () => {
    const getValue = ctx({ a: 1, b: 2, c: 3 })

    expect(
      evaluateCondition(
        { logic: 'AND', rules: [
          { field: 'a', operator: 'gt', value: 0, type: 'number' },
          { field: 'b', operator: 'lt', value: 5, type: 'number' },
        ] },
        getValue,
      ),
    ).toBe(true)

    expect(
      evaluateCondition(
        { logic: 'AND', rules: [
          { field: 'a', operator: 'gt', value: 0, type: 'number' },
          { field: 'b', operator: 'gt', value: 5, type: 'number' },
        ] },
        getValue,
      ),
    ).toBe(false)

    expect(
      evaluateCondition(
        { logic: 'OR', rules: [
          { field: 'a', operator: 'gt', value: 100, type: 'number' },
          { field: 'c', operator: 'eq', value: 3, type: 'number' },
        ] },
        getValue,
      ),
    ).toBe(true)

    expect(
      evaluateCondition(
        {
          logic: 'OR',
          rules: [
            { logic: 'AND', rules: [
              { field: 'a', operator: 'eq', value: 1 },
              { field: 'b', operator: 'eq', value: 99 },
            ] },
            { field: 'c', operator: 'eq', value: 3 },
          ],
        },
        getValue,
      ),
    ).toBe(true)
  })

  it('reglas vacías evalúan true', () => {
    expect(evaluateCondition({ logic: 'AND', rules: [] }, ctx({}))).toBe(true)
  })
})

describe('conditions — compatibilidad v1 (forma plana)', () => {
  it('parsea la forma plana como grupo de una regla', () => {
    const group = parseConditionConfig({ field: 'x', operator: 'contains', value: 'a' })
    expect(group.logic).toBe('AND')
    expect(group.rules).toHaveLength(1)
    expect(group.rules[0]).toMatchObject({ field: 'x', operator: 'contains', value: 'a' })
  })

  it('operador desconocido degrada a eq', () => {
    const group = parseConditionConfig({ field: 'x', operator: 'weird', value: 'a' })
    expect((group.rules[0] as ConditionRule).operator).toBe('eq')
  })
})
