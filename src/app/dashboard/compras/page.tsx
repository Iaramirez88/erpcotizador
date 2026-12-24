'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ImportDialog } from '@/components/import/import-dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { FileSpreadsheet, MoreVertical, Upload } from 'lucide-react'
import { RowActionsMenu } from '@/components/ui/row-actions-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { DataViewToggle } from '@/components/dashboard/data-view-toggle'
import { ErpPageHero } from '@/components/dashboard/erp-page-chrome'
import { CatalogModuleTabs } from '@/components/inventory/catalog-module-tabs'
import { useCurrentUserAccess } from '@/hooks/use-current-user-access'
import { useDataViewMode } from '@/hooks/use-data-view-mode'
import { useI18n } from '@/components/providers/i18n-provider'
import { parsePurchaseOrderPrefillParam, type PurchaseWorkbenchMode } from '@/lib/purchase-order-prefill'

type RopServiceCatalogItem = {
  id: string
  name: string
  code: string
  subcategory: {
    id: string
    name: string
    category: {
      id: string
      name: string
    }
  }
}

type RopDiscoveryItem = {
  companyId: string
  title: string
  subtitle: string | null
  city: string | null
  region: string | null
  trustScore: number | null
  serviceName: string | null
  reason: string
}

type RopOrderContext = {
  compraId: string
  supplierName: string
  documentLabel: string
  items: Array<{ id: string; descripcion: string }>
}

type CompraItem = {
  id?: string
  materialId?: string
  descripcion: string
  cantidad: number
  unidad: string
  precioUnitario: number
  descuento: number
  ivaPorcentaje: number
}

type Compra = {
  id: string
  fechaCompra: string
  estado: 'BORRADOR' | 'REGISTRADA' | 'ANULADA'
  proveedorNombre: string
  proveedorTelefono: string | null
  proveedorDireccion: string | null
  recibidoPorNombre: string | null
  numeroPedido: string | null
  numeroOrden: string | null
  numeroFactura: string | null
  sede: string | null
  observaciones: string | null
  subtotalSinIva: number
  iva: number
  descuentoTotal: number
  subtotalConIva: number
  total: number
  pagado?: number
  saldo?: number
  autorizado: boolean
  items: Array<{
    id: string
    materialId: string | null
    descripcion: string
    cantidad: number
    unidad: string | null
    precioUnitario: number
    descuento: number
    iva: number
    total: number
    orden: number
  }>
}

type CompraPago = {
  id: string
  fecha: string
  monto: number
  metodo: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER'
  referencia: string | null
  observaciones: string | null
  soporteUrl?: string | null
  soporteOriginalName?: string | null
  soporteMimeType?: string | null
  soporteSizeBytes?: number | null
  user?: { name?: string | null; email?: string | null }
}

type RestaurantIngredient = {
  id: string
  nombre: string
  unidadMedida: string
  precioCompra: number | null
  restaurantRole: 'INGREDIENT'
}

function n(value: unknown, fallback = 0) {
  const num = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(num) ? num : fallback
}

