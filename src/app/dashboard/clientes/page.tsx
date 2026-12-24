/**
 * Página de Clientes
 * Lista, crea, edita y elimina clientes
 */

"use client"

import { useState, useEffect } from "react"
import { useRouter } from 'next/navigation'
import { ChevronUp, FileSpreadsheet, MoreVertical, Search, SlidersHorizontal, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ImportDialog } from "@/components/import/import-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DataViewToggle } from "@/components/dashboard/data-view-toggle"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ErpPageHero } from "@/components/dashboard/erp-page-chrome"
import { useCurrentUserAccess } from '@/hooks/use-current-user-access'
import { useDataViewMode } from '@/hooks/use-data-view-mode'
import { useI18n } from "@/components/providers/i18n-provider"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { RowActionsMenu } from '@/components/ui/row-actions-menu'

interface Cliente {
  id: string
  nombre: string
  tipoDocumento: string
  documento: string
  email?: string | null
  telefono?: string | null
  celular?: string | null
  direccion?: string | null
  ciudad?: string | null
  departamento?: string | null
  pais?: string | null
  nombreEmpresa: string
  fotoUrl: string
  etapaFunnel?: string | null
  instagram?: string | null
  facebook?: string | null
  messenger?: string | null
  origen?: string | null
  createdAt: string
  segmento?: "POTENCIAL" | "OCASIONAL" | "FRECUENTE"
  segmentos?: Array<{ id: string; nombre: string; color?: string | null }>
  ultimaActividadAt?: string | null
  sede?: {
    id: string
    nombre: string
  } | null
  invoiceCount?: number
  invoiceTotal?: number
  invoiceCost?: number
  cotizacionesRangeCount?: number
  cotizacionesRangeTotal?: number
  _count?: {
    cotizaciones: number
    ordenes?: number
  }
}

interface Segmento {
  id: string
  nombre: string
  descripcion?: string | null
  color?: string | null
  clientesCount?: number
  createdAt?: string
  updatedAt?: string
}

interface Sede {
  id: string
  nombre: string
}

type ClienteSegmento = NonNullable<Cliente["segmento"]>

function fmtDate(date: string | null | undefined, locale: string, naText: string) {
  if (!date) return naText
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(date))
  } catch {
    return String(date)
  }
}

function fmtMoney(value: number | null | undefined, locale: string) {
  const n = typeof value === 'number' ? value : 0
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(n)
  } catch {
    return String(n)
  }
}

const FUNNEL_STAGES = [
  "PROSPECTO",
  "CONTACTO",
  "CALIFICADO",
  "PROPUESTA",
  "NEGOCIACION",
  "GANADO",
  "PERDIDO",
] as const

function getInitials(nombre: string): string {
  const parts = (nombre || "").trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function ClienteAvatar({ nombre, fotoUrl, size = 40 }: { nombre: string; fotoUrl?: string | null; size?: number }) {
  if (fotoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fotoUrl}
        alt={nombre}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-full object-cover ring-1 ring-slate-200"
      />
    )
  }
  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-900 font-semibold text-white ring-1 ring-slate-200"
    >
      <span style={{ fontSize: Math.max(10, size * 0.34) }}>{getInitials(nombre)}</span>
    </div>
  )
}

