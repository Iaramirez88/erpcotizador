import { Bot, FileText, MessageCircle, PhoneCall } from 'lucide-react'
import { getCrmOriginMeta, type CrmOriginKey } from '@/lib/crm-origin'
import { ORIGIN_BRAND_LOGOS } from '@/components/crm/crm-brand-logos'

type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'LOST' | 'CONVERTED'
type LeadSource = 'WEB' | 'REFERIDO' | 'WHATSAPP' | 'LLAMADA' | 'IMPORT' | 'OTRO'
type OpportunityStage = 'NEW' | 'QUALIFIED' | 'PROPOSAL' | 'NEGOTIATION' | 'WON' | 'LOST'
type TaskStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'CANCELED'
type TaskPriority = 'LOW' | 'NORMAL' | 'HIGH'
type ProductServiceOption = 'ERP + CRM' | 'Página web' | 'Ecommerce' | 'SEO / Posicionamiento' | 'Google Ads' | 'Diseño gráfico' | 'Artículos publicitarios' | 'Dotaciones' | 'Impresión' | 'Otro'
type NextActionOption = 'Llamar' | 'Enviar WhatsApp' | 'Enviar correo' | 'Agendar reunión' | 'Preparar propuesta' | 'Presentar propuesta' | 'Hacer seguimiento' | 'Otro'

type StageSetting = {
  key: OpportunityStage
  label: string
  color?: string | null
  sortOrder: number
}

type PipelineStageDef = {
  key: string
  label: string
  color?: string | null
  sortOrder: number
  kind?: string | null
  enabled?: boolean
}

type StagePalette = {
  id: string
  label: string
  description: string
  colors: Record<OpportunityStage, string>
}

type Lead = {
  id: string
  nombre: string
  empresaNombre?: string | null
  documento?: string | null
  email?: string | null
  telefono?: string | null
  celular?: string | null
  status: LeadStatus
  source: LeadSource
  originKey?: CrmOriginKey
  originLabel?: string
  ciudad?: string | null
  lastActivityAt?: string | null
  createdAt: string
  ownerUser?: { id: string; name?: string | null; email?: string | null } | null
  convertedCliente?: { id: string; nombre: string; documento: string } | null
  _count?: { opportunities: number; activities: number; tasks: number }
}

type Opportunity = {
  id: string
  title: string
  stage: OpportunityStage
  pipelineId?: string | null
  pipelineStageId?: string | null
  expectedValue: number
  probabilityPct: number
  expectedCloseAt?: string | null
  updatedAt: string
  originKey?: CrmOriginKey
  originLabel?: string
  lead?: { id: string; nombre: string; status: LeadStatus; source?: LeadSource } | null
  cliente?: { id: string; nombre: string; documento: string } | null
  cotizacion?: { id: string; numero: string; estado: string; total: number } | null
  assignedTo?: { id: string; name?: string | null; email?: string | null } | null
  _count?: { activities: number; tasks: number }
}

type Task = {
  id: string
  title: string
  description?: string | null
  status: TaskStatus
  priority: TaskPriority
  originKey?: CrmOriginKey | null
  originLabel?: string | null
  dueAt?: string | null
  completedAt?: string | null
  createdAt: string
  leadId?: string | null
  opportunityId?: string | null
  assignedTo?: { id: string; name?: string | null; email?: string | null } | null
  lead?: { id: string; nombre: string; source?: LeadSource; originKey?: CrmOriginKey | null; originLabel?: string | null } | null
  opportunity?: { id: string; title: string; stage: OpportunityStage } | null
}

type JsonResponse<T> = { success?: boolean; data?: T; error?: string }

type Assignee = {
  id: string
  name?: string | null
  email?: string | null
}

type LeadDetail = Lead & {
  notes?: string | null
}

type OpportunityDetail = Opportunity & {
  description?: string | null
}

type PipelineRow = {
  id: string
  name: string
  description?: string | null
  isDefault?: boolean
  active?: boolean
  opportunitiesCount?: number
  leadsCount?: number
  stages?: PipelineStageDef[]
}

