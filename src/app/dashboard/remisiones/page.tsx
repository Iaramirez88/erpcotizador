"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { RowActionsMenu } from '@/components/ui/row-actions-menu'
import { DataViewToggle } from '@/components/dashboard/data-view-toggle'
import { ErpPageHero } from '@/components/dashboard/erp-page-chrome'
import { formatUnidadMedidaLabel } from "@/lib/utils"
import { useDataViewMode } from '@/hooks/use-data-view-mode'
import PlantillaRemisionesPage from "./plantilla/page"
import dynamic from "next/dynamic"

// Importación dinámica del PDFViewer
const PDFViewer = dynamic(
  () => import('@react-pdf/renderer').then((mod) => mod.PDFViewer),
  { ssr: false, loading: () => <div className="flex h-96 items-center justify-center">Cargando vista previa...</div> }
)

import { RemisionPDF } from '@/lib/remision-pdf-template.client'
import { Download, Eye, FileSpreadsheet, Mail, MessageCircle, Plus, Search, Trash2 } from 'lucide-react'
import { MobilePdfFallback, useIsMobileViewport } from '@/components/pdf/mobile-pdf-fallback'

type Warehouse = { id: string; nombre: string; codigo?: string | null; isDefault?: boolean }

type Material = { id: string; nombre: string; unidadMedida: string }

type RemisionItem = {
  id: string
  quantity: number
  note?: string | null
  material: { id: string; nombre: string; unidadMedida: string }
}

type Remision = {
  id: string
  numero: string
  status: "EMITIDA" | "ANULADA"
  clienteNombre?: string | null
  note?: string | null
  createdAt: string
  warehouse?: { id: string; nombre: string } | null
  items: RemisionItem[]
  createdBy?: {
    id?: string
    name?: string | null
    email?: string | null
  } | null
}

type ApiListResponse<T> = { success?: boolean; data?: T; error?: string }

type CreateItem = { materialId: string; quantity: string; note?: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : String(value ?? "")
}

