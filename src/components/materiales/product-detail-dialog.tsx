'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  getActiveVariants,
  getBaseUnitPrice,
  getProductDisplayName,
  getUnitPriceLabel,
  getVariantLabel,
  isPurchasable,
  resolveUnitPrice,
  type CatalogProduct,
  type CatalogVariant,
} from '@/lib/catalog-product'
import { formatCurrency, formatUnidadMedidaLabel } from '@/lib/utils'

type ProductDetailDialogProps = {
  product: CatalogProduct | null
  open: boolean
  onOpenChange: (next: boolean) => void
  onAddToCart: (product: CatalogProduct, options: { variant?: CatalogVariant | null; quantity?: number }) => void
  canManage?: boolean
  onEdit?: (product: CatalogProduct) => void
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-words text-right font-medium">{value}</span>
    </div>
  )
}

function BoolBadge({ value, trueLabel, falseLabel }: { value: boolean; trueLabel: string; falseLabel: string }) {
  return (
    <span
      className={`rounded border px-2 py-0.5 text-xs ${
        value ? 'border-green-200 bg-green-50 text-green-800' : 'border-slate-200 bg-slate-100 text-slate-700'
      }`}
    >
      {value ? trueLabel : falseLabel}
    </span>
  )
}

export function ProductDetailDialog({
  product,
  open,
  onOpenChange,
  onAddToCart,
  canManage,
  onEdit,
}: ProductDetailDialogProps) {
  const [quantity, setQuantity] = useState('1')
  const [variantId, setVariantId] = useState('')
  const [activeImage, setActiveImage] = useState<string | null>(null)
  const [resetToken, setResetToken] = useState('')

  const variants = useMemo(() => (product ? getActiveVariants(product) : []), [product])

  // Reinicia la selección cuando cambia el producto o se reabre la ficha
  // (ajuste de estado en render, sin efectos).
  const nextToken = `${open ? 'open' : 'closed'}:${product?.id ?? ''}:${product?.imagenUrl ?? ''}`
  if (nextToken !== resetToken) {
    setResetToken(nextToken)
    setQuantity('1')
    setVariantId('')
    setActiveImage(product?.imagenUrl ?? null)
  }

  const selectedVariant = useMemo(
    () => variants.find((variant) => variant.id === variantId) ?? null,
    [variants, variantId],
  )

  if (!product) {
    return null
  }

  const gallery = Array.from(
    new Set(
      [product.imagenUrl, ...(Array.isArray(product.galeriaUrls) ? product.galeriaUrls : [])]
        .map((url) => String(url ?? '').trim())
        .filter(Boolean),
    ),
  )

  const mainImage = activeImage || product.imagenUrl || '/placeholder-product.svg'
  const comprable = isPurchasable(product)
  const unidadLabel = formatUnidadMedidaLabel(product.unidadMedida)
  const unidadSuffix = getUnitPriceLabel(product.unidadMedida)
  const basePrice = getBaseUnitPrice(product)
  const unitPrice = resolveUnitPrice(product, selectedVariant)
  const needsVariant = variants.length > 0 && !selectedVariant
  const quantityNumber = Math.max(1, Math.floor(Number(quantity) || 1))
  const canAdd = comprable && !needsVariant

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="pr-6">{getProductDisplayName(product)}</DialogTitle>
          <DialogDescription>
            {[product.tipoNombre || product.tipo, product.categoria, product.marca]
              .map((part) => String(part ?? '').trim())
              .filter(Boolean)
              .join(' · ') || 'Ficha del producto'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-[260px_1fr]">
          {/* Multimedia */}
          <div className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mainImage}
              alt={product.nombre}
              className="h-[260px] w-full rounded-lg border object-contain bg-white"
              onError={(e) => {
                e.currentTarget.src = '/placeholder-product.svg'
              }}
            />

            {gallery.length > 1 ? (
              <div className="flex flex-wrap gap-2">
                {gallery.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setActiveImage(url)}
                    className={`h-14 w-14 overflow-hidden rounded border bg-white ${
                      mainImage === url ? 'ring-2 ring-primary' : ''
                    }`}
                    aria-label="Ver imagen"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={product.nombre}
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src = '/placeholder-product.svg'
                      }}
                    />
                  </button>
                ))}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-1.5">
              <BoolBadge value={product.activo !== false} trueLabel="Activo" falseLabel="Inactivo" />
              <BoolBadge value={product.visible !== false} trueLabel="Visible" falseLabel="No visible" />
              <BoolBadge value={product.disponible !== false} trueLabel="Disponible" falseLabel="No disponible" />
            </div>
          </div>

          {/* Ficha */}
          <div className="space-y-4">
            <section className="rounded-lg border p-3">
              <h3 className="mb-1 text-sm font-semibold">Identificación</h3>
              <InfoRow label="Nombre" value={product.nombre} />
              <InfoRow label="SKU / Código" value={product.externalId || '—'} />
              <InfoRow label="Tipo" value={product.tipoNombre || product.tipo || '—'} />
              <InfoRow label="Categoría" value={product.categoria || '—'} />
              <InfoRow label="Marca" value={product.marca || '—'} />
              <InfoRow label="Color" value={product.color || '—'} />
            </section>


            <section className="rounded-lg border p-3">
              <h3 className="mb-1 text-sm font-semibold">Comercial</h3>
              <InfoRow label="Categoría" value={product.categoria || '—'} />
              <InfoRow label="Marca" value={product.marca || '—'} />
              <InfoRow label="Proveedor" value={product.proveedor || '—'} />
              <div className="pt-1 text-sm">
                <div className="text-muted-foreground">Descripción</div>
                <p className="mt-1 whitespace-pre-wrap text-sm">{product.observaciones?.trim() || 'Sin descripción.'}</p>
              </div>
            </section>

            <section className="rounded-lg border p-3">
              <h3 className="mb-1 text-sm font-semibold">Precios</h3>
              <InfoRow
                label="Precio de venta"
                value={`${formatCurrency(basePrice)}${unidadSuffix}`}
              />
              <InfoRow
                label="Costo"
                value={product.precioCompra != null ? formatCurrency(product.precioCompra) : '—'}
              />
              <InfoRow
                label="Impuesto"
                value={product.impuestoPct != null ? `${product.impuestoPct}%` : 'Según configuración de la sede'}
              />
              {(product.quantityDiscounts ?? []).length > 0 ? (
                <div className="pt-1 text-sm">
                  <div className="text-muted-foreground">Descuentos por cantidad</div>
                  <ul className="mt-1 space-y-0.5 text-xs">
                    {(product.quantityDiscounts ?? []).map((tier) => (
                      <li key={tier.id}>Desde {tier.minQty} und: {tier.discountPct}%</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </section>

            <section className="rounded-lg border p-3">
              <h3 className="mb-1 text-sm font-semibold">Inventario</h3>
              {product.tracksInventory === false ? (
                <p className="text-sm text-muted-foreground">No inventariable</p>
              ) : (
                <>
                  <InfoRow
                    label="Existencias"
                    value={`${product.stockActual ?? 0}${unidadLabel ? ` ${unidadLabel}` : ''}`}
                  />
                  <InfoRow label="Mínimo" value={product.stockMinimo ?? 0} />
                  <InfoRow label="Máximo" value={product.stockMaximo != null ? product.stockMaximo : '—'} />
                </>
              )}
            </section>

            <section className="rounded-lg border p-3">
              <h3 className="mb-1 text-sm font-semibold">Comercialización</h3>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <BoolBadge value={product.activo !== false} trueLabel="Activo" falseLabel="Inactivo" />
                <BoolBadge value={product.visible !== false} trueLabel="Visible" falseLabel="No visible" />
                <BoolBadge value={product.disponible !== false} trueLabel="Disponible" falseLabel="No disponible" />
              </div>
            </section>

            <section className="rounded-lg border p-3">
              <h3 className="mb-1 text-sm font-semibold">Variantes</h3>
              {variants.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin variantes configuradas.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {variants.map((variant) => (
                    <li key={variant.id} className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate">
                        {getVariantLabel(variant)}
                        {variant.sku ? ` · ${variant.sku}` : ''}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {variant.precio != null ? formatCurrency(variant.precio) : 'Precio base'}
                        {variant.stock != null ? ` · Stock ${variant.stock}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>


        <DialogFooter className="flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-end">
            {variants.length > 0 ? (
              <div className="min-w-[180px] flex-1 space-y-1">
                <Label htmlFor="ficha-variante" className="text-xs">Variante</Label>
                <select
                  id="ficha-variante"
                  value={variantId}
                  onChange={(e) => setVariantId(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                >
                  <option value="">Selecciona una variante</option>
                  {variants.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {getVariantLabel(variant)}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="w-[110px] space-y-1">
              <Label htmlFor="ficha-cantidad" className="text-xs">Cantidad</Label>
              <Input
                id="ficha-cantidad"
                type="number"
                min={1}
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                disabled={!comprable}
              />
            </div>
          </div>

          <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-end">
            <div className="text-sm">
              <span className="text-muted-foreground">Total: </span>
              <span className="font-semibold">{formatCurrency(unitPrice * quantityNumber)}</span>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {canManage && onEdit ? (
                <Button type="button" variant="outline" onClick={() => onEdit(product)}>
                  Editar
                </Button>
              ) : null}
              <Button
                type="button"
                disabled={!canAdd}
                onClick={() => {
                  if (!canAdd) return
                  onAddToCart(product, { variant: selectedVariant, quantity: quantityNumber })
                  onOpenChange(false)
                }}
              >
                <ShoppingCart className="mr-2 h-4 w-4" />
                Agregar al carrito
              </Button>
            </div>
            {!comprable ? (
              <p className="text-xs text-amber-700">El producto no está disponible para la venta.</p>
            ) : needsVariant ? (
              <p className="text-xs text-muted-foreground">Selecciona una variante para continuar.</p>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

