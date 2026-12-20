'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  CheckCircle2,
  FileText,
  Loader2,
  Minus,
  Plus,
  Receipt,
  Save,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RowActionsMenu } from '@/components/ui/row-actions-menu'
import { useToast } from '@/hooks/use-toast'
import { CATALOG_CART_DRAFT_STORAGE_KEY, type CatalogCartLine } from '@/hooks/use-catalog-cart'
import { formatCurrency, formatUnidadMedidaLabel } from '@/lib/utils'

type ClienteOption = {
  id: string
  nombre: string
  documento: string | null
  email?: string | null
}

type ActionKind = 'cotizacion' | 'pedido' | 'facturacion' | 'borrador'

type ActionResult = {
  cotizacionNumero: string
  facturaNumero?: string | null
  ordenTrabajoNumero?: string | null
}

const TIPOS_DOCUMENTO = ['CC', 'NIT', 'CE', 'Pasaporte'] as const

type CatalogCartDrawerProps = {
  open: boolean
  onClose: () => void
  lines: CatalogCartLine[]
  subtotal: number
  totalQuantity: number
  onSetQuantity: (key: string, quantity: number) => void
  onRemove: (key: string) => void
  onClear: () => void
}

export function CatalogCartDrawer({
  open,
  onClose,
  lines,
  subtotal,
  totalQuantity,
  onSetQuantity,
  onRemove,
  onClear,
}: CatalogCartDrawerProps) {
  const router = useRouter()
  const { toast } = useToast()

  const [clienteSearch, setClienteSearch] = useState('')
  const [clientes, setClientes] = useState<ClienteOption[]>([])
  const [clientesLoading, setClientesLoading] = useState(false)
  const [clientesError, setClientesError] = useState<string | null>(null)
  const [selectedCliente, setSelectedCliente] = useState<ClienteOption | null>(null)

  const [showCreateCliente, setShowCreateCliente] = useState(false)
  const [creatingCliente, setCreatingCliente] = useState(false)
  const [createClienteError, setCreateClienteError] = useState<string | null>(null)
  const [nuevoCliente, setNuevoCliente] = useState({
    nombre: '',
    tipoDocumento: 'CC',
    documento: '',
    email: '',
    telefono: '',
  })

  const [descuentoPct, setDescuentoPct] = useState('')
  const [busy, setBusy] = useState<ActionKind | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<ActionResult | null>(null)
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null)

  const descuentoNum = useMemo(() => {
    const parsed = Number(descuentoPct)
    if (!Number.isFinite(parsed) || parsed <= 0) return 0
    return Math.min(100, parsed)
  }, [descuentoPct])

  const descuentoValue = useMemo(() => subtotal * (descuentoNum / 100), [subtotal, descuentoNum])
  const totalValue = useMemo(() => Math.max(0, subtotal - descuentoValue), [subtotal, descuentoValue])

  const loadClientes = useCallback(async (query: string) => {
    setClientesLoading(true)
    setClientesError(null)
    try {
      const res = await fetch(`/api/clientes?search=${encodeURIComponent(query)}`, { cache: 'no-store' })
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; data?: unknown; error?: string }
        | null

      if (!res.ok || !json?.success || !Array.isArray(json.data)) {
        setClientes([])
        setClientesError(json?.error || 'No se pudieron cargar los clientes.')
        return
      }

      const items = (json.data as Array<Record<string, unknown>>).slice(0, 20).map((row) => ({
        id: String(row.id ?? ''),
        nombre: String(row.nombre ?? ''),
        documento: row.documento != null ? String(row.documento) : null,
        email: row.email != null ? String(row.email) : null,
      }))
      setClientes(items.filter((item) => item.id))
    } catch {
      setClientes([])
      setClientesError('No se pudieron cargar los clientes.')
    } finally {
      setClientesLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open || selectedCliente || showCreateCliente) return
    const timer = window.setTimeout(() => {
      void loadClientes(clienteSearch.trim())
    }, 250)
    return () => window.clearTimeout(timer)
  }, [open, selectedCliente, showCreateCliente, clienteSearch, loadClientes])

  useEffect(() => {
    if (!open) return
    try {
      const raw = window.localStorage.getItem(CATALOG_CART_DRAFT_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { savedAt?: unknown } | null
        if (parsed && typeof parsed.savedAt === 'string') setDraftSavedAt(parsed.savedAt)
      }
    } catch {
      // Sin borrador previo legible.
    }
  }, [open])

  async function submitCreateCliente() {
    const nombre = nuevoCliente.nombre.trim()
    const documento = nuevoCliente.documento.trim()

    if (!nombre || !documento) {
      setCreateClienteError('Nombre y documento son requeridos.')
      return
    }

    setCreatingCliente(true)
    setCreateClienteError(null)
    try {
      const res = await fetch('/api/clientes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre,
          tipoDocumento: nuevoCliente.tipoDocumento,
          documento,
          email: nuevoCliente.email.trim() || undefined,
          telefono: nuevoCliente.telefono.trim() || undefined,
        }),
      })
      const json = (await res.json().catch(() => null)) as
        | { success?: boolean; data?: { id?: string; nombre?: string; documento?: string }; error?: string }
        | null

      if (!res.ok || !json?.success || !json.data?.id) {
        setCreateClienteError(json?.error || 'No se pudo crear el cliente.')
        return
      }

      const created: ClienteOption = {
        id: String(json.data.id),
        nombre: String(json.data.nombre ?? nombre),
        documento: json.data.documento != null ? String(json.data.documento) : documento,
      }
      setSelectedCliente(created)
      setShowCreateCliente(false)
      setCreateClienteError(null)
      setNuevoCliente({ nombre: '', tipoDocumento: 'CC', documento: '', email: '', telefono: '' })
      toast({ title: 'Cliente creado', description: `${created.nombre} quedó asociado al carrito.` })
    } catch {
      setCreateClienteError('No se pudo crear el cliente.')
    } finally {
      setCreatingCliente(false)
    }
  }


  async function createQuote(): Promise<{ id: string; numero: string }> {
    if (!selectedCliente) throw new Error('Selecciona o crea un cliente para continuar.')

    const res = await fetch('/api/cotizaciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clienteId: selectedCliente.id,
        descuentoPct: descuentoNum > 0 ? descuentoNum : undefined,
        validezDias: 15,
        observaciones: 'Generado desde el carrito del catálogo',
        items: lines.map((line) => ({
          materialId: line.materialId,
          descripcion: line.variantLabel ? `${line.nombre} — ${line.variantLabel}` : line.nombre,
          observaciones: line.variantLabel ? `Variante: ${line.variantLabel}` : undefined,
          cantidad: line.cantidad,
          unidad: line.unidadMedida,
          precioUnitario: line.precioUnitario,
          subtotal: line.cantidad * line.precioUnitario,
        })),
      }),
    })

    const json = (await res.json().catch(() => null)) as
      | { success?: boolean; data?: { id?: string; numero?: string }; error?: string }
      | null

    if (!res.ok || !json?.success || !json.data?.id) {
      throw new Error(json?.error || 'No se pudo crear la cotización.')
    }

    return { id: String(json.data.id), numero: String(json.data.numero ?? '') }
  }

  async function approveQuote(
    cotizacionId: string,
  ): Promise<{ facturaNumero?: string | null; ordenTrabajoNumero?: string | null }> {
    const res = await fetch(`/api/cotizaciones/${cotizacionId}/aprobar`, { method: 'POST' })
    const json = (await res.json().catch(() => null)) as
      | {
          success?: boolean
          data?: { facturaNumero?: string | null; ordenTrabajoNumero?: string | null }
          error?: string
        }
      | null

    if (!res.ok || !json?.success) {
      throw new Error(json?.error || 'La cotización se creó, pero no se pudo aprobar para generar el pedido.')
    }

    return {
      facturaNumero: json.data?.facturaNumero ?? null,
      ordenTrabajoNumero: json.data?.ordenTrabajoNumero ?? null,
    }
  }

  async function runAction(kind: ActionKind) {
    if (busy) return

    if (kind !== 'borrador' && !selectedCliente) {
      setActionError('Primero asocia el carrito a un cliente existente o crea uno nuevo.')
      return
    }

    if (lines.length === 0) return

    setActionError(null)
    setLastResult(null)
    setBusy(kind)

    try {
      if (kind === 'borrador') {
        const savedAt = new Date().toISOString()
        window.localStorage.setItem(
          CATALOG_CART_DRAFT_STORAGE_KEY,
          JSON.stringify({ savedAt, cliente: selectedCliente, descuentoPct: descuentoNum, lines }),
        )
        setDraftSavedAt(savedAt)
        toast({ title: 'Borrador guardado', description: 'Puedes cerrar y continuar después desde este mismo equipo.' })
        return
      }

      const cotizacion = await createQuote()

      if (kind === 'cotizacion') {
        setLastResult({ cotizacionNumero: cotizacion.numero })
        toast({
          title: `Cotización ${cotizacion.numero} creada`,
          description: 'Quedó en borrador en el módulo de cotizaciones.',
        })
        onClear()
        return
      }

      const pedido = await approveQuote(cotizacion.id)

      if (kind === 'pedido') {
        setLastResult({
          cotizacionNumero: cotizacion.numero,
          facturaNumero: pedido.facturaNumero,
          ordenTrabajoNumero: pedido.ordenTrabajoNumero,
        })
        toast({
          title: 'Pedido generado',
          description: pedido.facturaNumero
            ? `Factura ${pedido.facturaNumero} en borrador${pedido.ordenTrabajoNumero ? ` · OT ${pedido.ordenTrabajoNumero}` : ''}.`
            : 'La cotización quedó aprobada y lista para facturación.',
        })
        onClear()
        return
      }

      // Continuar a facturación
      toast({
        title: 'Facturación lista',
        description: pedido.facturaNumero
          ? `Abrimos Facturación con la factura ${pedido.facturaNumero} en borrador.`
          : 'Abrimos Facturación para completar el proceso.',
      })
      onClear()
      onClose()
      router.push('/dashboard/pos')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'No se pudo completar la acción.')
    } finally {
      setBusy(null)
    }
  }

  const actionsDisabled = busy !== null || lines.length === 0
  const sinCliente = !selectedCliente


  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Cerrar carrito"
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
          onClick={onClose}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-full max-w-[400px] flex-col border-l bg-background shadow-2xl transition-transform duration-200 ${
          open ? 'translate-x-0' : 'pointer-events-none translate-x-full'
        }`}
        aria-label="Carrito del catálogo"
        aria-hidden={!open}
      >
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4" />
            <h2 className="text-sm font-semibold">Carrito</h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {totalQuantity} {totalQuantity === 1 ? 'ítem' : 'ítems'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <RowActionsMenu label="Acciones del carrito" className="h-8 w-8">
              <DropdownMenuItem
                className="gap-2"
                disabled={actionsDisabled || sinCliente}
                onSelect={(e) => {
                  e.preventDefault();
                  void runAction('cotizacion');
                }}
              >
                <FileText className="h-4 w-4" />
                Crear cotización
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2"
                disabled={actionsDisabled || sinCliente}
                onSelect={(e) => {
                  e.preventDefault();
                  void runAction('pedido');
                }}
              >
                <ShoppingCart className="h-4 w-4" />
                Crear pedido
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2"
                disabled={actionsDisabled || sinCliente}
                onSelect={(e) => {
                  e.preventDefault();
                  void runAction('facturacion');
                }}
              >
                <Receipt className="h-4 w-4" />
                Continuar a facturación
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2"
                disabled={actionsDisabled}
                onSelect={(e) => {
                  e.preventDefault();
                  void runAction('borrador');
                }}
              >
                <Save className="h-4 w-4" />
                Guardar como borrador
              </DropdownMenuItem>
            </RowActionsMenu>

            <Button type="button" variant="ghost" size="icon" aria-label="Cerrar carrito" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {/* Cliente */}
          <section className="space-y-2">
            <Label>Cliente</Label>

            {selectedCliente ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{selectedCliente.nombre}</div>
                  {selectedCliente.documento ? (
                    <div className="truncate text-xs text-muted-foreground">Doc. {selectedCliente.documento}</div>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCliente(null)
                    setLastResult(null)
                    setActionError(null)
                  }}
                >
                  Cambiar
                </Button>
              </div>
            ) : showCreateCliente ? (
              <div className="space-y-2 rounded-lg border p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">Nombre *</Label>
                    <Input
                      value={nuevoCliente.nombre}
                      onChange={(e) => setNuevoCliente((prev) => ({ ...prev, nombre: e.target.value }))}
                      placeholder="Nombre o razón social"
                      disabled={creatingCliente}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Tipo doc. *</Label>
                    <select
                      value={nuevoCliente.tipoDocumento}
                      onChange={(e) => setNuevoCliente((prev) => ({ ...prev, tipoDocumento: e.target.value }))}
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-2 py-1 text-sm shadow-sm"
                      disabled={creatingCliente}
                    >
                      {TIPOS_DOCUMENTO.map((tipo) => (
                        <option key={tipo} value={tipo}>{tipo}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Documento *</Label>
                    <Input
                      value={nuevoCliente.documento}
                      onChange={(e) => setNuevoCliente((prev) => ({ ...prev, documento: e.target.value }))}
                      placeholder="Número"
                      disabled={creatingCliente}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Email</Label>
                    <Input
                      type="email"
                      value={nuevoCliente.email}
                      onChange={(e) => setNuevoCliente((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="opcional"
                      disabled={creatingCliente}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Teléfono</Label>
                    <Input
                      value={nuevoCliente.telefono}
                      onChange={(e) => setNuevoCliente((prev) => ({ ...prev, telefono: e.target.value }))}
                      placeholder="opcional"
                      disabled={creatingCliente}
                    />
                  </div>
                </div>

                {createClienteError ? <p className="text-xs text-red-600">{createClienteError}</p> : null}

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setShowCreateCliente(false)
                      setCreateClienteError(null)
                    }}
                    disabled={creatingCliente}
                  >
                    Cancelar
                  </Button>
                  <Button type="button" size="sm" onClick={() => void submitCreateCliente()} disabled={creatingCliente}>
                    {creatingCliente ? 'Creando…' : 'Crear y asociar'}
                  </Button>
                </div>
              </div>
            ) : (

              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={clienteSearch}
                    onChange={(e) => setClienteSearch(e.target.value)}
                    placeholder="Buscar cliente por nombre o documento…"
                    className="pl-8"
                  />
                </div>

                <div className="max-h-40 overflow-y-auto rounded-md border">
                  {clientesLoading ? (
                    <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Buscando…
                    </div>
                  ) : clientesError ? (
                    <div className="px-3 py-2 text-xs text-red-600">{clientesError}</div>
                  ) : clientes.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-muted-foreground">Sin resultados.</div>
                  ) : (
                    clientes.map((cliente) => (
                      <button
                        key={cliente.id}
                        type="button"
                        onClick={() => {
                          setSelectedCliente(cliente)
                          setLastResult(null)
                          setActionError(null)
                        }}
                        className="flex w-full items-center justify-between gap-2 border-b px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted"
                      >
                        <span className="min-w-0 truncate">{cliente.nombre}</span>
                        {cliente.documento ? (
                          <span className="shrink-0 text-xs text-muted-foreground">{cliente.documento}</span>
                        ) : null}
                      </button>
                    ))
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full gap-2"
                  onClick={() => {
                    setShowCreateCliente(true)
                    setCreateClienteError(null)
                    setNuevoCliente((prev) => ({ ...prev, nombre: clienteSearch.trim() }))
                  }}
                >
                  <UserPlus className="h-4 w-4" />
                  Crear cliente nuevo
                </Button>
              </>
            )}
          </section>

          {/* Líneas */}
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Productos</Label>
              {lines.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={onClear}
                  disabled={busy !== null}
                >
                  Vaciar
                </Button>
              ) : null}
            </div>

            {lines.length === 0 ? (
              <div className="rounded-lg border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">
                El carrito está vacío. Agrega productos desde el catálogo.
              </div>
            ) : (
              <div className="space-y-2">
                {lines.map((line) => (
                  <div key={line.key} className="flex gap-3 rounded-lg border p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={line.imagenUrl || '/placeholder-product.svg'}
                      alt={line.nombre}
                      className="h-14 w-14 shrink-0 rounded border object-cover bg-white"
                      onError={(e) => {
                        e.currentTarget.src = '/placeholder-product.svg'
                      }}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{line.nombre}</div>
                      {line.variantLabel ? (
                        <div className="truncate text-xs text-muted-foreground">{line.variantLabel}</div>
                      ) : null}
                      <div className="text-xs text-muted-foreground">
                        {formatCurrency(line.precioUnitario)}
                        {formatUnidadMedidaLabel(line.unidadMedida)
                          ? ` / ${formatUnidadMedidaLabel(line.unidadMedida)}`
                          : ''}
                      </div>


                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Disminuir cantidad de ${line.nombre}`}
                            onClick={() => onSetQuantity(line.key, line.cantidad - 1)}
                            disabled={busy !== null || line.cantidad <= 1}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <Input
                            type="number"
                            min={1}
                            step="1"
                            value={line.cantidad}
                            onChange={(e) => onSetQuantity(line.key, Number(e.target.value))}
                            className="h-7 w-14 px-1 text-center text-xs"
                            aria-label={`Cantidad de ${line.nombre}`}
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Aumentar cantidad de ${line.nombre}`}
                            onClick={() => onSetQuantity(line.key, line.cantidad + 1)}
                            disabled={busy !== null}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="whitespace-nowrap text-sm font-semibold">
                            {formatCurrency(line.cantidad * line.precioUnitario)}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-red-600"
                            aria-label={`Quitar ${line.nombre}`}
                            onClick={() => onRemove(line.key)}
                            disabled={busy !== null}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Descuento */}
          {lines.length > 0 ? (
            <section className="space-y-2">
              <Label htmlFor="carrito-descuento">Descuento (%)</Label>
              <Input
                id="carrito-descuento"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={descuentoPct}
                onChange={(e) => setDescuentoPct(e.target.value)}
                placeholder="0"
                disabled={busy !== null}
              />
            </section>
          ) : null}

          {lastResult ? (
            <section className="space-y-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4" />
                Documento generado
              </div>
              <div className="text-xs">
                Cotización {lastResult.cotizacionNumero}
                {lastResult.facturaNumero ? ` · Factura ${lastResult.facturaNumero} (borrador)` : ''}
                {lastResult.ordenTrabajoNumero ? ` · OT ${lastResult.ordenTrabajoNumero}` : ''}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => router.push('/dashboard/cotizaciones')}>
                  Ver cotizaciones
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => router.push('/dashboard/pos')}>
                  Ir a facturación
                </Button>
              </div>
            </section>
          ) : null}

          {actionError ? (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{actionError}</p>
          ) : null}

          {draftSavedAt ? (
            <p className="text-xs text-muted-foreground">
              Borrador guardado: {new Date(draftSavedAt).toLocaleString()}
            </p>
          ) : null}
        </div>


        {/* Totales y acciones */}
        <div className="space-y-3 border-t px-4 py-3">
          <div className="space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            {descuentoValue > 0 ? (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Descuento ({descuentoNum}%)</span>
                <span>-{formatCurrency(descuentoValue)}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between text-base font-semibold">
              <span>Total</span>
              <span>{formatCurrency(totalValue)}</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              El IVA y las validaciones fiscales se aplican al generar el documento según la configuración de la sede.
            </p>
          </div>

          {sinCliente ? (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Asocia un cliente existente o crea uno nuevo para generar cotización, pedido o facturación.
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-2">
            <Button type="button" onClick={() => void runAction('cotizacion')} disabled={actionsDisabled || sinCliente}>
              {busy === 'cotizacion' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <FileText className="mr-2 h-4 w-4" />
              )}
              Crear cotización
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void runAction('pedido')}
              disabled={actionsDisabled || sinCliente}
            >
              {busy === 'pedido' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <ShoppingCart className="mr-2 h-4 w-4" />
              )}
              Crear pedido
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => void runAction('facturacion')}
              disabled={actionsDisabled || sinCliente}
            >
              {busy === 'facturacion' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Receipt className="mr-2 h-4 w-4" />
              )}
              Continuar a facturación
            </Button>
            <Button type="button" variant="ghost" onClick={() => void runAction('borrador')} disabled={actionsDisabled}>
              {busy === 'borrador' ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-2 h-4 w-4" />
              )}
              Guardar como borrador
            </Button>
          </div>
        </div>
      </aside>
    </>
  )
}