export default function ClientesPage() {
  const router = useRouter()
  const { t, language } = useI18n()
  const locale = language === 'en' ? 'en-US' : 'es-CO'
  const naText = t('common.na')
  const { mode: dataViewMode, setMode: setDataViewMode } = useDataViewMode('clientes.history', 'list')
  const { hasWriteAccess, hasAdminAccess } = useCurrentUserAccess()
  const canManageClientes = hasWriteAccess('CLIENTES')
  const canFilterBySede = hasAdminAccess('CLIENTES')

  const [clientes, setClientes] = useState<Cliente[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [segmentoFiltro, setSegmentoFiltro] = useState<"" | "POTENCIAL" | "OCASIONAL" | "FRECUENTE">("")
  const [tipoDocumentoFiltro, setTipoDocumentoFiltro] = useState("")
  const [ciudadFiltro, setCiudadFiltro] = useState("")
  const [sedes, setSedes] = useState<Sede[]>([])
  const [sedeFiltro, setSedeFiltro] = useState("")
  const [createdAtMode, setCreatedAtMode] = useState<"" | "day" | "month" | "year">("")
  const [createdAtValue, setCreatedAtValue] = useState("")
  const [actividadDesde, setActividadDesde] = useState("")
  const [actividadHasta, setActividadHasta] = useState("")
  const [facturadoMin, setFacturadoMin] = useState("")
  const [facturadoMax, setFacturadoMax] = useState("")
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [exportPeriodo, setExportPeriodo] = useState<'' | 'day' | 'week' | 'month' | 'quarter'>('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [openingChatClienteId, setOpeningChatClienteId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<"lista" | "segmentos">("lista")
  const [segmentos, setSegmentos] = useState<Segmento[]>([])
  const [isSegmentosLoading, setIsSegmentosLoading] = useState(false)
  const [isSegmentoModalOpen, setIsSegmentoModalOpen] = useState(false)
  const [editingSegmento, setEditingSegmento] = useState<Segmento | null>(null)
  const [isSegmentoSubmitting, setIsSegmentoSubmitting] = useState(false)
  const [segmentoForm, setSegmentoForm] = useState({ nombre: "", descripcion: "", color: "#64748b" })
  
  const [formData, setFormData] = useState({
    nombre: "",
    tipoDocumento: "NIT",
    documento: "",
    email: "",
    telefono: "",
    celular: "",
    direccion: "",
    ciudad: "",
    departamento: "",
    pais: "",
    nombreEmpresa: "",
    fotoUrl: "",
    etapaFunnel: "",
    instagram: "",
    facebook: "",
    messenger: "",
    origen: "",
    segmento: "" as "" | ClienteSegmento,
    segmentos: [] as string[],
  })

  // Cargar clientes
  const fetchClientes = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (search) params.set('search', search)
      if (segmentoFiltro) params.set('segmento', segmentoFiltro)
      if (tipoDocumentoFiltro) params.set('tipoDocumento', tipoDocumentoFiltro)
      if (ciudadFiltro) params.set('ciudad', ciudadFiltro)
      if (canFilterBySede && sedeFiltro) params.set('sedeId', sedeFiltro)

      if (createdAtMode === 'day' && createdAtValue) params.set('createdAtDay', createdAtValue)
      if (createdAtMode === 'month' && createdAtValue) params.set('createdAtMonth', createdAtValue)
      if (createdAtMode === 'year' && createdAtValue) params.set('createdAtYear', createdAtValue)

      if (actividadDesde) params.set('activityFrom', actividadDesde)
      if (actividadHasta) params.set('activityTo', actividadHasta)

      if (facturadoMin) params.set('invoiceTotalMin', facturadoMin)
      if (facturadoMax) params.set('invoiceTotalMax', facturadoMax)

      const url = params.toString() ? `/api/clientes?${params.toString()}` : '/api/clientes'

      const response = await fetch(url)
      const data = await response.json()

      if (data.success) {
        setClientes(data.data)
      }
    } catch (error) {
      console.error('Error al cargar clientes:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchClientes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, segmentoFiltro, tipoDocumentoFiltro, ciudadFiltro, sedeFiltro, createdAtMode, createdAtValue, actividadDesde, actividadHasta, facturadoMin, facturadoMax, canFilterBySede])

  useEffect(() => {
    if (!canFilterBySede) {
      setSedes([])
      if (sedeFiltro) setSedeFiltro("")
      return
    }

    const fetchSedes = async () => {
      try {
        const response = await fetch('/api/sedes')
        const data = await response.json()
        if (data.success) setSedes(data.data)
      } catch (error) {
        console.error('Error al cargar sedes:', error)
      }
    }

    fetchSedes()
  }, [canFilterBySede, sedeFiltro])

  const fetchSegmentos = async () => {
    setIsSegmentosLoading(true)
    try {
      const response = await fetch('/api/clientes/segmentos')
      const data = await response.json()
      if (data.success) setSegmentos(data.data)
    } catch (error) {
      console.error('Error al cargar segmentos:', error)
    } finally {
      setIsSegmentosLoading(false)
    }
  }

  useEffect(() => {
    fetchSegmentos()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const url = editingCliente 
        ? `/api/clientes/${editingCliente.id}`
        : '/api/clientes'
      
      const method = editingCliente ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      const data = await response.json()

      if (data.success) {
        setIsModalOpen(false)
        resetForm()
        fetchClientes()
      } else {
        alert(data.error || t('customers.errors.saveFailed'))
      }
    } catch (error) {
      console.error('Error:', error)
      alert(t('customers.errors.saveFailed'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleEdit = (cliente: Cliente) => {
    setEditingCliente(cliente)
    setFormData({
      nombre: cliente.nombre,
      tipoDocumento: cliente.tipoDocumento,
      documento: cliente.documento,
      email: cliente.email || "",
      telefono: cliente.telefono || "",
      celular: cliente.celular || "",
      direccion: cliente.direccion || "",
      ciudad: cliente.ciudad || "",
      departamento: cliente.departamento || "",
      pais: cliente.pais || "",
      nombreEmpresa: cliente.nombreEmpresa || "",
      fotoUrl: cliente.fotoUrl || "",
      etapaFunnel: cliente.etapaFunnel || "",
      instagram: cliente.instagram || "",
      facebook: cliente.facebook || "",
      messenger: cliente.messenger || "",
      origen: cliente.origen || "",
      segmento: (cliente.segmento || "") as "" | ClienteSegmento,
      segmentos: (cliente.segmentos || []).map((s) => s.id),
    })
    setIsModalOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t('customers.confirm.delete'))) return

    try {
      const response = await fetch(`/api/clientes/${id}`, {
        method: 'DELETE',
      })

      const data = await response.json()

      if (data.success) {
        fetchClientes()
      } else {
        alert(data.error || t('customers.errors.deleteFailed'))
      }
    } catch (error) {
      console.error('Error:', error)
      alert(t('customers.errors.deleteFailed'))
    }
  }

  const segmentoLabel = (segmento: ClienteSegmento) => t(`customers.segment.${segmento}`)
  const segmentoLabelPlural = (segmento: ClienteSegmento) => t(`customers.segment.${segmento}.plural`)

  const resetForm = () => {
    setEditingCliente(null)
    setFormData({
      nombre: "",
      tipoDocumento: "NIT",
      documento: "",
      email: "",
      telefono: "",
      celular: "",
      direccion: "",
      ciudad: "",
      departamento: "",
      pais: "",
      nombreEmpresa: "",
      fotoUrl: "",
      etapaFunnel: "",
      instagram: "",
      facebook: "",
      messenger: "",
      origen: "",
      segmento: "" as "" | ClienteSegmento,
      segmentos: [] as string[],
    })
  }

  const openNewClienteModal = () => {
    resetForm()
    setIsModalOpen(true)
  }

  const openNewSegmentoModal = () => {
    setEditingSegmento(null)
    setSegmentoForm({ nombre: "", descripcion: "", color: "#64748b" })
    setIsSegmentoModalOpen(true)
  }

  const handleEditSegmento = (segmento: Segmento) => {
    setEditingSegmento(segmento)
    setSegmentoForm({
      nombre: segmento.nombre,
      descripcion: segmento.descripcion || "",
      color: segmento.color || "#64748b",
    })
    setIsSegmentoModalOpen(true)
  }

  const handleSubmitSegmento = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSegmentoSubmitting(true)
    try {
      const url = editingSegmento
        ? `/api/clientes/segmentos/${editingSegmento.id}`
        : '/api/clientes/segmentos'
      const method = editingSegmento ? 'PUT' : 'POST'
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(segmentoForm),
      })
      const data = await response.json()
      if (data.success) {
        setIsSegmentoModalOpen(false)
        await fetchSegmentos()
        await fetchClientes()
      } else {
        alert(data.error || t('customers.segments.errors.saveFailed'))
      }
    } catch (error) {
      console.error('Error:', error)
      alert(t('customers.segments.errors.saveFailed'))
    } finally {
      setIsSegmentoSubmitting(false)
    }
  }

  const handleDeleteSegmento = async (id: string) => {
    if (!confirm(t('customers.segments.confirm.delete'))) return
    try {
      const response = await fetch(`/api/clientes/segmentos/${id}`, { method: 'DELETE' })
      const data = await response.json()
      if (data.success) {
        await fetchSegmentos()
        await fetchClientes()
      } else {
        alert(data.error || t('customers.segments.errors.deleteFailed'))
      }
    } catch (error) {
      console.error('Error:', error)
      alert(t('customers.segments.errors.deleteFailed'))
    }
  }

  const resolveWhatsAppNumber = (cliente: Cliente) => (cliente.celular || cliente.telefono || '').trim()

  const openWhatsappConversation = async (cliente: Cliente) => {
    if (!resolveWhatsAppNumber(cliente)) {
      alert('Este cliente no tiene un número de WhatsApp o teléfono registrado.')
      return
    }

    setOpeningChatClienteId(cliente.id)
    try {
      const response = await fetch('/api/crm/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ clienteId: cliente.id }),
      })
      const data = (await response.json().catch(() => null)) as { success?: boolean; error?: string; data?: { conversationId?: string } } | null

      if (!response.ok || !data?.success || !data.data?.conversationId) {
        alert(data?.error || 'No se pudo abrir la conversación de WhatsApp para este cliente.')
        return
      }

      router.push(`/dashboard/chat?conversationId=${encodeURIComponent(data.data.conversationId)}`)
    } catch (error) {
      console.error('Error abriendo conversación WhatsApp:', error)
      alert('No se pudo abrir la conversación de WhatsApp para este cliente.')
    } finally {
      setOpeningChatClienteId((current) => (current === cliente.id ? null : current))
    }
  }

  const formatLocalDateInput = (date: Date) => {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }

  const applyExportPeriod = (period: '' | 'day' | 'week' | 'month' | 'quarter') => {
    setExportPeriodo(period)
    if (!period) return
    const now = new Date()
    const to = formatLocalDateInput(now)
    const days = period === 'day' ? 0 : period === 'week' ? 7 : period === 'month' ? 30 : 90
    const fromDate = new Date(now)
    fromDate.setDate(fromDate.getDate() - days)
    const from = formatLocalDateInput(fromDate)
    setActividadDesde(from)
    setActividadHasta(to)
  }

  const exportExcel = () => {
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (segmentoFiltro) params.set('segmento', segmentoFiltro)
    if (tipoDocumentoFiltro) params.set('tipoDocumento', tipoDocumentoFiltro)
    if (ciudadFiltro) params.set('ciudad', ciudadFiltro)
    if (sedeFiltro) params.set('sedeId', sedeFiltro)

    if (createdAtMode === 'day' && createdAtValue) params.set('createdAtDay', createdAtValue)
    if (createdAtMode === 'month' && createdAtValue) params.set('createdAtMonth', createdAtValue)
    if (createdAtMode === 'year' && createdAtValue) params.set('createdAtYear', createdAtValue)

    if (actividadDesde) params.set('activityFrom', actividadDesde)
    if (actividadHasta) params.set('activityTo', actividadHasta)

    if (facturadoMin) params.set('invoiceTotalMin', facturadoMin)
    if (facturadoMax) params.set('invoiceTotalMax', facturadoMax)

    const url = params.toString() ? `/api/clientes/export?${params.toString()}` : '/api/clientes/export'
    window.location.href = url
  }

  const clearFilters = () => {
    setSearch("")
    setSegmentoFiltro("")
    setTipoDocumentoFiltro("")
    setCiudadFiltro("")
    setSedeFiltro("")
    setCreatedAtMode("")
    setCreatedAtValue("")
    setActividadDesde("")
    setActividadHasta("")
    setFacturadoMin("")
    setFacturadoMax("")
  }

  return (
    <div className="space-y-6">
      <ErpPageHero
        breadcrumbs={[
          { label: 'Inicio', href: '/dashboard' },
          { label: 'Ventas' },
          { label: t('customers.title') },
        ]}
        title={<span data-tour="clientes-title">{t('customers.title')}</span>}
        description={t('customers.list.subtitle')}
        titleActions={
          canManageClientes ? <Button className="h-9 rounded-xl" onClick={openNewClienteModal} data-tour="clientes-new">
            <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            {t('customers.actions.new')}
          </Button> : null
        }
        stats={[
          { label: 'Clientes', value: clientes.length, hint: 'Registros visibles', tone: 'neutral' },
          { label: 'Sedes', value: canFilterBySede ? sedes.length : 1, hint: canFilterBySede ? 'Sucursales consultables' : 'Vista limitada a tu sede', tone: 'sky' },
          {
            label: 'Segmento activo',
            value: segmentoFiltro ? segmentoLabel(segmentoFiltro) : t('customers.filters.segment.all'),
            hint: search || naText,
            tone: 'teal',
          },
        ]}
      />

      {canManageClientes ? (
        <ImportDialog
          module="clientes"
          title={t('customers.actions.import')}
          open={isImportOpen}
          onOpenChange={setIsImportOpen}
          onSuccess={async () => {
            await fetchClientes()
          }}
        />
      ) : null}

      {/* Modal de exportación */}
      <Dialog open={isExportOpen} onOpenChange={setIsExportOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{t('customers.export.title')}</DialogTitle>
            <DialogDescription>{t('customers.export.description')}</DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto pr-1">
            <div className="space-y-4">
              {canFilterBySede ? (
                <div className="space-y-1">
                  <Label>{t('customers.filters.site')}</Label>
                  <select
                    value={sedeFiltro}
                    onChange={(e) => setSedeFiltro(e.target.value)}
                    className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                  >
                    <option value="">{t('customers.filters.allSites')}</option>
                    {sedes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="space-y-1">
                <Label>{t('customers.filters.segment')}</Label>
                <select
                  value={segmentoFiltro}
                  onChange={(e) =>
                    setSegmentoFiltro(e.target.value as "" | "POTENCIAL" | "OCASIONAL" | "FRECUENTE")
                  }
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">{t('customers.filters.segment.all')}</option>
                  <option value="POTENCIAL">{segmentoLabelPlural('POTENCIAL')}</option>
                  <option value="OCASIONAL">{segmentoLabelPlural('OCASIONAL')}</option>
                  <option value="FRECUENTE">{segmentoLabelPlural('FRECUENTE')}</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label>{t('customers.filters.documentType')}</Label>
                <select
                  value={tipoDocumentoFiltro}
                  onChange={(e) => setTipoDocumentoFiltro(e.target.value)}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">{t('customers.filters.all')}</option>
                  <option value="NIT">NIT</option>
                  <option value="CC">CC</option>
                  <option value="CE">CE</option>
                  <option value="PASAPORTE">{t('customers.form.documentType.PASAPORTE')}</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label>{t('customers.filters.city')}</Label>
                <Input
                  value={ciudadFiltro}
                  onChange={(e) => setCiudadFiltro(e.target.value)}
                  placeholder={t('customers.form.cityPlaceholder')}
                />
              </div>

              <div className="space-y-1">
                <Label>{t('customers.export.period')}</Label>
                <select
                  value={exportPeriodo}
                  onChange={(e) => applyExportPeriod(e.target.value as ('' | 'day' | 'week' | 'month' | 'quarter'))}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">{t('customers.export.period.none')}</option>
                  <option value="day">{t('customers.export.period.day')}</option>
                  <option value="week">{t('customers.export.period.week')}</option>
                  <option value="month">{t('customers.export.period.month')}</option>
                  <option value="quarter">{t('customers.export.period.quarter')}</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <Label>{t('customers.filters.activityFrom')}</Label>
                  <Input
                    type="date"
                    value={actividadDesde}
                    onChange={(e) => {
                      setExportPeriodo('')
                      setActividadDesde(e.target.value)
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t('customers.filters.activityTo')}</Label>
                  <Input
                    type="date"
                    value={actividadHasta}
                    onChange={(e) => {
                      setExportPeriodo('')
                      setActividadHasta(e.target.value)
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>{t('customers.filters.billingMin')}</Label>
                  <Input
                    inputMode="numeric"
                    value={facturadoMin}
                    onChange={(e) => setFacturadoMin(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t('customers.filters.billingMax')}</Label>
                  <Input
                    inputMode="numeric"
                    value={facturadoMax}
                    onChange={(e) => setFacturadoMax(e.target.value)}
                    placeholder=""
                  />
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsExportOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              onClick={() => {
                exportExcel()
                setIsExportOpen(false)
              }}
            >
              {t('common.download')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "lista" | "segmentos")} className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start rounded-2xl bg-slate-100 p-1">
          <TabsTrigger value="lista" className="rounded-xl">{t('customers.tabs.list')}</TabsTrigger>
          <TabsTrigger value="segmentos" className="rounded-xl">{t('customers.tabs.segments')}</TabsTrigger>
        </TabsList>

        <TabsContent value="lista" className="space-y-6">
      <div className={filtersOpen ? "grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]" : "grid grid-cols-1 gap-6"}>
        {/* Lista (primero) */}
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <CardTitle className="min-w-0">{t('customers.list.title', { count: String(clientes.length) })}</CardTitle>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    data-tour="clientes-search"
                    placeholder={t('customers.searchPlaceholder')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-9 rounded-xl pl-9"
                  />
                </div>
                <Button type="button" variant="outline" className="h-9 rounded-xl" onClick={clearFilters}>
                  {t('customers.filters.clear')}
                </Button>
                <DataViewToggle mode={dataViewMode} onChange={setDataViewMode} className="h-9 p-0.5" />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-9 w-9 rounded-full"
                      aria-label="Más acciones de clientes"
                      title="Más acciones"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    {canManageClientes ? (
                      <DropdownMenuItem className="gap-2" onSelect={() => setIsImportOpen(true)}>
                        <Upload className="h-4 w-4" />
                        {t('customers.actions.import')}
                      </DropdownMenuItem>
                    ) : null}
                    {canManageClientes ? (
                      <DropdownMenuItem className="gap-2" onSelect={() => setIsExportOpen(true)}>
                        <FileSpreadsheet className="h-4 w-4" />
                        {t('customers.actions.exportExcel')}
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem className="gap-2" onSelect={() => setFiltersOpen((current) => !current)}>
                      <SlidersHorizontal className="h-4 w-4" />
                      {filtersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">{t('common.loading')}</p>
              </div>
            ) : clientes.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">{t('customers.empty')}</p>
                {canManageClientes ? <Button onClick={openNewClienteModal} className="mt-4">
                  {t('customers.actions.createFirst')}
                </Button> : null}
              </div>
            ) : (
              <>
              {dataViewMode === 'grid' ? (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {clientes.map((cliente) => (
                  <Card key={cliente.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <ClienteAvatar nombre={cliente.nombre} fotoUrl={cliente.fotoUrl} size={40} />
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground">{cliente.nombre}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{cliente.email || t('customers.noEmail')}</p>
                            {(cliente.nombreEmpresa || cliente.pais) ? (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {[cliente.nombreEmpresa, cliente.pais].filter(Boolean).join(' · ')}
                              </p>
                            ) : null}
                            <p className="mt-1 text-xs text-muted-foreground">{cliente.tipoDocumento} · {cliente.documento}</p>
                          </div>
                        </div>
                        {canManageClientes ? <RowActionsMenu label={cliente.nombre}>
                          <DropdownMenuItem
                            disabled={!resolveWhatsAppNumber(cliente) || openingChatClienteId === cliente.id}
                            onSelect={(e) => {
                              e.preventDefault();
                              void openWhatsappConversation(cliente);
                            }}
                          >
                            {openingChatClienteId === cliente.id ? 'Abriendo chat...' : 'Abrir chat WhatsApp'}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={(e) => {
                            e.preventDefault();
                            handleEdit(cliente);
                          }}>
                            {t('common.edit')}
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-red-600 focus:text-red-700" onSelect={(e) => {
                            e.preventDefault();
                            handleDelete(cliente.id);
                          }}>
                            {t('common.delete')}
                          </DropdownMenuItem>
                        </RowActionsMenu> : null}
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-muted-foreground">{t('customers.columns.site')}</p>
                          <p className="font-medium text-foreground">{cliente.sede?.nombre || naText}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('customers.columns.segment')}</p>
                          <p className="font-medium text-foreground">{cliente.segmento ? segmentoLabel(cliente.segmento) : naText}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('customers.columns.contact')}</p>
                          <p className="font-medium text-foreground">{cliente.celular || cliente.telefono || t('customers.noPhone')}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('customers.columns.city')}</p>
                          <p className="font-medium text-foreground">{cliente.ciudad || t('customers.naDash')}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('customers.columns.billed')}</p>
                          <p className="font-medium text-foreground">{fmtMoney(cliente.invoiceTotal, locale)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">{t('customers.columns.lastActivity')}</p>
                          <p className="font-medium text-foreground">{fmtDate(cliente.ultimaActividadAt, locale, naText)}</p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 text-xs">
                        {cliente.segmentos?.length ? cliente.segmentos.map((s) => (
                          <span
                            key={s.id}
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium"
                            style={{ borderColor: s.color || '#94a3b8', color: s.color || '#475569' }}
                          >
                            {s.nombre}
                          </span>
                        )) : null}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void openWhatsappConversation(cliente)}
                          disabled={!resolveWhatsAppNumber(cliente) || openingChatClienteId === cliente.id}
                        >
                          {openingChatClienteId === cliente.id ? 'Abriendo chat...' : 'Abrir chat WhatsApp'}
                        </Button>
                        <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-1 font-medium text-blue-700">
                          Cotizaciones: {cliente.cotizacionesRangeCount || 0}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                          Órdenes: {cliente._count?.ordenes || 0}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                          Facturas: {cliente.invoiceCount || 0}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              ) : (
              <div className="max-w-full overflow-x-auto">
                <table className="min-w-[1400px] w-full text-sm">
                  <thead className="border-b">
                    <tr className="text-left">
                      <th className="sticky left-0 z-10 border-r border-border bg-card pb-3 font-medium">{t('customers.columns.name')}</th>
                      <th className="pb-3 font-medium">{t('customers.columns.document')}</th>
                      <th className="pb-3 font-medium">{t('customers.columns.site')}</th>
                      <th className="pb-3 font-medium">{t('customers.columns.segment')}</th>
                      <th className="pb-3 font-medium">{t('customers.columns.contact')}</th>
                      <th className="pb-3 font-medium">{t('customers.columns.city')}</th>
                      <th className="pb-3 font-medium text-center">{t('customers.columns.quotesRange')}</th>
                      <th className="pb-3 font-medium text-center">{t('customers.columns.orders')}</th>
                      <th className="pb-3 font-medium text-center">{t('customers.columns.invoices')}</th>
                      <th className="pb-3 font-medium text-right">{t('customers.columns.billed')}</th>
                      <th className="pb-3 font-medium text-right">{t('customers.columns.costApprox')}</th>
                      <th className="pb-3 font-medium">{t('customers.columns.lastActivity')}</th>
                      <th className="sticky right-0 z-10 border-l border-border bg-card pb-3 font-medium text-right">{t('customers.columns.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clientes.map((cliente) => (
                      <tr key={cliente.id} className="border-b last:border-0">
                        <td className="sticky left-0 z-10 border-r border-border bg-card py-2.5">
                          <div className="flex items-center gap-3">
                            <ClienteAvatar nombre={cliente.nombre} fotoUrl={cliente.fotoUrl} size={36} />
                            <div className="min-w-0">
                              <p className="font-medium">{cliente.nombre}</p>
                              <p className="text-sm text-muted-foreground">{cliente.email || t('customers.noEmail')}</p>
                              {(cliente.nombreEmpresa || cliente.pais) ? (
                                <p className="text-xs text-slate-500">{[cliente.nombreEmpresa, cliente.pais].filter(Boolean).join(' · ')}</p>
                              ) : null}
                              {cliente.segmentos?.length ? (
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {cliente.segmentos.map((s) => (
                                    <span key={s.id} className="rounded-full border px-2 py-0.5 text-[11px] font-medium" style={{ borderColor: s.color || '#94a3b8', color: s.color || '#475569' }}>{s.nombre}</span>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5">
                          <div>
                            <p className="text-sm">{cliente.tipoDocumento}</p>
                            <p className="font-mono text-sm">{cliente.documento}</p>
                          </div>
                        </td>
                        <td className="py-2.5 text-sm">{cliente.sede?.nombre || naText}</td>
                        <td className="py-2.5">
                          <span
                            className={
                              "text-xs px-2 py-1 rounded border " +
                              (cliente.segmento === "FRECUENTE"
                                ? "bg-green-50 text-green-700 border-green-200"
                                : cliente.segmento === "OCASIONAL"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-slate-50 text-slate-700 border-slate-200")
                            }
                          >
                            {cliente.segmento ? segmentoLabel(cliente.segmento) : naText}
                          </span>
                        </td>
                        <td className="py-2.5 text-sm">{cliente.celular || cliente.telefono || t('customers.noPhone')}</td>
                        <td className="py-2.5 text-sm">{cliente.ciudad || t('customers.naDash')}</td>
                        <td className="py-2.5 text-center">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 text-blue-700 text-sm font-medium">
                            {cliente.cotizacionesRangeCount || 0}
                          </span>
                        </td>
                        <td className="py-2.5 text-center">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-sm font-medium">
                            {cliente._count?.ordenes || 0}
                          </span>
                        </td>
                        <td className="py-2.5 text-center">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-slate-100 text-slate-700 text-sm font-medium">
                            {cliente.invoiceCount || 0}
                          </span>
                        </td>
                        <td className="py-2.5 text-sm text-right">{fmtMoney(cliente.invoiceTotal, locale)}</td>
                        <td className="py-2.5 text-sm text-right">{fmtMoney(cliente.invoiceCost, locale)}</td>
                        <td className="py-2.5 text-sm">{fmtDate(cliente.ultimaActividadAt, locale, naText)}</td>
                        <td className="sticky right-0 z-10 border-l border-border bg-card py-2.5">
                          {canManageClientes ? <RowActionsMenu label={cliente.nombre}>
                            <DropdownMenuItem
                              disabled={!resolveWhatsAppNumber(cliente) || openingChatClienteId === cliente.id}
                              onSelect={(e) => {
                                e.preventDefault();
                                void openWhatsappConversation(cliente);
                              }}
                            >
                              {openingChatClienteId === cliente.id ? 'Abriendo chat...' : 'Abrir chat WhatsApp'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={(e) => {
                              e.preventDefault();
                              handleEdit(cliente);
                            }}>
                              {t('common.edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600 focus:text-red-700" onSelect={(e) => {
                              e.preventDefault();
                              handleDelete(cliente.id);
                            }}>
                              {t('common.delete')}
                            </DropdownMenuItem>
                          </RowActionsMenu> : <div className="text-right text-sm text-muted-foreground">{naText}</div>}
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

        {/* Filtros (compacto, al lado) */}
        {filtersOpen ? (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>{t('customers.filters.title')}</CardTitle>
                <CardDescription>{t('customers.filters.subtitle')}</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setFiltersOpen(false)}>
                <ChevronUp className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {canFilterBySede ? (
              <div className="space-y-1">
                <Label>{t('customers.filters.site')}</Label>
                <select
                  value={sedeFiltro}
                  onChange={(e) => setSedeFiltro(e.target.value)}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">{t('customers.filters.allSites')}</option>
                  {sedes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="space-y-1">
              <Label>{t('customers.filters.segment')}</Label>
              <select
                value={segmentoFiltro}
                onChange={(e) =>
                  setSegmentoFiltro(e.target.value as "" | "POTENCIAL" | "OCASIONAL" | "FRECUENTE")
                }
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">{t('customers.filters.segment.all')}</option>
                <option value="POTENCIAL">{segmentoLabelPlural('POTENCIAL')}</option>
                <option value="OCASIONAL">{segmentoLabelPlural('OCASIONAL')}</option>
                <option value="FRECUENTE">{segmentoLabelPlural('FRECUENTE')}</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label>{t('customers.filters.documentType')}</Label>
              <select
                value={tipoDocumentoFiltro}
                onChange={(e) => setTipoDocumentoFiltro(e.target.value)}
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              >
                <option value="">{t('customers.filters.all')}</option>
                <option value="NIT">NIT</option>
                <option value="CC">CC</option>
                <option value="CE">CE</option>
                <option value="PASAPORTE">{t('customers.form.documentType.PASAPORTE')}</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label>{t('customers.filters.city')}</Label>
              <Input
                value={ciudadFiltro}
                onChange={(e) => setCiudadFiltro(e.target.value)}
                placeholder={t('customers.form.cityPlaceholder')}
              />
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1">
                <Label>{t('customers.filters.createdAt')}</Label>
                <select
                  value={createdAtMode}
                  onChange={(e) => {
                    setCreatedAtMode(e.target.value as ("" | "day" | "month" | "year"))
                    setCreatedAtValue("")
                  }}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">{t('customers.filters.none')}</option>
                  <option value="day">{t('customers.filters.day')}</option>
                  <option value="month">{t('customers.filters.month')}</option>
                  <option value="year">{t('customers.filters.year')}</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>{t('customers.filters.value')}</Label>
                <Input
                  disabled={!createdAtMode}
                  type={createdAtMode === 'day' ? 'date' : createdAtMode === 'month' ? 'month' : 'number'}
                  placeholder={createdAtMode === 'year' ? t('customers.filters.yearPlaceholder') : undefined}
                  value={createdAtValue}
                  onChange={(e) => setCreatedAtValue(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1">
                <Label>{t('customers.filters.activityFrom')}</Label>
                <Input type="date" value={actividadDesde} onChange={(e) => setActividadDesde(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>{t('customers.filters.activityTo')}</Label>
                <Input type="date" value={actividadHasta} onChange={(e) => setActividadHasta(e.target.value)} />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label>{t('customers.filters.billingMin')}</Label>
                  <Input
                    inputMode="numeric"
                    value={facturadoMin}
                    onChange={(e) => setFacturadoMin(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t('customers.filters.billingMax')}</Label>
                  <Input
                    inputMode="numeric"
                    value={facturadoMax}
                    onChange={(e) => setFacturadoMax(e.target.value)}
                    placeholder=""
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setActividadDesde("")
                    setActividadHasta("")
                  }}
                >
                  {t('customers.filters.clearRange')}
                </Button>
                <Button type="button" variant="outline" onClick={clearFilters}>
                  {t('customers.filters.clearAll')}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
        ) : null}
      </div>
        </TabsContent>

        <TabsContent value="segmentos" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <CardTitle>{t('customers.segments.title')}</CardTitle>
                  <CardDescription>{t('customers.segments.subtitle')}</CardDescription>
                </div>
                {canManageClientes ? (
                  <Button onClick={openNewSegmentoModal}>
                    <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    {t('customers.segments.new')}
                  </Button>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              {isSegmentosLoading ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">{t('common.loading')}</p>
                </div>
              ) : segmentos.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">{t('customers.segments.empty')}</p>
                  {canManageClientes ? (
                    <Button onClick={openNewSegmentoModal} className="mt-4">
                      {t('customers.segments.createFirst')}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {segmentos.map((segmento) => (
                    <div key={segmento.id} className="rounded-2xl border bg-white p-4 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full"
                            style={{ backgroundColor: segmento.color || '#64748b' }}
                          />
                          <p className="truncate font-semibold text-foreground">{segmento.nombre}</p>
                        </div>
                        {canManageClientes ? (
                          <div className="flex shrink-0 items-center gap-1">
                            <Button variant="ghost" size="sm" onClick={() => handleEditSegmento(segmento)}>
                              {t('common.edit')}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => handleDeleteSegmento(segmento.id)}
                            >
                              {t('common.delete')}
                            </Button>
                          </div>
                        ) : null}
                      </div>
                      {segmento.descripcion ? (
                        <p className="mt-2 text-sm text-muted-foreground">{segmento.descripcion}</p>
                      ) : null}
                      <p className="mt-2 text-xs font-medium text-slate-500">
                        {t('customers.segments.clientsCount', { count: String(segmento.clientesCount || 0) })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal de crear/editar */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCliente ? t('customers.dialog.editTitle') : t('customers.dialog.newTitle')}
            </DialogTitle>
            <DialogDescription>
              {editingCliente ? t('customers.dialog.editDescription') : t('customers.dialog.newDescription')}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Nombre */}
              <div className="col-span-2">
                <Label htmlFor="nombre">{t('customers.form.name')} *</Label>
                <Input
                  id="nombre"
                  value={formData.nombre}
                  onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  required
                  placeholder={t('customers.form.namePlaceholder')}
                />
              </div>

              {/* Segmento */}
              <div className="col-span-2">
                <Label htmlFor="segmento">{t('customers.form.segment')}</Label>
                <select
                  id="segmento"
                  value={formData.segmento}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      segmento: e.target.value as ("" | ClienteSegmento),
                    })
                  }
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                >
                  <option value="">{t('customers.form.segmentAuto')}</option>
                  <option value="POTENCIAL">{segmentoLabel('POTENCIAL')}</option>
                  <option value="OCASIONAL">{segmentoLabel('OCASIONAL')}</option>
                  <option value="FRECUENTE">{segmentoLabel('FRECUENTE')}</option>
                </select>
                <p className="text-xs text-muted-foreground mt-1">
                  {t('customers.form.segmentHelp')}
                </p>
              </div>

              {/* Tipo Documento */}
              <div>
                <Label htmlFor="tipoDocumento">{t('customers.form.documentType')} *</Label>
                <select
                  id="tipoDocumento"
                  value={formData.tipoDocumento}
                  onChange={(e) => setFormData({ ...formData, tipoDocumento: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  required
                >
                  <option value="NIT">NIT</option>
                  <option value="CC">{t('customers.form.documentType.CC')}</option>
                  <option value="CE">{t('customers.form.documentType.CE')}</option>
                  <option value="PASAPORTE">{t('customers.form.documentType.PASAPORTE')}</option>
                </select>
              </div>

              {/* Documento */}
              <div>
                <Label htmlFor="documento">{t('customers.form.documentNumber')} *</Label>
                <Input
                  id="documento"
                  value={formData.documento}
                  onChange={(e) => setFormData({ ...formData, documento: e.target.value })}
                  required
                  placeholder="123456789"
                />
              </div>

              {/* Email */}
              <div>
                <Label htmlFor="email">{t('customers.form.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={t('customers.form.emailPlaceholder')}
                />
              </div>

              {/* Teléfono */}
              <div>
                <Label htmlFor="telefono">{t('customers.form.phone')}</Label>
                <Input
                  id="telefono"
                  value={formData.telefono}
                  onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                  placeholder={t('customers.form.phonePlaceholder')}
                />
              </div>

              {/* Celular / WhatsApp */}
              <div className="col-span-2">
                <Label htmlFor="celular">WhatsApp / {t('customers.form.mobile')}</Label>
                <Input
                  id="celular"
                  value={formData.celular}
                  onChange={(e) => setFormData({ ...formData, celular: e.target.value })}
                  placeholder={t('customers.form.mobilePlaceholder')}
                />
                <p className="mt-1 text-xs text-muted-foreground">Este número se usará como destino principal al abrir el chat de WhatsApp desde el CRM.</p>
              </div>

              {/* Dirección */}
              <div className="col-span-2">
                <Label htmlFor="direccion">{t('customers.form.address')}</Label>
                <Input
                  id="direccion"
                  value={formData.direccion}
                  onChange={(e) => setFormData({ ...formData, direccion: e.target.value })}
                  placeholder={t('customers.form.addressPlaceholder')}
                />
              </div>

              {/* Ciudad */}
              <div>
                <Label htmlFor="ciudad">{t('customers.form.city')}</Label>
                <Input
                  id="ciudad"
                  value={formData.ciudad}
                  onChange={(e) => setFormData({ ...formData, ciudad: e.target.value })}
                  placeholder={t('customers.form.cityPlaceholder')}
                />
              </div>

              {/* Departamento */}
              <div>
                <Label htmlFor="departamento">{t('customers.form.state')}</Label>
                <Input
                  id="departamento"
                  value={formData.departamento}
                  onChange={(e) => setFormData({ ...formData, departamento: e.target.value })}
                  placeholder={t('customers.form.statePlaceholder')}
                />
              </div>

              {/* Foto / avatar */}
              <div className="col-span-2">
                <Label htmlFor="fotoUrl">{t('customers.form.photo')}</Label>
                <Input
                  id="fotoUrl"
                  value={formData.fotoUrl}
                  onChange={(e) => setFormData({ ...formData, fotoUrl: e.target.value })}
                  placeholder={t('customers.form.photoPlaceholder')}
                />
                <p className="mt-1 text-xs text-muted-foreground">{t('customers.form.photoHelp')}</p>
              </div>

              {/* País */}
              <div>
                <Label htmlFor="pais">{t('customers.form.country')}</Label>
                <Input
                  id="pais"
                  value={formData.pais}
                  onChange={(e) => setFormData({ ...formData, pais: e.target.value })}
                  placeholder={t('customers.form.countryPlaceholder')}
                />
              </div>

              {/* Empresa */}
              <div>
                <Label htmlFor="nombreEmpresa">{t('customers.form.company')} *</Label>
                <Input
                  id="nombreEmpresa"
                  value={formData.nombreEmpresa}
                  onChange={(e) => setFormData({ ...formData, nombreEmpresa: e.target.value })}
                  required
                  placeholder={t('customers.form.companyPlaceholder')}
                />
              </div>

              {/* Etapa de funnel */}
              <div className="col-span-2">
                <Label htmlFor="etapaFunnel">{t('customers.form.funnelStage')}</Label>
                <select
                  id="etapaFunnel"
                  value={formData.etapaFunnel}
                  onChange={(e) => setFormData({ ...formData, etapaFunnel: e.target.value })}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                >
                  <option value="">{t('customers.form.funnelStageEmpty')}</option>
                  {FUNNEL_STAGES.map((stage) => (
                    <option key={stage} value={stage}>{t(`customers.funnel.${stage}`)}</option>
                  ))}
                </select>
              </div>

              {/* Instagram */}
              <div>
                <Label htmlFor="instagram">Instagram</Label>
                <Input
                  id="instagram"
                  value={formData.instagram}
                  onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                  placeholder="@usuario"
                />
              </div>

              {/* Facebook */}
              <div>
                <Label htmlFor="facebook">Facebook</Label>
                <Input
                  id="facebook"
                  value={formData.facebook}
                  onChange={(e) => setFormData({ ...formData, facebook: e.target.value })}
                  placeholder="facebook.com/usuario"
                />
              </div>

              {/* Messenger */}
              <div>
                <Label htmlFor="messenger">Messenger</Label>
                <Input
                  id="messenger"
                  value={formData.messenger}
                  onChange={(e) => setFormData({ ...formData, messenger: e.target.value })}
                  placeholder="m.me/usuario"
                />
              </div>

              {/* Origen */}
              <div>
                <Label htmlFor="origen">{t('customers.form.origin')}</Label>
                <Input
                  id="origen"
                  value={formData.origen}
                  onChange={(e) => setFormData({ ...formData, origen: e.target.value })}
                  placeholder={t('customers.form.originPlaceholder')}
                />
              </div>

              {/* Segmentos (grupos) */}
              <div className="col-span-2">
                <Label>{t('customers.form.segments')}</Label>
                {segmentos.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-2">
                    {segmentos.map((segmento) => {
                      const checked = formData.segmentos.includes(segmento.id)
                      return (
                        <label
                          key={segmento.id}
                          className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm"
                          style={{
                            borderColor: checked ? (segmento.color || '#64748b') : '#e2e8f0',
                            backgroundColor: checked ? '#f1f5f9' : 'transparent',
                          }}
                        >
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5 rounded"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? formData.segmentos.filter((id) => id !== segmento.id)
                                : [...formData.segmentos, segmento.id]
                              setFormData({ ...formData, segmentos: next })
                            }}
                          />
                          <span style={{ color: segmento.color || '#475569' }}>{segmento.nombre}</span>
                        </label>
                      )
                    })}
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">{t('customers.segments.formEmpty')}</p>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsModalOpen(false)
                  resetForm()
                }}
                disabled={isSubmitting}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting 
                  ? t('common.saving')
                  : editingCliente 
                    ? t('customers.actions.update')
                    : t('customers.actions.create')
                }
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal de crear/editar segmento */}
      <Dialog open={isSegmentoModalOpen} onOpenChange={setIsSegmentoModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingSegmento ? t('customers.segments.editTitle') : t('customers.segments.newTitle')}
            </DialogTitle>
            <DialogDescription>{t('customers.segments.modalDescription')}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitSegmento} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="segmentoNombre">{t('customers.segments.name')} *</Label>
              <Input
                id="segmentoNombre"
                value={segmentoForm.nombre}
                onChange={(e) => setSegmentoForm({ ...segmentoForm, nombre: e.target.value })}
                required
                placeholder={t('customers.segments.namePlaceholder')}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="segmentoDescripcion">{t('customers.segments.description')}</Label>
              <Input
                id="segmentoDescripcion"
                value={segmentoForm.descripcion}
                onChange={(e) => setSegmentoForm({ ...segmentoForm, descripcion: e.target.value })}
                placeholder={t('customers.segments.descriptionPlaceholder')}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="segmentoColor">{t('customers.segments.color')}</Label>
              <div className="flex items-center gap-2">
                <input
                  id="segmentoColor"
                  type="color"
                  value={segmentoForm.color}
                  onChange={(e) => setSegmentoForm({ ...segmentoForm, color: e.target.value })}
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent p-1"
                />
                <Input
                  value={segmentoForm.color}
                  onChange={(e) => setSegmentoForm({ ...segmentoForm, color: e.target.value })}
                  className="font-mono"
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsSegmentoModalOpen(false)}
                disabled={isSegmentoSubmitting}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isSegmentoSubmitting}>
                {isSegmentoSubmitting
                  ? t('common.saving')
                  : editingSegmento
                    ? t('customers.actions.update')
                    : t('customers.actions.create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
