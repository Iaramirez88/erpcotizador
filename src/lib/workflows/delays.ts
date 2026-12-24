/**
 * Cálculo de esperas para el nodo DELAY (F4).
 *
 * Soporta:
 * - `value` (o `seconds`) + `unit` (`seconds | minutes | hours | days`).
 * - `until`: fecha/hora ISO (interpolada) — se espera hasta ese instante.
 *
 * Módulo puro (sin prisma/next) para poder probarlo con vitest.
 */

const UNIT_MULTIPLIERS: Record<string, number> = {
  seconds: 1_000,
  minutes: 60_000,
  hours: 3_600_000,
  days: 86_400_000,
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function normalize(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export type DelayComputation = {
  resumeAt: Date
  durationMs: number
  unit: 'seconds' | 'minutes' | 'hours' | 'days' | 'until'
}

/**
 * Calcula el `resumeAt` de un nodo DELAY. Si la espera es ≤ 0 devuelve `null`.
 * Un `until` en el pasado también devuelve `null` (no espera).
 */
export function computeDelay(
  config: unknown,
  options: { interpolate: (template: string) => string; now?: Date },
): DelayComputation | null {
  const record = asRecord(config) ?? {}
  const now = options.now ?? new Date()

  const untilRaw = normalize(record.until)
  if (untilRaw) {
    const untilValue = options.interpolate(untilRaw)
    const timestamp = new Date(untilValue).getTime()
    if (!Number.isFinite(timestamp)) return null
    const durationMs = timestamp - now.getTime()
    if (durationMs <= 0) return null
    return { resumeAt: new Date(timestamp), durationMs, unit: 'until' }
  }

  const rawValue = Number(record.value ?? record.seconds)
  const unit = normalize(record.unit) || 'seconds'
  const multiplier = UNIT_MULTIPLIERS[unit] ?? UNIT_MULTIPLIERS.seconds
  const durationMs = (Number.isFinite(rawValue) ? Math.max(rawValue, 0) : 0) * multiplier
  if (durationMs <= 0) return null

  return {
    resumeAt: new Date(now.getTime() + durationMs),
    durationMs,
    unit: (Object.keys(UNIT_MULTIPLIERS).includes(unit) ? unit : 'seconds') as DelayComputation['unit'],
  }
}