function dateInputValue(date = new Date()) {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function formatCOP(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(
    n(value, 0)
  )
}

function computeLineTotal(item: CompraItem) {
  const base = Math.max(0, n(item.cantidad, 1) * n(item.precioUnitario, 0) - n(item.descuento, 0))
  return base + computeLineVat(item)
}

function computeLineVat(item: CompraItem) {
  const base = Math.max(0, n(item.cantidad, 1) * n(item.precioUnitario, 0) - n(item.descuento, 0))
  return base * Math.max(0, n(item.ivaPorcentaje, 0)) / 100
}

function vatPercentageFromAmounts(item: { cantidad?: number; precioUnitario?: number; descuento?: number; iva?: number }) {
  const base = Math.max(0, n(item.cantidad, 1) * n(item.precioUnitario, 0) - n(item.descuento, 0))
  return base > 0 ? n(item.iva, 0) * 100 / base : 0
}

function computeTotals(items: CompraItem[]) {
  let subtotalSinIva = 0
  let iva = 0
  let descuentoTotal = 0
  let total = 0

  for (const it of items) {
    const base = Math.max(0, n(it.cantidad, 1) * n(it.precioUnitario, 0) - n(it.descuento, 0))
    const lineVat = computeLineVat(it)
    subtotalSinIva += base
    iva += lineVat
    descuentoTotal += n(it.descuento, 0)
    total += base + lineVat
  }

  return { subtotalSinIva, iva, descuentoTotal, subtotalConIva: subtotalSinIva + iva, total }
}

function getCompraMode(compra: Pick<Compra, 'estado'>): PurchaseWorkbenchMode {
  return compra.estado === 'BORRADOR' ? 'order' : 'purchase'
}

function compraPdfFilename(compra: Pick<Compra, 'id' | 'numeroFactura' | 'numeroOrden' | 'numeroPedido'>) {
  return compra.numeroOrden || compra.numeroFactura || compra.numeroPedido || compra.id
}

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function inferRopServiceFromOrder(items: Compra['items'], catalog: RopServiceCatalogItem[]) {
  const sourceText = normalizeText(items.map((item) => item.descripcion).join(' '))
  if (!sourceText) return null

  const sourceTokens = new Set(sourceText.split(' ').filter((token) => token.length >= 4))
  let bestMatch: { score: number; item: RopServiceCatalogItem } | null = null

  for (const item of catalog) {
    const candidateText = normalizeText(`${item.name} ${item.code} ${item.subcategory.name} ${item.subcategory.category.name}`)
    const candidateTokens = candidateText.split(' ').filter((token) => token.length >= 4)
    const score = candidateTokens.reduce((acc, token) => acc + (sourceTokens.has(token) ? 1 : 0), 0)
    if (!score) continue
    if (!bestMatch || score > bestMatch.score) {
      bestMatch = { score, item }
    }
  }

  return bestMatch?.item ?? null
}

function buildRopNeedFromCompraHref(args: {
  compraId: string
  documentLabel: string
  supplierName: string
  items: Array<{ descripcion: string }>
  serviceCatalogId?: string | null
}) {
  const params = new URLSearchParams()
  params.set('title', `Abastecimiento para ${args.documentLabel}`)
  params.set('descriptionPublic', `Necesidad de compra derivada de ${args.documentLabel}. Proveedor actual: ${args.supplierName}. Ítems iniciales: ${args.items.slice(0, 3).map((item) => item.descripcion).filter(Boolean).join(', ')}.`)
  params.set('requirementsPrivate', `Origen ERP: compra ${args.compraId}. Contexto de abastecimiento en módulo de compras.`)
  params.set('sourceRef', `compra:${args.compraId}`)
  params.set('sourceType', 'PURCHASE')
  if (args.serviceCatalogId) params.set('serviceCatalogId', args.serviceCatalogId)
  return `/dashboard/rop/necesidades/nueva?${params.toString()}`
}

export default function ComprasPage() {
  const { t, language } = useI18n()
  const router = useRouter()
  const searchParams = useSearchParams()
  const locale = language === 'en' ? 'en-US' : 'es-CO'
  const naText = t('common.na')
  const { mode: dataViewMode, setMode: setDataViewMode } = useDataViewMode('compras.history', 'list')
  const appliedPrefillRef = useRef<string | null>(null)
  const { data: accessData, hasWriteAccess } = useCurrentUserAccess()
  const canManagePurchases = hasWriteAccess('COMPRAS')
  const canAccessRestaurant = accessData?.canAccessRestaurant === true

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [compras, setCompras] = useState<Compra[]>([])
  const [activeMode, setActiveMode] = useState<PurchaseWorkbenchMode>('purchase')
  const [editingCompraId, setEditingCompraId] = useState<string | null>(null)

  function paymentMethodLabel(method: CompraPago['metodo'] | string): string {
    if (method === 'TRANSFER') return t('purchases.payments.method.transfer')
    if (method === 'CASH') return t('purchases.payments.method.cash')
    if (method === 'CARD') return t('purchases.payments.method.card')
    if (method === 'OTHER') return t('purchases.payments.method.other')
    return String(method)
  }

  function paymentStatusLabel(summary: { pagado: number; saldo: number }): string {
    if (summary.pagado <= 0) return t('purchases.payments.status.due')
    if (summary.saldo > 0) return t('purchases.payments.status.partial')
    return t('purchases.payments.status.paid')
  }

  const [pagoOpen, setPagoOpen] = useState(false)
  const [pagoCompra, setPagoCompra] = useState<Compra | null>(null)
  const [pagoLoading, setPagoLoading] = useState(false)
  const [pagos, setPagos] = useState<CompraPago[]>([])
  const [pagoSummary, setPagoSummary] = useState<{ pagado: number; saldo: number }>({ pagado: 0, saldo: 0 })
  const [pagoForm, setPagoForm] = useState({
    fecha: (() => {
      const d = new Date()
      const yyyy = d.getFullYear()
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      return `${yyyy}-${mm}-${dd}`
    })(),
    monto: '',
    metodo: 'TRANSFER' as CompraPago['metodo'],
    referencia: '',
    observaciones: '',
    soporteFile: null as File | null,
  })

  const [fechaCompra, setFechaCompra] = useState<string>(() => {
    return dateInputValue()
  })
  const [proveedorNombre, setProveedorNombre] = useState('')
  const [proveedorTelefono, setProveedorTelefono] = useState('')
  const [proveedorDireccion, setProveedorDireccion] = useState('')
  const [recibidoPorNombre, setRecibidoPorNombre] = useState('')
  const [numeroFactura, setNumeroFactura] = useState('')
  const [numeroOrden, setNumeroOrden] = useState('')
  const [numeroPedido, setNumeroPedido] = useState('')
  const [sede, setSede] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [items, setItems] = useState<CompraItem[]>([{ descripcion: '', cantidad: 1, unidad: '', precioUnitario: 0, descuento: 0, ivaPorcentaje: 0 }])
  const [restaurantIngredients, setRestaurantIngredients] = useState<RestaurantIngredient[]>([])
  const [ropDialogOpen, setRopDialogOpen] = useState(false)
  const [ropLoading, setRopLoading] = useState(false)
  const [ropRecommendations, setRopRecommendations] = useState<RopDiscoveryItem[]>([])
  const [ropContext, setRopContext] = useState<RopOrderContext | null>(null)
  const [ropMatchedService, setRopMatchedService] = useState<RopServiceCatalogItem | null>(null)

  const query = useMemo(() => search.trim(), [search])
  const currentPurchaseSection = useMemo(
    () => (activeMode === 'order'
      ? {
          label: t('purchases.modes.order'),
          title: t('purchases.modes.order'),
          description: 'Borradores y órdenes pendientes por aprobar, registrar o recibir.',
          primaryActionLabel: 'Nueva orden',
          secondaryActionLabel: 'Nueva recepción',
          primaryActionMode: 'order' as PurchaseWorkbenchMode,
          secondaryActionMode: 'purchase' as PurchaseWorkbenchMode,
        }
      : {
          label: t('nav.purchaseReceipts'),
          title: t('nav.purchaseReceipts'),
          description: 'Recepciones y compras registradas con trazabilidad de ítems, pago y soporte.',
          primaryActionLabel: 'Nueva recepción',
          secondaryActionLabel: 'Nueva orden',
          primaryActionMode: 'purchase' as PurchaseWorkbenchMode,
          secondaryActionMode: 'order' as PurchaseWorkbenchMode,
        }),
    [activeMode, t]
  )
  const filteredCompras = useMemo(
    () => compras.filter((compra) => activeMode === 'order' ? compra.estado === 'BORRADOR' : compra.estado !== 'BORRADOR'),
    [activeMode, compras]
  )
  const draftOrdersCount = useMemo(() => compras.filter((compra) => compra.estado === 'BORRADOR').length, [compras])
  const recordedPurchasesCount = useMemo(() => compras.filter((compra) => compra.estado !== 'BORRADOR').length, [compras])

  function resetForm(nextMode: PurchaseWorkbenchMode = activeMode) {
    setEditingCompraId(null)
    setFechaCompra(dateInputValue())
    setProveedorNombre('')
    setProveedorTelefono('')
    setProveedorDireccion('')
    setRecibidoPorNombre('')
    setNumeroFactura('')
    setNumeroOrden('')
    setNumeroPedido('')
    setSede('')
    setObservaciones('')
    setItems([{ descripcion: '', cantidad: 1, unidad: '', precioUnitario: 0, descuento: 0, ivaPorcentaje: 0 }])
    setActiveMode(nextMode)
  }

  function openForm(nextMode: PurchaseWorkbenchMode) {
    resetForm(nextMode)
    setFormOpen(true)
  }

  function applyPrefill(prefill: ReturnType<typeof parsePurchaseOrderPrefillParam>) {
    if (!prefill) return
    const nextMode = prefill.mode === 'purchase' ? 'purchase' : 'order'
    setEditingCompraId(null)
    setActiveMode(nextMode)
    setFechaCompra(dateInputValue())
    setProveedorNombre(prefill.supplierName ?? '')
    setProveedorTelefono(prefill.supplierPhone ?? '')
    setProveedorDireccion(prefill.supplierAddress ?? '')
    setRecibidoPorNombre('')
    setNumeroFactura('')
    setNumeroOrden(prefill.orderNumber ?? '')
    setNumeroPedido(prefill.requestNumber ?? '')
    setSede(prefill.site ?? '')
    setObservaciones(prefill.notes ?? '')
    setItems(
      prefill.items?.length
        ? prefill.items.map((item) => ({
            descripcion: item.descripcion,
            cantidad: n(item.cantidad, 1),
            unidad: '',
            precioUnitario: n(item.precioUnitario, 0),
            descuento: n(item.descuento, 0),
            ivaPorcentaje: vatPercentageFromAmounts(item),
          }))
        : [{ descripcion: '', cantidad: 1, unidad: '', precioUnitario: 0, descuento: 0, ivaPorcentaje: 0 }]
    )
      setFormOpen(true)
  }

  function loadCompraIntoForm(compra: Compra, nextMode: PurchaseWorkbenchMode = getCompraMode(compra)) {
    setEditingCompraId(compra.id)
    setActiveMode(nextMode)
    setFechaCompra(String(compra.fechaCompra).slice(0, 10))
    setProveedorNombre(compra.proveedorNombre || '')
    setProveedorTelefono(compra.proveedorTelefono || '')
    setProveedorDireccion(compra.proveedorDireccion || '')
    setRecibidoPorNombre(compra.recibidoPorNombre || '')
    setNumeroFactura(compra.numeroFactura || '')
    setNumeroOrden(compra.numeroOrden || '')
    setNumeroPedido(compra.numeroPedido || '')
    setSede(compra.sede || '')
    setObservaciones(compra.observaciones || '')
    setItems(
      compra.items.length
        ? compra.items.map((item) => ({
            id: item.id,
            materialId: item.materialId || undefined,
            descripcion: item.descripcion,
            cantidad: n(item.cantidad, 1),
            unidad: item.unidad || '',
            precioUnitario: n(item.precioUnitario, 0),
            descuento: n(item.descuento, 0),
            ivaPorcentaje: vatPercentageFromAmounts(item),
          }))
        : [{ descripcion: '', cantidad: 1, unidad: '', precioUnitario: 0, descuento: 0, ivaPorcentaje: 0 }]
    )
      setFormOpen(true)
  }

  function getStatusLabel(compra: Compra) {
    if (compra.estado === 'BORRADOR') return t('purchases.status.draft')
    if (compra.estado === 'ANULADA') return t('purchases.status.cancelled')
    return t('purchases.status.recorded')
  }

  function getListDocumentValue(compra: Compra) {
    if (activeMode === 'order') return compra.numeroOrden || compra.numeroPedido || naText
    return compra.numeroFactura || compra.numeroOrden || compra.numeroPedido || naText
  }

  const exportExcel = () => {
    const params = new URLSearchParams()
    if (query) params.set('search', query)
    const url = params.toString() ? `/api/compras/export?${params.toString()}` : '/api/compras/export'
    window.location.href = url
  }

  async function load() {
    setLoading(true)
    try {
      const url = new URL('/api/compras', window.location.origin)
      if (query) url.searchParams.set('search', query)
      const res = await fetch(url.toString())
      const json = await res.json().catch(() => null)
      setCompras(json?.data ?? [])
    } finally {
      setLoading(false)
    }
  }

  async function openPagos(compra: Compra) {
    setPagoCompra(compra)
    setPagoOpen(true)
    setPagoLoading(true)
    try {
      const res = await fetch(`/api/compras/${compra.id}/pagos`)
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) throw new Error(json?.error ?? t('purchases.payments.errors.loadFailed'))
      setPagos((json.data?.pagos ?? []) as CompraPago[])
      setPagoSummary({ pagado: n(json.data?.pagado, 0), saldo: n(json.data?.saldo, 0) })
    } catch (e) {
      alert(e instanceof Error ? e.message : t('common.unexpectedError'))
    } finally {
      setPagoLoading(false)
    }
  }

  async function registrarPago() {
    if (!pagoCompra) return
    const monto = n(pagoForm.monto, 0)
    if (!monto || monto <= 0) {
      alert(t('purchases.payments.errors.invalidAmount'))
      return
    }
    setPagoLoading(true)
    try {
      const hasFile = !!pagoForm.soporteFile
      const res = await fetch(`/api/compras/${pagoCompra.id}/pagos`,
        hasFile
          ? {
              method: 'POST',
              body: (() => {
                const fd = new FormData()
                fd.set('fecha', pagoForm.fecha)
                fd.set('monto', String(monto))
                fd.set('metodo', pagoForm.metodo)
                fd.set('referencia', pagoForm.referencia.trim() || '')
                fd.set('observaciones', pagoForm.observaciones.trim() || '')
                if (pagoForm.soporteFile) fd.set('file', pagoForm.soporteFile)
                return fd
              })(),
            }
          : {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                fecha: pagoForm.fecha,
                monto,
                metodo: pagoForm.metodo,
                referencia: pagoForm.referencia.trim() || null,
                observaciones: pagoForm.observaciones.trim() || null,
              }),
            }
      )
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) throw new Error(json?.error ?? t('purchases.payments.errors.registerFailed'))
      setPagos((json.data?.pagos ?? []) as CompraPago[])
      setPagoSummary({ pagado: n(json.data?.pagado, 0), saldo: n(json.data?.saldo, 0) })
      setPagoForm((prev) => ({ ...prev, monto: '', referencia: '', observaciones: '', soporteFile: null }))
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : t('common.unexpectedError'))
    } finally {
      setPagoLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  useEffect(() => {
    if (!canAccessRestaurant) {
      setRestaurantIngredients([])
      return
    }

    let cancelled = false
    void fetch('/api/materiales?pageSize=all&activo=true')
      .then((response) => response.json())
      .then((json) => {
        if (cancelled) return
        const materials = Array.isArray(json?.data) ? json.data : []
        setRestaurantIngredients(materials.filter((material: RestaurantIngredient) => material.restaurantRole === 'INGREDIENT'))
      })
      .catch(() => {
        if (!cancelled) setRestaurantIngredients([])
      })

    return () => {
      cancelled = true
    }
  }, [canAccessRestaurant])

  useEffect(() => {
    const nextMode = searchParams?.get('mode') === 'order' ? 'order' : 'purchase'
    setActiveMode((current) => (current === nextMode ? current : nextMode))
  }, [searchParams])

  function syncPurchaseModeRoute(nextMode: PurchaseWorkbenchMode) {
    router.replace(nextMode === 'order' ? '/dashboard/compras?mode=order' : '/dashboard/compras')
  }

  useEffect(() => {
    const encoded = searchParams?.get('prefill')
    if (!encoded || appliedPrefillRef.current === encoded) return

    const parsed = parsePurchaseOrderPrefillParam(encoded)
    if (!parsed) return

    appliedPrefillRef.current = encoded
    applyPrefill(parsed)
    router.replace('/dashboard/compras')
  }, [router, searchParams])

  const totals = useMemo(() => computeTotals(items.filter((it) => it.descripcion.trim())), [items])

  function updateItem(index: number, patch: Partial<CompraItem>) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)))
  }

  function selectRestaurantIngredient(index: number, materialId: string) {
    const ingredient = restaurantIngredients.find((item) => item.id === materialId)
    updateItem(index, ingredient
      ? {
          materialId: ingredient.id,
          descripcion: ingredient.nombre,
          unidad: ingredient.unidadMedida,
          precioUnitario: n(ingredient.precioCompra, 0),
        }
      : { materialId: undefined })
  }

  function addItem() {
    setItems((prev) => [...prev, { descripcion: '', cantidad: 1, unidad: '', precioUnitario: 0, descuento: 0, ivaPorcentaje: 0 }])
  }

  function updateItemTotal(index: number, total: number) {
    setItems((prev) => prev.map((item, itemIndex) => {
      if (itemIndex !== index) return item
      const cantidad = Math.max(0.000001, n(item.cantidad, 1))
      const vatFactor = 1 + Math.max(0, n(item.ivaPorcentaje, 0)) / 100
      const baseBeforeVat = Math.max(0, n(total, 0)) / vatFactor
      return { ...item, precioUnitario: (baseBeforeVat + n(item.descuento, 0)) / cantidad }
    }))
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  async function saveCompra() {
    if (!proveedorNombre.trim()) return

    setSaving(true)
    try {
      const cleanItems = items
        .map((it) => ({
          descripcion: it.descripcion.trim(),
          materialId: canAccessRestaurant ? (it.materialId || null) : null,
          cantidad: n(it.cantidad, 1),
          unidad: it.unidad.trim() || null,
          precioUnitario: n(it.precioUnitario, 0),
          descuento: n(it.descuento, 0),
          subtotalSinIva: Math.max(0, n(it.cantidad, 1) * n(it.precioUnitario, 0) - n(it.descuento, 0)),
          iva: computeLineVat(it),
          total: computeLineTotal(it),
        }))
        .filter((it) => it.descripcion)

      const payload = {
        fechaCompra,
        estado: activeMode === 'order' ? 'BORRADOR' : 'REGISTRADA',
        proveedorNombre: proveedorNombre.trim(),
        proveedorTelefono: proveedorTelefono.trim() || null,
        proveedorDireccion: proveedorDireccion.trim() || null,
        recibidoPorNombre: activeMode === 'purchase' ? (recibidoPorNombre.trim() || null) : null,
        numeroFactura: activeMode === 'purchase' ? (numeroFactura.trim() || null) : null,
        numeroOrden: numeroOrden.trim() || null,
        numeroPedido: numeroPedido.trim() || null,
        sede: sede.trim() || null,
        observaciones: observaciones.trim() || null,
        items: cleanItems,
        subtotalSinIva: totals.subtotalSinIva,
        iva: totals.iva,
        descuentoTotal: totals.descuentoTotal,
        subtotalConIva: totals.subtotalConIva,
        total: totals.total,
      }

      const res = await fetch(editingCompraId ? `/api/compras/${editingCompraId}` : '/api/compras', {
        method: editingCompraId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => null)
        throw new Error(err?.error ?? t('purchases.errors.createFailed'))
      }

      resetForm(activeMode)
      setFormOpen(false)
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : t('common.unexpectedError'))
    } finally {
      setSaving(false)
    }
  }

  async function toggleAutorizar(compra: Compra) {
    try {
      const res = await fetch(`/api/compras/${compra.id}/autorizar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autorizado: !compra.autorizado }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => null)
        throw new Error(err?.error ?? t('purchases.errors.updateFailed'))
      }
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : t('common.unexpectedError'))
    }
  }

  async function deleteCompra(compra: Compra) {
    if (!confirm(t('purchases.confirm.deletePurchase'))) return
    try {
      const res = await fetch(`/api/compras/${compra.id}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json().catch(() => null)
        throw new Error(err?.error ?? t('purchases.errors.deleteFailed'))
      }
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : t('common.unexpectedError'))
    }
  }

  async function downloadCompraPdf(compra: Compra) {
    try {
      const res = await fetch(`/api/compras/${compra.id}/pdf?download=1`)
      if (!res.ok) {
        const json = await res.json().catch(() => null)
        throw new Error(json?.error ?? t('purchases.errors.downloadPdf'))
      }

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${compraPdfFilename(compra)}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(anchor)
    } catch (error) {
      console.error('Error descargando PDF de compra:', error)
      alert(error instanceof Error ? error.message : t('purchases.errors.downloadPdf'))
    }
  }

  function openCompraPdf(compra: Compra) {
    window.open(`/api/compras/${compra.id}/pdf`, '_blank', 'noopener,noreferrer')
  }

  async function openRopSuppliers(compra: Compra) {
    setRopDialogOpen(true)
    setRopLoading(true)
    setRopRecommendations([])
    setRopMatchedService(null)
    setRopContext({
      compraId: compra.id,
      supplierName: compra.proveedorNombre,
      documentLabel: getListDocumentValue(compra),
      items: compra.items.map((item) => ({ id: item.id, descripcion: item.descripcion })),
    })

    try {
      const catalogRes = await fetch('/api/rop/v1/catalog/services', { cache: 'no-store' })
      const catalogJson = await catalogRes.json().catch(() => null)
      if (!catalogRes.ok || !Array.isArray(catalogJson?.data)) {
        throw new Error('No se pudo cargar el catálogo ROP.')
      }

      const catalog = catalogJson.data as RopServiceCatalogItem[]
      const matchedService = inferRopServiceFromOrder(compra.items, catalog)
      setRopMatchedService(matchedService)

      const params = new URLSearchParams()
      if (matchedService?.id) params.set('serviceCatalogId', matchedService.id)
      const discoveryUrl = params.toString() ? `/api/rop/v1/discovery/companies?${params.toString()}` : '/api/rop/v1/discovery/companies'
      const discoveryRes = await fetch(discoveryUrl, { cache: 'no-store' })
      const discoveryJson = await discoveryRes.json().catch(() => null)
      if (!discoveryRes.ok || !Array.isArray(discoveryJson?.data)) {
        throw new Error('No se pudieron cargar proveedores sugeridos.')
      }

      setRopRecommendations((discoveryJson.data as RopDiscoveryItem[]).slice(0, 6))
    } catch (error) {
      console.error('ROP purchase suggestions error:', error)
      setRopRecommendations([])
    } finally {
      setRopLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <ErpPageHero
        breadcrumbs={[
          { label: 'Inicio', href: '/dashboard' },
          { label: 'Compras', href: '/dashboard/compras' },
          { label: currentPurchaseSection.label },
        ]}
        title={<span data-tour="compras-title">{currentPurchaseSection.title}</span>}
        description={currentPurchaseSection.description}
        titleActions={
          canManagePurchases ? (
            <>
              <Button variant="outline" onClick={() => openForm(currentPurchaseSection.secondaryActionMode)}>
                {currentPurchaseSection.secondaryActionLabel}
              </Button>
              <Button onClick={() => openForm(currentPurchaseSection.primaryActionMode)} data-tour="compras-new">
                {currentPurchaseSection.primaryActionLabel}
              </Button>
            </>
          ) : null
        }
        stats={[
          { label: 'Recepciones', value: recordedPurchasesCount, hint: 'Registros ya formalizados', tone: 'neutral' },
          { label: 'Órdenes', value: draftOrdersCount, hint: 'Pendientes por registrar o facturar', tone: 'amber' },
          { label: 'Formulario activo', value: formatCOP(totals.total, locale), hint: activeMode === 'order' ? t('purchases.modes.order') : t('purchases.modes.purchase'), tone: 'sky' },
        ]}
      />

      <CatalogModuleTabs group="purchases" />

      {canManagePurchases ? (
        <ImportDialog
          module="compras"
          title={t('purchases.actions.import')}
          open={isImportOpen}
          onOpenChange={setIsImportOpen}
          onSuccess={async () => {
            await load()
          }}
        />
      ) : null}

      <Tabs
        value={activeMode}
        onValueChange={(value) => {
          const nextMode = value as PurchaseWorkbenchMode
          resetForm(nextMode)
          syncPurchaseModeRoute(nextMode)
        }}
        className="space-y-6"
      >
        {canManagePurchases ? <Dialog
          open={formOpen}
          onOpenChange={(open) => {
            setFormOpen(open)
            if (!open) resetForm(activeMode)
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-6xl">
            <DialogHeader>
              <DialogTitle>
                {activeMode === 'order'
                  ? editingCompraId
                    ? t('purchases.actions.updateOrder')
                    : t('purchases.order.title')
                  : editingCompraId
                    ? t('purchases.actions.updatePurchase')
                    : t('purchases.new.title')}
              </DialogTitle>
              <DialogDescription>
                {activeMode === 'order' ? t('purchases.order.description') : t('purchases.new.description')}
              </DialogDescription>
            </DialogHeader>

        <TabsContent value="purchase" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{editingCompraId ? t('purchases.actions.updatePurchase') : t('purchases.new.title')}</CardTitle>
              <CardDescription>{t('purchases.new.description')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                {t('purchases.mode.purchase.hint')}
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label>{t('purchases.fields.purchaseDate')}</Label>
                  <Input type="date" value={fechaCompra} onChange={(e) => setFechaCompra(e.target.value)} />
                </div>
                <div className="space-y-2 lg:col-span-2">
                  <Label>{t('purchases.fields.supplierName')}</Label>
                  <Input value={proveedorNombre} onChange={(e) => setProveedorNombre(e.target.value)} placeholder={t('purchases.placeholders.supplierName')} />
                </div>
                <div className="space-y-2">
                  <Label>{t('purchases.fields.receivedBy')}</Label>
                  <Input value={recibidoPorNombre} onChange={(e) => setRecibidoPorNombre(e.target.value)} placeholder={t('purchases.placeholders.receivedBy')} />
                </div>

                <div className="space-y-2">
                  <Label>{t('purchases.fields.supplierPhone')}</Label>
                  <Input value={proveedorTelefono} onChange={(e) => setProveedorTelefono(e.target.value)} placeholder={t('purchases.placeholders.supplierPhone')} />
                </div>
                <div className="space-y-2 lg:col-span-2">
                  <Label>{t('purchases.fields.supplierAddress')}</Label>
                  <Input value={proveedorDireccion} onChange={(e) => setProveedorDireccion(e.target.value)} placeholder={t('purchases.placeholders.supplierAddress')} />
                </div>
                <div className="space-y-2">
                  <Label>{t('purchases.fields.site')}</Label>
                  <Input value={sede} onChange={(e) => setSede(e.target.value)} placeholder={t('purchases.placeholders.site')} />
                </div>

                <div className="space-y-2">
                  <Label>{t('purchases.fields.invoiceNumber')}</Label>
                  <Input value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} placeholder={t('purchases.placeholders.invoiceNumber')} />
                </div>
                <div className="space-y-2">
                  <Label>{t('purchases.fields.orderNumber')}</Label>
                  <Input value={numeroOrden} onChange={(e) => setNumeroOrden(e.target.value)} placeholder={t('purchases.placeholders.orderNumber')} />
                </div>
                <div className="space-y-2">
                  <Label>{t('purchases.fields.requestNumber')}</Label>
                  <Input value={numeroPedido} onChange={(e) => setNumeroPedido(e.target.value)} placeholder={t('purchases.placeholders.requestNumber')} />
                </div>

                <div className="space-y-2 lg:col-span-4">
                  <Label>{t('purchases.fields.notes')}</Label>
                  <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder={t('purchases.placeholders.notes')} />
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{t('purchases.items.title')}</h3>
                  <Button type="button" variant="outline" onClick={addItem}>
                    {t('purchases.items.add')}
                  </Button>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        {canAccessRestaurant ? <th className="py-2 text-left">Ingrediente</th> : null}
                        <th className="py-2 text-left">{t('purchases.items.columns.description')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.quantity')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.unit')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.unitPrice')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.discount')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.vat')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.lineTotal')}</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it, idx) => (
                        <tr key={idx} className="border-b align-top">
                          {canAccessRestaurant ? (
                            <td className="py-2 pr-2 min-w-[220px]">
                              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={it.materialId || ''} onChange={(event) => selectRestaurantIngredient(idx, event.target.value)}>
                                <option value="">Compra no vinculada</option>
                                {restaurantIngredients.map((ingredient) => <option key={ingredient.id} value={ingredient.id}>{ingredient.nombre}</option>)}
                              </select>
                            </td>
                          ) : null}
                          <td className="py-2 pr-2 min-w-[280px]">
                            <Input value={it.descripcion} onChange={(e) => updateItem(idx, { descripcion: e.target.value })} placeholder={t('purchases.items.placeholders.description')} />
                          </td>
                          <td className="py-2 pr-2 w-[120px]">
                            <Input type="number" value={it.cantidad} onChange={(e) => updateItem(idx, { cantidad: n(e.target.value, 1) })} />
                          </td>
                          <td className="py-2 pr-2 w-[130px]">
                            <Input value={it.unidad} onChange={(e) => updateItem(idx, { unidad: e.target.value })} placeholder={t('purchases.items.placeholders.unit')} />
                          </td>
                          <td className="py-2 pr-2 w-[160px]">
                            <Input type="number" value={it.precioUnitario} onChange={(e) => updateItem(idx, { precioUnitario: n(e.target.value, 0) })} />
                          </td>
                          <td className="py-2 pr-2 w-[160px]">
                            <Input type="number" value={it.descuento} onChange={(e) => updateItem(idx, { descuento: n(e.target.value, 0) })} />
                          </td>
                          <td className="py-2 pr-2 w-[160px]">
                            <div className="relative">
                              <Input className="pr-8" type="number" min="0" step="0.01" value={it.ivaPorcentaje} onChange={(e) => updateItem(idx, { ivaPorcentaje: n(e.target.value, 0) })} />
                              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">%</span>
                            </div>
                          </td>
                          <td className="py-2 pr-2 w-[170px]">
                            <Input type="number" min="0" step="0.01" value={computeLineTotal(it)} onChange={(e) => updateItemTotal(idx, n(e.target.value, 0))} />
                          </td>
                          <td className="py-2 text-right">
                            <Button type="button" variant="outline" onClick={() => removeItem(idx)} disabled={items.length <= 1}>
                              {t('common.remove')}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 grid gap-2 text-sm md:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.subtotalWithoutVat')}</div>
                    <div className="font-semibold">{formatCOP(totals.subtotalSinIva, locale)}</div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.vat')}</div>
                    <div className="font-semibold">{formatCOP(totals.iva, locale)}</div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.subtotalWithVat')}</div>
                    <div className="font-semibold">{formatCOP(totals.subtotalConIva, locale)}</div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.total')}</div>
                    <div className="font-semibold">{formatCOP(totals.total, locale)}</div>
                  </div>
                </div>

                <div className="mt-4 flex justify-end gap-2">
                  {editingCompraId ? <Button variant="outline" onClick={() => resetForm('purchase')}>{t('purchases.actions.cancelEdit')}</Button> : null}
                  <Button onClick={saveCompra} disabled={saving || !proveedorNombre.trim()}>
                    {saving ? t('common.saving') : editingCompraId ? t('purchases.actions.updatePurchase') : t('purchases.actions.create')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="order" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{editingCompraId ? t('purchases.actions.updateOrder') : t('purchases.order.title')}</CardTitle>
              <CardDescription>{t('purchases.order.description')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {t('purchases.mode.order.hint')}
              </div>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-2">
                  <Label>{t('purchases.fields.purchaseDate')}</Label>
                  <Input type="date" value={fechaCompra} onChange={(e) => setFechaCompra(e.target.value)} />
                </div>
                <div className="space-y-2 lg:col-span-2">
                  <Label>{t('purchases.fields.supplierName')}</Label>
                  <Input value={proveedorNombre} onChange={(e) => setProveedorNombre(e.target.value)} placeholder={t('purchases.placeholders.supplierName')} />
                </div>
                <div className="space-y-2">
                  <Label>{t('purchases.fields.site')}</Label>
                  <Input value={sede} onChange={(e) => setSede(e.target.value)} placeholder={t('purchases.placeholders.site')} />
                </div>

                <div className="space-y-2">
                  <Label>{t('purchases.fields.supplierPhone')}</Label>
                  <Input value={proveedorTelefono} onChange={(e) => setProveedorTelefono(e.target.value)} placeholder={t('purchases.placeholders.supplierPhone')} />
                </div>
                <div className="space-y-2 lg:col-span-2">
                  <Label>{t('purchases.fields.supplierAddress')}</Label>
                  <Input value={proveedorDireccion} onChange={(e) => setProveedorDireccion(e.target.value)} placeholder={t('purchases.placeholders.supplierAddress')} />
                </div>
                <div className="space-y-2">
                  <Label>{t('purchases.fields.orderNumber')}</Label>
                  <Input value={numeroOrden} onChange={(e) => setNumeroOrden(e.target.value)} placeholder={t('purchases.placeholders.orderNumber')} />
                </div>

                <div className="space-y-2">
                  <Label>{t('purchases.fields.requestNumber')}</Label>
                  <Input value={numeroPedido} onChange={(e) => setNumeroPedido(e.target.value)} placeholder={t('purchases.placeholders.requestNumber')} />
                </div>

                <div className="space-y-2 lg:col-span-4">
                  <Label>{t('purchases.fields.notes')}</Label>
                  <Textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder={t('purchases.placeholders.notes')} />
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{t('purchases.items.title')}</h3>
                  <Button type="button" variant="outline" onClick={addItem}>
                    {t('purchases.items.add')}
                  </Button>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        {canAccessRestaurant ? <th className="py-2 text-left">Ingrediente</th> : null}
                        <th className="py-2 text-left">{t('purchases.items.columns.description')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.quantity')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.unit')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.unitPrice')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.discount')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.vat')}</th>
                        <th className="py-2 text-left">{t('purchases.items.columns.lineTotal')}</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it, idx) => (
                        <tr key={idx} className="border-b align-top">
                          {canAccessRestaurant ? (
                            <td className="py-2 pr-2 min-w-[220px]">
                              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={it.materialId || ''} onChange={(event) => selectRestaurantIngredient(idx, event.target.value)}>
                                <option value="">Compra no vinculada</option>
                                {restaurantIngredients.map((ingredient) => <option key={ingredient.id} value={ingredient.id}>{ingredient.nombre}</option>)}
                              </select>
                            </td>
                          ) : null}
                          <td className="py-2 pr-2 min-w-[280px]">
                            <Input value={it.descripcion} onChange={(e) => updateItem(idx, { descripcion: e.target.value })} placeholder={t('purchases.items.placeholders.description')} />
                          </td>
                          <td className="py-2 pr-2 w-[120px]">
                            <Input type="number" value={it.cantidad} onChange={(e) => updateItem(idx, { cantidad: n(e.target.value, 1) })} />
                          </td>
                          <td className="py-2 pr-2 w-[130px]">
                            <Input value={it.unidad} onChange={(e) => updateItem(idx, { unidad: e.target.value })} placeholder={t('purchases.items.placeholders.unit')} />
                          </td>
                          <td className="py-2 pr-2 w-[160px]">
                            <Input type="number" value={it.precioUnitario} onChange={(e) => updateItem(idx, { precioUnitario: n(e.target.value, 0) })} />
                          </td>
                          <td className="py-2 pr-2 w-[160px]">
                            <Input type="number" value={it.descuento} onChange={(e) => updateItem(idx, { descuento: n(e.target.value, 0) })} />
                          </td>
                          <td className="py-2 pr-2 w-[160px]">
                            <div className="relative">
                              <Input className="pr-8" type="number" min="0" step="0.01" value={it.ivaPorcentaje} onChange={(e) => updateItem(idx, { ivaPorcentaje: n(e.target.value, 0) })} />
                              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">%</span>
                            </div>
                          </td>
                          <td className="py-2 pr-2 w-[170px]">
                            <Input type="number" min="0" step="0.01" value={computeLineTotal(it)} onChange={(e) => updateItemTotal(idx, n(e.target.value, 0))} />
                          </td>
                          <td className="py-2 text-right">
                            <Button type="button" variant="outline" onClick={() => removeItem(idx)} disabled={items.length <= 1}>
                              {t('common.remove')}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-4 grid gap-2 text-sm md:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.subtotalWithoutVat')}</div>
                    <div className="font-semibold">{formatCOP(totals.subtotalSinIva, locale)}</div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.vat')}</div>
                    <div className="font-semibold">{formatCOP(totals.iva, locale)}</div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.subtotalWithVat')}</div>
                    <div className="font-semibold">{formatCOP(totals.subtotalConIva, locale)}</div>
                  </div>
                  <div className="rounded-lg border p-3">
                    <div className="text-muted-foreground">{t('purchases.totals.total')}</div>
                    <div className="font-semibold">{formatCOP(totals.total, locale)}</div>
                  </div>
                </div>

                <div className="mt-4 flex justify-end gap-2">
                  {editingCompraId ? <Button variant="outline" onClick={() => resetForm('order')}>{t('purchases.actions.cancelEdit')}</Button> : null}
                  <Button onClick={saveCompra} disabled={saving || !proveedorNombre.trim()}>
                    {saving ? t('common.saving') : editingCompraId ? t('purchases.actions.updateOrder') : t('purchases.actions.createOrder')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
          </DialogContent>
        </Dialog> : null}

        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle>{activeMode === 'order' ? t('purchases.list.ordersTitle') : t('purchases.list.title')}</CardTitle>
                <CardDescription>{activeMode === 'order' ? t('purchases.list.ordersDescription') : t('purchases.list.description')}</CardDescription>
              </div>
              <div className="flex w-full max-w-2xl flex-wrap items-center justify-end gap-2">
                <div className="w-full max-w-md flex-1 sm:min-w-[220px]">
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('purchases.list.searchPlaceholder')} />
                </div>
                <DataViewToggle mode={dataViewMode} onChange={setDataViewMode} />
                {canManagePurchases ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-9 w-9 rounded-full"
                        aria-label="Más acciones de compras"
                        title="Más acciones"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-60">
                      <DropdownMenuItem className="gap-2" asChild>
                        <Link href="/dashboard/compras/plantilla">
                          <FileSpreadsheet className="h-4 w-4" />
                          {t('purchases.actions.template')}
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2" onSelect={() => exportExcel()}>
                        <FileSpreadsheet className="h-4 w-4" />
                        {t('purchases.actions.exportExcel')}
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2" onSelect={() => setIsImportOpen(true)}>
                        <Upload className="h-4 w-4" />
                        {t('purchases.actions.import')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {dataViewMode === 'grid' ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {filteredCompras.map((c) => (
                  <Card key={c.id} className="rounded-2xl border bg-white shadow-sm">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-semibold text-foreground">{c.proveedorNombre}</div>
                          <div className="mt-1 text-sm text-muted-foreground">{new Date(c.fechaCompra).toLocaleDateString(locale)}</div>
                          <div className="mt-1 text-xs text-muted-foreground">{getListDocumentValue(c)}</div>
                        </div>
                        <div className="text-xs text-muted-foreground">{getStatusLabel(c)}</div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-muted-foreground">{t('purchases.list.columns.total')}</p>
                          <p className="font-semibold text-foreground">{formatCOP(c.total, locale)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('purchases.list.columns.balance')}</p>
                          <p className="font-medium text-foreground">{formatCOP(n(c.saldo, n(c.total, 0) - n(c.pagado, 0)), locale)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('purchases.list.columns.paid')}</p>
                          <p className="font-medium text-foreground">{formatCOP(n(c.pagado, 0), locale)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('purchases.list.columns.authorized')}</p>
                          <p className="font-medium text-foreground">{c.autorizado ? t('common.yes') : t('common.no')}</p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap justify-end gap-2">
                        {canManagePurchases && c.estado === 'BORRADOR' ? <Button variant="outline" size="sm" onClick={() => void openRopSuppliers(c)}>Proveedores sugeridos</Button> : null}
                        {canManagePurchases && c.estado !== 'BORRADOR' ? <Button variant="outline" size="sm" onClick={() => openPagos(c)}>{t('purchases.actions.payments')}</Button> : null}
                        <Button variant="outline" size="sm" onClick={() => openCompraPdf(c)}>{t('purchases.actions.print')}</Button>
                        <Button variant="outline" size="sm" onClick={() => void downloadCompraPdf(c)}>{t('purchases.actions.downloadPdf')}</Button>
                        {canManagePurchases ? <Button variant="outline" size="sm" onClick={() => loadCompraIntoForm(c, getCompraMode(c))}>{t('purchases.actions.edit')}</Button> : null}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="py-2 text-left">{t('purchases.list.columns.date')}</th>
                    <th className="py-2 text-left">{t('purchases.list.columns.supplier')}</th>
                    <th className="py-2 text-left">{t('purchases.list.columns.document')}</th>
                    <th className="py-2 text-left">{t('purchases.list.columns.status')}</th>
                    <th className="py-2 text-left">{t('purchases.list.columns.total')}</th>
                    <th className="py-2 text-left">{t('purchases.list.columns.paid')}</th>
                    <th className="py-2 text-left">{t('purchases.list.columns.balance')}</th>
                    <th className="py-2 text-left">{t('purchases.list.columns.authorized')}</th>
                    <th className="py-2 text-right">{t('purchases.list.columns.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCompras.map((c) => (
                    <tr key={c.id} className="border-b">
                      <td className="py-2 whitespace-nowrap">{new Date(c.fechaCompra).toLocaleDateString(locale)}</td>
                      <td className="py-2">{c.proveedorNombre}</td>
                      <td className="py-2">{getListDocumentValue(c)}</td>
                      <td className="py-2">{getStatusLabel(c)}</td>
                      <td className="py-2 whitespace-nowrap">{formatCOP(c.total, locale)}</td>
                      <td className="py-2 whitespace-nowrap">{formatCOP(n(c.pagado, 0), locale)}</td>
                      <td className="py-2 whitespace-nowrap">{formatCOP(n(c.saldo, n(c.total, 0) - n(c.pagado, 0)), locale)}</td>
                      <td className="py-2">{c.autorizado ? t('common.yes') : t('common.no')}</td>
                      <td className="py-2 text-right">
                        <Dialog>
                          <RowActionsMenu label={c.proveedorNombre}>
                            {canManagePurchases && c.estado === 'BORRADOR' ? (
                              <DropdownMenuItem onSelect={(e) => { e.preventDefault(); void openRopSuppliers(c); }}>
                                Proveedores sugeridos
                              </DropdownMenuItem>
                            ) : null}
                            {canManagePurchases && c.estado !== 'BORRADOR' ? (
                              <DropdownMenuItem onSelect={(e) => { e.preventDefault(); openPagos(c); }}>
                                {t('purchases.actions.payments')}
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuItem onSelect={(e) => { e.preventDefault(); openCompraPdf(c); }}>
                              {t('purchases.actions.print')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={(e) => { e.preventDefault(); void downloadCompraPdf(c); }}>
                              {t('purchases.actions.downloadPdf')}
                            </DropdownMenuItem>
                            {canManagePurchases ? (
                              <DropdownMenuItem onSelect={(e) => { e.preventDefault(); loadCompraIntoForm(c, getCompraMode(c)); }}>
                                {t('purchases.actions.edit')}
                              </DropdownMenuItem>
                            ) : null}
                            {canManagePurchases && c.estado === 'BORRADOR' ? (
                              <DropdownMenuItem onSelect={(e) => { e.preventDefault(); loadCompraIntoForm(c, 'purchase'); }}>
                                {t('purchases.actions.registerPurchase')}
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuItem asChild onSelect={(e) => e.preventDefault()}>
                              <DialogTrigger asChild>
                                <button type="button" className="w-full cursor-default px-2 py-1.5 text-left text-sm outline-none transition-colors hover:bg-accent">
                                  {t('purchases.actions.view')}
                                </button>
                              </DialogTrigger>
                            </DropdownMenuItem>
                            {canManagePurchases ? (
                              <DropdownMenuItem onSelect={(e) => { e.preventDefault(); toggleAutorizar(c); }}>
                                {c.autorizado ? t('purchases.actions.removeAuthorization') : t('purchases.actions.authorize')}
                              </DropdownMenuItem>
                            ) : null}
                            {canManagePurchases ? (
                              <DropdownMenuItem className="text-red-600 focus:text-red-700" onSelect={(e) => { e.preventDefault(); deleteCompra(c); }}>
                                {t('common.delete')}
                              </DropdownMenuItem>
                            ) : null}
                          </RowActionsMenu>
                          <DialogContent className="max-w-3xl">
                            <DialogHeader>
                              <DialogTitle>{t('purchases.view.title')}</DialogTitle>
                              <DialogDescription>
                                {t('purchases.view.description', { supplier: c.proveedorNombre, total: formatCOP(c.total, locale) })}
                              </DialogDescription>
                            </DialogHeader>

                            <div className="grid gap-3 text-sm md:grid-cols-2">
                              <div>
                                <div className="text-muted-foreground">{t('purchases.view.fields.date')}</div>
                                <div>{new Date(c.fechaCompra).toLocaleDateString(locale)}</div>
                              </div>
                              <div>
                                <div className="text-muted-foreground">{t('purchases.list.columns.status')}</div>
                                <div>{getStatusLabel(c)}</div>
                              </div>
                              <div>
                                <div className="text-muted-foreground">{t('purchases.view.fields.site')}</div>
                                <div>{c.sede ?? naText}</div>
                              </div>
                              <div>
                                <div className="text-muted-foreground">{t('purchases.view.fields.receivedBy')}</div>
                                <div>{c.recibidoPorNombre ?? naText}</div>
                              </div>
                              <div className="md:col-span-2">
                                <div className="text-muted-foreground">{t('purchases.view.fields.docs')}</div>
                                <div>{(c.numeroFactura ?? naText) + ' / ' + (c.numeroOrden ?? naText) + ' / ' + (c.numeroPedido ?? naText)}</div>
                              </div>
                            </div>

                            <div className="mt-4 overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="border-b">
                                    <th className="py-2 text-left">{t('purchases.view.items.columns.description')}</th>
                                    <th className="py-2 text-left">{t('purchases.view.items.columns.qty')}</th>
                                    <th className="py-2 text-left">{t('purchases.items.columns.unit')}</th>
                                    <th className="py-2 text-left">{t('purchases.view.items.columns.unitPrice')}</th>
                                    <th className="py-2 text-left">{t('purchases.view.items.columns.discount')}</th>
                                    <th className="py-2 text-left">{t('purchases.view.items.columns.vat')}</th>
                                    <th className="py-2 text-left">{t('purchases.view.items.columns.total')}</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {c.items.map((it) => (
                                    <tr key={it.id} className="border-b">
                                      <td className="py-2">{it.descripcion}</td>
                                      <td className="py-2">{it.cantidad}</td>
                                      <td className="py-2">{it.unidad || naText}</td>
                                      <td className="py-2 whitespace-nowrap">{formatCOP(it.precioUnitario, locale)}</td>
                                      <td className="py-2 whitespace-nowrap">{formatCOP(it.descuento, locale)}</td>
                                      <td className="py-2 whitespace-nowrap">{formatCOP(it.iva, locale)}</td>
                                      <td className="py-2 whitespace-nowrap">{formatCOP(it.total, locale)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>

                            <div className="mt-4 grid gap-2 text-sm md:grid-cols-2 lg:grid-cols-4">
                              <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">{t('purchases.totals.subtotalWithoutVat')}</div>
                                <div className="font-semibold">{formatCOP(c.subtotalSinIva, locale)}</div>
                              </div>
                              <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">{t('purchases.totals.vat')}</div>
                                <div className="font-semibold">{formatCOP(c.iva, locale)}</div>
                              </div>
                              <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">{t('purchases.totals.subtotalWithVat')}</div>
                                <div className="font-semibold">{formatCOP(c.subtotalConIva, locale)}</div>
                              </div>
                              <div className="rounded-lg border p-3">
                                <div className="text-muted-foreground">{t('purchases.totals.total')}</div>
                                <div className="font-semibold">{formatCOP(c.total, locale)}</div>
                              </div>
                            </div>

                            {c.observaciones && (
                              <div className="mt-4 text-sm">
                                <div className="text-muted-foreground">{t('purchases.view.fields.notes')}</div>
                                <div className="whitespace-pre-wrap">{c.observaciones}</div>
                              </div>
                            )}

                            <div className="mt-6 flex justify-end gap-2">
                              <Button variant="outline" onClick={() => openCompraPdf(c)}>
                                {t('purchases.actions.print')}
                              </Button>
                              <Button variant="outline" onClick={() => void downloadCompraPdf(c)}>
                                {t('purchases.actions.downloadPdf')}
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                      </td>
                    </tr>
                  ))}

                  {!loading && filteredCompras.length === 0 && (
                    <tr>
                      <td className="py-6 text-center text-muted-foreground" colSpan={9}>
                        {t('common.noResults')}
                      </td>
                    </tr>
                  )}
                  {loading && (
                    <tr>
                      <td className="py-6 text-center text-muted-foreground" colSpan={9}>
                        {t('common.loading')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            )}
          </CardContent>
        </Card>
      </Tabs>

      <Dialog open={ropDialogOpen} onOpenChange={setRopDialogOpen}>
        <DialogContent className="left-auto right-0 top-0 h-screen max-w-xl translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-none border-l border-slate-200 p-0 sm:rounded-none">
          <DialogHeader className="border-b border-slate-200 bg-[radial-gradient(circle_at_top_left,_rgba(20,184,166,0.16),_transparent_34%),linear-gradient(135deg,_#f8fafc_0%,_#f0fdfa_100%)] px-6 py-6 text-left">
            <DialogTitle>Proveedores sugeridos</DialogTitle>
            <DialogDescription>
              Sugerencias ROP para órdenes en borrador, usando los ítems de compra como señal inicial de matching.
            </DialogDescription>
          </DialogHeader>

          {ropLoading ? (
            <div className="flex min-h-[40vh] items-center justify-center">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
            </div>
          ) : (
            <div className="space-y-5 px-6 py-6">
              {ropContext ? (
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Contexto de orden</p>
                  <h3 className="mt-2 text-lg font-semibold text-slate-950">{ropContext.documentLabel}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">Proveedor actual: {ropContext.supplierName}</p>
                  <p className="text-sm leading-6 text-slate-600">Ítems considerados: {ropContext.items.length}</p>
                  {ropMatchedService ? (
                    <p className="mt-3 text-sm leading-6 text-teal-800">
                      Servicio ROP inferido: {ropMatchedService.subcategory.category.name} / {ropMatchedService.subcategory.name} / {ropMatchedService.name}
                    </p>
                  ) : (
                    <p className="mt-3 text-sm leading-6 text-amber-800">
                      No hubo match claro con el catálogo ROP. Se muestran sugerencias abiertas de discovery.
                    </p>
                  )}
                </div>
              ) : null}

              {ropRecommendations.length ? (
                <div className="space-y-3">
                  {ropRecommendations.map((candidate) => (
                    <div key={candidate.companyId} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-semibold text-slate-950">{candidate.title}</p>
                          <p className="mt-1 text-sm text-slate-600">{candidate.city || candidate.region || 'Ubicación no publicada'}{candidate.serviceName ? ` · ${candidate.serviceName}` : ''}</p>
                        </div>
                        {candidate.trustScore !== null ? (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            Trust {candidate.trustScore}
                          </span>
                        ) : null}
                      </div>
                      {candidate.subtitle ? <p className="mt-3 text-sm leading-6 text-slate-600">{candidate.subtitle}</p> : null}
                      <p className="mt-3 text-sm leading-6 text-slate-600">{candidate.reason}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
                  No encontramos candidatos visibles con la heurística actual para esta orden. Puedes ajustar descripciones o abrir ROP manualmente.
                </div>
              )}

              {ropContext ? (
                <div className="flex flex-wrap gap-3 border-t border-slate-200 pt-1">
                  <Button asChild className="rounded-full px-5">
                    <Link
                      href={buildRopNeedFromCompraHref({
                        compraId: ropContext.compraId,
                        documentLabel: ropContext.documentLabel,
                        supplierName: ropContext.supplierName,
                        items: ropContext.items,
                        serviceCatalogId: ropMatchedService?.id ?? null,
                      })}
                    >
                      Publicar necesidad en ROP
                    </Link>
                  </Button>
                  <Button variant="outline" className="rounded-full px-5" onClick={() => setRopDialogOpen(false)}>
                    Cerrar
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {canManagePurchases ? <Dialog open={pagoOpen} onOpenChange={setPagoOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('purchases.payments.title')}</DialogTitle>
            <DialogDescription>
              {pagoCompra
                ? t('purchases.payments.description', {
                    supplier: pagoCompra.proveedorNombre,
                    total: formatCOP(pagoCompra.total, locale),
                  })
                : naText}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2 text-sm md:grid-cols-3">
            <div className="rounded-lg border p-3">
              <div className="text-muted-foreground">{t('purchases.payments.summary.paid')}</div>
              <div className="font-semibold">{formatCOP(pagoSummary.pagado, locale)}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-muted-foreground">{t('purchases.payments.summary.balance')}</div>
              <div className="font-semibold">{formatCOP(pagoSummary.saldo, locale)}</div>
            </div>
            <div className="rounded-lg border p-3">
              <div className="text-muted-foreground">{t('purchases.payments.summary.status')}</div>
              <div className="font-semibold">
                {paymentStatusLabel(pagoSummary)}
              </div>
            </div>
          </div>

          <div className="mt-2 grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label>{t('purchases.payments.fields.date')}</Label>
              <Input
                type="date"
                value={pagoForm.fecha}
                onChange={(e) => setPagoForm((p) => ({ ...p, fecha: e.target.value }))}
                disabled={pagoLoading}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('purchases.payments.fields.amount')}</Label>
              <Input
                type="number"
                value={pagoForm.monto}
                onChange={(e) => setPagoForm((p) => ({ ...p, monto: e.target.value }))}
                disabled={pagoLoading}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('purchases.payments.fields.method')}</Label>
              <select
                value={pagoForm.metodo}
                onChange={(e) => setPagoForm((p) => ({ ...p, metodo: e.target.value as CompraPago['metodo'] }))}
                disabled={pagoLoading}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                <option value="TRANSFER">{t('purchases.payments.method.transfer')}</option>
                <option value="CASH">{t('purchases.payments.method.cash')}</option>
                <option value="CARD">{t('purchases.payments.method.card')}</option>
                <option value="OTHER">{t('purchases.payments.method.other')}</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>{t('purchases.payments.fields.reference')}</Label>
              <Input
                value={pagoForm.referencia}
                onChange={(e) => setPagoForm((p) => ({ ...p, referencia: e.target.value }))}
                disabled={pagoLoading}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>{t('purchases.payments.fields.notes')}</Label>
              <Textarea
                value={pagoForm.observaciones}
                onChange={(e) => setPagoForm((p) => ({ ...p, observaciones: e.target.value }))}
                rows={2}
                disabled={pagoLoading}
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label>{t('purchases.payments.fields.supportOptional')}</Label>
              <Input
                type="file"
                accept="application/pdf,image/*"
                disabled={pagoLoading}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null
                  setPagoForm((p) => ({ ...p, soporteFile: file }))
                }}
              />
              {pagoForm.soporteFile ? (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground truncate">
                    {t('purchases.payments.support.attached')}: {pagoForm.soporteFile.name}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pagoLoading}
                    onClick={() => setPagoForm((p) => ({ ...p, soporteFile: null }))}
                  >
                    {t('common.remove')}
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{t('purchases.payments.support.hint')}</p>
              )}
            </div>
          </div>

          <div className="mt-2 flex justify-end">
            <Button onClick={registrarPago} disabled={pagoLoading || !pagoCompra}>
              {pagoLoading ? t('common.saving') : t('purchases.payments.actions.recordPayment')}
            </Button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2 text-left">{t('purchases.payments.table.columns.date')}</th>
                  <th className="py-2 text-left">{t('purchases.payments.table.columns.method')}</th>
                  <th className="py-2 text-left">{t('purchases.payments.table.columns.reference')}</th>
                  <th className="py-2 text-left">{t('purchases.payments.table.columns.support')}</th>
                  <th className="py-2 text-left">{t('purchases.payments.table.columns.amount')}</th>
                  <th className="py-2 text-left">{t('purchases.payments.table.columns.user')}</th>
                </tr>
              </thead>
              <tbody>
                {pagos.map((p) => (
                  <tr key={p.id} className="border-b">
                    <td className="py-2 whitespace-nowrap">{new Date(p.fecha).toLocaleDateString(locale)}</td>
                    <td className="py-2">{paymentMethodLabel(p.metodo)}</td>
                    <td className="py-2">{p.referencia ?? naText}</td>
                    <td className="py-2">
                      {p.soporteUrl ? (
                        <a
                          href={p.soporteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline"
                          title={p.soporteOriginalName ?? t('purchases.payments.support.openTitle')}
                        >
                          {t('purchases.actions.view')}
                        </a>
                      ) : (
                        naText
                      )}
                    </td>
                    <td className="py-2 whitespace-nowrap">{formatCOP(p.monto, locale)}</td>
                    <td className="py-2">{p.user?.name || p.user?.email || naText}</td>
                  </tr>
                ))}
                {!pagoLoading && pagos.length === 0 && (
                  <tr>
                    <td className="py-6 text-center text-muted-foreground" colSpan={5}>
                      {t('purchases.payments.table.empty')}
                    </td>
                  </tr>
                )}
                {pagoLoading && (
                  <tr>
                    <td className="py-6 text-center text-muted-foreground" colSpan={5}>
                      {t('common.loading')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog> : null}
    </div>
  )
}
