/**
 * Helpers compartidos para la ficha comercial del producto:
 * campos ampliados (impuesto, galería, comercialización) y variantes.
 * Los usan POST /api/materiales y PUT /api/materiales/[id].
 */

export type NormalizedMaterialVariant = {
  nombre: string
  sku: string | null
  talla: string | null
  color: string | null
  presentacion: string | null
  precio: number | null
  stock: number | null
  activo: boolean
  orden: number
}

function toFiniteNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return null
  return n
}

/** Porcentaje de impuesto acotado entre 0 y 100. Vacío/ inválido => null. */
export function toPctOrNull(value: unknown): number | null {
  const n = toFiniteNumberOrNull(value)
  if (n === null) return null
  return Math.min(100, Math.max(0, n))
}

/** Número opcional no negativo (precio/stock de variante, stock máximo). */
export function toNonNegativeNumberOrNull(value: unknown): number | null {
  const n = toFiniteNumberOrNull(value)
  if (n === null || n < 0) return null
  return n
}

/** URLs de la galería: strings limpios, sin duplicados, máximo 12. */
export function normalizeGaleriaUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(
    new Set(
      value
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  ).slice(0, 12)
}

/** Variantes del producto: nombre obligatorio y único, máximo 60. */
export function normalizeVariants(value: unknown): NormalizedMaterialVariant[] {
  if (!Array.isArray(value)) return []

  const seen = new Set<string>()
  const out: NormalizedMaterialVariant[] = []

  value.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
    const rec = raw as Record<string, unknown>
    const nombre = String(rec.nombre ?? '').trim()
    if (!nombre) return

    const key = nombre.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)

    const textOrNull = (v: unknown) => (typeof v === 'string' ? v.trim() || null : null)

    out.push({
      nombre,
      sku: textOrNull(rec.sku),
      talla: textOrNull(rec.talla),
      color: textOrNull(rec.color),
      presentacion: textOrNull(rec.presentacion),
      precio: toNonNegativeNumberOrNull(rec.precio),
      stock: toNonNegativeNumberOrNull(rec.stock),
      activo: rec.activo !== false,
      orden: index,
    })
  })

  return out.slice(0, 60)
}