const LEAD_SOURCE_OPTIONS: LeadSource[] = ['WEB', 'REFERIDO', 'WHATSAPP', 'LLAMADA', 'IMPORT', 'OTRO']
const LEAD_STATUS_OPTIONS: LeadStatus[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'LOST', 'CONVERTED']
const DEFAULT_STAGE_SETTINGS: StageSetting[] = [
  { key: 'NEW', label: 'Nuevo', color: '#64748b', sortOrder: 10 },
  { key: 'QUALIFIED', label: 'Calificada', color: '#0f766e', sortOrder: 20 },
  { key: 'PROPOSAL', label: 'Propuesta', color: '#2563eb', sortOrder: 30 },
  { key: 'NEGOTIATION', label: 'Negociación', color: '#d97706', sortOrder: 40 },
  { key: 'WON', label: 'Ganada', color: '#16a34a', sortOrder: 50 },
  { key: 'LOST', label: 'Perdida', color: '#dc2626', sortOrder: 60 },
]
const TASK_STATUS_OPTIONS: TaskStatus[] = ['OPEN', 'DONE', 'CANCELED']
const TASK_PRIORITY_OPTIONS: TaskPriority[] = ['LOW', 'NORMAL', 'HIGH']
const PRODUCT_SERVICE_OPTIONS: ProductServiceOption[] = ['ERP + CRM', 'Página web', 'Ecommerce', 'SEO / Posicionamiento', 'Google Ads', 'Diseño gráfico', 'Artículos publicitarios', 'Dotaciones', 'Impresión', 'Otro']
const NEXT_ACTION_OPTIONS: NextActionOption[] = ['Llamar', 'Enviar WhatsApp', 'Enviar correo', 'Agendar reunión', 'Preparar propuesta', 'Presentar propuesta', 'Hacer seguimiento', 'Otro']
const DEFAULT_STAGE_BY_CREATION: OpportunityStage = 'NEW'
const STAGE_PROBABILITY_MAP: Record<OpportunityStage, number> = {
  NEW: 10,
  QUALIFIED: 30,
  PROPOSAL: 60,
  NEGOTIATION: 80,
  WON: 100,
  LOST: 0,
}
const OPPORTUNITY_PRODUCT_PREFIX = 'Producto/Servicio:'
const OPPORTUNITY_NOTES_PREFIX = 'Notas iniciales:'
const STAGE_COLOR_PALETTES: StagePalette[] = [
  {
    id: 'clasico',
    label: 'Clásica',
    description: 'Tonos firmes y separados para lectura rápida.',
    colors: {
      NEW: '#334155',
      QUALIFIED: '#0f766e',
      PROPOSAL: '#1d4ed8',
      NEGOTIATION: '#b45309',
      WON: '#15803d',
      LOST: '#b91c1c',
    },
  },
  {
    id: 'ejecutiva',
    label: 'Ejecutiva',
    description: 'Más sobria, útil para equipos que quieren menor saturación.',
    colors: {
      NEW: '#475569',
      QUALIFIED: '#0369a1',
      PROPOSAL: '#4338ca',
      NEGOTIATION: '#c2410c',
      WON: '#166534',
      LOST: '#991b1b',
    },
  },
  {
    id: 'vibrante',
    label: 'Vibrante',
    description: 'Mayor contraste para distinguir columnas de inmediato.',
    colors: {
      NEW: '#1f2937',
      QUALIFIED: '#0d9488',
      PROPOSAL: '#2563eb',
      NEGOTIATION: '#ea580c',
      WON: '#16a34a',
      LOST: '#dc2626',
    },
  },
  {
    id: 'pastel-firme',
    label: 'Pastel firme',
    description: 'Color diferenciable con un look más suave.',
    colors: {
      NEW: '#64748b',
      QUALIFIED: '#0f766e',
      PROPOSAL: '#4f46e5',
      NEGOTIATION: '#d97706',
      WON: '#059669',
      LOST: '#e11d48',
    },
  },
]

function normalizeStageSettings(stageSettings: StageSetting[] | null | undefined) {
  const source = Array.isArray(stageSettings) && stageSettings.length ? stageSettings : DEFAULT_STAGE_SETTINGS
  const uniqueStages = new Map<OpportunityStage, StageSetting>()

  for (const stage of [...source].sort((left, right) => left.sortOrder - right.sortOrder)) {
    if (!uniqueStages.has(stage.key)) {
      uniqueStages.set(stage.key, stage)
    }
  }

  return Array.from(uniqueStages.values())
}

function formatMoney(value: number | null | undefined, locale: string) {
  const amount = typeof value === 'number' ? value : 0
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)
  } catch {
    return String(amount)
  }
}

function formatDate(value: string | null | undefined, locale: string, fallback: string) {
  if (!value) return fallback
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  } catch {
    return String(value)
  }
}

function summarizeOpportunityNeed(notes: string | null | undefined) {
  const normalized = (notes || '').replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  const firstChunk = normalized.split(/[.!?]/).map((item) => item.trim()).find(Boolean) || normalized
  return firstChunk.slice(0, 72).trim()
}

function getStageProbabilityPct(stage: OpportunityStage) {
  return STAGE_PROBABILITY_MAP[stage] ?? 0
}

function normalizeCurrencyInput(value: string) {
  const digits = value.replace(/[^\d]+/g, '')
  if (!digits) return '0'
  return digits.replace(/^0+(?=\d)/, '') || '0'
}