export default function RemisionesPage() {
  const isMobileViewport = useIsMobileViewport()
  const { mode: dataViewMode, setMode: setDataViewMode } = useDataViewMode('remisiones.history', 'list')
  const [activeTab, setActiveTab] = useState<"listado" | "plantillas">("listado")
  const [tabPending, setTabPending] = useState(false)
  const tabTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (tabTimerRef.current) window.clearTimeout(tabTimerRef.current)
    }
  }, [])

  const onTabChange = useCallback((v: string) => {
    const next = (v === 'plantillas' ? 'plantillas' : 'listado') as 'listado' | 'plantillas'
    if (next === activeTab) return

    setTabPending(true)
    setActiveTab(next)
    if (tabTimerRef.current) window.clearTimeout(tabTimerRef.current)
    tabTimerRef.current = window.setTimeout(() => setTabPending(false), 180)
  }, [activeTab])

  const [loading, setLoading] = useState(true)
  const [remisiones, setRemisiones] = useState<Remision[]>([])
  const [search, setSearch] = useState("")

  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [materials, setMaterials] = useState<Material[]>([])

  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [enviando, setEnviando] = useState<string | null>(null)
  const [previewRemision, setPreviewRemision] = useState<Remision | null>(null)
  const [previewEmpresa, setPreviewEmpresa] = useState<any>(null)

  const [form, setForm] = useState({
    warehouseId: "",
    clienteNombre: "",
    note: "",
  })

  const [itemForm, setItemForm] = useState<CreateItem>({ materialId: "", quantity: "1", note: "" })
  const [items, setItems] = useState<CreateItem[]>([])

  const exportExcel = useCallback(() => {
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    const url = params.toString() ? `/api/remisiones/export?${params.toString()}` : '/api/remisiones/export'
    window.location.href = url
  }, [search])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return remisiones
    return remisiones.filter((r) =>
      r.numero.toLowerCase().includes(q) ||
      (r.clienteNombre || "").toLowerCase().includes(q) ||
      (r.warehouse?.nombre || "").toLowerCase().includes(q)
    )
  }, [remisiones, search])

  const loadCatalogs = useCallback(async () => {
    const [wRaw, mRaw] = await Promise.all([
      fetch("/api/bodegas")
        .then((r) => r.json().catch(() => null) as Promise<unknown>)
        .catch(() => null),
      fetch("/api/materiales?activo=true")
        .then((r) => r.json().catch(() => null) as Promise<unknown>)
        .catch(() => null),
    ])

    if (isRecord(wRaw) && wRaw.success === true && Array.isArray(wRaw.data)) {
      const list: Warehouse[] = wRaw.data
        .map((x): Warehouse | null => {
          if (!isRecord(x)) return null
          return {
            id: asString(x.id),
            nombre: asString(x.nombre),
            codigo: typeof x.codigo === "string" ? x.codigo : null,
            isDefault: typeof x.isDefault === "boolean" ? x.isDefault : false,
          }
        })
        .filter((x): x is Warehouse => Boolean(x && x.id && x.nombre))
      setWarehouses(list)
    }

    if (isRecord(mRaw) && mRaw.success === true && Array.isArray(mRaw.data)) {
      const list: Material[] = mRaw.data
        .map((x): Material | null => {
          if (!isRecord(x)) return null
          return {
            id: asString(x.id),
            nombre: asString(x.nombre),
            unidadMedida: typeof x.unidadMedida === "string" ? x.unidadMedida : "",
          }
        })
        .filter((x): x is Material => Boolean(x && x.id && x.nombre))
      setMaterials(list)
    }
  }, [])

  const loadRemisiones = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/remisiones?limit=200")
      const json = (await res.json().catch(() => ({}))) as ApiListResponse<Remision[]>
      if (res.ok && json?.success && Array.isArray(json.data)) {
        setRemisiones(json.data)
      } else {
        setRemisiones([])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadCatalogs()
    void loadRemisiones()
  }, [loadCatalogs, loadRemisiones])

  function openNew() {
    setForm({ warehouseId: "", clienteNombre: "", note: "" })
    setItemForm({ materialId: "", quantity: "1", note: "" })
    setItems([])
    setOpen(true)
  }

  function addItem() {
    const materialId = String(itemForm.materialId || "").trim()
    const qty = Number(itemForm.quantity)
    if (!materialId) {
      alert("Selecciona un producto")
      return
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      alert("Cantidad inválida")
      return
    }

    setItems((prev) => [...prev, { materialId, quantity: String(qty), note: itemForm.note || "" }])
    setItemForm((p) => ({ ...p, materialId: "", quantity: "1", note: "" }))
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  async function submit() {
    if (items.length === 0) {
      alert("Agrega al menos un item")
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        warehouseId: form.warehouseId || null,
        clienteNombre: form.clienteNombre || null,
        note: form.note || null,
        items: items.map((it) => ({
          materialId: it.materialId,
          quantity: Number(it.quantity),
          note: it.note || null,
        })),
      }

      const res = await fetch("/api/remisiones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) {
        alert(json?.error || "No se pudo crear la remisión")
        return
      }

      setOpen(false)
      await loadRemisiones()
    } finally {
      setSubmitting(false)
    }
  }

  async function anular(remisionId: string) {
    if (!confirm("¿Anular esta remisión? Esto reversa el inventario.")) return
    const res = await fetch(`/api/remisiones/${remisionId}`, { method: "DELETE" })
    const json = await res.json().catch(() => null)
    if (!res.ok || !json?.success) {
      alert(json?.error || "No se pudo anular")
      return
    }
    await loadRemisiones()
  }

  async function descargarPDF(remisionId: string, numero: string) {
    try {
      const res = await fetch(`/api/remisiones/${remisionId}/pdf?download=1`)
      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `Remision-${numero}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      console.error("Error descargando PDF:", error)
      alert("Error al descargar el PDF")
    }
  }

  async function enviarPorEmail(remision: Remision) {
    const email = prompt(`Enviar remisión ${remision.numero} a:`, remision.clienteNombre || "")
    if (!email) return

    if (!email.includes("@")) {
      alert("Email inválido")
      return
    }

    setEnviando(remision.id)
    try {
      const res = await fetch(`/api/remisiones/${remision.id}/enviar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinatarios: [email],
          mensaje: `Se adjunta remisión ${remision.numero}`,
        }),
      })

      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) {
        alert(json?.error || "No se pudo enviar el email")
        return
      }

      alert(`Email enviado exitosamente a ${email}`)
    } catch (error) {
      console.error("Error enviando email:", error)
      alert("Error al enviar email")
    } finally {
      setEnviando(null)
    }
  }

  function compartirWhatsApp(remision: Remision) {
    const mensaje = `Remisión ${remision.numero}\n\nSede: ${remision.warehouse?.nombre || "Global"}\nItems: ${remision.items.length}\n\nVer PDF: ${window.location.origin}/api/remisiones/${remision.id}/pdf`
    const url = `https://wa.me/?text=${encodeURIComponent(mensaje)}`
    window.open(url, "_blank")
  }

  async function abrirPreview(remision: Remision) {
    try {
      // Obtener datos completos de la remisión incluyendo empresaId
      const res = await fetch(`/api/remisiones/${remision.id}`)
      if (res.ok) {
        const data = await res.json()
        if (data.empresaId) {
          // Obtener datos de la empresa
          const empresaRes = await fetch(`/api/empresas/${data.empresaId}`)
          if (empresaRes.ok) {
            const empresaData = await empresaRes.json()
            setPreviewEmpresa(empresaData)
          }
        }
      }
      setPreviewRemision(remision)
    } catch (error) {
      console.error('Error al cargar datos para preview:', error)
      setPreviewRemision(remision)
    }
  }

  const materialById = useMemo(() => {
    const m = new Map<string, Material>()
    for (const it of materials) m.set(it.id, it)
    return m
  }, [materials])

  return (
    <div className="space-y-4 p-3 sm:p-4 lg:p-6">
      <ErpPageHero
        breadcrumbs={[{ label: 'Inicio', href: '/dashboard' }, { label: 'Ventas' }, { label: 'Remisiones' }]}
        title={<span data-tour="remisiones-title">Remisiones</span>}
        description="Salida de inventario con trazabilidad por documento."
        titleActions={
          <Button onClick={openNew} data-tour="remisiones-new">
            <Plus className="mr-2 h-4 w-4" />
            Nueva remisión
          </Button>
        }
      />

      <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        <TabsList>
          <TabsTrigger value="listado">Listado</TabsTrigger>
          <TabsTrigger value="plantillas">Plantillas</TabsTrigger>
        </TabsList>

        {tabPending ? (
          <div className="mt-2 text-sm text-muted-foreground">Cargando…</div>
        ) : null}

        <TabsContent value="listado" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <CardTitle>Listado ({filtered.length})</CardTitle>
                  <CardDescription>Una remisión emite una salida (OUT) por item. Puedes anular para reversar.</CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      placeholder="Buscar por número, cliente o sede..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="h-9 pl-8"
                    />
                  </div>
                  <DataViewToggle mode={dataViewMode} onChange={setDataViewMode} className="h-9 p-0.5" />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 rounded-full"
                    onClick={exportExcel}
                    aria-label="Exportar Excel"
                    title="Exportar Excel"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Cargando...</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No hay remisiones.</div>
          ) : (
            <>
            {dataViewMode === 'grid' ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((r) => (
                <Card key={r.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground">{r.numero}</p>
                          <span
                            className={
                              'inline-flex rounded-full border px-2 py-1 text-xs font-medium ' +
                              (r.status === 'EMITIDA'
                                ? 'border-green-200 bg-green-50 text-green-700'
                                : 'border-slate-200 bg-slate-50 text-slate-700')
                            }
                          >
                            {r.status}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{new Date(r.createdAt).toLocaleString('es-CO')}</p>
                        <p className="mt-2 text-sm font-medium text-foreground">{r.clienteNombre || 'Consumidor final'}</p>
                      </div>
                      <RowActionsMenu label={r.numero}>
                        <DropdownMenuSeparator />
                        {r.status === 'EMITIDA' ? (
                          <>
                            <DropdownMenuItem onSelect={(e) => {
                              e.preventDefault();
                              abrirPreview(r);
                            }}>
                              Vista previa
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={(e) => {
                              e.preventDefault();
                              descargarPDF(r.id, r.numero);
                            }}>
                              Descargar PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={(e) => {
                              e.preventDefault();
                              enviarPorEmail(r);
                            }} disabled={enviando === r.id}>
                              Enviar por email
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={(e) => {
                              e.preventDefault();
                              compartirWhatsApp(r);
                            }}>
                              Compartir por WhatsApp
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600 focus:text-red-700" onSelect={(e) => {
                              e.preventDefault();
                              anular(r.id);
                            }}>
                              Anular remisión
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </RowActionsMenu>
                    </div>

                    <div className="mt-4 space-y-3 text-sm">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-muted-foreground">Sede</p>
                          <p className="font-medium text-foreground">{r.warehouse?.nombre || '(global)'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Detalle</p>
                          <p className="font-medium text-foreground">{r.items?.length || 0} items</p>
                        </div>
                      </div>
                      <div className="text-muted-foreground">
                        {r.items?.length ? (
                          <>
                            <div>
                              {r.items.slice(0, 2).map((it) => (
                                `${it.material?.nombre} x${it.quantity} ${formatUnidadMedidaLabel(it.material?.unidadMedida)}`
                              )).join(' · ')}
                            </div>
                            {r.items.length > 2 ? (
                              <div className="text-xs text-muted-foreground">+{r.items.length - 2} productos más</div>
                            ) : null}
                          </>
                        ) : (
                          <span>Sin detalle</span>
                        )}
                        {r.note ? <div className="mt-1 text-xs">{r.note}</div> : null}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            ) : (
            <div className="overflow-x-auto rounded-xl border bg-white">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="sticky left-0 z-10 border-r border-border bg-slate-50 py-2.5 pr-4 pl-4">Fecha</th>
                    <th className="py-2.5 pr-4">Número</th>
                    <th className="py-2.5 pr-4">Cliente</th>
                    <th className="py-2.5 pr-4">Sede</th>
                    <th className="py-2.5 pr-4">Estado</th>
                    <th className="py-2.5 pr-4">Detalle</th>
                    <th className="sticky right-0 z-10 border-l border-border bg-slate-50 py-2.5 pr-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-b last:border-b-0 align-top">
                      <td className="sticky left-0 z-10 border-r border-border bg-white py-2.5 pr-4 pl-4 whitespace-nowrap text-muted-foreground">
                        {new Date(r.createdAt).toLocaleString('es-CO')}
                      </td>
                      <td className="py-2.5 pr-4 font-medium text-foreground">{r.numero}</td>
                      <td className="py-2.5 pr-4 text-foreground">{r.clienteNombre || 'Consumidor final'}</td>
                      <td className="py-2.5 pr-4 text-muted-foreground">{r.warehouse?.nombre || '(global)'}</td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={
                            'inline-flex rounded-full border px-2 py-1 text-xs font-medium ' +
                            (r.status === 'EMITIDA'
                              ? 'border-green-200 bg-green-50 text-green-700'
                              : 'border-slate-200 bg-slate-50 text-slate-700')
                          }
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="max-w-xs text-sm text-foreground">
                          {r.items?.length ? (
                            <>
                              <div>
                                {r.items.slice(0, 2).map((it) => (
                                  `${it.material?.nombre} x${it.quantity} ${formatUnidadMedidaLabel(it.material?.unidadMedida)}`
                                )).join(' · ')}
                              </div>
                              {r.items.length > 2 ? (
                                <div className="text-xs text-muted-foreground">+{r.items.length - 2} productos más</div>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-muted-foreground">Sin detalle</span>
                          )}
                          {r.note ? <div className="mt-1 text-xs text-muted-foreground">{r.note}</div> : null}
                        </div>
                      </td>
                      <td className="sticky right-0 z-10 border-l border-border bg-white py-2.5 pr-4">
                        <RowActionsMenu label={r.numero}>
                          {r.status === 'EMITIDA' ? (
                            <>
                              <DropdownMenuItem onSelect={(e) => {
                                e.preventDefault();
                                abrirPreview(r);
                              }}>
                                <Eye className="mr-2 h-4 w-4" /> Vista previa
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={(e) => {
                                e.preventDefault();
                                descargarPDF(r.id, r.numero);
                              }}>
                                <Download className="mr-2 h-4 w-4" /> Descargar PDF
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={(e) => {
                                e.preventDefault();
                                enviarPorEmail(r);
                              }} disabled={enviando === r.id}>
                                <Mail className="mr-2 h-4 w-4" /> Enviar por email
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={(e) => {
                                e.preventDefault();
                                compartirWhatsApp(r);
                              }}>
                                <MessageCircle className="mr-2 h-4 w-4" /> Compartir por WhatsApp
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-red-600 focus:text-red-700" onSelect={(e) => {
                                e.preventDefault();
                                anular(r.id);
                              }}>
                                <Trash2 className="mr-2 h-4 w-4" /> Anular remisión
                              </DropdownMenuItem>
                            </>
                          ) : null}
                        </RowActionsMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
            </>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="plantillas">
          <PlantillaRemisionesPage />
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Nueva remisión</DialogTitle>
            <DialogDescription>Crea una salida de inventario y registra trazabilidad.</DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-1">
              <Label>Sede (opcional)</Label>
              <select
                value={form.warehouseId}
                onChange={(e) => setForm((p) => ({ ...p, warehouseId: e.target.value }))}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">(Global / sin sede)</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.nombre}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">Recomendado: elegir sede para stock por almacén.</p>
            </div>

            <div className="md:col-span-1">
              <Label>Cliente (opcional)</Label>
              <Input value={form.clienteNombre} onChange={(e) => setForm((p) => ({ ...p, clienteNombre: e.target.value }))} />
            </div>

            <div className="md:col-span-1">
              <Label>Nota (opcional)</Label>
              <Input value={form.note} onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))} />
            </div>

            <div className="md:col-span-3">
              <div className="rounded-md border p-3">
                <div className="font-medium mb-2">Items</div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  <div className="md:col-span-2">
                    <Label>Producto</Label>
                    <select
                      value={itemForm.materialId}
                      onChange={(e) => setItemForm((p) => ({ ...p, materialId: e.target.value }))}
                      className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                    >
                      <option value="">Seleccionar producto…</option>
                      {materials
                        .slice()
                        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <Label>Cantidad</Label>
                    <Input type="number" step="0.01" value={itemForm.quantity} onChange={(e) => setItemForm((p) => ({ ...p, quantity: e.target.value }))} />
                  </div>

                  <div className="md:col-span-2">
                    <Label>Nota (opcional)</Label>
                    <Input value={itemForm.note} onChange={(e) => setItemForm((p) => ({ ...p, note: e.target.value }))} />
                  </div>

                  <div className="md:col-span-5">
                    <Button type="button" variant="outline" onClick={addItem}>
                      Agregar item
                    </Button>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="text-sm text-muted-foreground mt-3">Aún no hay items.</div>
                ) : (
                  <div className="mt-3 space-y-2">
                    {items.map((it, idx) => {
                      const mat = materialById.get(it.materialId)
                      return (
                        <div key={`${it.materialId}-${idx}`} className="flex items-center justify-between gap-3 rounded border p-2">
                          <div className="min-w-0">
                            <div className="font-medium truncate">{mat?.nombre || it.materialId}</div>
                            <div className="text-xs text-muted-foreground">
                              {it.quantity} {formatUnidadMedidaLabel(mat?.unidadMedida)}{it.note ? ` · ${it.note}` : ""}
                            </div>
                          </div>
                          <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={() => removeItem(idx)}>
                            Quitar
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={submitting} onClick={submit}>
              {submitting ? "Creando..." : "Crear remisión"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Preview */}
      <Dialog open={!!previewRemision} onOpenChange={() => setPreviewRemision(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Vista Previa - Remisión {previewRemision?.numero}</DialogTitle>
            <DialogDescription>
              Previsualización del documento PDF
            </DialogDescription>
          </DialogHeader>
          
          {previewRemision && (
            <div className="h-[600px] w-full overflow-hidden rounded border">
              {isMobileViewport ? (
                <MobilePdfFallback
                  title={`Remisión ${previewRemision.numero}`}
                  description="En móvil abrimos la remisión con el visor disponible del dispositivo o la descargamos directamente."
                  pdfUrl={`/api/remisiones/${previewRemision.id}/pdf`}
                  downloadName={`Remision-${previewRemision.numero}.pdf`}
                />
              ) : (
                <PDFViewer width="100%" height="100%">
                  <RemisionPDF
                    remision={{
                      numero: previewRemision.numero,
                      createdAt: previewRemision.createdAt,
                      status: previewRemision.status,
                      clienteNombre: previewRemision.clienteNombre,
                      note: previewRemision.note,
                      warehouse: previewRemision.warehouse,
                      items: previewRemision.items.map((item) => ({
                        quantity: item.quantity,
                        note: item.note,
                        material: {
                          nombre: item.material.nombre,
                          unidadMedida: item.material.unidadMedida,
                        },
                      })),
                      createdBy: previewRemision.createdBy ? {
                        name: previewRemision.createdBy.name ?? null,
                        email: previewRemision.createdBy.email ?? null,
                      } : null,
                    }}
                    empresa={previewEmpresa ? {
                      nombre: previewEmpresa.nombre,
                      nit: previewEmpresa.nit || undefined,
                      direccion: previewEmpresa.direccion || undefined,
                      telefono: previewEmpresa.telefono || undefined,
                      logo: previewEmpresa.logo || undefined,
                    } : undefined}
                  />
                </PDFViewer>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
