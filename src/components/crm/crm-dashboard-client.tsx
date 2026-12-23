"use client"

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { MoreHorizontal } from 'lucide-react'
import { ErpBreadcrumbs } from '@/components/dashboard/erp-page-chrome'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { ArrowUpRight, Bot, ChevronDown, ChevronUp, CircleDot, FileText, GripVertical, MessageCircle, PhoneCall, Plus, Search, Settings2, Trash2 } from 'lucide-react'
import { CrmLinkedFilesPanel } from '@/components/crm/crm-linked-files-panel'
import { ORIGIN_BRAND_LOGOS } from '@/components/crm/crm-brand-logos'
import { CrmNegotiationsPageHeader } from '@/components/crm/crm-negotiations-page-header'
import { CrmNegotiationsTabs } from '@/components/crm/crm-negotiations-tabs'
import { useI18n } from '@/components/providers/i18n-provider'
import { type CrmOriginKey, getCrmOriginMeta } from '@/lib/crm-origin'

import {
  LEAD_SOURCE_OPTIONS,
  LEAD_STATUS_OPTIONS,
  DEFAULT_STAGE_SETTINGS,
  TASK_STATUS_OPTIONS,
  TASK_PRIORITY_OPTIONS,
  PRODUCT_SERVICE_OPTIONS,
  NEXT_ACTION_OPTIONS,
  DEFAULT_STAGE_BY_CREATION,
  STAGE_PROBABILITY_MAP,
  OPPORTUNITY_PRODUCT_PREFIX,
  OPPORTUNITY_NOTES_PREFIX,
  STAGE_COLOR_PALETTES,
  normalizeStageSettings,
  formatMoney,
  formatDate,
  summarizeOpportunityNeed,
  getStageProbabilityPct,
  normalizeCurrencyInput,
  formatCurrencyInput,
  formatLeadPhonePreview,
  formatLeadOptionLabel,
  resolveProductServiceLabel,
  resolveNextActionLabel,
  buildOpportunityTitleSuggestion,
  buildOpportunityDescription,
  parseOpportunityDescription,
  withAlpha,
  getReadableTextColor,
  applyStagePalette,
  detectStagePaletteId,
  getInitials,
  getLeadSourceFallbackMeta,
  getOriginTone,
  OriginBadge,
  getDaysToCloseLabel,
  getProbabilitySurface,
  getOpportunityScore,
  getOpportunityRiskMeta,
  getLeadFollowUpPriority,
  normalizeLeadMatchValue,
  normalizeLeadPhone,
  requestJson,
} from './crm-dashboard-shared'

import type {
  LeadStatus,
  LeadSource,
  OpportunityStage,
  TaskStatus,
  TaskPriority,
  ProductServiceOption,
  NextActionOption,
  StageSetting,
  PipelineStageDef,
  StagePalette,
  Lead,
  Opportunity,
  Task,
  JsonResponse,
  Assignee,
  LeadDetail,
  OpportunityDetail,
  PipelineRow,
} from './crm-dashboard-shared'


type CrmDashboardClientProps = {
  initialTab?: 'leads' | 'opportunities' | 'tasks'
  mode?: 'overview' | 'opportunities' | 'tasks'
  initialOpportunityView?: 'list' | 'pipeline'
  canAccessTeamChat?: boolean
  canAccessCrmChat?: boolean
}