function formatCurrencyInput(value: string, locale: string) {
  return formatMoney(Number(normalizeCurrencyInput(value)), locale)
}

function formatLeadPhonePreview(value: string | null | undefined) {
  const digits = normalizeLeadPhone(value)
  if (!digits) return ''
  if (digits.length === 10) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
  if (digits.length === 7) return `${digits.slice(0, 3)} ${digits.slice(3)}`
  return digits
}

function formatLeadOptionLabel(lead: Lead) {
  const company = (lead.empresaNombre || '').trim()
  const contact = lead.nombre.trim()
  const phone = formatLeadPhonePreview(lead.celular || lead.telefono)
  const companySegment = company && company.toLowerCase() !== contact.toLowerCase() ? `${company} — ` : ''
  const trailingSegment = phone || lead.email || 'Sin teléfono'
  return `${companySegment}${contact} — ${trailingSegment}`
}

function resolveProductServiceLabel(productService: ProductServiceOption | '', productServiceOther: string) {
  if (productService === 'Otro') return productServiceOther.trim()
  return productService
}

function resolveNextActionLabel(nextAction: NextActionOption | '', nextActionOther: string) {
  if (nextAction === 'Otro') return nextActionOther.trim()
  return nextAction
}

function buildOpportunityTitleSuggestion(args: { lead: Lead | null; productOrService: string }) {
  const productOrService = args.productOrService.trim()
  if (!productOrService || !args.lead) return ''
  const company = (args.lead.empresaNombre || '').trim()
  const contact = args.lead.nombre.trim()
  const counterparty = company || contact
  return counterparty ? `${productOrService} - ${counterparty}` : productOrService
}

function buildOpportunityDescription(args: { productOrService: string; notes: string }) {
  const parts = [`${OPPORTUNITY_PRODUCT_PREFIX} ${args.productOrService.trim()}`]
  const notes = args.notes.trim()
  if (notes) {
    parts.push('', OPPORTUNITY_NOTES_PREFIX, notes)
  }
  return parts.join('\n')
}

function parseOpportunityDescription(value: string | null | undefined) {
  const raw = (value || '').trim()
  if (!raw) return { productOrService: '', notes: '' }

  const lines = raw.split(/\r?\n/)
  const firstLine = lines[0]?.trim() || ''
  if (!firstLine.startsWith(OPPORTUNITY_PRODUCT_PREFIX)) {
    return { productOrService: '', notes: raw }
  }

  const productOrService = firstLine.slice(OPPORTUNITY_PRODUCT_PREFIX.length).trim()
  const notesStartIndex = lines.findIndex((line) => line.trim() === OPPORTUNITY_NOTES_PREFIX)
  const notes = notesStartIndex >= 0
    ? lines.slice(notesStartIndex + 1).join('\n').trim()
    : lines.slice(1).join('\n').trim()

  return { productOrService, notes }
}

function withAlpha(color: string | null | undefined, alphaHex: string, fallback: string) {
  const raw = typeof color === 'string' ? color.trim() : ''
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return `${raw}${alphaHex}`
  return fallback
}

