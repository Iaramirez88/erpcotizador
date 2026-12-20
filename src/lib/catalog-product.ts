/**
 * Tipos y helpers de la ficha del producto usados por el catálogo
 * (tarjeta, ficha de detalle y carrito lateral).
 */

export type CatalogVariant = {
  id: string
  nombre: string
  sku?: string | null
  talla?: string | null
  color?: string | null
  presentacion?: string | null
  precio?: number | null
  stock?: number | null
  activo?: boolean
  orden?: number
}

export type CatalogProduct = {
  id: string
  externalId?: string | null
  nombre: string
  tipo?: string
  tipoNombre?: string | null
  categoria?: string | null
  marca?: string | null
  color?: string | null
  imagenUrl?: string | null
  galeriaUrls?: string[]
  ancho?: number | null
  largo?: number | null
  largoUnidad?: string | null
  espesor?: number | null
  precioM2?: number | null
  precioMetro?: number | null
  precioUnidad?: number | null
  precioCompra?: number | null
  impuestoPct?: number | null
  stockActual?: number
  stockMinimo?: number
  stockMaximo?: number | null
  unidadMedida: string
  visible?: boolean
  disponible?: boolean
  activo: boolean
  tracksInventory?: boolean
  productKind?: string
  supplyMethod?: string
  proveedor?: string | null
  observaciones?: string | null
  variants?: CatalogVariant[]
  quantityDiscounts?: Array<{ id: string; minQty: number; discountPct: number }>
}

export type CatalogCartItemPayload = {
  materialId: string
  variantId: string | null
  variantLabel: string | null
  nombre: string
  sku: string | null
  imagenUrl: string | null
  unidadMedida: string
  precioUnitario: number
  cantidad: number
}

export function getProductDisplayName(product: Pick<CatalogProduct, 'externalId' | 'nombre'>): string {
  const code = String(product.externalId ?? '').trim()
  return code ? `(${code}) ${product.nombre}` : product.nombre
}

/** Precio base del producto según su unidad de cobro (m², ml o unidad). */
export function getBaseUnitPrice(product: Pick<CatalogProduct, 'unidadMedida' | 'precioM2' | 'precioMetro' | 'precioUnidad'>): number {
  const unidad = String(product.unidadMedida ?? '').trim().toLowerCase()
  if (unidad === 'm2' || unidad === 'm²') return Number(product.precioM2) || 0
  if (unidad === 'ml' || unidad === 'metro') return Number(product.precioMetro) || 0
  return Number(product.precioUnidad) || 0
}

export function getUnitPriceLabel(unidadMedida: string | null | undefined): string {
  const unidad = String(unidadMedida ?? '').trim().toLowerCase()
  if (unidad === 'm2' || unidad === 'm²') return '/m²'
  if (unidad === 'ml' || unidad === 'metro') return '/ml'
  if (unidad === 'unidad') return '/und'
  return unidad ? `/${unidad}` : ''
}

/** Precio de la variante si lo define; si no, el precio base del producto. */
export function resolveUnitPrice(product: CatalogProduct, variant?: CatalogVariant | null): number {
  const variantPrice = variant?.precio
  if (typeof variantPrice === 'number' && Number.isFinite(variantPrice) && variantPrice >= 0) return variantPrice
  return getBaseUnitPrice(product)
}

/** Etiqueta legible de una variante (talla / color / presentación). */
export function getVariantLabel(variant: CatalogVariant): string {
  const nombre = String(variant.nombre ?? '').trim()
  if (nombre) return nombre

  return [variant.talla, variant.color, variant.presentacion]
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' · ')
}

export function getActiveVariants(product: Pick<CatalogProduct, 'variants'>): CatalogVariant[] {
  return (product.variants ?? []).filter((variant) => variant.activo !== false)
}

export function isPurchasable(product: Pick<CatalogProduct, 'activo' | 'disponible'>): boolean {
  return product.activo !== false && product.disponible !== false
}
