'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Funnel, LayoutGrid, List, MoreHorizontal, Pin, PinOff, Plus, RefreshCw, Search, SlidersHorizontal, Trash2, Download, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  EMPTY_LEADS_FILTERS,
  type CrmLeadsFilterState,
} from '@/components/crm/crm-leads-filters'
import { CrmLeadsTable, type CrmLeadsSortKey } from '@/components/crm/crm-leads-table'
import { CrmLeadsCards } from '@/components/crm/crm-leads-cards'
import { CrmNegotiationsTabs } from '@/components/crm/crm-negotiations-tabs'
import { CrmNegotiationsPageHeader } from '@/components/crm/crm-negotiations-page-header'
import { CrmLeadDetailPanel } from '@/components/crm/crm-lead-detail-panel'
import { ImportDialog } from '@/components/import/import-dialog'
import { CrmFunnelChart, type FunnelStageDatum } from '@/components/crm/crm-funnel-chart'
import type {
  CrmLeadFacets,
  CrmLeadOwner,
  CrmLeadPagination,
  CrmLeadRow,
} from '@/components/crm/crm-leads-types'

type LeadsResponse = {
  data?: CrmLeadRow[]
  pagination?: CrmLeadPagination
  facets?: CrmLeadFacets
  error?: string
}

const EMPTY_NEW_LEAD = {
  nombre: '',
  empresaNombre: '',
  email: '',
  telefono: '',
  serviceInterest: '',
  source: 'OTRO',
}

const SOURCE_FILTER_OPTIONS = [
  { value: '', label: 'Todas las fuentes' },
  { value: 'WEB', label: 'Web' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'GOOGLE_ADS', label: 'Google Ads' },
  { value: 'META_ADS', label: 'Meta Ads' },
  { value: 'LANDING_PAGE', label: 'Landing' },
  { value: 'IMPORT', label: 'Importación' },
  { value: 'REFERIDO', label: 'Referido' },
  { value: 'LLAMADA', label: 'Llamada' },
  { value: 'ORGANICO', label: 'Orgánico' },
  { value: 'API', label: 'API' },
  { value: 'EVENTO', label: 'Evento' },
  { value: 'OTRO', label: 'Otro' },
]

const SCORE_FILTER_OPTIONS = [
  { value: '', label: 'Cualquier puntuación' },
  { value: 'HOT', label: 'Caliente' },
  { value: 'WARM', label: 'Tibio' },
  { value: 'COLD', label: 'Frío' },
]

const SELECT_FILTER_CLASS =
  'h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 shadow-sm focus:border-slate-400 focus:outline-none'

const STAGE_COLOR_PALETTE = ['#0ea5e9', '#0f766e', '#7c3aed', '#2563eb', '#d97706', '#f59e0b', '#16a34a', '#dc2626']

const WIDTH_PCT_OPTIONS = [25, 33, 50, 66, 75, 90, 100] as const

function snapWidthPct(value: number): number {
  return WIDTH_PCT_OPTIONS.reduce((best, option) => (
    Math.abs(option - value) < Math.abs(best - value) ? option : best
  ), 100)
}

const MIN_SPLIT_WIDTH_PCT = 20
const MAX_SPLIT_WIDTH_PCT = 70

function clampSplitWidthPct(value: number): number {
  return Math.min(MAX_SPLIT_WIDTH_PCT, Math.max(MIN_SPLIT_WIDTH_PCT, Math.round(value)))
}

type PipelineStageRow = {
  key: string
  label: string
  color: string | null
  kind: string | null
  enabled: boolean
  count: number
}

function slugifyStageKey(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return base || `stage_${Date.now().toString(36)}`
}