export function CrmDashboardClient(props?: CrmDashboardClientProps) {
  const searchParams = useSearchParams()
  const { language } = useI18n()
  const locale = language === 'en' ? 'en-US' : 'es-CO'
  const naText = '—'
  const whatsappPlaceholder = '+57 300 123 4567'
  const phonePlaceholder = '601 234 5678'
  const opportunityOrderStorageKey = 'crm-opportunity-stage-order'
  const isFocusedOpportunities = props?.mode === 'opportunities'
  const isFocusedTasks = props?.mode === 'tasks'
  const canAccessAnyChat = Boolean(props?.canAccessTeamChat || props?.canAccessCrmChat)

  const [activeTab, setActiveTab] = useState<'leads' | 'opportunities' | 'tasks'>(isFocusedOpportunities ? 'opportunities' : isFocusedTasks ? 'tasks' : props?.initialTab ?? 'leads')
  const [opportunityView, setOpportunityView] = useState<'list' | 'pipeline'>(props?.initialOpportunityView ?? (isFocusedOpportunities ? 'pipeline' : 'list'))
  const [focusedOpportunityTab, setFocusedOpportunityTab] = useState<'filters' | 'list'>('filters')
  const [draggingOpportunityId, setDraggingOpportunityId] = useState<string | null>(null)
  const [draggingOpportunityStage, setDraggingOpportunityStage] = useState<string | null>(null)
  const [dragTargetStage, setDragTargetStage] = useState<string | null>(null)
  const [dragTargetOpportunityId, setDragTargetOpportunityId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [leadStatusFilter, setLeadStatusFilter] = useState<'ALL' | LeadStatus>('ALL')
  const [opportunityStageFilter, setOpportunityStageFilter] = useState<'ALL' | OpportunityStage>('ALL')
  const [taskStatusFilter, setTaskStatusFilter] = useState<'ALL' | TaskStatus>('ALL')
  const [leads, setLeads] = useState<Lead[]>([])
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [stageSettings, setStageSettings] = useState<StageSetting[]>(DEFAULT_STAGE_SETTINGS)
  const [assignees, setAssignees] = useState<Assignee[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)

  const [leadDialogOpen, setLeadDialogOpen] = useState(false)
  const [opportunityDialogOpen, setOpportunityDialogOpen] = useState(false)
  const [taskDialogOpen, setTaskDialogOpen] = useState(false)
  const [stageDialogOpen, setStageDialogOpen] = useState(false)
  const [opportunityFiltersDialogOpen, setOpportunityFiltersDialogOpen] = useState(false)
  const [opportunityListDialogOpen, setOpportunityListDialogOpen] = useState(false)
  const [opportunityStageFilterDialogOpen, setOpportunityStageFilterDialogOpen] = useState(false)
  const [opportunityClearFiltersDialogOpen, setOpportunityClearFiltersDialogOpen] = useState(false)
  const [opportunityRefreshDialogOpen, setOpportunityRefreshDialogOpen] = useState(false)
  const [opportunityPaletteDialogOpen, setOpportunityPaletteDialogOpen] = useState(false)
  const [pipelinesDialogOpen, setPipelinesDialogOpen] = useState(false)
  const [pipelines, setPipelines] = useState<PipelineRow[]>([])
  const [pipelinesLoading, setPipelinesLoading] = useState(false)
  const [pipelineName, setPipelineName] = useState('')
  const [pipelineDescription, setPipelineDescription] = useState('')
  const [creatingPipeline, setCreatingPipeline] = useState(false)
  const [deletingPipelineId, setDeletingPipelineId] = useState<string | null>(null)
  const [taskUtilityPanels, setTaskUtilityPanels] = useState({ filters: false, priorities: false })
  const [editingLeadId, setEditingLeadId] = useState<string | null>(null)
  const [editingOpportunityId, setEditingOpportunityId] = useState<string | null>(null)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [savingLead, setSavingLead] = useState(false)
  const [savingOpportunity, setSavingOpportunity] = useState(false)
  const [savingTask, setSavingTask] = useState(false)
  const [savingStages, setSavingStages] = useState(false)
  const [stageDrafts, setStageDrafts] = useState<StageSetting[]>(DEFAULT_STAGE_SETTINGS)
  const [activePipelineId, setActivePipelineId] = useState<string | null>(null)
  const [activePipelineStages, setActivePipelineStages] = useState<PipelineStageDef[]>([])
  const [pipelineStageDialogOpen, setPipelineStageDialogOpen] = useState(false)
  const [pipelineStageDrafts, setPipelineStageDrafts] = useState<PipelineStageDef[]>([])
  const [savingPipelineStages, setSavingPipelineStages] = useState(false)
  const [oppDateFrom, setOppDateFrom] = useState('')
  const [oppDateTo, setOppDateTo] = useState('')
  const [opportunityDealOpen, setOpportunityDealOpen] = useState(false)
  const [opportunityDealLoading, setOpportunityDealLoading] = useState(false)
  const [activeOpportunityDetail, setActiveOpportunityDetail] = useState<OpportunityDetail | null>(null)
  const [deletingOpportunityId, setDeletingOpportunityId] = useState<string | null>(null)
  const [stageManualOrder, setStageManualOrder] = useState<Partial<Record<OpportunityStage, string[]>>>({})
  const [opportunityTitleTouched, setOpportunityTitleTouched] = useState(false)
  const lastSuggestedOpportunityTitleRef = useRef('')
  const [savingPaletteId, setSavingPaletteId] = useState<string | null>(null)

  const [leadForm, setLeadForm] = useState({
    nombre: '',
    empresaNombre: '',
    documento: '',
    email: '',
    telefono: '',
    celular: '',
    ciudad: '',
    source: 'OTRO' as LeadSource,
    status: 'NEW' as LeadStatus,
    notes: '',
  })

  const [opportunityForm, setOpportunityForm] = useState({
    title: '',
    description: '',
    productService: '' as ProductServiceOption | '',
    productServiceOther: '',
    stage: DEFAULT_STAGE_BY_CREATION as OpportunityStage,
    pipelineId: '',
    pipelineStageId: '',
    leadId: '',
    expectedValue: '0',
    probabilityPct: String(getStageProbabilityPct(DEFAULT_STAGE_BY_CREATION)),
    expectedCloseAt: '',
    assignedToUserId: '',
    nextAction: '' as NextActionOption | '',
    nextActionOther: '',
    nextActionDueAt: '',
  })

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    status: 'OPEN' as TaskStatus,
    priority: 'NORMAL' as TaskPriority,
    leadId: '',
    opportunityId: '',
    dueAt: '',
  })
  const handledRequestedTaskIdRef = useRef<string | null>(null)
  const requestedTaskId = searchParams?.get('taskId') || ''

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      await requestJson('/api/crm/follow-up/reconcile', { method: 'POST' }).catch(() => null)

      const leadParams = new URLSearchParams()
      const opportunityParams = new URLSearchParams()
      const taskParams = new URLSearchParams()
      const trimmedSearch = search.trim()

      if (trimmedSearch) {
        leadParams.set('search', trimmedSearch)
        opportunityParams.set('search', trimmedSearch)
        taskParams.set('search', trimmedSearch)
      }
      if (leadStatusFilter !== 'ALL') leadParams.set('status', leadStatusFilter)
      if (opportunityStageFilter !== 'ALL') opportunityParams.set('stage', opportunityStageFilter)
      if (taskStatusFilter !== 'ALL') taskParams.set('status', taskStatusFilter)

      const leadSuffix = leadParams.toString() ? `?${leadParams.toString()}` : ''
      const opportunitySuffix = opportunityParams.toString() ? `?${opportunityParams.toString()}` : ''
      const taskSuffix = taskParams.toString() ? `?${taskParams.toString()}` : ''

      const [leadRes, opportunityRes, taskRes, stageRes, assigneeRes, meRes] = await Promise.all([
        requestJson<Lead[]>(`/api/crm/leads${leadSuffix}`),
        requestJson<Opportunity[]>(`/api/crm/opportunities${opportunitySuffix}`),
        requestJson<Task[]>(`/api/crm/tasks${taskSuffix}`),
        requestJson<StageSetting[]>(`/api/crm/stages`),
        requestJson<Assignee[]>('/api/crm/assignees'),
        requestJson<{ id: string }>('/api/me'),
      ])

      setLeads(Array.isArray(leadRes.data) ? leadRes.data : [])
      setOpportunities(Array.isArray(opportunityRes.data) ? opportunityRes.data : [])
      setTasks(Array.isArray(taskRes.data) ? taskRes.data : [])
      setAssignees(Array.isArray(assigneeRes.data) ? assigneeRes.data : [])
      setCurrentUserId(meRes.data?.id ?? null)
      const nextStages = normalizeStageSettings(stageRes.data)
      setStageSettings(nextStages)
      setStageDrafts(nextStages)
    } finally {
      setLoading(false)
    }
  }, [leadStatusFilter, opportunityStageFilter, search, taskStatusFilter])

  useEffect(() => {
    void loadData()
  }, [loadData])

  useEffect(() => {
    void loadPipelines()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (isFocusedOpportunities || isFocusedTasks) return
    if (!requestedTaskId) {
      handledRequestedTaskIdRef.current = null
      return
    }
    if (!requestedTaskId || !tasks.length) return
    if (handledRequestedTaskIdRef.current === requestedTaskId) return
    const task = tasks.find((item) => item.id === requestedTaskId)
    if (!task) return
    handledRequestedTaskIdRef.current = requestedTaskId
    setActiveTab('tasks')
    openEditTaskDialog(task)
  }, [isFocusedOpportunities, isFocusedTasks, requestedTaskId, tasks])

  useEffect(() => {
    if (!isFocusedOpportunities) return
    setActiveTab('opportunities')
  }, [isFocusedOpportunities])

  useEffect(() => {
    if (!isFocusedTasks) return
    setActiveTab('tasks')
  }, [isFocusedTasks])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const stored = window.localStorage.getItem(opportunityOrderStorageKey)
    if (!stored) return
    try {
      setStageManualOrder(JSON.parse(stored) as Partial<Record<OpportunityStage, string[]>>)
    } catch {
      window.localStorage.removeItem(opportunityOrderStorageKey)
    }
  }, [opportunityOrderStorageKey])

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(opportunityOrderStorageKey, JSON.stringify(stageManualOrder))
  }, [opportunityOrderStorageKey, stageManualOrder])

  const stats = useMemo(() => {
    const activeLeads = leads.filter((lead) => lead.status !== 'CONVERTED' && lead.status !== 'LOST').length
    const pipelineValue = opportunities.reduce((sum, row) => sum + (row.expectedValue || 0), 0)
    const openTasks = tasks.filter((task) => task.status === 'OPEN').length
    return { activeLeads, pipelineValue, openTasks }
  }, [leads, opportunities, tasks])

  const topOrigins = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>()
    leads.forEach((lead) => {
      const origin = lead.originKey && lead.originLabel ? { key: lead.originKey, label: lead.originLabel } : getLeadSourceFallbackMeta(lead.source)
      const current = counts.get(origin.key)
      counts.set(origin.key, { label: origin.label, count: (current?.count || 0) + 1 })
    })
    return Array.from(counts.values()).sort((left, right) => right.count - left.count).slice(0, 3)
  }, [leads])

  const stageMap = useMemo(() => {
    return new Map(stageSettings.map((stage) => [stage.key, stage]))
  }, [stageSettings])

  const visibleStageSettings = useMemo(() => {
    return DEFAULT_STAGE_SETTINGS.map((defaultStage) => stageMap.get(defaultStage.key) ?? defaultStage)
  }, [stageMap])

  const activeStagePaletteId = useMemo(() => detectStagePaletteId(visibleStageSettings), [visibleStageSettings])

  const getStageLabel = (stage: OpportunityStage) => stageMap.get(stage)?.label || stage
  const getStageColor = (stage: OpportunityStage) => stageMap.get(stage)?.color || null
  const currentOpportunityStageFilterLabel = opportunityStageFilter === 'ALL' ? 'Todas' : getStageLabel(opportunityStageFilter)

  const filteredOpportunities = useMemo(() => {
    return opportunities.filter((row) => {
      const updatedAt = new Date(row.updatedAt).getTime()
      if (oppDateFrom && updatedAt < new Date(oppDateFrom).getTime()) return false
      if (oppDateTo) {
        const to = new Date(oppDateTo)
        to.setHours(23, 59, 59, 999)
        if (updatedAt > to.getTime()) return false
      }
      return true
    })
  }, [opportunities, oppDateFrom, oppDateTo])

  const opportunitiesByStage = useMemo(() => {
    const boardActive = activePipelineStages.length > 0

    if (boardActive) {
      return activePipelineStages
        .filter((stage) => stage.enabled !== false)
        .map((stage, index) => {
          const items = filteredOpportunities
            .filter((row) => {
              const key = row.pipelineStageId || ''
              if (key) return key === stage.key
              return index === 0
            })
            .sort((left, right) => {
              const leftClose = left.expectedCloseAt ? new Date(left.expectedCloseAt).getTime() : Number.MAX_SAFE_INTEGER
              const rightClose = right.expectedCloseAt ? new Date(right.expectedCloseAt).getTime() : Number.MAX_SAFE_INTEGER
              if (leftClose !== rightClose) return leftClose - rightClose
              return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
            })
          const total = items.reduce((sum, row) => sum + (row.expectedValue || 0), 0)
          return { key: stage.key, label: stage.label, color: stage.color ?? null, items, total }
        })
    }

    return visibleStageSettings.map((stage) => {
      const manualIds = stageManualOrder[stage.key] || []
      const items = filteredOpportunities
        .filter((row) => row.stage === stage.key)
        .sort((left, right) => {
          const leftManualIndex = manualIds.indexOf(left.id)
          const rightManualIndex = manualIds.indexOf(right.id)
          if (leftManualIndex >= 0 || rightManualIndex >= 0) {
            if (leftManualIndex < 0) return 1
            if (rightManualIndex < 0) return -1
            if (leftManualIndex !== rightManualIndex) return leftManualIndex - rightManualIndex
          }
          const leftClose = left.expectedCloseAt ? new Date(left.expectedCloseAt).getTime() : Number.MAX_SAFE_INTEGER
          const rightClose = right.expectedCloseAt ? new Date(right.expectedCloseAt).getTime() : Number.MAX_SAFE_INTEGER
          if (leftClose !== rightClose) return leftClose - rightClose
          return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
        })
      const total = items.reduce((sum, row) => sum + (row.expectedValue || 0), 0)
      return { ...stage, items, total }
    })
  }, [filteredOpportunities, activePipelineStages, stageManualOrder, visibleStageSettings])

  const pipelineSummary = useMemo(() => {
    const openRows = opportunities.filter((row) => row.stage !== 'WON' && row.stage !== 'LOST')
    const weightedValue = openRows.reduce((sum, row) => sum + ((row.expectedValue || 0) * (row.probabilityPct || 0) / 100), 0)
    const overdueCount = openRows.filter((row) => row.expectedCloseAt && new Date(row.expectedCloseAt).getTime() < Date.now()).length
    const quotedCount = openRows.filter((row) => Boolean(row.cotizacion?.id)).length
    return {
      openCount: openRows.length,
      weightedValue,
      overdueCount,
      quotedCount,
    }
  }, [opportunities])

  const priorities = useMemo(() => {
    const now = Date.now()
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const endOfToday = new Date(startOfToday)
    endOfToday.setHours(23, 59, 59, 999)
    const nextWeek = new Date(endOfToday)
    nextWeek.setDate(nextWeek.getDate() + 7)
    const staleThreshold = now - (1000 * 60 * 60 * 48)

    const overdueTasks = tasks.filter((task) => {
      if (task.status === 'DONE' || task.status === 'CANCELED' || !task.dueAt) return false
      const due = new Date(task.dueAt).getTime()
      return !Number.isNaN(due) && due < startOfToday.getTime()
    })

    const todayTasks = tasks.filter((task) => {
      if (task.status === 'DONE' || task.status === 'CANCELED' || !task.dueAt) return false
      const due = new Date(task.dueAt).getTime()
      return !Number.isNaN(due) && due >= startOfToday.getTime() && due <= endOfToday.getTime()
    })

    const staleLeads = leads.filter((lead) => {
      if (lead.status === 'CONVERTED' || lead.status === 'LOST') return false
      const reference = lead.lastActivityAt || lead.createdAt
      const activityTime = new Date(reference).getTime()
      return !Number.isNaN(activityTime) && activityTime < staleThreshold
    })

    const urgentClosings = opportunities.filter((opportunity) => {
      if (opportunity.stage === 'WON' || opportunity.stage === 'LOST' || !opportunity.expectedCloseAt) return false
      const closeTime = new Date(opportunity.expectedCloseAt).getTime()
      return !Number.isNaN(closeTime) && closeTime <= nextWeek.getTime()
    })

    return [
      {
        key: 'overdueTasks',
        title: 'Tareas vencidas',
        count: overdueTasks.length,
        tone: overdueTasks.length ? 'border-rose-200 bg-rose-50/80 text-rose-900' : 'border-slate-200 bg-white text-slate-900',
        hint: overdueTasks[0]?.title || 'Sin tareas atrasadas por ahora.',
        action: () => {
          setActiveTab('tasks')
          setTaskStatusFilter('OPEN')
        },
      },
      {
        key: 'todayTasks',
        title: 'Pendientes de hoy',
        count: todayTasks.length,
        tone: todayTasks.length ? 'border-amber-200 bg-amber-50/80 text-amber-900' : 'border-slate-200 bg-white text-slate-900',
        hint: todayTasks[0]?.title || 'No hay vencimientos para hoy.',
        action: () => {
          setActiveTab('tasks')
          setTaskStatusFilter('OPEN')
        },
      },
      {
        key: 'staleLeads',
        title: 'Leads sin seguimiento',
        count: staleLeads.length,
        tone: staleLeads.length ? 'border-sky-200 bg-sky-50/80 text-sky-900' : 'border-slate-200 bg-white text-slate-900',
        hint: staleLeads[0]?.nombre || 'Todos los leads tienen actividad reciente.',
        action: () => {
          setActiveTab('leads')
          setLeadStatusFilter('ALL')
        },
      },
      {
        key: 'urgentClosings',
        title: 'Cierres urgentes',
        count: urgentClosings.length,
        tone: urgentClosings.length ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900' : 'border-slate-200 bg-white text-slate-900',
        hint: urgentClosings[0]?.title || 'No hay cierres próximos en los siguientes 7 días.',
        action: () => {
          setActiveTab('opportunities')
          setOpportunityStageFilter('ALL')
        },
      },
    ]
  }, [leads, opportunities, tasks])

  const leadFollowUpQueue = useMemo(() => {
    return leads
      .filter((lead) => lead.status !== 'CONVERTED' && lead.status !== 'LOST')
      .map((lead) => {
        const lastTouch = lead.lastActivityAt || lead.createdAt
        const lastTouchTime = new Date(lastTouch).getTime()
        const daysWithoutTouch = Number.isNaN(lastTouchTime) ? 0 : Math.max(0, Math.floor((Date.now() - lastTouchTime) / 86400000))
        return {
          lead,
          daysWithoutTouch,
          priority: getLeadFollowUpPriority(lead),
        }
      })
      .filter((item) => item.daysWithoutTouch >= 2)
      .sort((left, right) => right.daysWithoutTouch - left.daysWithoutTouch)
      .slice(0, 6)
  }, [leads])

  const activeOpportunityByLeadId = useMemo(() => {
    const next = new Map<string, Opportunity>()
    opportunities.forEach((opportunity) => {
      const leadId = opportunity.lead?.id
      if (!leadId || opportunity.stage === 'WON' || opportunity.stage === 'LOST' || next.has(leadId)) return
      next.set(leadId, opportunity)
    })
    return next
  }, [opportunities])

  const leadDuplicateSignals = useMemo(() => {
    const emailMap = new Map<string, string[]>()
    const phoneMap = new Map<string, string[]>()
    const documentMap = new Map<string, string[]>()

    for (const lead of leads) {
      const email = normalizeLeadMatchValue(lead.email)
      const phone = normalizeLeadPhone(lead.telefono || lead.celular)
      const document = normalizeLeadMatchValue(lead.documento)

      if (email) emailMap.set(email, [...(emailMap.get(email) || []), lead.id])
      if (phone) phoneMap.set(phone, [...(phoneMap.get(phone) || []), lead.id])
      if (document) documentMap.set(document, [...(documentMap.get(document) || []), lead.id])
    }

    const next = new Map<string, string[]>()
    for (const lead of leads) {
      const reasons = new Set<string>()
      const email = normalizeLeadMatchValue(lead.email)
      const phone = normalizeLeadPhone(lead.telefono || lead.celular)
      const document = normalizeLeadMatchValue(lead.documento)

      if (document && (documentMap.get(document)?.length || 0) > 1) reasons.add('Coincidencia por documento')
      if (email && (emailMap.get(email)?.length || 0) > 1) reasons.add('Coincidencia por email')
      if (phone && (phoneMap.get(phone)?.length || 0) > 1) reasons.add('Coincidencia por teléfono')
      if (lead.convertedCliente) reasons.add('Ya existe como cliente ERP')
      if ((lead._count?.opportunities || 0) > 0) reasons.add('Ya tiene historial en pipeline')

      next.set(lead.id, [...reasons])
    }

    return next
  }, [leads])

  const leadFormDuplicateSignals = useMemo(() => {
    const reasons = new Set<string>()
    const document = normalizeLeadMatchValue(leadForm.documento)
    const email = normalizeLeadMatchValue(leadForm.email)
    const phone = normalizeLeadPhone(leadForm.telefono || leadForm.celular)

    const matchingLead = leads.find((lead) => {
      if (editingLeadId && lead.id === editingLeadId) return false
      const leadDocument = normalizeLeadMatchValue(lead.documento)
      const leadEmail = normalizeLeadMatchValue(lead.email)
      const leadPhone = normalizeLeadPhone(lead.telefono || lead.celular)
      return Boolean(
        (document && leadDocument && leadDocument === document)
        || (email && leadEmail && leadEmail === email)
        || (phone && leadPhone && leadPhone === phone)
      )
    })

    if (!matchingLead) return []
    if (document && normalizeLeadMatchValue(matchingLead.documento) === document) reasons.add(`Documento ya usado por ${matchingLead.nombre}`)
    if (email && normalizeLeadMatchValue(matchingLead.email) === email) reasons.add(`Email ya usado por ${matchingLead.nombre}`)
    if (phone && normalizeLeadPhone(matchingLead.telefono || matchingLead.celular) === phone) reasons.add(`Teléfono ya usado por ${matchingLead.nombre}`)
    if (matchingLead.convertedCliente) reasons.add('Ese registro ya existe como cliente ERP')

    return [...reasons]
  }, [editingLeadId, leadForm.celular, leadForm.documento, leadForm.email, leadForm.telefono, leads])

  function resetLeadForm() {
    setLeadForm({ nombre: '', empresaNombre: '', documento: '', email: '', telefono: '', celular: '', ciudad: '', source: 'OTRO', status: 'NEW', notes: '' })
  }

  const selectedOpportunityLead = useMemo(() => {
    return leads.find((lead) => lead.id === opportunityForm.leadId) ?? null
  }, [leads, opportunityForm.leadId])

  const selectedLeadSourceLabel = useMemo(() => {
    if (!selectedOpportunityLead) return ''
    return selectedOpportunityLead.originLabel || getLeadSourceFallbackMeta(selectedOpportunityLead.source).label
  }, [selectedOpportunityLead])

  const selectedProductServiceLabel = useMemo(() => {
    return resolveProductServiceLabel(opportunityForm.productService, opportunityForm.productServiceOther)
  }, [opportunityForm.productService, opportunityForm.productServiceOther])

  const selectedNextActionLabel = useMemo(() => {
    return resolveNextActionLabel(opportunityForm.nextAction, opportunityForm.nextActionOther)
  }, [opportunityForm.nextAction, opportunityForm.nextActionOther])

  const suggestedOpportunityTitle = useMemo(() => {
    return buildOpportunityTitleSuggestion({ lead: selectedOpportunityLead, productOrService: selectedProductServiceLabel })
  }, [selectedOpportunityLead, selectedProductServiceLabel])

  useEffect(() => {
    if (!opportunityDialogOpen || !suggestedOpportunityTitle) return
    setOpportunityForm((current) => {
      const currentTitle = current.title.trim()
      const canReplace = !opportunityTitleTouched || !currentTitle || currentTitle === lastSuggestedOpportunityTitleRef.current
      if (!canReplace || currentTitle === suggestedOpportunityTitle) return current
      lastSuggestedOpportunityTitleRef.current = suggestedOpportunityTitle
      return { ...current, title: suggestedOpportunityTitle }
    })
  }, [opportunityDialogOpen, opportunityTitleTouched, suggestedOpportunityTitle])

  useEffect(() => {
    if (!opportunityDialogOpen || !currentUserId) return
    setOpportunityForm((current) => (current.assignedToUserId ? current : { ...current, assignedToUserId: currentUserId }))
  }, [currentUserId, opportunityDialogOpen])

  function resetOpportunityForm() {
    setOpportunityTitleTouched(false)
    lastSuggestedOpportunityTitleRef.current = ''
    setOpportunityForm({
      title: '',
      description: '',
      productService: '',
      productServiceOther: '',
      stage: DEFAULT_STAGE_BY_CREATION,
      pipelineId: '',
      pipelineStageId: '',
      leadId: '',
      expectedValue: '0',
      probabilityPct: String(getStageProbabilityPct(DEFAULT_STAGE_BY_CREATION)),
      expectedCloseAt: '',
      assignedToUserId: currentUserId || '',
      nextAction: '',
      nextActionOther: '',
      nextActionDueAt: '',
    })
  }

  function resetTaskForm() {
    setTaskForm({ title: '', description: '', status: 'OPEN', priority: 'NORMAL', leadId: '', opportunityId: '', dueAt: '' })
  }

  function closeLeadDialog() {
    setLeadDialogOpen(false)
    setEditingLeadId(null)
    resetLeadForm()
  }

  function closeOpportunityDialog() {
    setOpportunityDialogOpen(false)
    setEditingOpportunityId(null)
    resetOpportunityForm()
  }

  function closeTaskDialog() {
    setTaskDialogOpen(false)
    setEditingTaskId(null)
    resetTaskForm()
  }

  function openCreateTaskDialog() {
    setEditingTaskId(null)
    resetTaskForm()
    setTaskDialogOpen(true)
  }

  function openCreateLeadDialog() {
    setEditingLeadId(null)
    resetLeadForm()
    setLeadDialogOpen(true)
  }

  function openCreateOpportunityForLead(args: { leadId: string; leadName: string; companyName?: string | null; notes?: string | null }) {
    setEditingOpportunityId(null)
    resetOpportunityForm()
    setOpportunityForm((current) => ({
      ...current,
      leadId: args.leadId,
    }))
    setOpportunityDialogOpen(true)
    setActiveTab('opportunities')
    setOpportunityView('pipeline')
  }

  function openLeadInPipeline(lead: Lead) {
    const activeOpportunity = activeOpportunityByLeadId.get(lead.id)
    if (activeOpportunity) {
      setActiveTab('opportunities')
      setOpportunityView('pipeline')
      setOpportunityStageFilter(activeOpportunity.stage)
      void openEditOpportunityDialog(activeOpportunity)
      return
    }

    openCreateOpportunityForLead({
      leadId: lead.id,
      leadName: lead.nombre,
      companyName: lead.empresaNombre,
      notes: null,
    })
  }

  async function openEditLeadDialog(lead: Lead) {
    const json = await requestJson<LeadDetail>(`/api/crm/leads/${lead.id}`)
    if (!json.success || !json.data) {
      alert(json.error || 'No se pudo cargar el lead para edición.')
      return
    }

    const row = json.data
    setEditingLeadId(row.id)
    setLeadForm({
      nombre: row.nombre,
      empresaNombre: row.empresaNombre || '',
      documento: row.documento || '',
      email: row.email || '',
      telefono: row.telefono || '',
      celular: row.celular || '',
      ciudad: row.ciudad || '',
      source: row.source,
      status: row.status,
      notes: row.notes || '',
    })
    setLeadDialogOpen(true)
  }

  function openCreateOpportunityDialog(stageKey?: string) {
    setEditingOpportunityId(null)
    resetOpportunityForm()
    if (stageKey) {
      if (activePipelineStages.length > 0) {
        setOpportunityForm((current) => ({ ...current, pipelineId: activePipelineId || '', pipelineStageId: stageKey }))
      } else {
        setOpportunityForm((current) => ({ ...current, stage: stageKey as OpportunityStage }))
      }
    }
    setOpportunityDialogOpen(true)
  }

  function openStageDialog() {
    setStageDrafts(stageSettings.map((item) => ({ ...item })))
    setStageDialogOpen(true)
  }

  function updateStageDraft(key: OpportunityStage, patch: Partial<StageSetting>) {
    setStageDrafts((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)))
  }

  async function persistStageSettings(nextDrafts?: StageSetting[]) {
    setSavingStages(true)
    try {
      const payload = normalizeStageSettings(nextDrafts ?? stageDrafts)
        .map((item) => ({
          ...item,
          label: item.label.trim(),
          color: item.color?.trim() || null,
          sortOrder: Number(item.sortOrder) || 0,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)

      const json = await requestJson<StageSetting[]>('/api/crm/stages', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stages: payload }),
      })
      if (!json.success || !Array.isArray(json.data)) {
        alert(json.error || 'No se pudo actualizar el pipeline.')
        return false
      }
      const next = normalizeStageSettings(json.data)
      setStageSettings(next)
      setStageDrafts(next)
      setStageDialogOpen(false)
      return true
    } finally {
      setSavingStages(false)
    }
  }

  async function submitStageSettings() {
    await persistStageSettings()
  }

  function selectActivePipeline(pipelineId: string) {
    setActivePipelineId(pipelineId)
    const pipeline = pipelines.find((row) => row.id === pipelineId)
    setActivePipelineStages(pipeline?.stages ?? [])
  }

  function openPipelineStageDialog() {
    setPipelineStageDrafts(activePipelineStages.map((item) => ({ ...item })))
    setPipelineStageDialogOpen(true)
  }

  function updatePipelineStageDraft(key: string, patch: Partial<PipelineStageDef>) {
    setPipelineStageDrafts((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)))
  }

  function addPipelineStageDraft() {
    setPipelineStageDrafts((prev) => [
      ...prev,
      { key: `stage_${Date.now().toString(36)}`, label: `Nueva etapa ${prev.length + 1}`, color: '#64748b', sortOrder: (prev.length + 1) * 10, kind: 'OPEN', enabled: true },
    ])
  }

  function removePipelineStageDraft(key: string) {
    setPipelineStageDrafts((prev) => prev.filter((item) => item.key !== key))
  }

  function movePipelineStageDraft(index: number, direction: -1 | 1) {
    setPipelineStageDrafts((prev) => {
      const sorted = [...prev].sort((a, b) => a.sortOrder - b.sortOrder)
      const target = index + direction
      if (target < 0 || target >= sorted.length) return prev
      const next = [...sorted]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next.map((item, itemIndex) => ({ ...item, sortOrder: (itemIndex + 1) * 10 }))
    })
  }

  function togglePipelineStageEnabled(key: string) {
    setPipelineStageDrafts((prev) => prev.map((item) => (item.key === key ? { ...item, enabled: item.enabled === false } : item)))
  }

  async function persistPipelineStages() {
    if (!activePipelineId) return
    setSavingPipelineStages(true)
    try {
      const stages = pipelineStageDrafts
        .map((item, index) => ({
          key: item.key,
          label: item.label.trim() || item.key,
          color: item.color?.trim() || null,
          sortOrder: Number(item.sortOrder) || (index + 1) * 10,
          kind: item.kind || 'OPEN',
          enabled: item.enabled !== false,
        }))
        .sort((a, b) => a.sortOrder - b.sortOrder)
      const json = await requestJson(`/api/crm/pipelines/${activePipelineId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stages }),
      })
      if (!json.success) {
        alert(json.error || 'No se pudo guardar el pipeline.')
        return
      }
      setPipelineStageDialogOpen(false)
      await loadPipelines()
      setActivePipelineStages(stages)
    } finally {
      setSavingPipelineStages(false)
    }
  }

  async function loadPipelines() {
    setPipelinesLoading(true)
    try {
      const response = await fetch('/api/crm/pipelines')
      const json = (await response.json().catch(() => ({}))) as { success?: boolean; data?: PipelineRow[]; defaultStages?: PipelineStageDef[] }
      const rows = Array.isArray(json.data) ? json.data : []
      setPipelines(rows)
      if (!activePipelineId) {
        const active = rows.find((row) => row.isDefault) ?? rows[0]
        if (active) {
          setActivePipelineId(active.id)
          setActivePipelineStages(active.stages?.length ? active.stages : (json.defaultStages ?? []))
        }
      }
    } finally {
      setPipelinesLoading(false)
    }
  }

  function openPipelinesDialog() {
    setPipelineName('')
    setPipelineDescription('')
    setPipelinesDialogOpen(true)
    void loadPipelines()
  }

  async function createPipeline() {
    if (!pipelineName.trim()) {
      alert('El nombre del pipeline es requerido.')
      return
    }
    setCreatingPipeline(true)
    try {
      const json = await requestJson('/api/crm/pipelines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: pipelineName.trim(), description: pipelineDescription.trim() || null }),
      })
      if (!json.success) {
        alert(json.error || 'No se pudo crear el pipeline.')
        return
      }
      setPipelineName('')
      setPipelineDescription('')
      await Promise.all([loadPipelines(), loadData()])
    } finally {
      setCreatingPipeline(false)
    }
  }

  async function deletePipeline(pipeline: PipelineRow) {
    if (pipeline.isDefault) return
    if (!window.confirm(`¿Eliminar el pipeline "${pipeline.name}"? Las oportunidades asociadas quedarán sin pipeline asignado.`)) {
      return
    }
    setDeletingPipelineId(pipeline.id)
    try {
      const json = await requestJson(`/api/crm/pipelines/${pipeline.id}`, { method: 'DELETE' })
      if (!json.success) {
        alert(json.error || 'No se pudo eliminar el pipeline.')
        return
      }
      await Promise.all([loadPipelines(), loadData()])
    } finally {
      setDeletingPipelineId(null)
    }
  }

  async function deleteLead(lead: Lead) {
    if (!window.confirm(`¿Eliminar el lead "${lead.nombre}"? Esta acción es irreversible y sus registros asociados quedarán sin lead vinculado.`)) {
      return
    }
    try {
      const json = await requestJson(`/api/crm/leads/${lead.id}`, { method: 'DELETE' })
      if (!json.success) {
        alert(json.error || 'No se pudo eliminar el lead.')
        return
      }
      await loadData()
    } catch (error) {
      alert(error instanceof Error ? error.message : 'No se pudo eliminar el lead.')
    }
  }

  async function applyPaletteAndSave(paletteId: string) {
    const palette = STAGE_COLOR_PALETTES.find((item) => item.id === paletteId)
    if (!palette) return

    const nextDrafts = applyStagePalette(stageSettings.map((item) => ({ ...item })), palette)
    setSavingPaletteId(paletteId)
    try {
      await persistStageSettings(nextDrafts)
    } finally {
      setSavingPaletteId(null)
    }
  }

  async function openEditOpportunityDialog(opportunity: Opportunity) {
    const json = await requestJson<OpportunityDetail>(`/api/crm/opportunities/${opportunity.id}`)
    if (!json.success || !json.data) {
      alert(json.error || 'No se pudo cargar la oportunidad para edición.')
      return
    }

    const row = json.data
    const parsedDescription = parseOpportunityDescription(row.description)
    const parsedProduct = PRODUCT_SERVICE_OPTIONS.includes(parsedDescription.productOrService as ProductServiceOption)
      ? parsedDescription.productOrService as ProductServiceOption
      : (parsedDescription.productOrService ? 'Otro' : '')
    const parsedProductOther = parsedProduct === 'Otro' ? parsedDescription.productOrService : ''
    setEditingOpportunityId(row.id)
    setOpportunityTitleTouched(true)
    lastSuggestedOpportunityTitleRef.current = row.title
    setOpportunityForm({
      title: row.title,
      description: parsedDescription.notes,
      productService: parsedProduct,
      productServiceOther: parsedProductOther,
      stage: row.stage,
      pipelineId: row.pipelineId || '',
      pipelineStageId: row.pipelineStageId || '',
      leadId: row.lead?.id || '',
      expectedValue: normalizeCurrencyInput(String(row.expectedValue ?? 0)),
      probabilityPct: String(row.probabilityPct ?? 0),
      expectedCloseAt: row.expectedCloseAt ? new Date(row.expectedCloseAt).toISOString().slice(0, 10) : '',
      assignedToUserId: row.assignedTo?.id || currentUserId || '',
      nextAction: '',
      nextActionOther: '',
      nextActionDueAt: '',
    })
    setOpportunityDialogOpen(true)
  }

  function openEditTaskDialog(task: Task) {
    setEditingTaskId(task.id)
    setTaskForm({
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      leadId: task.leadId || task.lead?.id || '',
      opportunityId: task.opportunityId || task.opportunity?.id || '',
      dueAt: task.dueAt ? new Date(task.dueAt).toISOString().slice(0, 10) : '',
    })
    setTaskDialogOpen(true)
  }

  function clearFilters() {
    setSearch('')
    setLeadStatusFilter('ALL')
    setOpportunityStageFilter('ALL')
    setTaskStatusFilter('ALL')
  }

  async function submitLead(options?: { openOpportunityAfterSave?: boolean }) {
    if (!leadForm.nombre.trim()) {
      alert('El nombre del lead es requerido.')
      return
    }

    setSavingLead(true)
    try {
      const isEditing = Boolean(editingLeadId)
      const leadDraft = {
        nombre: leadForm.nombre,
        empresaNombre: leadForm.empresaNombre,
        notes: leadForm.notes,
      }
      const json = await requestJson<Lead>(isEditing ? `/api/crm/leads/${editingLeadId}` : '/api/crm/leads', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(leadForm),
      })
      if (!json.success) {
        alert(json.error || (isEditing ? 'No se pudo actualizar el lead.' : 'No se pudo crear el lead.'))
        return
      }

      const savedLead = json.data
      await loadData()
      closeLeadDialog()

      if (options?.openOpportunityAfterSave && savedLead?.id) {
        openCreateOpportunityForLead({
          leadId: savedLead.id,
          leadName: leadDraft.nombre,
          companyName: leadDraft.empresaNombre,
          notes: leadDraft.notes,
        })
      }
    } finally {
      setSavingLead(false)
    }
  }

  async function submitOpportunity() {
    const productOrService = resolveProductServiceLabel(opportunityForm.productService, opportunityForm.productServiceOther)
    const nextAction = resolveNextActionLabel(opportunityForm.nextAction, opportunityForm.nextActionOther)
    const hasFollowUpInput = Boolean(opportunityForm.nextAction || opportunityForm.nextActionDueAt)

    if (!opportunityForm.leadId) {
      alert('El lead es obligatorio para crear la oportunidad.')
      return
    }

    if (!productOrService) {
      alert('Selecciona el producto o servicio de la oportunidad.')
      return
    }

    if (!opportunityForm.title.trim()) {
      alert('El título es obligatorio para la oportunidad.')
      return
    }

    if (!opportunityForm.assignedToUserId) {
      alert('Selecciona un responsable para la oportunidad.')
      return
    }

    if (hasFollowUpInput && (!nextAction || !opportunityForm.nextActionDueAt)) {
      alert('Completa la próxima acción y su fecha, o deja ambos campos vacíos.')
      return
    }

    setSavingOpportunity(true)
    try {
      const isEditing = Boolean(editingOpportunityId)
      const payload = {
        title: opportunityForm.title.trim(),
        description: buildOpportunityDescription({ productOrService, notes: opportunityForm.description }),
        leadId: opportunityForm.leadId,
        expectedValue: normalizeCurrencyInput(opportunityForm.expectedValue),
        expectedCloseAt: opportunityForm.expectedCloseAt,
        assignedToUserId: opportunityForm.assignedToUserId,
        ...(activePipelineStages.length > 0
          ? { pipelineId: activePipelineId || null, pipelineStageId: opportunityForm.pipelineStageId || null }
          : {}),
        ...(isEditing ? { stage: opportunityForm.stage } : {}),
      }
      const json = await requestJson<Opportunity>(isEditing ? `/api/crm/opportunities/${editingOpportunityId}` : '/api/crm/opportunities', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!json.success) {
        alert(json.error || (isEditing ? 'No se pudo actualizar la oportunidad.' : 'No se pudo crear la oportunidad.'))
        return
      }

      if (!isEditing && json.data?.id && nextAction && opportunityForm.nextActionDueAt) {
        const taskJson = await requestJson<Task>('/api/crm/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `${nextAction} · ${json.data.title}`,
            description: opportunityForm.description.trim() || `Seguimiento inicial para ${json.data.title}.`,
            dueAt: opportunityForm.nextActionDueAt,
            priority: 'NORMAL',
            opportunityId: json.data.id,
            leadId: opportunityForm.leadId,
            assignedToUserId: opportunityForm.assignedToUserId,
          }),
        })

        if (!taskJson.success) {
          await loadData()
          closeOpportunityDialog()
          alert(taskJson.error || 'La oportunidad se creó, pero no se pudo programar la próxima acción.')
          return
        }
      }

      await loadData()
      closeOpportunityDialog()
    } finally {
      setSavingOpportunity(false)
    }
  }

  async function updateOpportunityStage(opportunityId: string, stage: string, usePipelineStage = false) {
    const json = await requestJson<Opportunity>(`/api/crm/opportunities/${opportunityId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(usePipelineStage
        ? { pipelineId: activePipelineId || null, pipelineStageId: stage || null }
        : { stage: stage as OpportunityStage }),
    })
    if (!json.success) {
      alert(json.error || 'No se pudo actualizar la etapa de la oportunidad.')
      return false
    }
    await loadData()
    return true
  }

  function getStageOrderedIds(stage: OpportunityStage, currentOrder: Partial<Record<OpportunityStage, string[]>>) {
    const stageIds = opportunities.filter((row) => row.stage === stage).map((row) => row.id)
    const manualIds = currentOrder[stage] || []
    return [
      ...manualIds.filter((id) => stageIds.includes(id)),
      ...stageIds.filter((id) => !manualIds.includes(id)),
    ]
  }

  function reorderOpportunityCards(opportunityId: string, targetStage: OpportunityStage, beforeOpportunityId?: string | null) {
    const current = opportunities.find((row) => row.id === opportunityId)
    if (!current) return
    const sourceStage = (draggingOpportunityStage || current.stage) as OpportunityStage
    if (beforeOpportunityId === opportunityId) return

    setStageManualOrder((previous) => {
      const next = { ...previous }
      const sourceIds = getStageOrderedIds(sourceStage, previous).filter((id) => id !== opportunityId)
      const targetIdsBase = (sourceStage === targetStage ? sourceIds : getStageOrderedIds(targetStage, previous)).filter((id) => id !== opportunityId)
      const insertionIndex = beforeOpportunityId ? targetIdsBase.indexOf(beforeOpportunityId) : -1
      if (insertionIndex >= 0) targetIdsBase.splice(insertionIndex, 0, opportunityId)
      else targetIdsBase.push(opportunityId)
      next[sourceStage] = sourceIds
      next[targetStage] = targetIdsBase
      return next
    })
  }

  async function openOpportunityDealPanel(opportunity: Opportunity) {
    setOpportunityDealOpen(true)
    setOpportunityDealLoading(true)
    setActiveOpportunityDetail({ ...opportunity, description: '' })
    try {
      const json = await requestJson<OpportunityDetail>(`/api/crm/opportunities/${opportunity.id}`)
      if (json.success && json.data) {
        setActiveOpportunityDetail(json.data)
      }
    } finally {
      setOpportunityDealLoading(false)
    }
  }

  async function deleteOpportunity(opportunity: Opportunity) {
    if (!window.confirm(`¿Eliminar la oportunidad "${opportunity.title}"? Esta acción es irreversible. Se eliminarán la oportunidad y sus tareas y actividades vinculadas.`)) {
      return
    }
    setDeletingOpportunityId(opportunity.id)
    try {
      const json = await requestJson(`/api/crm/opportunities/${opportunity.id}`, { method: 'DELETE' })
      if (!json.success) {
        alert(json.error || 'No se pudo eliminar la oportunidad.')
        return
      }
      setOpportunityDealOpen(false)
      setActiveOpportunityDetail(null)
      await loadData()
    } catch (error) {
      alert(error instanceof Error ? error.message : 'No se pudo eliminar la oportunidad.')
    } finally {
      setDeletingOpportunityId(null)
    }
  }

  async function submitTask() {
    if (!taskForm.title.trim()) {
      alert('El título es requerido para la tarea.')
      return
    }

    if (!editingTaskId && !taskForm.leadId && !taskForm.opportunityId) {
      alert('Título y una relación (lead u oportunidad) son requeridos para la tarea.')
      return
    }

    setSavingTask(true)
    try {
      const isEditing = Boolean(editingTaskId)
      const json = await requestJson<Task>(isEditing ? `/api/crm/tasks/${editingTaskId}` : '/api/crm/tasks', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isEditing
          ? {
              title: taskForm.title,
              description: taskForm.description,
              status: taskForm.status,
              priority: taskForm.priority,
              dueAt: taskForm.dueAt,
            }
          : taskForm),
      })
      if (!json.success) {
        alert(json.error || (isEditing ? 'No se pudo actualizar la tarea.' : 'No se pudo crear la tarea.'))
        return
      }
      await loadData()
      closeTaskDialog()
    } finally {
      setSavingTask(false)
    }
  }

  async function completeTask(taskId: string) {
    const json = await requestJson<Task>(`/api/crm/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'DONE' }),
    })
    if (!json.success) {
      alert(json.error || 'No se pudo completar la tarea.')
      return
    }
    await loadData()
  }

  async function updateTaskStatus(taskId: string, status: TaskStatus) {
    const json = await requestJson<Task>(`/api/crm/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!json.success) {
      alert(json.error || 'No se pudo actualizar el estado de la tarea.')
      return
    }
    await loadData()
  }

  function handleOpportunityDragStart(opportunityId: string, event?: React.DragEvent<HTMLDivElement>) {
    const current = opportunities.find((row) => row.id === opportunityId)
    if (event?.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', opportunityId)
    }
    setDraggingOpportunityId(opportunityId)
    setDraggingOpportunityStage(current?.stage ?? null)
  }

  function handleOpportunityDragEnd() {
    setDraggingOpportunityId(null)
    setDraggingOpportunityStage(null)
    setDragTargetStage(null)
    setDragTargetOpportunityId(null)
  }

  async function handleOpportunityDrop(stage: string, beforeOpportunityId?: string | null) {
    if (!draggingOpportunityId) return

    const current = opportunities.find((row) => row.id === draggingOpportunityId)
    const boardActive = activePipelineStages.length > 0
    if (!boardActive) reorderOpportunityCards(draggingOpportunityId, stage as OpportunityStage, beforeOpportunityId)
    setDraggingOpportunityId(null)
    setDraggingOpportunityStage(null)
    setDragTargetStage(null)
    setDragTargetOpportunityId(null)
    if (!current) return
    const currentKey = boardActive ? (current.pipelineStageId || '') : current.stage
    if (currentKey === stage) return

    const success = await updateOpportunityStage(draggingOpportunityId, stage, boardActive)
    if (!success) await loadData()
  }

  const opportunityPipelineBoard = (
    <div
      className={
        isFocusedOpportunities
          ? 'h-[calc(100dvh-17rem)] min-h-[420px] w-full overflow-auto overscroll-contain pb-3'
          : 'w-full overflow-x-auto pb-2'
      }
    >
      <div className={isFocusedOpportunities ? 'flex min-h-full gap-4' : 'flex gap-4'}>
        {opportunitiesByStage.map((column) => (
                <Card
                  key={column.key}
                  className={`min-w-[220px] flex-1 overflow-hidden rounded-[24px] border-slate-200 bg-white shadow-[0_18px_40px_-34px_rgba(15,23,42,0.35)] transition-all ${dragTargetStage === column.key ? 'ring-2 ring-sky-400 shadow-[0_24px_50px_-30px_rgba(14,165,233,0.35)]' : ''}`}
                  onDragOver={(event) => {
                    event.preventDefault()
                    if (draggingOpportunityId) {
                      setDragTargetStage(column.key)
                      setDragTargetOpportunityId(null)
                    }
                  }}
                  onDragLeave={() => {
                    if (dragTargetStage === column.key) {
                      setDragTargetStage(null)
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault()
                    void handleOpportunityDrop(column.key, null)
                  }}
                >
                  <CardHeader className="border-b border-slate-200 px-3 pb-2.5 pt-3" style={{ backgroundColor: column.color || '#64748b', color: getReadableTextColor(column.color) }}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]" style={{ borderColor: withAlpha(getReadableTextColor(column.color), '33', 'rgba(255,255,255,0.2)'), backgroundColor: withAlpha(getReadableTextColor(column.color), '1f', 'rgba(255,255,255,0.12)'), color: getReadableTextColor(column.color) }}>
                          <CircleDot className="h-3 w-3" style={{ color: getReadableTextColor(column.color) }} />
                          {column.label}
                        </div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.12em]" style={{ color: withAlpha(getReadableTextColor(column.color), 'd9', 'rgba(255,255,255,0.85)') }}>
                          Oportunidades {column.items.length}
                        </p>
                        <CardDescription className="text-[11px]" style={{ color: withAlpha(getReadableTextColor(column.color), 'cc', 'rgba(255,255,255,0.8)') }}>{formatMoney(column.total, locale)} proyectado</CardDescription>
                      </div>
                      <div className="flex items-start gap-2">
                        <button
                          type="button"
                          className="flex h-9 w-9 items-center justify-center rounded-xl border bg-white/95 text-slate-900 shadow-sm transition hover:-translate-y-0.5"
                          style={{ borderColor: withAlpha(getReadableTextColor(column.color), '33', 'rgba(255,255,255,0.2)') }}
                          onClick={() => openCreateOpportunityDialog(column.key)}
                          title={`Nueva carta en ${column.label}`}
                          aria-label={`Nueva carta en ${column.label}`}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    {dragTargetStage === column.key ? (
                      <div className="mt-2 rounded-2xl border border-dashed border-sky-300 bg-sky-50/80 px-3 py-2 text-xs font-medium text-sky-700">
                        Suelta aquí para mover la oportunidad a {column.label.toLowerCase()}.
                      </div>
                    ) : null}
                  </CardHeader>
                  <CardContent className="space-y-2 p-2.5">
                    <button
                      type="button"
                      className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-800"
                      onClick={() => openCreateOpportunityDialog(column.key)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Agregar carta en {column.label.toLowerCase()}
                    </button>
                    {column.items.length === 0 ? (
                      <div className="rounded-[18px] border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-center">
                        <p className="text-xs font-medium text-slate-600">Sin oportunidades en esta etapa</p>
                        <p className="mt-1 text-[11px] leading-4 text-slate-500">Arrastra una tarjeta hasta aquí para actualizar el pipeline.</p>
                      </div>
                    ) : null}
                    {column.items.map((row) => {
                      const relationName = row.cliente?.nombre || row.lead?.nombre || 'Sin relación'
                      const origin = row.originKey && row.originLabel
                        ? { key: row.originKey, label: row.originLabel }
                        : row.lead?.source
                          ? getLeadSourceFallbackMeta(row.lead.source)
                          : null
                      return (
                        <div
                          key={row.id}
                          className={row.id === draggingOpportunityId
                            ? 'group relative rounded-[22px] border border-dashed border-sky-300 bg-sky-50/70 p-3.5 opacity-75'
                            : 'group relative rounded-[22px] border border-slate-200 bg-white p-3.5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md'}
                          draggable
                          onClick={() => void openOpportunityDealPanel(row)}
                          onDragStart={(event) => handleOpportunityDragStart(row.id, event)}
                          onDragEnd={handleOpportunityDragEnd}
                          onDragOver={(event) => {
                            event.preventDefault()
                            if (draggingOpportunityId) {
                              setDragTargetStage(column.key)
                              setDragTargetOpportunityId(row.id)
                            }
                          }}
                          onDrop={(event) => {
                            event.preventDefault()
                            void handleOpportunityDrop(column.key, row.id)
                          }}
                        >
                          <div className="space-y-3">
                            {dragTargetStage === column.key && dragTargetOpportunityId === row.id && draggingOpportunityId !== row.id ? (
                              <div className="rounded-full border border-dashed border-sky-300 bg-sky-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-700">
                                Insertar antes de esta tarjeta
                              </div>
                            ) : null}
                            <div className="flex items-start gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-950 text-[10px] font-semibold text-white shadow-sm">
                                {getInitials(relationName)}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-semibold leading-tight text-slate-950">{row.title}</p>
                                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{relationName}</p>
                                  </div>
                                  <div className="flex items-center gap-1 text-slate-400">
                                    <GripVertical className="h-3.5 w-3.5" />
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <div className="min-w-0">
                                {origin ? (
                                  <OriginBadge originKey={origin.key} label={origin.label} />
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                    Sin canal
                                  </span>
                                )}
                              </div>
                              <p className="shrink-0 text-xs font-semibold text-slate-950">{formatMoney(row.expectedValue, locale)}</p>
                            </div>

                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[22px] bg-slate-950/85 opacity-0 transition-opacity group-hover:opacity-100">
                              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-900">Abrir lead</span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </CardContent>
                </Card>
              ))}
      </div>
    </div>
  )

  const opportunityListBoard = (
    <Card className="rounded-[26px] border-slate-200 shadow-[0_20px_40px_-32px_rgba(15,23,42,0.32)]">
      <CardHeader className="border-b border-slate-100 pb-5">
        <CardTitle className="text-xl">Oportunidades ({filteredOpportunities.length})</CardTitle>
        <CardDescription>Pipeline comercial con valor esperado, probabilidad y acceso directo al cotizador.</CardDescription>
      </CardHeader>
      <CardContent className="p-4 md:p-5">
        <div className="space-y-3">
          {loading ? <p className="text-sm text-muted-foreground">Cargando...</p> : null}
          {!loading && filteredOpportunities.length === 0 ? <p className="text-sm text-muted-foreground">No hay oportunidades para mostrar.</p> : null}
          {filteredOpportunities.map((row) => {
            const riskMeta = getOpportunityRiskMeta(row)
            const score = getOpportunityScore(row)
            const origin = row.originKey && row.originLabel
              ? { key: row.originKey, label: row.originLabel }
              : row.lead?.source
                ? getLeadSourceFallbackMeta(row.lead.source)
                : null
            return <div key={row.id} className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,_#ffffff,_#fbfdff)] p-5 shadow-sm transition-shadow hover:shadow-md">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg font-semibold text-slate-900">{row.title}</span>
                    <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: `${getStageColor(row.stage) || '#f59e0b'}22`, color: getStageColor(row.stage) || '#b45309' }}>
                      {getStageLabel(row.stage)}
                    </span>
                    {origin ? <OriginBadge originKey={origin.key} label={origin.label} /> : null}
                  </div>
                  <p className="text-sm text-slate-600">{row.lead?.nombre || row.cliente?.nombre || 'Sin relación'} · cierre estimado {formatDate(row.expectedCloseAt, locale, 'Sin fecha')}</p>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                    <span>Actualizada: {formatDate(row.updatedAt, locale, naText)}</span>
                    <span>Probabilidad: {row.probabilityPct}%</span>
                    <span>Score: {score}/100</span>
                    <span className={`rounded-full border px-2.5 py-1 font-semibold ${riskMeta.className}`}>{riskMeta.label}</span>
                  </div>
                </div>
                <div className="min-w-[220px] rounded-2xl bg-slate-50 p-4 text-right">
                  <p className="text-xs uppercase tracking-wide text-slate-400">Valor esperado</p>
                  <p className="mt-2 text-2xl font-semibold text-slate-950">{formatMoney(row.expectedValue, locale)}</p>
                  {row.cotizacion ? (
                    <Button asChild variant="ghost" className="mt-3 h-auto p-0 text-sky-700 hover:text-sky-800">
                      <Link href={`/dashboard/cotizador?id=${row.cotizacion.id}`}>Abrir {row.cotizacion.numero}</Link>
                    </Button>
                  ) : row.cliente ? (
                    <Button asChild variant="ghost" className="mt-3 h-auto p-0 text-sky-700 hover:text-sky-800">
                      <Link href={`/dashboard/cotizador?crmOpportunityId=${row.id}&clienteId=${row.cliente.id}&opportunityTitle=${encodeURIComponent(row.title)}`}>
                        Crear cotización
                      </Link>
                    </Button>
                  ) : (
                    <p className="mt-3 text-xs text-amber-600">Convierte el lead a cliente para cotizar.</p>
                  )}
                  <Button variant="ghost" className="mt-2 h-auto p-0 text-slate-600 hover:text-slate-900" onClick={() => void openEditOpportunityDialog(row)}>Editar</Button>
                </div>
              </div>
            </div>
          })}
        </div>
      </CardContent>
    </Card>
  )

  const opportunitiesWorkspace = (
    <div className={isFocusedOpportunities ? 'space-y-5' : 'space-y-4 pt-4'}>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={activePipelineId ?? ''} onValueChange={selectActivePipeline}>
          <SelectTrigger className="h-9 w-[220px] rounded-xl">
            <SelectValue placeholder="Selecciona un tablero" />
          </SelectTrigger>
          <SelectContent>
            {pipelines.map((pipeline) => (
              <SelectItem key={pipeline.id} value={pipeline.id}>{pipeline.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" className="rounded-xl" onClick={openPipelineStageDialog} disabled={!activePipelineId}>
          <Settings2 className="mr-1.5 h-3.5 w-3.5" /> Etapas
        </Button>
        <Input type="date" value={oppDateFrom} onChange={(e) => setOppDateFrom(e.target.value)} className="h-9 w-[150px] rounded-xl" />
        <Input type="date" value={oppDateTo} onChange={(e) => setOppDateTo(e.target.value)} className="h-9 w-[150px] rounded-xl" />
        {!isFocusedOpportunities ? (
          <div className="ml-auto flex items-center gap-2">
            <Button variant={opportunityView === 'list' ? 'default' : 'outline'} className="rounded-xl" onClick={() => setOpportunityView('list')}>
              Lista
            </Button>
            <Button variant={opportunityView === 'pipeline' ? 'default' : 'outline'} className="rounded-xl" onClick={() => setOpportunityView('pipeline')}>
              Pipeline
            </Button>
          </div>
        ) : null}
      </div>

      {opportunityView === 'pipeline' ? opportunityPipelineBoard : null}
      {opportunityView === 'list' ? opportunityListBoard : null}
    </div>
  )

  const stagePaletteToolbar = (
    <Card className="rounded-[22px] border-slate-200 bg-white/92 shadow-[0_16px_30px_-28px_rgba(15,23,42,0.2)]">
      <CardContent className="flex flex-col gap-3 p-3 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-900">Paletas de cabecera</p>
          <p className="text-xs text-slate-500">Aplica colores sólidos para distinguir cada etapa con mayor contraste.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {STAGE_COLOR_PALETTES.map((palette) => {
            const isActive = activeStagePaletteId === palette.id
            const isSaving = savingPaletteId === palette.id
            return (
              <button
                key={palette.id}
                type="button"
                onClick={() => void applyPaletteAndSave(palette.id)}
                disabled={savingStages || Boolean(savingPaletteId)}
                className={`rounded-2xl border px-3 py-2 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${isActive ? 'border-slate-900 bg-slate-50 shadow-sm' : 'border-slate-200 bg-white'}`}
                title={palette.description}
              >
                <div className="flex items-center gap-1.5">
                  {visibleStageSettings.map((stage) => (
                    <span key={`${palette.id}-${stage.key}`} className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: palette.colors[stage.key] }} />
                  ))}
                </div>
                <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-700">{isSaving ? 'Aplicando...' : palette.label}</p>
              </button>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )

  const opportunityOptionsMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="h-10 w-10 rounded-xl border-slate-200 bg-white text-slate-700 shadow-sm">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Mostrar opciones del pipeline</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
        <DropdownMenuLabel className="px-2 py-1 text-xs uppercase tracking-[0.16em] text-slate-500">Opciones del pipeline</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={() => setOpportunityFiltersDialogOpen(true)}>
          Filtros
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={() => setOpportunityListDialogOpen(true)}>
          Lista
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={() => setOpportunityStageFilterDialogOpen(true)}>
          {currentOpportunityStageFilterLabel}
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={() => setOpportunityClearFiltersDialogOpen(true)}>
          Limpiar filtros
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={openPipelineStageDialog} disabled={!activePipelineId}>
          Configurar etapas
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={openPipelinesDialog}>
          Gestionar pipelines
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={() => setOpportunityRefreshDialogOpen(true)}>
          Refrescar
        </DropdownMenuItem>
        <DropdownMenuItem className="rounded-xl px-3 py-2 text-sm" onSelect={() => setOpportunityPaletteDialogOpen(true)}>
          Paletas de cabecera
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const activityFiltersCard = (
    <Card className="rounded-[26px] border-slate-200 bg-white/90 shadow-[0_20px_40px_-32px_rgba(15,23,42,0.35)]">
      <CardContent className="grid gap-2.5 p-3 md:grid-cols-4 md:p-4">
        <div className="grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
          <Label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Estado lead</Label>
          <Select value={leadStatusFilter} onValueChange={(value) => setLeadStatusFilter(value as 'ALL' | LeadStatus)}>
            <SelectTrigger className="h-9 rounded-lg border-slate-200 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todos</SelectItem>
              {LEAD_STATUS_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
          <Label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Etapa oportunidad</Label>
          <Select value={opportunityStageFilter} onValueChange={(value) => setOpportunityStageFilter(value as 'ALL' | OpportunityStage)}>
            <SelectTrigger className="h-9 rounded-lg border-slate-200 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas</SelectItem>
              {stageSettings.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5">
          <Label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Estado tarea</Label>
          <Select value={taskStatusFilter} onValueChange={(value) => setTaskStatusFilter(value as 'ALL' | TaskStatus)}>
            <SelectTrigger className="h-9 rounded-lg border-slate-200 bg-white"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Todas</SelectItem>
              {TASK_STATUS_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-2.5">
          <Button variant="outline" className="h-9 w-full rounded-lg border-slate-200 bg-white" onClick={clearFilters}>Limpiar filtros</Button>
        </div>
      </CardContent>
    </Card>
  )

  const prioritiesCard = (
    <Card className="rounded-[26px] border-slate-200 bg-white/95 shadow-[0_20px_44px_-34px_rgba(15,23,42,0.3)]">
      <CardHeader className="border-b border-slate-100 pb-4">
        <CardTitle className="text-base">Prioridades de hoy</CardTitle>
        <CardDescription>Vista rápida para que el equipo comercial sepa dónde actuar primero sin recorrer todas las vistas del embudo.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
        {priorities.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.action}
            className={`grid gap-2 rounded-2xl border p-3 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${item.tone}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] opacity-70">{item.title}</p>
                <p className="mt-2 text-2xl font-semibold">{item.count}</p>
              </div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-current/10 bg-white/70 text-xs font-semibold">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="text-sm leading-5 opacity-80">{item.hint}</p>
          </button>
        ))}
      </CardContent>
    </Card>
  )

  const taskOptionsMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="rounded-2xl border-slate-200 bg-white/85 text-slate-700">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Mostrar opciones de actividades</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5">
        <DropdownMenuLabel className="px-2 py-1 text-xs uppercase tracking-[0.16em] text-slate-500">Vista rápida</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem
          checked={taskUtilityPanels.filters}
          onCheckedChange={(checked) => setTaskUtilityPanels((current) => ({ ...current, filters: Boolean(checked) }))}
          className="rounded-xl px-3 py-2 text-sm"
        >
          Mostrar filtros
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={taskUtilityPanels.priorities}
          onCheckedChange={(checked) => setTaskUtilityPanels((current) => ({ ...current, priorities: Boolean(checked) }))}
          className="rounded-xl px-3 py-2 text-sm"
        >
          Mostrar prioridades
        </DropdownMenuCheckboxItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const tasksBoard = (
    <Card className="rounded-[26px] border-slate-200 shadow-[0_20px_40px_-32px_rgba(15,23,42,0.32)]">
      <CardHeader className="border-b border-slate-100 pb-5">
        <CardTitle className="text-xl">Actividades ({tasks.length})</CardTitle>
        <CardDescription>Actividades comerciales que empujan captación y pipeline sin mezclar ambas lógicas.</CardDescription>
      </CardHeader>
      <CardContent className="p-4 md:p-5">
        <div className="space-y-3">
          {loading ? <p className="text-sm text-muted-foreground">Cargando...</p> : null}
          {!loading && tasks.length === 0 ? <p className="text-sm text-muted-foreground">No hay actividades para mostrar.</p> : null}
          {tasks.map((task) => {
            const origin = task.originKey && task.originLabel
              ? { key: task.originKey, label: task.originLabel }
              : task.lead?.originKey && task.lead?.originLabel
                ? { key: task.lead.originKey, label: task.lead.originLabel }
                : task.lead?.source
                  ? getLeadSourceFallbackMeta(task.lead.source)
                  : null
            return (
              <div key={task.id} className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,_#ffffff,_#fbfdff)] p-5 shadow-sm transition-shadow hover:shadow-md">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-semibold text-slate-900">{task.title}</span>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700">{task.status}</span>
                      <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-violet-700">{task.priority}</span>
                      {origin ? <OriginBadge originKey={origin.key} label={origin.label} /> : null}
                    </div>
                    <p className="text-sm text-slate-600">{task.opportunity?.title || task.lead?.nombre || 'Sin relación'} · vence {formatDate(task.dueAt, locale, 'Sin fecha')}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {task.status !== 'DONE' ? (
                      <Button variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={() => void completeTask(task.id)}>Marcar hecha</Button>
                    ) : null}
                    {task.status === 'DONE' ? (
                      <Button variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={() => void updateTaskStatus(task.id, 'OPEN')}>Reabrir</Button>
                    ) : null}
                    {task.status !== 'CANCELED' ? (
                      <Button variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={() => void updateTaskStatus(task.id, 'CANCELED')}>Cancelar</Button>
                    ) : null}
                    <Button variant="ghost" className="rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900" onClick={() => openEditTaskDialog(task)}>Editar</Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )

  return (
    <div className="space-y-4.5 pb-4">
      {isFocusedOpportunities ? (
        <>
          <CrmNegotiationsPageHeader
            breadcrumbs={[
              { label: 'Inicio', href: '/dashboard' },
              { label: 'CRM', href: '/dashboard/crm' },
              { label: 'Pipeline' },
            ]}
            title="Oportunidades y pipeline comercial"
          />

          <CrmNegotiationsTabs
            right={
              <>
                <div className="relative min-w-0 flex-1 sm:w-64 lg:w-80">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar oportunidad, lead o cliente..." className="h-9 pl-8 text-sm" />
                </div>
                {opportunityOptionsMenu}
              </>
            }
          />

          <section className="space-y-3">
            {opportunityPipelineBoard}

            {focusedOpportunityTab === 'list' ? opportunityListBoard : null}
          </section>
        </>
      ) : isFocusedTasks ? (
        <>
          <CrmNegotiationsPageHeader
            breadcrumbs={[
              { label: 'Inicio', href: '/dashboard' },
              { label: 'CRM', href: '/dashboard/crm' },
              { label: 'Actividades' },
            ]}
            title="Actividades y seguimiento comercial"
            actions={
              <>
                {taskOptionsMenu}
              </>
            }
          />
          <CrmNegotiationsTabs />

          {taskUtilityPanels.filters ? activityFiltersCard : null}
          {taskUtilityPanels.priorities ? prioritiesCard : null}

          {tasksBoard}
        </>
      ) : (
        <>
          <section className="overflow-hidden rounded-[24px] border border-slate-200 bg-[radial-gradient(circle_at_top_left,_rgba(14,116,144,0.18),_transparent_32%),linear-gradient(135deg,_#fffdf8_0%,_#f8fbff_48%,_#f2f7f4_100%)] shadow-[0_22px_52px_-36px_rgba(15,23,42,0.3)]">
            <div className="grid gap-5 p-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)] xl:items-start lg:p-6">
              <div className="space-y-3">
                <ErpBreadcrumbs
                  items={[
                    { label: 'Inicio', href: '/dashboard' },
                    { label: 'CRM' },
                  ]}
                />
                <div className="space-y-1.5">
                  <h1 className="max-w-2xl text-2xl font-semibold tracking-tight text-slate-950 lg:text-3xl">Un solo embudo comercial: captación, pipeline y seguimiento.</h1>
                  <p className="max-w-2xl text-[13px] leading-5 text-slate-600">La lógica sigue separada entre leads y oportunidades, pero la operación se lee como un mismo flujo: captar, calificar, convertir y cerrar con contexto ERP.</p>
                </div>
                <div className="flex flex-col gap-2">
                  <div className="relative min-w-0 max-w-xl flex-1">
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por lead, oportunidad o cliente..." className="h-10 rounded-xl border-slate-200 bg-white/90 pr-4 shadow-sm" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" className="h-9 rounded-xl border-sky-200 bg-sky-50/80 px-4 text-sky-800 hover:bg-sky-100">
                      <Link href="/dashboard/crm/leads">Bandeja de leads</Link>
                    </Button>
                    <Button asChild variant="outline" className="h-9 rounded-xl border-emerald-200 bg-emerald-50/80 px-4 text-emerald-800 hover:bg-emerald-100">
                      <Link href="/dashboard/crm/chatbot">Panel chatbot</Link>
                    </Button>
                    <Button asChild variant="outline" className="h-9 rounded-xl border-slate-200 bg-white/80 px-4">
                      <Link href="/dashboard/crm/integraciones">Automatización</Link>
                    </Button>
                    <Button variant="outline" className="h-9 rounded-xl border-slate-200 bg-white/80 px-4" onClick={openStageDialog}>Configurar pipeline</Button>
                    <Button variant="outline" className="h-9 rounded-xl border-slate-200 bg-white/80 px-4" onClick={() => void loadData()}>Refrescar</Button>
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3 xl:self-start">
                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white/85 p-3.5 shadow-sm backdrop-blur">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Captación activa</p>
                  <p className="mt-2.5 text-2xl font-semibold text-slate-950">{stats.activeLeads}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Prospectos todavía en calificación.</p>
                </div>
                <div className="min-w-0 rounded-xl border border-emerald-200/80 bg-[linear-gradient(180deg,_rgba(236,253,245,0.95),_rgba(255,255,255,0.9))] p-3.5 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">Pipeline estimado</p>
                  <p className="mt-2.5 text-2xl font-semibold text-emerald-950">{formatMoney(stats.pipelineValue, locale)}</p>
                  <p className="mt-1 text-xs leading-5 text-emerald-700/80">Valor proyectado de oportunidades activas.</p>
                </div>
                <div className="min-w-0 rounded-xl border border-amber-200/80 bg-[linear-gradient(180deg,_rgba(255,251,235,0.96),_rgba(255,255,255,0.9))] p-3.5 shadow-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700">Tareas abiertas</p>
                  <p className="mt-2.5 text-2xl font-semibold text-amber-950">{stats.openTasks}</p>
                  <p className="mt-1 text-xs leading-5 text-amber-700/80">Pendientes que requieren acción del equipo.</p>
                </div>
                <div className="sm:col-span-3 min-w-0 rounded-xl border border-slate-200/80 bg-white/85 p-3.5 shadow-sm backdrop-blur">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Origen principal de captación</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {topOrigins.length === 0 ? <span className="text-xs text-slate-500">Sin datos de origen aún.</span> : null}
                    {topOrigins.map((item) => <span key={item.label} className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">{item.label} · {item.count}</span>)}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {stagePaletteToolbar}

          {activityFiltersCard}

          {prioritiesCard}
        </>
      )}

      {!isFocusedOpportunities && !isFocusedTasks ? (
      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as 'leads' | 'opportunities' | 'tasks')}>
        <div className="space-y-3">
          <div className="grid gap-2.5 rounded-[24px] border border-slate-200 bg-white/90 p-3.5 shadow-[0_18px_36px_-30px_rgba(15,23,42,0.25)] md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-[linear-gradient(180deg,_#ffffff,_#fbfdff)] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">01 · Captación</p>
              <p className="mt-2 text-sm font-semibold text-slate-950">Leads aún en validación comercial.</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">Aquí se limpia origen, datos, prioridad y se decide si el prospecto merece pasar al pipeline.</p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-[linear-gradient(180deg,_rgba(236,253,245,0.92),_#ffffff)] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">02 · Pipeline</p>
              <p className="mt-2 text-sm font-semibold text-slate-950">Oportunidades con valor, probabilidad y cierre.</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">Aquí vive la configuración del pipeline, el forecast y la conexión con cotizaciones.</p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-[linear-gradient(180deg,_rgba(255,251,235,0.95),_#ffffff)] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-700">03 · Seguimiento</p>
              <p className="mt-2 text-sm font-semibold text-slate-950">Tareas y pendientes que mueven el embudo.</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">No compite con captación ni pipeline: sirve para ejecutar lo que cada etapa exige.</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <TabsList className="h-auto rounded-2xl border border-slate-200 bg-slate-50 p-1">
              <TabsTrigger value="leads" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm">Captación</TabsTrigger>
              <TabsTrigger value="opportunities" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm">Pipeline</TabsTrigger>
              <TabsTrigger value="tasks" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm">Seguimiento</TabsTrigger>
            </TabsList>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" className="rounded-xl border-sky-200 bg-sky-50/80 text-sky-800 hover:bg-sky-100">
              <Link href="/dashboard/crm/leads">Bandeja de leads</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-xl border-slate-200 bg-white">
              <Link href="/dashboard/crm/negociaciones/calendario">Calendario</Link>
            </Button>
            {canAccessAnyChat ? <Button asChild variant="outline" className="rounded-xl border-slate-200 bg-white">
              <Link href="/dashboard/chat">Conversaciones</Link>
            </Button> : null}
            <Button asChild variant="outline" className="rounded-xl border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100">
              <Link href="/dashboard/crm/chatbot">Mensajes chatbot</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-xl border-slate-200 bg-white">
              <Link href="/dashboard/crm/integraciones">Automatización</Link>
            </Button>
            <Button variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={openCreateLeadDialog}>Nuevo prospecto</Button>
            <Button className="rounded-xl bg-slate-950 text-white hover:bg-slate-800" onClick={openCreateTaskDialog}>Nuevo seguimiento</Button>
          </div>
          </div>
        </div>

        <TabsContent value="leads" className="space-y-4 pt-4">
          <Card className="rounded-[26px] border-slate-200 bg-white/95 shadow-[0_20px_40px_-32px_rgba(15,23,42,0.28)]">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base">Cola de captación priorizada</CardTitle>
              <CardDescription>Prospectos que todavía están en calificación y ya piden una llamada, mensaje o tarea por falta de contacto reciente.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
              {leadFollowUpQueue.length === 0 ? <p className="text-sm text-slate-500">No hay leads sin contacto relevante en este momento.</p> : null}
              {leadFollowUpQueue.map(({ lead, daysWithoutTouch, priority }) => (
                <div key={lead.id} className="rounded-2xl border border-slate-200 bg-[linear-gradient(180deg,#ffffff,#fbfdff)] p-3.5 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link href={`/dashboard/crm/leads/${lead.id}`} className="text-sm font-semibold text-sky-700 hover:text-sky-800 hover:underline">
                        {lead.nombre}
                      </Link>
                      <p className="mt-1 text-xs text-slate-500">{lead.empresaNombre || lead.email || lead.telefono || 'Sin dato principal'}</p>
                    </div>
                    <span className={priority === 'alta' ? 'rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-rose-700' : priority === 'media' ? 'rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-700' : 'rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-700'}>
                      {priority}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">{daysWithoutTouch} d sin contacto</span>
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">{lead._count?.opportunities ?? 0} oportunidades</span>
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">{lead._count?.tasks ?? 0} tareas</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild variant="outline" className="h-8 rounded-full px-3 text-xs">
                      <Link href={`/dashboard/crm/agenda?leadId=${lead.id}`}>Agendar</Link>
                    </Button>
                    <Button variant="outline" className="h-8 rounded-full px-3 text-xs" onClick={() => void openEditLeadDialog(lead)}>
                      Editar
                    </Button>
                    <Button
                      variant="outline"
                      className="h-8 rounded-full px-3 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => void deleteLead(lead)}
                    >
                      Eliminar
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-[26px] border-slate-200 shadow-[0_20px_40px_-32px_rgba(15,23,42,0.32)]">
            <CardHeader className="border-b border-slate-100 pb-5">
              <CardTitle className="text-xl">Captación ({leads.length})</CardTitle>
              <CardDescription>Prospectos comerciales en pre-calificación, con acceso rápido al detalle, timeline y paso al pipeline.</CardDescription>
            </CardHeader>
            <CardContent className="p-4 md:p-5">
              <div className="space-y-3">
                {loading ? <p className="text-sm text-muted-foreground">Cargando...</p> : null}
                {!loading && leads.length === 0 ? <p className="text-sm text-muted-foreground">No hay leads para mostrar.</p> : null}
                {leads.map((lead) => {
                  const origin = lead.originKey && lead.originLabel ? { key: lead.originKey, label: lead.originLabel } : getLeadSourceFallbackMeta(lead.source)
                  const duplicateSignals = leadDuplicateSignals.get(lead.id) || []
                  const activeOpportunity = activeOpportunityByLeadId.get(lead.id)
                  return (
                    <div key={lead.id} className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,_#ffffff,_#fbfdff)] p-5 shadow-sm transition-shadow hover:shadow-md">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/dashboard/crm/leads/${lead.id}`} className="text-lg font-semibold text-sky-700 hover:text-sky-800 hover:underline">
                              {lead.nombre}
                            </Link>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700">{lead.status}</span>
                            <OriginBadge originKey={origin.key} label={origin.label} />
                          </div>
                          <div className="grid gap-1 text-sm text-slate-600 md:grid-cols-2">
                            <p>{lead.empresaNombre || 'Sin empresa'} · {lead.email || lead.telefono || lead.ciudad || naText}</p>
                            <p>Última actividad: {formatDate(lead.lastActivityAt || lead.createdAt, locale, naText)}</p>
                          </div>
                          {duplicateSignals.length ? (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {duplicateSignals.map((signal) => (
                                <span key={signal} className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                                  {signal}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 lg:flex-nowrap">
                          <div className="grid min-w-[132px] grid-cols-[auto_1fr] items-center gap-x-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Oportunidades</p>
                            <p className="text-base font-semibold text-slate-900">{lead._count?.opportunities ?? 0}</p>
                          </div>
                          <div className="grid min-w-[108px] grid-cols-[auto_1fr] items-center gap-x-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Tareas</p>
                            <p className="text-base font-semibold text-slate-900">{lead._count?.tasks ?? 0}</p>
                          </div>
                          <Button
                            variant="ghost"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sky-700 hover:bg-sky-50 hover:text-sky-800"
                            asChild
                          >
                            <Link href={`/dashboard/crm/agenda?leadId=${lead.id}`}>
                              Agendar
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            className="h-10 rounded-xl border border-slate-200 px-3 text-sky-700 hover:bg-sky-50 hover:text-sky-800"
                            onClick={() => void openEditLeadDialog(lead)}
                          >
                            Editar prospecto
                          </Button>
                          <Button
                            variant={activeOpportunity ? 'outline' : 'default'}
                            className={activeOpportunity ? 'h-10 rounded-xl border-emerald-200 bg-emerald-50 px-3 text-emerald-800 hover:bg-emerald-100' : 'h-10 rounded-xl bg-slate-950 px-3 text-white hover:bg-slate-800'}
                            onClick={() => openLeadInPipeline(lead)}
                          >
                            {activeOpportunity ? 'Abrir en pipeline' : 'Promover a pipeline'}
                          </Button>
                          <Button
                            variant="ghost"
                            className="h-10 rounded-xl border border-rose-200 px-3 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => void deleteLead(lead)}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="opportunities">{opportunitiesWorkspace}</TabsContent>

        <TabsContent value="tasks" className="space-y-4 pt-4">
          <CrmNegotiationsTabs className="mb-1" />
          {tasksBoard}
        </TabsContent>
      </Tabs>
      ) : null}

      <Dialog open={pipelinesDialogOpen} onOpenChange={setPipelinesDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Gestionar pipelines</DialogTitle>
            <DialogDescription>
              Crea, consulta y elimina los embudos comerciales de tu empresa. El pipeline por defecto no se puede eliminar.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-[1fr_auto]">
              <div className="grid gap-2">
                <Input
                  className="h-9 text-sm"
                  placeholder="Nombre del pipeline"
                  value={pipelineName}
                  onChange={(event) => setPipelineName(event.target.value)}
                />
                <Input
                  className="h-9 text-sm"
                  placeholder="Descripción (opcional)"
                  value={pipelineDescription}
                  onChange={(event) => setPipelineDescription(event.target.value)}
                />
              </div>
              <Button className="h-9 self-end rounded-xl" disabled={creatingPipeline} onClick={() => void createPipeline()}>
                {creatingPipeline ? 'Creando…' : 'Crear'}
              </Button>
            </div>

            <div className="space-y-2">
              {pipelinesLoading ? <p className="text-sm text-slate-500">Cargando pipelines…</p> : null}
              {!pipelinesLoading && pipelines.length === 0 ? (
                <p className="text-sm text-slate-500">No hay pipelines configurados.</p>
              ) : null}
              {pipelines.map((pipeline) => (
                <div key={pipeline.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{pipeline.name}</p>
                      {pipeline.isDefault ? (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                          Predeterminado
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {pipeline.description || 'Sin descripción'} · {pipeline.opportunitiesCount ?? 0} oportunidades
                    </p>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={Boolean(pipeline.isDefault) || deletingPipelineId === pipeline.id}
                    onClick={() => void deletePipeline(pipeline)}
                  >
                    {deletingPipelineId === pipeline.id ? 'Eliminando…' : 'Eliminar'}
                  </Button>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPipelinesDialogOpen(false)}>
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityDealOpen} onOpenChange={setOpportunityDealOpen}>
        <DialogContent className="ml-auto h-[100vh] max-h-[100vh] w-full max-w-2xl rounded-none rounded-l-[30px] border-l border-slate-200 bg-white/98 p-0 shadow-[0_28px_80px_-30px_rgba(15,23,42,0.38)] sm:max-w-2xl">
          <div className="flex h-full min-h-0 flex-col">
            <DialogHeader className="border-b border-slate-100 bg-[linear-gradient(180deg,#ffffff,#f8fbff)] px-6 py-5">
              <DialogTitle>Oportunidad en foco</DialogTitle>
              <DialogDescription>Consulta el contexto completo del negocio sin abandonar el pipeline.</DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {opportunityDealLoading && !activeOpportunityDetail ? <p className="text-sm text-slate-500">Cargando oportunidad...</p> : null}
              {activeOpportunityDetail ? (
                <div className="space-y-5">
                  <div className="rounded-[26px] border border-slate-200 bg-[linear-gradient(180deg,#ffffff,#fbfdff)] p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-2xl font-semibold text-slate-950">{activeOpportunityDetail.title}</span>
                          <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: `${getStageColor(activeOpportunityDetail.stage) || '#64748b'}22`, color: getStageColor(activeOpportunityDetail.stage) || '#475569' }}>
                            {getStageLabel(activeOpportunityDetail.stage)}
                          </span>
                          {activeOpportunityDetail.originKey && activeOpportunityDetail.originLabel ? <OriginBadge originKey={activeOpportunityDetail.originKey} label={activeOpportunityDetail.originLabel} /> : null}
                        </div>
                        <p className="mt-2 text-sm text-slate-600">{activeOpportunityDetail.cliente?.nombre || activeOpportunityDetail.lead?.nombre || 'Sin relación principal'}</p>
                      </div>
                      <div className={`rounded-2xl border px-3 py-2 ${getProbabilitySurface(activeOpportunityDetail.probabilityPct)}`}>
                        <p className="text-[11px] uppercase tracking-[0.14em]">Probabilidad</p>
                        <p className="mt-1 text-base font-semibold">{activeOpportunityDetail.probabilityPct}%</p>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl bg-slate-50 p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Valor esperado</p>
                        <p className="mt-2 text-2xl font-semibold text-slate-950">{formatMoney(activeOpportunityDetail.expectedValue, locale)}</p>
                      </div>
                      <div className="rounded-2xl bg-slate-50 p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">Cierre estimado</p>
                        <p className="mt-2 text-base font-semibold text-slate-950">{formatDate(activeOpportunityDetail.expectedCloseAt, locale, 'Sin fecha')}</p>
                        <p className="mt-1 text-xs text-slate-500">{getDaysToCloseLabel(activeOpportunityDetail.expectedCloseAt, locale)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-[24px] border border-slate-200 bg-white p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Relación comercial</p>
                      <div className="mt-3 space-y-2 text-sm text-slate-700">
                        <p><span className="font-semibold text-slate-950">Lead:</span> {activeOpportunityDetail.lead?.nombre || 'No asociado'}</p>
                        <p><span className="font-semibold text-slate-950">Cliente:</span> {activeOpportunityDetail.cliente?.nombre || 'No convertido'}</p>
                        <p><span className="font-semibold text-slate-950">Responsable:</span> {activeOpportunityDetail.assignedTo?.name || activeOpportunityDetail.assignedTo?.email || 'Sin asignar'}</p>
                      </div>
                    </div>
                    <div className="rounded-[24px] border border-slate-200 bg-white p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Actividad vinculada</p>
                      <div className="mt-3 space-y-2 text-sm text-slate-700">
                        <p><span className="font-semibold text-slate-950">Tareas:</span> {activeOpportunityDetail._count?.tasks ?? 0}</p>
                        <p><span className="font-semibold text-slate-950">Actividades:</span> {activeOpportunityDetail._count?.activities ?? 0}</p>
                        <p><span className="font-semibold text-slate-950">Actualización:</span> {formatDate(activeOpportunityDetail.updatedAt, locale, naText)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[24px] border border-slate-200 bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Descripción de la oportunidad</p>
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{activeOpportunityDetail.description?.trim() || 'Todavía no hay una descripción detallada para esta oportunidad.'}</p>
                  </div>

                  <div className="rounded-[24px] border border-slate-200 bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Cotización</p>
                    {activeOpportunityDetail.cotizacion ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
                        <div>
                          <p className="text-sm font-semibold text-slate-950">{activeOpportunityDetail.cotizacion.numero}</p>
                          <p className="mt-1 text-sm text-slate-600">Estado {activeOpportunityDetail.cotizacion.estado} · Total {formatMoney(activeOpportunityDetail.cotizacion.total, locale)}</p>
                        </div>
                        <Button asChild className="rounded-xl">
                          <Link href={`/dashboard/cotizador?id=${activeOpportunityDetail.cotizacion.id}`}>Abrir cotización</Link>
                        </Button>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm text-slate-600">Esta oportunidad aún no tiene cotización enlazada.</p>
                    )}
                  </div>

                  <CrmLinkedFilesPanel
                    entityType="OPPORTUNITY"
                    entityId={activeOpportunityDetail.id}
                    title="Repositorio de la oportunidad"
                    emptyLabel="Todavía no hay archivos compartidos o vinculados a esta oportunidad."
                  />
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 px-6 py-4">
              {activeOpportunityDetail ? (
                <>
                  <Button variant="outline" className="rounded-xl" onClick={() => void openEditOpportunityDialog(activeOpportunityDetail)}>
                    Editar oportunidad
                  </Button>
                  <Button
                    variant="outline"
                    className="rounded-xl text-rose-700 hover:text-rose-800"
                    disabled={deletingOpportunityId === activeOpportunityDetail.id}
                    onClick={() => void deleteOpportunity(activeOpportunityDetail)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    {deletingOpportunityId === activeOpportunityDetail.id ? 'Eliminando…' : 'Eliminar'}
                  </Button>
                </>
              ) : null}
              <Button variant="outline" className="rounded-xl" onClick={() => setOpportunityDealOpen(false)}>
                Cerrar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={leadDialogOpen} onOpenChange={(open) => { if (open) setLeadDialogOpen(true); else closeLeadDialog() }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingLeadId ? 'Editar lead' : 'Nuevo lead'}</DialogTitle>
            <DialogDescription>{editingLeadId ? 'Actualiza la información comercial del prospecto y, si aplica, envíalo directo al pipeline desde aquí.' : 'Registra un prospecto para iniciar el seguimiento comercial.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Nombre</Label>
              <Input value={leadForm.nombre} onChange={(e) => setLeadForm((prev) => ({ ...prev, nombre: e.target.value }))} />
            </div>
            <div className="grid gap-2">
              <Label>Empresa</Label>
              <Input value={leadForm.empresaNombre} onChange={(e) => setLeadForm((prev) => ({ ...prev, empresaNombre: e.target.value }))} />
            </div>
            {leadFormDuplicateSignals.length ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-sm text-amber-900 md:col-span-2">
                <p className="font-semibold">Posible duplicado detectado</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {leadFormDuplicateSignals.map((signal) => <span key={signal} className="rounded-full border border-amber-200 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800">{signal}</span>)}
                </div>
              </div>
            ) : null}
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Documento</Label>
                <Input value={leadForm.documento} onChange={(e) => setLeadForm((prev) => ({ ...prev, documento: e.target.value }))} />
              </div>
              <div className="grid gap-2">
                <Label>Email</Label>
                <Input value={leadForm.email} onChange={(e) => setLeadForm((prev) => ({ ...prev, email: e.target.value }))} />
              </div>
              <div className="grid gap-2">
                <Label>Teléfono</Label>
                <Input value={leadForm.telefono} onChange={(e) => setLeadForm((prev) => ({ ...prev, telefono: e.target.value }))} placeholder={phonePlaceholder} />
              </div>
              <div className="grid gap-1.5">
                <Label>WhatsApp / Celular</Label>
                <Input value={leadForm.celular} onChange={(e) => setLeadForm((prev) => ({ ...prev, celular: e.target.value }))} placeholder={whatsappPlaceholder} />
                <p className="text-xs text-muted-foreground">Incluye el indicativo del país. Ejemplo: +57 300 123 4567.</p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Estado</Label>
                <Select value={leadForm.status} onValueChange={(value) => setLeadForm((prev) => ({ ...prev, status: value as LeadStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LEAD_STATUS_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Ciudad</Label>
                <Input value={leadForm.ciudad} onChange={(e) => setLeadForm((prev) => ({ ...prev, ciudad: e.target.value }))} />
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Fuente</Label>
                <Select value={leadForm.source} onValueChange={(value) => setLeadForm((prev) => ({ ...prev, source: value as LeadSource }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LEAD_SOURCE_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Notas</Label>
              <Textarea value={leadForm.notes} onChange={(e) => setLeadForm((prev) => ({ ...prev, notes: e.target.value }))} rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeLeadDialog}>Cancelar</Button>
            {editingLeadId ? (
              <Button variant="outline" onClick={() => void submitLead({ openOpportunityAfterSave: true })} disabled={savingLead}>
                {savingLead ? 'Guardando...' : 'Guardar y pasar a pipeline'}
              </Button>
            ) : null}
            <Button onClick={() => void submitLead()} disabled={savingLead}>{savingLead ? 'Guardando...' : editingLeadId ? 'Guardar cambios' : 'Crear lead'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityDialogOpen} onOpenChange={(open) => { if (open) setOpportunityDialogOpen(true); else closeOpportunityDialog() }}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-hidden p-0">
          <DialogHeader className="border-b border-slate-100 px-6 py-5">
            <DialogTitle>{editingOpportunityId ? 'Editar oportunidad' : 'Nueva oportunidad'}</DialogTitle>
            <DialogDescription>{editingOpportunityId ? 'Actualiza responsable, etapa, valor estimado y notas iniciales.' : 'Asocia la oportunidad a un lead existente y registra solo la información comercial esencial.'}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[calc(90vh-148px)] overflow-y-auto px-6 py-5">
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Título</Label>
              <Input value={opportunityForm.title} onChange={(e) => { setOpportunityTitleTouched(true); setOpportunityForm((prev) => ({ ...prev, title: e.target.value })) }} placeholder="Diseño web - Empresa ABC" />
              {suggestedOpportunityTitle ? <p className="text-xs text-slate-500">Sugerencia: {suggestedOpportunityTitle}</p> : <p className="text-xs text-slate-500">Formato sugerido: [Producto/Servicio] - [Empresa]</p>}
            </div>
            {!editingOpportunityId ? (
              <div className="grid gap-3">
                <div className="grid gap-2">
                  <Label>Lead *</Label>
                  <Select value={opportunityForm.leadId} onValueChange={(value) => setOpportunityForm((prev) => ({ ...prev, leadId: value }))}>
                    <SelectTrigger><SelectValue placeholder="Selecciona un lead" /></SelectTrigger>
                    <SelectContent>
                      {leads.map((lead) => <SelectItem key={lead.id} value={lead.id}>{formatLeadOptionLabel(lead)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {selectedLeadSourceLabel ? <p className="text-xs text-slate-500">Fuente heredada del lead: {selectedLeadSourceLabel}</p> : null}
              </div>
            ) : (
              <div className="grid gap-2">
                <Label>Lead vinculado</Label>
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">{selectedOpportunityLead ? formatLeadOptionLabel(selectedOpportunityLead) : 'Lead no disponible'}</div>
                {selectedLeadSourceLabel ? <p className="text-xs text-slate-500">Fuente heredada del lead: {selectedLeadSourceLabel}</p> : null}
              </div>
            )}
            <div className="grid gap-2">
              <Label>Producto / Servicio *</Label>
              <Select value={opportunityForm.productService || '__none__'} onValueChange={(value) => setOpportunityForm((prev) => ({ ...prev, productService: value === '__none__' ? '' : value as ProductServiceOption }))}>
                <SelectTrigger><SelectValue placeholder="Selecciona producto o servicio" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Selecciona producto o servicio</SelectItem>
                  {PRODUCT_SERVICE_OPTIONS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
                </SelectContent>
              </Select>
              {opportunityForm.productService === 'Otro' ? (
                <Input value={opportunityForm.productServiceOther} onChange={(e) => setOpportunityForm((prev) => ({ ...prev, productServiceOther: e.target.value }))} placeholder="Especifica el producto o servicio" />
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Valor estimado *</Label>
                <Input value={formatCurrencyInput(opportunityForm.expectedValue, locale)} onChange={(e) => setOpportunityForm((prev) => ({ ...prev, expectedValue: normalizeCurrencyInput(e.target.value) }))} placeholder="$ 0" inputMode="numeric" />
              </div>
              <div className="grid gap-2">
                <Label>Fecha estimada de cierre</Label>
                <Input type="date" value={opportunityForm.expectedCloseAt} onChange={(e) => setOpportunityForm((prev) => ({ ...prev, expectedCloseAt: e.target.value }))} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Responsable *</Label>
                <Select value={opportunityForm.assignedToUserId || '__none__'} onValueChange={(value) => setOpportunityForm((prev) => ({ ...prev, assignedToUserId: value === '__none__' ? '' : value }))}>
                  <SelectTrigger><SelectValue placeholder="Selecciona un responsable" /></SelectTrigger>
                  <SelectContent>
                    {assignees.map((assignee) => <SelectItem key={assignee.id} value={assignee.id}>{assignee.name || assignee.email || assignee.id}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {editingOpportunityId ? (
                <div className="grid gap-2">
                  <Label>Etapa</Label>
                  <Select value={opportunityForm.stage} onValueChange={(value) => setOpportunityForm((prev) => ({ ...prev, stage: value as OpportunityStage, probabilityPct: String(getStageProbabilityPct(value as OpportunityStage)) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {stageSettings.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="grid gap-2">
                  <Label>Etapa inicial</Label>
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">Nuevo</div>
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Próxima acción</Label>
                <Select value={opportunityForm.nextAction || '__none__'} onValueChange={(value) => setOpportunityForm((prev) => ({ ...prev, nextAction: value === '__none__' ? '' : value as NextActionOption }))}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar acción" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Seleccionar acción</SelectItem>
                    {NEXT_ACTION_OPTIONS.map((option) => <SelectItem key={option} value={option}>{option}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Fecha próxima acción</Label>
                <Input type="date" value={opportunityForm.nextActionDueAt} onChange={(e) => setOpportunityForm((prev) => ({ ...prev, nextActionDueAt: e.target.value }))} />
              </div>
            </div>
            {opportunityForm.nextAction === 'Otro' ? (
              <div className="grid gap-2">
                <Label>Especifica la próxima acción</Label>
                <Input value={opportunityForm.nextActionOther} onChange={(e) => setOpportunityForm((prev) => ({ ...prev, nextActionOther: e.target.value }))} placeholder="Describe la gestión a realizar" />
              </div>
            ) : null}
            <div className="grid gap-2">
              <Label>Probabilidad automática</Label>
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">{getStageProbabilityPct(opportunityForm.stage)}%</div>
            </div>
            <div className="grid gap-2">
              <Label>Notas iniciales</Label>
              <Textarea value={opportunityForm.description} onChange={(e) => setOpportunityForm((prev) => ({ ...prev, description: e.target.value }))} rows={4} placeholder="Información relevante de la oportunidad..." />
            </div>
          </div>
          </div>
          <DialogFooter className="border-t border-slate-100 px-6 py-4">
            <Button variant="outline" onClick={closeOpportunityDialog}>Cancelar</Button>
            <Button onClick={() => void submitOpportunity()} disabled={savingOpportunity}>{savingOpportunity ? 'Guardando...' : editingOpportunityId ? 'Guardar cambios' : 'Crear oportunidad'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={taskDialogOpen} onOpenChange={(open) => { if (open) setTaskDialogOpen(true); else closeTaskDialog() }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTaskId ? 'Editar tarea' : 'Nueva tarea'}</DialogTitle>
            <DialogDescription>{editingTaskId ? 'Actualiza prioridad, vencimiento o descripción de la tarea.' : 'Agenda una acción comercial ligada a un lead u oportunidad.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Título</Label>
              <Input value={taskForm.title} onChange={(e) => setTaskForm((prev) => ({ ...prev, title: e.target.value }))} />
            </div>
            {!editingTaskId ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label>Lead</Label>
                  <Select value={taskForm.leadId || '__none__'} onValueChange={(value) => setTaskForm((prev) => ({ ...prev, leadId: value === '__none__' ? '' : value }))}>
                    <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Sin lead</SelectItem>
                      {leads.map((lead) => <SelectItem key={lead.id} value={lead.id}>{lead.nombre}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Oportunidad</Label>
                  <Select value={taskForm.opportunityId || '__none__'} onValueChange={(value) => setTaskForm((prev) => ({ ...prev, opportunityId: value === '__none__' ? '' : value }))}>
                    <SelectTrigger><SelectValue placeholder="Opcional" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">Sin oportunidad</SelectItem>
                      {opportunities.map((row) => <SelectItem key={row.id} value={row.id}>{row.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : null}
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
              <div className="grid gap-2">
                <Label>Estado</Label>
                <Select value={taskForm.status} onValueChange={(value) => setTaskForm((prev) => ({ ...prev, status: value as TaskStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TASK_STATUS_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Prioridad</Label>
                <Select value={taskForm.priority} onValueChange={(value) => setTaskForm((prev) => ({ ...prev, priority: value as TaskPriority }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TASK_PRIORITY_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label>Vence</Label>
                <Input type="date" value={taskForm.dueAt} onChange={(e) => setTaskForm((prev) => ({ ...prev, dueAt: e.target.value }))} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Descripción</Label>
              <Textarea value={taskForm.description} onChange={(e) => setTaskForm((prev) => ({ ...prev, description: e.target.value }))} rows={4} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeTaskDialog}>Cancelar</Button>
            <Button onClick={() => void submitTask()} disabled={savingTask}>{savingTask ? 'Guardando...' : editingTaskId ? 'Guardar cambios' : 'Crear tarea'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={stageDialogOpen} onOpenChange={setStageDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-hidden p-0">
          <DialogHeader className="border-b border-slate-100 px-6 py-5">
            <DialogTitle>Configurar pipeline</DialogTitle>
            <DialogDescription>Define el nombre, orden y color de cada etapa comercial para esta empresa.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[calc(90vh-148px)] overflow-y-auto px-6 py-5">
          <div className="grid gap-3 py-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3">
              <p className="text-sm font-semibold text-slate-900">Paletas rápidas</p>
              <p className="mt-1 text-xs text-slate-500">Puedes aplicar una base y luego ajustar cada color manualmente.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {STAGE_COLOR_PALETTES.map((palette) => (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => setStageDrafts((current) => applyStagePalette(current, palette))}
                    className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
                    title={palette.description}
                  >
                    <div className="flex items-center gap-1.5">
                      {visibleStageSettings.map((stage) => (
                        <span key={`${palette.id}-dialog-${stage.key}`} className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: palette.colors[stage.key] }} />
                      ))}
                    </div>
                    <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-700">{palette.label}</p>
                  </button>
                ))}
              </div>
            </div>
            {stageDrafts
              .slice()
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((stage) => (
                <div key={stage.key} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[140px_1fr_120px_110px] sm:items-end">
                  <div className="grid gap-2">
                    <Label>Clave</Label>
                    <Input value={stage.key} disabled />
                  </div>
                  <div className="grid gap-2">
                    <Label>Nombre visible</Label>
                    <Input value={stage.label} onChange={(e) => updateStageDraft(stage.key, { label: e.target.value })} />
                  </div>
                  <div className="grid gap-2">
                    <Label>Orden</Label>
                    <Input type="number" value={stage.sortOrder} onChange={(e) => updateStageDraft(stage.key, { sortOrder: Number(e.target.value) || 0 })} />
                  </div>
                  <div className="grid gap-2">
                    <Label>Color</Label>
                    <Input type="color" value={stage.color || '#64748b'} onChange={(e) => updateStageDraft(stage.key, { color: e.target.value })} />
                  </div>
                </div>
              ))}
          </div>
          </div>
          <DialogFooter className="border-t border-slate-100 px-6 py-4">
            <Button variant="outline" onClick={() => setStageDialogOpen(false)}>Cancelar</Button>
            <Button onClick={() => void submitStageSettings()} disabled={savingStages}>{savingStages ? 'Guardando...' : 'Guardar pipeline'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={pipelineStageDialogOpen} onOpenChange={setPipelineStageDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-hidden p-0">
          <DialogHeader className="border-b border-slate-100 px-6 py-5">
            <DialogTitle>Etapas del tablero</DialogTitle>
            <DialogDescription>Agrega, elimina, reordena, activa/desactiva, renombra o recolorea las etapas de este pipeline.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[calc(90vh-148px)] overflow-y-auto px-6 py-5">
            <div className="space-y-3">
              {pipelineStageDrafts
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((stage, index) => (
                  <div key={stage.key} className="rounded-lg border p-3">
                    <div className="grid gap-3 sm:grid-cols-[1fr_120px_110px] sm:items-end">
                      <div className="grid gap-2">
                        <Label>Nombre</Label>
                        <Input value={stage.label} onChange={(e) => updatePipelineStageDraft(stage.key, { label: e.target.value })} />
                      </div>
                      <div className="grid gap-2">
                        <Label>Orden</Label>
                        <Input type="number" value={stage.sortOrder} onChange={(e) => updatePipelineStageDraft(stage.key, { sortOrder: Number(e.target.value) || 0 })} />
                      </div>
                      <div className="grid gap-2">
                        <Label>Color</Label>
                        <Input type="color" value={stage.color || '#64748b'} onChange={(e) => updatePipelineStageDraft(stage.key, { color: e.target.value })} />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-1.5">
                        <Button type="button" variant="outline" size="icon" className="h-8 w-8" disabled={index === 0} onClick={() => movePipelineStageDraft(index, -1)} title="Subir etapa">
                          <ChevronUp className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="outline" size="icon" className="h-8 w-8" disabled={index === pipelineStageDrafts.length - 1} onClick={() => movePipelineStageDraft(index, 1)} title="Bajar etapa">
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                        <span className="ml-1 text-[11px] font-semibold text-slate-400">{index + 1}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => togglePipelineStageEnabled(stage.key)}
                          title={stage.enabled === false ? 'Etapa oculta. Clic para mostrar.' : 'Etapa visible. Clic para ocultar.'}
                          className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition"
                          style={{ backgroundColor: stage.enabled === false ? '#e2e8f0' : '#10b981' }}
                        >
                          <span
                            className="inline-block h-4 w-4 transform rounded-full bg-white shadow transition"
                            style={{ transform: stage.enabled === false ? 'translateX(0.25rem)' : 'translateX(1.5rem)' }}
                          />
                        </button>
                        <Button type="button" variant="ghost" size="icon" onClick={() => removePipelineStageDraft(stage.key)} title="Eliminar etapa">
                          <Trash2 className="h-4 w-4 text-rose-600" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              <Button type="button" variant="outline" size="sm" onClick={addPipelineStageDraft}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Agregar etapa
              </Button>
            </div>
          </div>
          <DialogFooter className="border-t border-slate-100 px-6 py-4">
            <Button variant="outline" onClick={() => setPipelineStageDialogOpen(false)}>Cancelar</Button>
            <Button onClick={() => void persistPipelineStages()} disabled={savingPipelineStages}>{savingPipelineStages ? 'Guardando...' : 'Guardar etapas'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityFiltersDialogOpen} onOpenChange={setOpportunityFiltersDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Filtros</DialogTitle>
            <DialogDescription>Define si quieres una vista compacta solo con pipeline o una vista extendida para trabajar además con la lista.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <button type="button" onClick={() => setFocusedOpportunityTab('filters')} className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${focusedOpportunityTab === 'filters' ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white'}`}>
              <p className="text-sm font-semibold text-slate-900">Modo filtros</p>
              <p className="mt-1 text-sm text-slate-500">Deja visible solo el pipeline para una lectura más limpia.</p>
            </button>
            <button type="button" onClick={() => setFocusedOpportunityTab('list')} className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm ${focusedOpportunityTab === 'list' ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white'}`}>
              <p className="text-sm font-semibold text-slate-900">Modo lista</p>
              <p className="mt-1 text-sm text-slate-500">Muestra debajo del pipeline la lista detallada de oportunidades.</p>
            </button>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpportunityFiltersDialogOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityListDialogOpen} onOpenChange={setOpportunityListDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Lista</DialogTitle>
            <DialogDescription>Controla la lista complementaria de oportunidades que aparece debajo del pipeline.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-semibold text-slate-900">Estado actual</p>
              <p className="mt-1 text-sm text-slate-500">{focusedOpportunityTab === 'list' ? 'La lista está visible.' : 'La lista está oculta.'}</p>
            </div>
          </div>
          <DialogFooter>
            {focusedOpportunityTab === 'list' ? (
              <Button variant="outline" onClick={() => { setFocusedOpportunityTab('filters'); setOpportunityListDialogOpen(false) }}>Ocultar lista</Button>
            ) : (
              <Button onClick={() => { setFocusedOpportunityTab('list'); setOpportunityListDialogOpen(false) }}>Mostrar lista</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityStageFilterDialogOpen} onOpenChange={setOpportunityStageFilterDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Etapa visible</DialogTitle>
            <DialogDescription>Filtra el pipeline por la etapa comercial que quieres revisar.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-2">
              <Label>Etapa</Label>
              <Select value={opportunityStageFilter} onValueChange={(value) => setOpportunityStageFilter(value as 'ALL' | OpportunityStage)}>
                <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-white text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Todas</SelectItem>
                  {visibleStageSettings.map((item) => <SelectItem key={item.key} value={item.key}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpportunityStageFilterDialogOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityClearFiltersDialogOpen} onOpenChange={setOpportunityClearFiltersDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Limpiar filtros</DialogTitle>
            <DialogDescription>Esto restaurará la búsqueda y los filtros del pipeline a su estado base.</DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Se quitarán el texto de búsqueda y la etapa seleccionada.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpportunityClearFiltersDialogOpen(false)}>Cancelar</Button>
            <Button onClick={() => { clearFilters(); setOpportunityClearFiltersDialogOpen(false) }}>Limpiar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityRefreshDialogOpen} onOpenChange={setOpportunityRefreshDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Refrescar pipeline</DialogTitle>
            <DialogDescription>Vuelve a consultar oportunidades, leads, tareas, etapas, responsables y métricas del panel.</DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Úsalo cuando quieras traer datos recientes sin recargar toda la página.
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpportunityRefreshDialogOpen(false)}>Cancelar</Button>
            <Button onClick={() => { void loadData(); setOpportunityRefreshDialogOpen(false) }}>Refrescar ahora</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={opportunityPaletteDialogOpen} onOpenChange={setOpportunityPaletteDialogOpen}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Paletas de cabecera</DialogTitle>
            <DialogDescription>Aplica una paleta sólida para diferenciar mejor las etapas del pipeline.</DialogDescription>
          </DialogHeader>
          <div className="py-2">
            {stagePaletteToolbar}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpportunityPaletteDialogOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
