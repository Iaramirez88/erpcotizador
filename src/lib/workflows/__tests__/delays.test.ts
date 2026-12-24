import { describe, it, expect } from 'vitest'
import { computeDelay } from '@/lib/workflows/delays'

const interpolate = (template: string) => template
const now = new Date('2026-12-24T12:00:00Z')

describe('computeDelay (F4)', () => {
  it('calcula segundos/minutos/horas/días', () => {
    expect(computeDelay({ value: 30, unit: 'seconds' }, { interpolate, now })?.durationMs).toBe(30_000)
    expect(computeDelay({ value: 2, unit: 'minutes' }, { interpolate, now })?.durationMs).toBe(120_000)
    expect(computeDelay({ value: 1, unit: 'hours' }, { interpolate, now })?.durationMs).toBe(3_600_000)
    expect(computeDelay({ value: 2, unit: 'days' }, { interpolate, now })?.durationMs).toBe(172_800_000)
  })

  it('devuelve null para esperas ≤ 0', () => {
    expect(computeDelay({ value: 0, unit: 'seconds' }, { interpolate, now })).toBeNull()
    expect(computeDelay({ value: -5, unit: 'minutes' }, { interpolate, now })).toBeNull()
  })

  it('soporta `until` con fecha ISO (y en el pasado → null)', () => {
    const future = computeDelay({ until: '2026-12-24T13:00:00Z' }, { interpolate, now })
    expect(future?.unit).toBe('until')
    expect(future?.durationMs).toBe(3_600_000)

    expect(computeDelay({ until: '2026-12-24T11:00:00Z' }, { interpolate, now })).toBeNull()
    expect(computeDelay({ until: 'no-es-fecha' }, { interpolate, now })).toBeNull()
  })

  it('interpola `until` con variables', () => {
    const interpolateVar = (template: string) => (template === '{{fin}}' ? '2026-12-24T13:00:00Z' : template)
    expect(computeDelay({ until: '{{fin}}' }, { interpolate: interpolateVar, now })?.durationMs).toBe(3_600_000)
  })

  it('unidad desconocida degrada a segundos', () => {
    expect(computeDelay({ value: 30, unit: 'fortnights' }, { interpolate, now })?.durationMs).toBe(30_000)
  })

  it('resumeAt es coherente con now + duration', () => {
    const result = computeDelay({ value: 1, unit: 'days' }, { interpolate, now })!
    expect(result.resumeAt.getTime() - now.getTime()).toBe(result.durationMs)
  })
})