export function CrmLeadsInboxClient() {
  const { toast } = useToast()
  const [stage, setStage] = useState<string | null>(null)
  const [pinnedFilters, setPinnedFilters] = useState<string[]>([])
  const [cardPrefs, setCardPrefs] = useState<{ widthPct: number; height: number }>({ widthPct: 33, height: 210 })
  const [funnelHeight, setFunnelHeight] = useState(420)
  const [funnelWidthPct, setFunnelWidthPct] = useState(30)
  const [funnelResizing, setFunnelResizing] = useState<{ startY: number; startHeight: number } | null>(null)
  const [dividerResizing, setDividerResizing] = useState<{ startX: number; startWidthPct: number; startRowWidth: number } | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [resizing, setResizing] = useState<{ startX: number; startY: number; startWidthPct: number; startHeight: number; startBoxWidth: number } | null>(null)
  const cardPrefsRef = useRef(cardPrefs)
  const funnelHeightRef = useRef(420)
  const funnelWidthPctRef = useRef(30)
  const splitRowRef = useRef<HTMLDivElement | null>(null)
  const cardsBoxRef = useRef<HTMLDivElement | null>(null)
  const persistPrefsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [filters, setFilters] = useState<CrmLeadsFilterState>(EMPTY_LEADS_FILTERS)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [sortKey, setSortKey] = useState<CrmLeadsSortKey>('lastActivityAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [leads, setLeads] = useState<CrmLeadRow[]>([])
  const [pagination, setPagination] = useState<CrmLeadPagination>({
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 1,
  })
  const [facets, setFacets] = useState<CrmLeadFacets>({ byStatus: {}, all: 0, unassigned: 0, scope: 'SEDE' })
  const [owners, setOwners] = useState<CrmLeadOwner[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showNewLead, setShowNewLead] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newLead, setNewLead] = useState(EMPTY_NEW_LEAD)
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<
    { kind: 'single'; lead: CrmLeadRow } | { kind: 'bulk'; count: number } | null
  >(null)
  const [deleting, setDeleting] = useState(false)
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editLead, setEditLead] = useState({
    nombre: '',
    empresaNombre: '',
    email: '',
    telefono: '',
    celular: '',
    serviceInterest: '',
    source: 'OTRO',
  })
  const [showFunnel, setShowFunnel] = useState(true)
  const [funnel, setFunnel] = useState<{ stages: FunnelStageDatum[]; total: number }>({ stages: [], total: 0 })
  const [pipelineConfigOpen, setPipelineConfigOpen] = useState(false)
  const [pipelineConfig, setPipelineConfig] = useState<{ id: string; name: string; stages: PipelineStageRow[] } | null>(null)
  const [pipelineConfigLoading, setPipelineConfigLoading] = useState(false)
  const [pipelineConfigSaving, setPipelineConfigSaving] = useState(false)
  const [newStageLabel, setNewStageLabel] = useState('')
  const [newStagePosition, setNewStagePosition] = useState('end')

  useEffect(() => {
    let cancelled = false
    fetch('/api/crm/leads/funnel', { cache: 'no-store' })
      .then((response) => response.json())
      .then((payload: { success?: boolean; data?: { stages?: FunnelStageDatum[]; total?: number } }) => {
        if (cancelled || !payload?.success) return
        setFunnel({ stages: payload.data?.stages ?? [], total: payload.data?.total ?? 0 })
      })
      .catch(() => null)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    // Marca los leads actuales como vistos para limpiar la insignia de "nuevos".
    fetch('/api/crm/leads/seen', { method: 'POST', cache: 'no-store' }).catch(() => null)
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)')
    const handler = () => setIsMobile(mq.matches)
    handler()
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  const query = useMemo(() => {
    const params = new URLSearchParams()
    if (stage) params.set('stage', stage)
    params.set('page', String(page))
    params.set('pageSize', String(pageSize))
    params.set('sort', sortKey)
    params.set('dir', sortDir)
    if (filters.q) params.set('q', filters.q)
    if (filters.source) params.set('source', filters.source)
    if (filters.scoreBand) params.set('scoreBand', filters.scoreBand)
    if (filters.ownerUserId) params.set('ownerUserId', filters.ownerUserId)
    if (filters.serviceInterest) params.set('serviceInterest', filters.serviceInterest)
    if (filters.unassigned) params.set('unassigned', '1')
    if (filters.createdFrom) params.set('createdFrom', filters.createdFrom)
    if (filters.createdTo) params.set('createdTo', filters.createdTo)
    return params.toString()
  }, [stage, page, pageSize, sortKey, sortDir, filters])

  const loadLeads = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`/api/crm/leads?${query}`, { cache: 'no-store' })
      const payload = (await response.json().catch(() => null)) as LeadsResponse | null
      if (!response.ok || !payload?.data) throw new Error(payload?.error || 'No se pudieron cargar los leads')
      setLeads(payload.data)
      if (payload.pagination) setPagination(payload.pagination)
      if (payload.facets) setFacets(payload.facets)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Error al cargar los leads')
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadLeads()
    }, 250)
    return () => clearTimeout(timeout)
  }, [loadLeads])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const response = await fetch('/api/crm/assignees', { cache: 'no-store' })
        const payload = (await response.json().catch(() => null)) as { data?: CrmLeadOwner[] } | null
        if (!cancelled) setOwners(Array.isArray(payload?.data) ? payload.data : [])
      } catch {
        if (!cancelled) setOwners([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/ui-preferences', { cache: 'no-store' })
        const json = (await res.json().catch(() => null)) as
          | { success?: boolean; data?: { report?: { crmLeads?: { cards?: { columns?: number; widthPct?: number; height?: number }; funnelHeight?: number; funnelWidthPct?: number; pinnedFilters?: string[] } } } }
          | null
        if (cancelled || !json?.success) return
        const prefs = json.data?.report?.crmLeads
        const storedWidthPct = typeof prefs?.cards?.widthPct === 'number'
          ? snapWidthPct(prefs.cards.widthPct)
          : typeof prefs?.cards?.columns === 'number'
            ? snapWidthPct(100 / Math.min(5, Math.max(1, Math.round(prefs.cards.columns))))
            : 33
        const nextCards = {
          widthPct: storedWidthPct,
          height: typeof prefs?.cards?.height === 'number' ? Math.min(520, Math.max(150, Math.round(prefs.cards.height))) : 210,
        }
        setCardPrefs(nextCards)
        cardPrefsRef.current = nextCards
        const nextFunnelHeight = typeof prefs?.funnelHeight === 'number' ? Math.min(900, Math.max(220, Math.round(prefs.funnelHeight))) : 420
        setFunnelHeight(nextFunnelHeight)
        funnelHeightRef.current = nextFunnelHeight
        const nextFunnelWidthPct = typeof prefs?.funnelWidthPct === 'number' ? clampSplitWidthPct(prefs.funnelWidthPct) : 30
        setFunnelWidthPct(nextFunnelWidthPct)
        funnelWidthPctRef.current = nextFunnelWidthPct
        setPinnedFilters(Array.isArray(prefs?.pinnedFilters) ? prefs.pinnedFilters.filter((key): key is string => typeof key === 'string') : [])
      } catch {
        // ignore
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    cardPrefsRef.current = cardPrefs
  }, [cardPrefs])

  useEffect(() => {
    if (!resizing) return
    const active = resizing

    function handlePointerMove(event: PointerEvent) {
      const deltaX = event.clientX - active.startX
      const deltaY = event.clientY - active.startY
      const widthDelta = active.startBoxWidth ? (deltaX / active.startBoxWidth) * 100 : 0
      const nextWidthPct = snapWidthPct(active.startWidthPct + widthDelta)
      const nextHeight = Math.min(520, Math.max(150, Math.round(active.startHeight + deltaY)))
      const next = { widthPct: nextWidthPct, height: nextHeight }
      cardPrefsRef.current = next
      setCardPrefs(next)
    }

    function finishPointer() {
      setResizing(null)
      schedulePrefsPersist()
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', finishPointer)
    window.addEventListener('pointercancel', finishPointer)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', finishPointer)
      window.removeEventListener('pointercancel', finishPointer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resizing])

  useEffect(() => {
    if (!funnelResizing) return
    const active = funnelResizing

    function handlePointerMove(event: PointerEvent) {
      const deltaY = event.clientY - active.startY
      const nextHeight = Math.min(900, Math.max(220, Math.round(active.startHeight + deltaY)))
      funnelHeightRef.current = nextHeight
      setFunnelHeight(nextHeight)
    }

    function finishPointer() {
      setFunnelResizing(null)
      schedulePrefsPersist()
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', finishPointer)
    window.addEventListener('pointercancel', finishPointer)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', finishPointer)
      window.removeEventListener('pointercancel', finishPointer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funnelResizing])

  useEffect(() => {
    if (!dividerResizing) return
    const active = dividerResizing

    function handlePointerMove(event: PointerEvent) {
      const deltaX = event.clientX - active.startX
      const widthDelta = active.startRowWidth ? (deltaX / active.startRowWidth) * 100 : 0
      const nextWidthPct = clampSplitWidthPct(active.startWidthPct + widthDelta)
      funnelWidthPctRef.current = nextWidthPct
      setFunnelWidthPct(nextWidthPct)
    }

    function finishPointer() {
      setDividerResizing(null)
      schedulePrefsPersist()
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', finishPointer)
    window.addEventListener('pointercancel', finishPointer)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', finishPointer)
      window.removeEventListener('pointercancel', finishPointer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dividerResizing])

  function patchFilters(patch: Partial<CrmLeadsFilterState>) {
    setPage(1)
    setFilters((current) => ({ ...current, ...patch }))
  }

  function changeSort(key: CrmLeadsSortKey) {
    if (sortKey === key) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  async function persistCrmLeadsPrefs(nextPinned?: string[]) {
    try {
      await fetch('/api/ui-preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report: {
            crmLeads: {
              cards: cardPrefsRef.current,
              funnelHeight: funnelHeightRef.current,
              funnelWidthPct: funnelWidthPctRef.current,
              pinnedFilters: nextPinned ?? pinnedFilters,
            },
          },
        }),
      })
    } catch {
      // ignore
    }
  }

  function schedulePrefsPersist(delay = 320) {
    if (persistPrefsTimeoutRef.current) clearTimeout(persistPrefsTimeoutRef.current)
    persistPrefsTimeoutRef.current = setTimeout(() => {
      persistPrefsTimeoutRef.current = null
      void persistCrmLeadsPrefs()
    }, delay)
  }

  function selectStage(nextStage: string | null) {
    setStage(nextStage)
    setPage(1)
    setMenuOpen(false)
  }

  function togglePinFilter(filterKey: string) {
    setPinnedFilters((current) => {
      const next = current.includes(filterKey) ? current.filter((key) => key !== filterKey) : [...current, filterKey]
      void persistCrmLeadsPrefs(next)
      return next
    })
  }

  function handleCardResizeStart(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    setResizing({
      startX: event.clientX,
      startY: event.clientY,
      startWidthPct: cardPrefsRef.current.widthPct,
      startHeight: cardPrefsRef.current.height,
      startBoxWidth: cardsBoxRef.current?.clientWidth ?? 0,
    })
  }

  function handleFunnelResizeStart(event: ReactPointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    setFunnelResizing({
      startY: event.clientY,
      startHeight: funnelHeightRef.current,
    })
  }

  function handleDividerResizeStart(event: ReactPointerEvent<HTMLDivElement>) {
    event.preventDefault()
    event.stopPropagation()
    setDividerResizing({
      startX: event.clientX,
      startWidthPct: funnelWidthPctRef.current,
      startRowWidth: splitRowRef.current?.clientWidth ?? 0,
    })
  }

  async function loadFunnel() {
    try {
      const res = await fetch('/api/crm/leads/funnel', { cache: 'no-store' })
      const payload = (await res.json().catch(() => null)) as { success?: boolean; data?: { stages?: FunnelStageDatum[]; total?: number } }
      if (payload?.success) setFunnel({ stages: payload.data?.stages ?? [], total: payload.data?.total ?? 0 })
    } catch {
      // ignore
    }
  }

  async function openPipelineConfig() {
    setPipelineConfigLoading(true)
    setPipelineConfigOpen(true)
    try {
      const res = await fetch('/api/crm/pipelines', { cache: 'no-store' })
      const json = (await res.json().catch(() => null)) as {
        success?: boolean
        data?: Array<{
          id: string
          name: string
          isDefault?: boolean
          stages?: Array<{ key: string; label: string; color: string | null; kind: string | null; enabled?: boolean }>
          stageCounts?: Record<string, number>
        }>
      } | null
      const list = json?.success && Array.isArray(json.data) ? json.data : []
      const pipeline = list.find((item) => item.isDefault) ?? list[0] ?? null
      if (!pipeline) {
        setPipelineConfig(null)
        return
      }
      const stages = (pipeline.stages ?? []).map((stage) => ({
        key: stage.key,
        label: stage.label,
        color: stage.color ?? null,
        kind: stage.kind ?? null,
        enabled: stage.enabled !== false,
        count: pipeline.stageCounts?.[stage.key] ?? 0,
      }))
      setPipelineConfig({ id: pipeline.id, name: pipeline.name, stages })
    } finally {
      setPipelineConfigLoading(false)
    }
  }

  function toggleStageEnabled(key: string) {
    setPipelineConfig((current) => {
      if (!current) return current
      return {
        ...current,
        stages: current.stages.map((stage) => (stage.key === key ? { ...stage, enabled: !stage.enabled } : stage)),
      }
    })
  }

  function addStage() {
    const label = newStageLabel.trim()
    if (!label || !pipelineConfig) return
    const key = slugifyStageKey(label)
    const color = STAGE_COLOR_PALETTE[pipelineConfig.stages.length % STAGE_COLOR_PALETTE.length]
    const nextStage: PipelineStageRow = { key, label, color, kind: 'OPEN', enabled: true, count: 0 }

    let nextStages: PipelineStageRow[]
    if (newStagePosition === 'start') {
      nextStages = [nextStage, ...pipelineConfig.stages]
    } else if (newStagePosition === 'end') {
      nextStages = [...pipelineConfig.stages, nextStage]
    } else {
      const index = pipelineConfig.stages.findIndex((stage) => stage.key === newStagePosition)
      nextStages = [...pipelineConfig.stages]
      nextStages.splice(index === -1 ? nextStages.length : index + 1, 0, nextStage)
    }

    setPipelineConfig({ ...pipelineConfig, stages: nextStages })
    setNewStageLabel('')
    setNewStagePosition('end')
  }

  async function savePipelineConfig() {
    if (!pipelineConfig) return
    setPipelineConfigSaving(true)
    try {
      const res = await fetch(`/api/crm/pipelines/${pipelineConfig.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stages: pipelineConfig.stages.map((stage, index) => ({
            key: stage.key,
            label: stage.label,
            color: stage.color,
            kind: stage.kind,
            sortOrder: (index + 1) * 10,
            enabled: stage.enabled,
          })),
        }),
      })
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null
      if (!res.ok) {
        toast({ title: 'No se pudo guardar el pipeline', description: json?.error ?? 'Revisa las etapas e inténtalo de nuevo.', variant: 'destructive' })
        return
      }
      toast({ title: 'Pipeline actualizado' })
      setPipelineConfigOpen(false)
      await Promise.all([loadFunnel(), loadLeads()])
    } finally {
      setPipelineConfigSaving(false)
    }
  }

  async function createDefaultPipeline() {
    setPipelineConfigSaving(true)
    try {
      const res = await fetch('/api/crm/pipelines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Pipeline por defecto', isDefault: true, stages: [] }),
      })
      const json = (await res.json().catch(() => null)) as { success?: boolean; error?: string } | null
      if (!res.ok) {
        toast({ title: 'No se pudo crear el pipeline', description: json?.error ?? 'Inténtalo de nuevo.', variant: 'destructive' })
        return
      }
      toast({ title: 'Pipeline creado' })
      await openPipelineConfig()
    } finally {
      setPipelineConfigSaving(false)
    }
  }

  async function createLead() {
    if (!newLead.nombre && !newLead.email && !newLead.telefono) {
      toast({
        title: 'Datos incompletos',
        description: 'Ingresa nombre, correo o teléfono.',
        variant: 'destructive',
      })
      return
    }
    setCreating(true)
    try {
      const response = await fetch('/api/crm/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLead),
      })
      const payload = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) throw new Error(payload?.error || 'No se pudo crear el lead')
      toast({ title: 'Lead creado' })
      setShowNewLead(false)
      setNewLead(EMPTY_NEW_LEAD)
      await loadLeads()
    } catch (createError) {
      toast({
        title: 'No se pudo crear el lead',
        description: createError instanceof Error ? createError.message : 'Error desconocido',
        variant: 'destructive',
      })
    } finally {
      setCreating(false)
    }
  }

  const allSelected = leads.length > 0 && leads.every((lead) => selectedIds.has(lead.id))

  function toggleSelect(leadId: string) {
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(leadId)) next.delete(leadId)
      else next.add(leadId)
      return next
    })
  }

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(leads.map((lead) => lead.id)))
    }
  }

  function buildExportHref(format: 'csv' | 'xlsx', scope: 'filters' | 'selected') {
    const params = new URLSearchParams()
    params.set('format', format)
    if (scope === 'selected' && selectedIds.size > 0) {
      params.set('ids', Array.from(selectedIds).join(','))
    } else {
      for (const [key, value] of new URLSearchParams(query)) {
        if (key === 'page' || key === 'pageSize' || key === 'sort' || key === 'dir') continue
        params.set(key, value)
      }
    }
    return `/api/crm/leads/export?${params.toString()}`
  }

  function buildTemplateHref(format: 'csv' | 'xlsx') {
    return `/api/crm/leads/export?format=${format}&template=1`
  }

  function requestSingleDelete(lead: CrmLeadRow) {
    setDeleteTarget({ kind: 'single', lead })
    setDeleteDialogOpen(true)
  }

  function requestBulkDelete() {
    setDeleteTarget({ kind: 'bulk', count: selectedIds.size })
    setDeleteDialogOpen(true)
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      if (deleteTarget.kind === 'single') {
        const response = await fetch(`/api/crm/leads/${deleteTarget.lead.id}`, { method: 'DELETE' })
        const payload = (await response.json().catch(() => null)) as { error?: string } | null
        if (!response.ok) throw new Error(payload?.error || 'No se pudo eliminar el lead')
        toast({ title: 'Lead eliminado' })
        setSelectedIds((current) => {
          const next = new Set(current)
          next.delete(deleteTarget.lead.id)
          return next
        })
        if (selectedId === deleteTarget.lead.id) setSelectedId(null)
      } else {
        const response = await fetch('/api/crm/leads/bulk-delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: Array.from(selectedIds) }),
        })
        const payload = (await response.json().catch(() => null)) as
          | { error?: string; data?: { deleted?: number; skipped?: number } }
          | null
        if (!response.ok) throw new Error(payload?.error || 'No se pudieron eliminar los leads')
        const deleted = payload?.data?.deleted ?? selectedIds.size
        const skipped = payload?.data?.skipped ?? 0
        toast({
          title: `${deleted} lead${deleted === 1 ? '' : 's'} eliminado${deleted === 1 ? '' : 's'}`,
          description: skipped ? `${skipped} sin permiso para eliminar` : undefined,
        })
        setSelectedIds(new Set())
      }
      setDeleteDialogOpen(false)
      setDeleteTarget(null)
      await loadLeads()
    } catch (deleteError) {
      toast({
        title: 'No se pudo eliminar',
        description: deleteError instanceof Error ? deleteError.message : 'Error desconocido',
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const EDITABLE_SOURCES = ['WEB', 'REFERIDO', 'WHATSAPP', 'LLAMADA', 'IMPORT', 'OTRO']

  function openEditLead(lead: CrmLeadRow) {
    setEditingLeadId(lead.id)
    setEditLead({
      nombre: lead.nombre,
      empresaNombre: lead.empresaNombre || '',
      email: lead.contact?.email || lead.email || '',
      telefono: lead.contact?.telefono || lead.telefono || '',
      celular: lead.contact?.celular || lead.celular || '',
      serviceInterest: lead.serviceInterest || '',
      source: EDITABLE_SOURCES.includes(lead.source) ? lead.source : 'OTRO',
    })
  }

  async function saveEditLead() {
    if (!editingLeadId) return
    setSavingEdit(true)
    try {
      const response = await fetch(`/api/crm/leads/${editingLeadId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editLead),
      })
      const payload = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) throw new Error(payload?.error || 'No se pudo actualizar el lead')
      toast({ title: 'Lead actualizado' })
      setEditingLeadId(null)
      await loadLeads()
    } catch (editError) {
      toast({
        title: 'No se pudo actualizar',
        description: editError instanceof Error ? editError.message : 'Error desconocido',
        variant: 'destructive',
      })
    } finally {
      setSavingEdit(false)
    }
  }

  return (
    <div className="space-y-4">
      <CrmNegotiationsPageHeader
        breadcrumbs={[
          { label: 'Inicio', href: '/dashboard' },
          { label: 'CRM', href: '/dashboard/crm' },
          { label: 'Bandeja de leads' },
        ]}
        title="Bandeja de leads"
        actions={
          <Button size="sm" onClick={() => setShowNewLead((current) => !current)}>
            <Plus className="h-3.5 w-3.5" /> Nuevo lead
          </Button>
        }
      />

      <CrmNegotiationsTabs
        right={
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <div className="relative w-full min-w-[160px] sm:w-64 lg:w-72">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={filters.q}
                onChange={(event) => patchFilters({ q: event.target.value })}
                placeholder="Buscar…"
                className="h-9 pl-8 text-xs"
              />
            </div>

            <div className="flex items-center overflow-hidden rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="Ver como lista"
                className={cn(
                  'flex h-9 w-9 items-center justify-center transition',
                  viewMode === 'list' ? 'bg-slate-100 text-slate-900' : 'bg-white text-slate-500 hover:text-slate-700'
                )}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                title="Ver como tarjetas"
                className={cn(
                  'flex h-9 w-9 items-center justify-center border-l border-slate-200 transition',
                  viewMode === 'cards' ? 'bg-slate-100 text-slate-900' : 'bg-white text-slate-500 hover:text-slate-700'
                )}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>

            <Button
              size="icon"
              variant="outline"
              className="h-9 w-9"
              onClick={() => setShowFunnel((current) => !current)}
              title="Mostrar u ocultar embudo"
            >
              <Funnel className="h-4 w-4" />
            </Button>

            <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => void loadLeads()} disabled={loading} title="Actualizar">
              <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            </Button>

            <div className="relative">
              <Button size="icon" variant="outline" className="h-9 w-9" onClick={() => setExportOpen((current) => !current)} title="Exportar">
                <Download className="h-4 w-4" />
              </Button>
              {exportOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setExportOpen(false)} />
                  <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                    <p className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Por filtro actual</p>
                    <button type="button" className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100" onClick={() => { setExportOpen(false); window.location.href = buildExportHref('csv', 'filters') }}>
                      <span>CSV</span><span className="text-slate-400">.csv</span>
                    </button>
                    <button type="button" className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100" onClick={() => { setExportOpen(false); window.location.href = buildExportHref('xlsx', 'filters') }}>
                      <span>Excel</span><span className="text-slate-400">.xlsx</span>
                    </button>
                    <div className="my-1.5 h-px bg-slate-100" />
                    <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Seleccionados ({selectedIds.size})</p>
                    <button type="button" disabled={selectedIds.size === 0} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => { setExportOpen(false); window.location.href = buildExportHref('csv', 'selected') }}>
                      <span>CSV</span><span className="text-slate-400">.csv</span>
                    </button>
                    <button type="button" disabled={selectedIds.size === 0} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40" onClick={() => { setExportOpen(false); window.location.href = buildExportHref('xlsx', 'selected') }}>
                      <span>Excel</span><span className="text-slate-400">.xlsx</span>
                    </button>
                    <div className="my-1.5 h-px bg-slate-100" />
                    <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Plantilla</p>
                    <button type="button" className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100" onClick={() => { setExportOpen(false); window.location.href = buildTemplateHref('csv') }}>
                      <span>Plantilla CSV</span><span className="text-slate-400">.csv</span>
                    </button>
                    <button type="button" className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100" onClick={() => { setExportOpen(false); window.location.href = buildTemplateHref('xlsx') }}>
                      <span>Plantilla Excel</span><span className="text-slate-400">.xlsx</span>
                    </button>
                  </div>
                </>
              ) : null}
            </div>

            <ImportDialog
              module="leads"
              title="Importar leads"
              onSuccess={() => void loadLeads()}
              trigger={
                <Button size="icon" variant="outline" className="h-9 w-9" title="Importar">
                  <Upload className="h-4 w-4" />
                </Button>
              }
            />

            <div className="relative">
              <Button size="sm" variant="outline" onClick={() => setMenuOpen((current) => !current)} className="h-9 gap-1.5">
                <MoreHorizontal className="h-4 w-4" />
                <span className="hidden max-w-[8rem] truncate sm:inline">
                  {stage ? funnel.stages.find((item) => item.key === stage)?.label ?? 'Etapa' : 'Todos'}
                </span>
                {(filters.source || filters.scoreBand || filters.ownerUserId || filters.serviceInterest || filters.unassigned || filters.createdFrom || filters.createdTo) ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                ) : null}
              </Button>
              {menuOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-full z-50 mt-2 max-h-[70vh] w-[320px] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                    <p className="px-1 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Ver</p>
                    <div className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => selectStage(null)}
                        className={cn(
                          'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium transition',
                          !stage ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                        )}
                      >
                        <span>Todos</span>
                        <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">{funnel.total}</span>
                      </button>
                      {funnel.stages.map((funnelStage) => (
                        <button
                          key={funnelStage.key}
                          type="button"
                          onClick={() => selectStage(funnelStage.key)}
                          className={cn(
                            'flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs font-medium transition',
                            stage === funnelStage.key ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                          )}
                        >
                          <span className="truncate">{funnelStage.label}</span>
                          <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums', stage === funnelStage.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500')}>
                            {funnelStage.count}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="my-2.5 h-px bg-slate-100" />
                    <div className="flex items-center justify-between px-1 pb-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Filtros</p>
                      <SlidersHorizontal className="h-3.5 w-3.5 text-slate-300" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <div className="min-w-0 flex-1">
                          <select className={SELECT_FILTER_CLASS} value={filters.source} onChange={(event) => patchFilters({ source: event.target.value })}>
                            {SOURCE_FILTER_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </div>
                        <button type="button" onClick={() => togglePinFilter('source')} className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-slate-700" title="Anclar filtro">
                          {pinnedFilters.includes('source') ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="min-w-0 flex-1">
                          <select className={SELECT_FILTER_CLASS} value={filters.scoreBand} onChange={(event) => patchFilters({ scoreBand: event.target.value })}>
                            {SCORE_FILTER_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                        </div>
                        <button type="button" onClick={() => togglePinFilter('scoreBand')} className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-slate-700" title="Anclar filtro">
                          {pinnedFilters.includes('scoreBand') ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="min-w-0 flex-1">
                          <select className={SELECT_FILTER_CLASS} value={filters.ownerUserId} onChange={(event) => patchFilters({ ownerUserId: event.target.value, unassigned: false })}>
                            <option value="">Todos los responsables</option>
                            {owners.map((owner) => (
                              <option key={owner.id} value={owner.id}>{owner.name || owner.email}</option>
                            ))}
                          </select>
                        </div>
                        <button type="button" onClick={() => togglePinFilter('ownerUserId')} className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-slate-700" title="Anclar filtro">
                          {pinnedFilters.includes('ownerUserId') ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => patchFilters({ unassigned: !filters.unassigned, ownerUserId: '' })}
                            className={cn(
                              'h-9 w-full rounded-full border px-3 text-[11px] font-medium transition',
                              filters.unassigned ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                            )}
                          >
                            Solo sin responsable
                          </button>
                        </div>
                        <button type="button" onClick={() => togglePinFilter('unassigned')} className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-slate-700" title="Anclar filtro">
                          {pinnedFilters.includes('unassigned') ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="min-w-0 flex-1">
                          <Input value={filters.serviceInterest} onChange={(event) => patchFilters({ serviceInterest: event.target.value })} placeholder="Servicio de interés" className="h-9 text-xs" />
                        </div>
                        <button type="button" onClick={() => togglePinFilter('serviceInterest')} className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-slate-700" title="Anclar filtro">
                          {pinnedFilters.includes('serviceInterest') ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <Input type="date" value={filters.createdFrom} onChange={(event) => patchFilters({ createdFrom: event.target.value })} className="h-9 min-w-0 flex-1 text-xs" aria-label="Capturado desde" />
                          <Input type="date" value={filters.createdTo} onChange={(event) => patchFilters({ createdTo: event.target.value })} className="h-9 min-w-0 flex-1 text-xs" aria-label="Capturado hasta" />
                        </div>
                        <button type="button" onClick={() => togglePinFilter('dates')} className="shrink-0 rounded-md border border-slate-200 p-1.5 text-slate-400 hover:text-slate-700" title="Anclar filtro">
                          {pinnedFilters.includes('dates') ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                      </div>

                      {(filters.source || filters.scoreBand || filters.ownerUserId || filters.serviceInterest || filters.unassigned || filters.createdFrom || filters.createdTo) ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="w-full"
                          onClick={() => {
                            setFilters(EMPTY_LEADS_FILTERS)
                            setPage(1)
                          }}
                        >
                          Limpiar filtros
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        }
      />

      {error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>
      ) : null}

      {showNewLead ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              className="h-9 text-xs"
              placeholder="Nombre *"
              value={newLead.nombre}
              onChange={(event) => setNewLead((current) => ({ ...current, nombre: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Empresa"
              value={newLead.empresaNombre}
              onChange={(event) => setNewLead((current) => ({ ...current, empresaNombre: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Correo"
              value={newLead.email}
              onChange={(event) => setNewLead((current) => ({ ...current, email: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Teléfono"
              value={newLead.telefono}
              onChange={(event) => setNewLead((current) => ({ ...current, telefono: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Servicio de interés"
              value={newLead.serviceInterest}
              onChange={(event) => setNewLead((current) => ({ ...current, serviceInterest: event.target.value }))}
            />
            <select
              className="h-9 rounded-md border border-slate-200 px-2.5 text-xs"
              value={newLead.source}
              onChange={(event) => setNewLead((current) => ({ ...current, source: event.target.value }))}
            >
              <option value="OTRO">Otro</option>
              <option value="WEB">Web</option>
              <option value="REFERIDO">Referido</option>
              <option value="LLAMADA">Llamada</option>
              <option value="EVENTO">Evento</option>
              <option value="IMPORT">Importación</option>
            </select>
          </div>
          <div className="mt-2 flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setShowNewLead(false)}>
              Cancelar
            </Button>
            <Button size="sm" disabled={creating} onClick={() => void createLead()}>
              {creating ? 'Creando…' : 'Crear lead'}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        {pinnedFilters.includes('source') ? (
          <select className={SELECT_FILTER_CLASS + ' lg:w-40'} value={filters.source} onChange={(event) => patchFilters({ source: event.target.value })}>
            {SOURCE_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        ) : null}

        {pinnedFilters.includes('scoreBand') ? (
          <select className={SELECT_FILTER_CLASS + ' lg:w-40'} value={filters.scoreBand} onChange={(event) => patchFilters({ scoreBand: event.target.value })}>
            {SCORE_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        ) : null}

        {pinnedFilters.includes('ownerUserId') ? (
          <select className={SELECT_FILTER_CLASS + ' lg:w-44'} value={filters.ownerUserId} onChange={(event) => patchFilters({ ownerUserId: event.target.value, unassigned: false })}>
            <option value="">Todos los responsables</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>{owner.name || owner.email}</option>
            ))}
          </select>
        ) : null}

        {pinnedFilters.includes('unassigned') ? (
          <button
            type="button"
            onClick={() => patchFilters({ unassigned: !filters.unassigned, ownerUserId: '' })}
            className={cn(
              'h-9 shrink-0 rounded-full border px-3 text-[11px] font-medium transition',
              filters.unassigned ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            )}
          >
            Solo sin responsable
          </button>
        ) : null}

        {pinnedFilters.includes('serviceInterest') ? (
          <Input
            value={filters.serviceInterest}
            onChange={(event) => patchFilters({ serviceInterest: event.target.value })}
            placeholder="Servicio de interés"
            className="h-9 w-full text-xs lg:w-48"
          />
        ) : null}

        {pinnedFilters.includes('dates') ? (
          <div className="flex items-center gap-1.5">
            <Input type="date" value={filters.createdFrom} onChange={(event) => patchFilters({ createdFrom: event.target.value })} className="h-9 w-full text-xs lg:w-36" aria-label="Capturado desde" />
            <Input type="date" value={filters.createdTo} onChange={(event) => patchFilters({ createdTo: event.target.value })} className="h-9 w-full text-xs lg:w-36" aria-label="Capturado hasta" />
          </div>
        ) : null}

      </div>

      {selectedIds.size > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-800">
          <span className="font-medium">
            {selectedIds.size} seleccionado{selectedIds.size === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="ghost" onClick={toggleSelectAll}>
              {allSelected ? 'Quitar selección' : 'Seleccionar todos'}
            </Button>
            <Button size="sm" variant="destructive" onClick={requestBulkDelete} disabled={deleting}>
              <Trash2 className="h-3.5 w-3.5" /> Eliminar seleccionados
            </Button>
          </div>
        </div>
      ) : null}

      <div ref={splitRowRef} className="flex flex-col gap-4 lg:flex-row lg:items-start">
        {showFunnel ? (
          <>
            <div
              className="relative min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-none"
              style={{ width: isMobile ? '100%' : `${funnelWidthPct}%`, minWidth: isMobile ? undefined : 240 }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Pipeline de Oportunidades</h2>
                  <p className="text-xs text-slate-500">Embudo de leads con cantidad por etapa y % de actividad actual.</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => void openPipelineConfig()}>
                    Configurar pipeline
                  </Button>
                  <span className="text-xs font-medium text-slate-500">{funnel.total} leads</span>
                </div>
              </div>
              <CrmFunnelChart
                stages={funnel.stages}
                total={funnel.total}
                height={funnelHeight}
                onStageClick={(funnelStage) => selectStage(funnelStage.key)}
              />
              <button
                type="button"
                onPointerDown={handleFunnelResizeStart}
                title="Redimensionar alto del embudo (arrastra verticalmente)"
                aria-label="Redimensionar alto del embudo"
                className="absolute bottom-3 right-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-500 shadow-sm transition hover:border-sky-300 hover:text-sky-700"
              >
                <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M5 11L11 5" />
                  <path d="M8 11L11 8" />
                </svg>
              </button>
              {funnelResizing ? (
                <div className="pointer-events-none absolute inset-0 z-20 rounded-xl ring-2 ring-sky-300 ring-offset-2">
                  <span className="absolute right-2 top-2 rounded-full border border-sky-200 bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-700 shadow-sm">
                    {funnelHeight}px
                  </span>
                </div>
              ) : null}
            </div>

            <div
              role="separator"
              aria-orientation="vertical"
              onPointerDown={handleDividerResizeStart}
              title="Redimensionar embudo y lista (arrastra horizontalmente)"
              className="relative hidden w-3 shrink-0 cursor-col-resize self-stretch rounded-full bg-transparent transition hover:bg-sky-100 lg:flex lg:items-center lg:justify-center"
            >
              <div className="h-10 w-1 rounded-full bg-slate-200" />
              {dividerResizing ? (
                <span className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-sky-700 shadow-sm">
                  {funnelWidthPct}%
                </span>
              ) : null}
            </div>
          </>
        ) : null}

        <div className="min-w-0 flex-1 space-y-3">
          {viewMode === 'cards' ? (
            <div className="relative" ref={cardsBoxRef}>
              <CrmLeadsCards
                leads={leads}
                loading={loading}
                selectedId={selectedId}
                selectedIds={selectedIds}
                onSelect={(lead) => setSelectedId(lead.id)}
                onToggleSelect={toggleSelect}
                onEdit={openEditLead}
                onDelete={requestSingleDelete}
                widthPct={cardPrefs.widthPct}
                height={cardPrefs.height}
              />
              <button
                type="button"
                onPointerDown={handleCardResizeStart}
                title="Redimensionar cartas (arrastra en diagonal: horizontal para el ancho, vertical para el alto)"
                aria-label="Redimensionar cartas"
                className="absolute bottom-2 right-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-500 shadow-sm transition hover:border-sky-300 hover:text-sky-700"
              >
                <svg className="h-4 w-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M5 11L11 5" />
                  <path d="M8 11L11 8" />
                </svg>
              </button>
              {resizing ? (
                <div className="pointer-events-none absolute inset-0 z-20 rounded-xl ring-2 ring-sky-300 ring-offset-2">
                  <span className="absolute right-2 top-2 rounded-full border border-sky-200 bg-white/95 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-700 shadow-sm">
                    {cardPrefs.widthPct}% · {cardPrefs.height}px
                  </span>
                </div>
              ) : null}
            </div>
          ) : (
            <CrmLeadsTable
              leads={leads}
              loading={loading}
              selectedId={selectedId}
              selectedIds={selectedIds}
              allSelected={allSelected}
              sortKey={sortKey}
              sortDir={sortDir}
              onSelect={(lead) => setSelectedId(lead.id)}
              onSortChange={changeSort}
              onToggleSelect={toggleSelect}
              onToggleSelectAll={toggleSelectAll}
              onAssign={(lead) => setSelectedId(lead.id)}
              onStatus={(lead) => setSelectedId(lead.id)}
              onConvert={(lead) => setSelectedId(lead.id)}
              onDoNotContact={(lead) => setSelectedId(lead.id)}
              onDelete={requestSingleDelete}
              onEdit={openEditLead}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            <span>
              Página {pagination.page} de {pagination.totalPages} · {pagination.total} leads
            </span>
            <div className="flex items-center gap-2">
              <select
                className="h-8 rounded-md border border-slate-200 px-2 text-[11px]"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value))
                  setPage(1)
                }}
              >
                {[25, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size} por página
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Anterior
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={Boolean(selectedId)} onOpenChange={(open) => { if (!open) setSelectedId(null) }}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <CrmLeadDetailPanel
            leadId={selectedId}
            owners={owners}
            onChanged={() => void loadLeads()}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={pipelineConfigOpen} onOpenChange={(open) => { if (!open && !pipelineConfigSaving) setPipelineConfigOpen(false) }}>
        <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Configurar pipeline</DialogTitle>
            <DialogDescription>
              Activa o desactiva las tarjetas del embudo y define la posición de las nuevas. Los cambios se reflejan en el embudo y en el filtro de leads.
            </DialogDescription>
          </DialogHeader>

          {pipelineConfigLoading ? (
            <div className="py-6 text-center text-sm text-slate-500">Cargando pipeline…</div>
          ) : !pipelineConfig ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center">
              <p className="text-sm text-slate-500">Aún no hay un pipeline configurado.</p>
              <Button size="sm" className="mt-3" disabled={pipelineConfigSaving} onClick={() => void createDefaultPipeline()}>
                Crear pipeline por defecto
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                {pipelineConfig.stages.map((stage, index) => {
                  const hasData = stage.count > 0
                  const locked = hasData && stage.enabled
                  return (
                    <div key={stage.key} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <span className="w-6 text-center text-[11px] font-semibold text-slate-400">{index + 1}</span>
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: stage.color ?? '#64748b' }} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-slate-900">{stage.label}</div>
                        <div className="text-[11px] text-slate-500">{hasData ? `${stage.count} registro(s)` : 'Sin datos'}</div>
                      </div>
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => toggleStageEnabled(stage.key)}
                        title={locked ? 'No se puede desactivar porque ya tiene información' : 'Activar / desactivar'}
                        className={cn(
                          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition',
                          stage.enabled ? 'bg-emerald-500' : 'bg-slate-200',
                          locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                        )}
                      >
                        <span className={cn('inline-block h-4 w-4 transform rounded-full bg-white shadow transition', stage.enabled ? 'translate-x-6' : 'translate-x-1')} />
                      </button>
                    </div>
                  )
                })}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <p className="text-xs font-semibold text-slate-700">Agregar nueva tarjeta</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Input value={newStageLabel} onChange={(event) => setNewStageLabel(event.target.value)} placeholder="Nombre de la etapa (ej. Llamada)" className="h-9 text-xs" />
                  <select className={SELECT_FILTER_CLASS + ' sm:w-44'} value={newStagePosition} onChange={(event) => setNewStagePosition(event.target.value)}>
                    <option value="start">Al inicio</option>
                    <option value="end">Al final</option>
                    {pipelineConfig.stages.map((stage) => (
                      <option key={stage.key} value={stage.key}>Después de “{stage.label}”</option>
                    ))}
                  </select>
                </div>
                <Button size="sm" className="mt-2" disabled={!newStageLabel.trim()} onClick={addStage}>
                  Agregar
                </Button>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" disabled={pipelineConfigSaving} onClick={() => setPipelineConfigOpen(false)}>
              Cancelar
            </Button>
            <Button disabled={pipelineConfigSaving || !pipelineConfig} onClick={() => void savePipelineConfig()}>
              {pipelineConfigSaving ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteDialogOpen(false)
            setDeleteTarget(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {deleteTarget?.kind === 'single' ? 'Eliminar lead' : 'Eliminar leads seleccionados'}
            </DialogTitle>
            <DialogDescription>
              {deleteTarget?.kind === 'single'
                ? `¿Eliminar el lead “${deleteTarget.lead.nombre}”?`
                : `¿Eliminar ${deleteTarget?.count ?? 0} leads seleccionados?`}{' '}
              Esta acción es irreversible y los registros se borrarán permanentemente. Las conversaciones,
              tareas y oportunidades asociadas quedarán sin lead vinculado.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={deleting}
              onClick={() => {
                setDeleteDialogOpen(false)
                setDeleteTarget(null)
              }}
            >
              Cancelar
            </Button>
            <Button variant="destructive" disabled={deleting} onClick={() => void confirmDelete()}>
              {deleting ? 'Eliminando…' : 'Eliminar definitivamente'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editingLeadId)}
        onOpenChange={(open) => {
          if (!open && !savingEdit) setEditingLeadId(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar lead</DialogTitle>
            <DialogDescription>Actualiza los datos comerciales del prospecto sin salir de la bandeja.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Input
              className="h-9 text-xs"
              placeholder="Nombre *"
              value={editLead.nombre}
              onChange={(event) => setEditLead((current) => ({ ...current, nombre: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Empresa"
              value={editLead.empresaNombre}
              onChange={(event) => setEditLead((current) => ({ ...current, empresaNombre: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Correo"
              value={editLead.email}
              onChange={(event) => setEditLead((current) => ({ ...current, email: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Teléfono"
              value={editLead.telefono}
              onChange={(event) => setEditLead((current) => ({ ...current, telefono: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Celular"
              value={editLead.celular}
              onChange={(event) => setEditLead((current) => ({ ...current, celular: event.target.value }))}
            />
            <Input
              className="h-9 text-xs"
              placeholder="Servicio de interés"
              value={editLead.serviceInterest}
              onChange={(event) => setEditLead((current) => ({ ...current, serviceInterest: event.target.value }))}
            />
            <select
              className="h-9 rounded-md border border-slate-200 px-2.5 text-xs"
              value={editLead.source}
              onChange={(event) => setEditLead((current) => ({ ...current, source: event.target.value }))}
            >
              <option value="OTRO">Otro</option>
              <option value="WEB">Web</option>
              <option value="REFERIDO">Referido</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="LLAMADA">Llamada</option>
              <option value="IMPORT">Importación</option>
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={savingEdit} onClick={() => setEditingLeadId(null)}>
              Cancelar
            </Button>
            <Button
              disabled={savingEdit || (!editLead.nombre && !editLead.email && !editLead.telefono && !editLead.celular)}
              onClick={() => void saveEditLead()}
            >
              {savingEdit ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

