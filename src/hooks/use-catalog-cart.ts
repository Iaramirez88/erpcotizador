import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getVariantLabel,
  resolveUnitPrice,
  type CatalogCartItemPayload,
  type CatalogProduct,
  type CatalogVariant,
} from '@/lib/catalog-product'

export type CatalogCartLine = CatalogCartItemPayload & {
  key: string
}

export const CATALOG_CART_STORAGE_KEY = 'sgd.catalogo.carrito.v1'
export const CATALOG_CART_DRAFT_STORAGE_KEY = 'sgd.catalogo.carrito.borrador.v1'

function buildLineKey(materialId: string, variantId: string | null): string {
  return `${materialId}::${variantId ?? 'base'}`
}

function isCartLine(value: unknown): value is CatalogCartLine {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const rec = value as Record<string, unknown>
  return (
    typeof rec.key === 'string' &&
    typeof rec.materialId === 'string' &&
    typeof rec.nombre === 'string' &&
    typeof rec.precioUnitario === 'number' &&
    Number.isFinite(rec.precioUnitario) &&
    typeof rec.cantidad === 'number' &&
    Number.isFinite(rec.cantidad) &&
    rec.cantidad > 0
  )
}

/**
 * Carrito del catálogo persistido en localStorage.
 * Se conserva entre sesiones para que el usuario pueda seguir agregando
 * productos o continuar un borrador.
 */
export function useCatalogCart() {
  const [lines, setLines] = useState<CatalogCartLine[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    // Hidratación única desde localStorage: debe ocurrir tras el primer render
    // para no romper la hidratación SSR con el HTML inicial.
    const normalize = (value: unknown): CatalogCartLine[] =>
      Array.isArray(value)
        ? value.filter(isCartLine).map((line) => ({ ...line, cantidad: Math.max(1, Math.floor(line.cantidad)) }))
        : []

    try {
      const raw = window.localStorage.getItem(CATALOG_CART_STORAGE_KEY)
      const stored = raw ? normalize(JSON.parse(raw) as unknown) : []

      if (stored.length > 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLines(stored)
      } else {
        // Si el carrito está vacío, retoma el último borrador guardado.
        const draftRaw = window.localStorage.getItem(CATALOG_CART_DRAFT_STORAGE_KEY)
        const draft = draftRaw ? (JSON.parse(draftRaw) as { lines?: unknown } | null) : null
        const draftLines = normalize(draft?.lines)
        if (draftLines.length > 0) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setLines(draftLines)
        }
      }
    } catch {
      // localStorage no disponible o contenido inválido: se ignora.
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(CATALOG_CART_STORAGE_KEY, JSON.stringify(lines))
    } catch {
      // Sin espacio o sin permisos: el carrito sigue funcionando en memoria.
    }
  }, [lines, hydrated])

  const addItem = useCallback(
    (product: CatalogProduct, options?: { variant?: CatalogVariant | null; quantity?: number }) => {
      const variant = options?.variant ?? null
      const quantity = Math.max(1, Math.floor(Number(options?.quantity) || 1))
      const variantId = variant?.id ?? null
      const key = buildLineKey(product.id, variantId)
      const variantLabel = variant ? getVariantLabel(variant) : null
      const precioUnitario = resolveUnitPrice(product, variant)

      setLines((current) => {
        const existing = current.find((line) => line.key === key)
        if (existing) {
          return current.map((line) =>
            line.key === key ? { ...line, cantidad: line.cantidad + quantity, precioUnitario } : line,
          )
        }

        return [
          ...current,
          {
            key,
            materialId: product.id,
            variantId,
            variantLabel,
            nombre: product.nombre,
            sku: variant?.sku || product.externalId || null,
            imagenUrl: product.imagenUrl ?? null,
            unidadMedida: product.unidadMedida || 'unidad',
            precioUnitario,
            cantidad: quantity,
          },
        ]
      })
    },
    [],
  )

  const setQuantity = useCallback((key: string, quantity: number) => {
    const safeQuantity = Math.max(1, Math.floor(Number(quantity) || 1))
    setLines((current) => current.map((line) => (line.key === key ? { ...line, cantidad: safeQuantity } : line)))
  }, [])

  const removeItem = useCallback((key: string) => {
    setLines((current) => current.filter((line) => line.key !== key))
  }, [])

  const clearCart = useCallback(() => {
    setLines([])
  }, [])

  const summary = useMemo(() => {
    const totalQuantity = lines.reduce((acc, line) => acc + line.cantidad, 0)
    const subtotal = lines.reduce((acc, line) => acc + line.cantidad * line.precioUnitario, 0)
    return {
      totalQuantity,
      subtotal,
      itemCount: lines.length,
      isEmpty: lines.length === 0,
    }
  }, [lines])

  return {
    lines,
    hydrated,
    addItem,
    setQuantity,
    removeItem,
    clearCart,
    ...summary,
  }
}