function getReadableTextColor(color: string | null | undefined) {
  const raw = typeof color === 'string' ? color.trim() : ''
  if (!/^#[0-9a-fA-F]{6}$/.test(raw)) return '#ffffff'
  const red = parseInt(raw.slice(1, 3), 16)
  const green = parseInt(raw.slice(3, 5), 16)
  const blue = parseInt(raw.slice(5, 7), 16)
  const brightness = ((red * 299) + (green * 587) + (blue * 114)) / 1000
  return brightness > 160 ? '#0f172a' : '#ffffff'
}

function applyStagePalette(stageList: StageSetting[], palette: StagePalette) {
  return stageList.map((stage) => ({
    ...stage,
    color: palette.colors[stage.key] || stage.color || '#64748b',
  }))
}

function detectStagePaletteId(stageList: StageSetting[]) {
  for (const palette of STAGE_COLOR_PALETTES) {
    const matches = stageList.every((stage) => (stage.color || '').toLowerCase() === (palette.colors[stage.key] || '').toLowerCase())
    if (matches) return palette.id
  }
  return 'custom'
}

function getInitials(value: string | null | undefined) {
  const source = (value || '').trim()
  if (!source) return 'CRM'
  const parts = source.split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map((item) => item[0]?.toUpperCase() || '').join('') || 'CRM'
}

function getLeadSourceFallbackMeta(source: LeadSource) {
  return getCrmOriginMeta({ source })
}

function getOriginTone(originKey: CrmOriginKey) {
  if (originKey === 'EMAIL_GMAIL' || originKey === 'EMAIL_OUTLOOK') return 'bg-amber-100 text-amber-800'
  if (originKey === 'CHATBOT_WEB') return 'bg-emerald-100 text-emerald-800'
  if (originKey === 'FORM_WEB') return 'bg-sky-100 text-sky-800'
  if (originKey === 'WHATSAPP') return 'bg-green-100 text-green-800'
  if (originKey === 'LEAD_TIKTOK' || originKey === 'LEAD_YOUTUBE' || originKey === 'MESSENGER_FACEBOOK' || originKey === 'INSTAGRAM_DM') return 'bg-fuchsia-100 text-fuchsia-800'
  if (originKey === 'PHONE_CALL') return 'bg-orange-100 text-orange-800'
  if (originKey === 'REFERRAL') return 'bg-violet-100 text-violet-800'
  if (originKey === 'IMPORT') return 'bg-slate-200 text-slate-800'
  return 'bg-slate-100 text-slate-700'
}

function OriginBadge({ originKey, label }: { originKey: CrmOriginKey; label: string }) {
  const BrandLogo = ORIGIN_BRAND_LOGOS[originKey]
  const Icon = BrandLogo ?? (originKey === 'FORM_WEB'
    ? FileText
    : originKey === 'CHATBOT_WEB'
      ? Bot
      : originKey === 'PHONE_CALL'
        ? PhoneCall
        : MessageCircle)

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${getOriginTone(originKey)}`}>
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  )
}

function getDaysToCloseLabel(value: string | null | undefined, locale: string) {
  if (!value) return 'Sin fecha de cierre'
  const target = new Date(value)
  if (Number.isNaN(target.getTime())) return formatDate(value, locale, 'Sin fecha')
  const now = new Date()
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / 86400000)
  if (diffDays < 0) return `Vencida hace ${Math.abs(diffDays)} d`
  if (diffDays === 0) return 'Cierra hoy'
  if (diffDays === 1) return 'Cierra mañana'
  return `Cierra en ${diffDays} d`
}

function getProbabilitySurface(probabilityPct: number) {
  if (probabilityPct >= 75) return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  if (probabilityPct >= 45) return 'bg-amber-50 text-amber-700 border-amber-200'
  return 'bg-slate-100 text-slate-700 border-slate-200'
}

function getOpportunityScore(opportunity: Opportunity) {
  let score = 0
  if (opportunity.probabilityPct >= 70) score += 35
  else if (opportunity.probabilityPct >= 45) score += 20
  else score += 8

  if ((opportunity.expectedValue || 0) >= 10000000) score += 25
  else if ((opportunity.expectedValue || 0) >= 3000000) score += 16
  else if ((opportunity.expectedValue || 0) > 0) score += 8

  if (opportunity.cotizacion?.id) score += 15
  if ((opportunity._count?.activities || 0) >= 3) score += 10
  if ((opportunity._count?.tasks || 0) >= 1) score += 5

  if (opportunity.expectedCloseAt) {
    const closeTime = new Date(opportunity.expectedCloseAt).getTime()
    const diffDays = Math.ceil((closeTime - Date.now()) / 86400000)
    if (!Number.isNaN(diffDays) && diffDays <= 7) score += 10
  }

  return Math.max(0, Math.min(100, score))
}

function getOpportunityRiskMeta(opportunity: Opportunity) {
  const score = getOpportunityScore(opportunity)
  const updatedAt = new Date(opportunity.updatedAt).getTime()
  const stale = !Number.isNaN(updatedAt) && updatedAt < (Date.now() - (1000 * 60 * 60 * 24 * 5))
  const overdue = opportunity.expectedCloseAt ? new Date(opportunity.expectedCloseAt).getTime() < Date.now() : false

  if (overdue || (opportunity.probabilityPct < 45 && stale)) {
    return { label: 'Riesgo alto', className: 'border-rose-200 bg-rose-50 text-rose-700' }
  }
  if (score >= 70 && !stale) {
    return { label: 'Saludable', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
  }
  return { label: 'Riesgo medio', className: 'border-amber-200 bg-amber-50 text-amber-700' }
}

function getLeadFollowUpPriority(lead: Lead) {
  const lastTouch = new Date(lead.lastActivityAt || lead.createdAt).getTime()
  const daysWithoutTouch = Number.isNaN(lastTouch) ? 0 : Math.max(0, Math.floor((Date.now() - lastTouch) / 86400000))
  if (daysWithoutTouch >= 5) return 'alta'
  if (daysWithoutTouch >= 2) return 'media'
  return 'baja'
}

function normalizeLeadMatchValue(value: string | null | undefined) {
  return (value || '').trim().toLowerCase()
}

function normalizeLeadPhone(value: string | null | undefined) {
  return (value || '').replace(/[^\d]+/g, '')
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<JsonResponse<T>> {
  const res = await fetch(url, init)
  return (await res.json().catch(() => ({}))) as JsonResponse<T>
}
export type {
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
}

export {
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
}

