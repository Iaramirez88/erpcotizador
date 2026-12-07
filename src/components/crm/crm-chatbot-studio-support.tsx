import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AArrowDown, AArrowUp, AlertTriangle, Bell, Bold, Bot, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Clock3, Copy, GitBranch, GripVertical, Heading1, Heading2, History, Info, Italic, List, ListOrdered, Loader2, PanelLeftClose, PanelLeftOpen, Pilcrow, Plus, Redo2, Save, Smile, Sparkles, Trash2, Type, Underline, Undo2, Users, Variable, Wand2, Zap } from 'lucide-react'
import { ErpPageHero } from '@/components/dashboard/erp-page-chrome'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { InfoHint } from '@/components/ui/info-hint'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { RowActionsMenu } from '@/components/ui/row-actions-menu'
import {
  getDefaultChatbotFlowStages,
  getDefaultChatbotQuickActionAutomationConfig,
  getDefaultChatbotQuickActions,
  isHumanHandoffStage,
  type ChatbotQuickActionAutomationConfig,
  type ChatbotFlowNextField,
  type ChatbotFlowResponseMatchMode,
  type ChatbotFlowResponseOption,
  type ChatbotFlowStage,
  type ChatbotFlowStageTemplateKey,
  type ChatbotQuickAction,
  type ChatbotQuickActionAttachmentType,
  type ChatbotQuickActionKind,
} from '@/lib/crm-chatbot-flow'
import {
  getDefaultChatbotAutomationFlow,
  getEmptyChatbotAutomationFlow,
  getDefaultChatbotAutomationFlowFromSettings,
  getDefaultChatbotAutomationProviders,
  getChatbotStudioSettings,
  getDefaultChatbotFlowTriggers,
  getDefaultChatbotFlowVariables,
  getDefaultChatbotMessageCoherence,
  getDefaultChatbotAssignmentRules,
  type ChatbotAutomationFlow,
  type ChatbotAutomationProvider,
  type ChatbotAssignmentMode,
  type ChatbotAssignmentRules,
  type ChatbotFlowTrigger,
  type ChatbotFlowTriggerCondition,
  type ChatbotFlowTriggerEvent,
  type ChatbotFlowTriggerMatchMode,
  type ChatbotFlowVariable,
  type ChatbotFlowVariableSource,
  type ChatbotMessageCoherence,
  type ChatbotMessageTone,
  type ChatbotStudioPauseNode,
} from '@/lib/crm-chatbot-studio'
import {
  getPublicChatbotPreChatFormPreset,
  getPublicChatbotPreChatFormPresets,
  getPublicChatbotSettings,
  type PublicChatbotResetConversationUnit,
} from '@/lib/crm-public-chatbot'
import {
  getDefaultChatbotInactivityRule,
  type ChatbotInactivityAction,
  type ChatbotInactivityRule,
  type ChatbotInactivityUnit,
} from '@/lib/crm-chatbot-inactivity'
import { normalizeRichTextHtml, plainTextToRichTextHtml, richTextToPlainText, summarizeRichText } from '@/lib/chatbot-rich-text'
import type { ChatbotStudioFlowDraft } from '@/lib/crm-chatbot-studio-ai'
import { CrmChannelSettingsHistoryDialog } from '@/components/crm/crm-channel-settings-history-dialog'

export type ChannelStatus = 'DRAFT' | 'TESTING' | 'ACTIVE' | 'DISABLED' | 'ERROR'

export type ChannelConnection = {
  id: string
  name: string
  provider: 'WEB_CHATBOT'
  status: ChannelStatus
  settingsJson?: Record<string, unknown> | null
  _count?: { conversations: number; captures: number }
}

export type WhatsAppChannelConnection = {
  id: string
  name: string
  provider: 'WHATSAPP_CLOUD' | 'WHATSAPP_SANDBOX'
  status: ChannelStatus
  externalAccountId?: string | null
  externalPhoneNumberId?: string | null
  settingsJson?: Record<string, unknown> | null
}

export type WhatsAppDeliveryReadiness = {
  ready: boolean
  summary: string
  detail: string
  channelName: string | null
}

export type WhatsAppChannelOption = {
  id: string
  label: string
}

export type NotificationServiceStatus = {
  ready: boolean
  summary: string
  detail: string
  requirement: string
}

export type NotificationServiceReadiness = {
  email: NotificationServiceStatus
  telegram: NotificationServiceStatus
}

export type Assignee = {
  id: string
  name: string | null
  email: string
  role: string
}

export type ConversationRow = {
  id: string
  status: string
  contactDisplayName: string | null
  contactPhone: string | null
  contactEmail: string | null
  assignedToUserId: string | null
  assignedTo: { id: string; name: string | null; email: string } | null
  lastMessageAt: string | null
  unreadCount: number
  messages: Array<{
    id: string
    bodyText: string | null
    occurredAt: string
    direction: string
    sentByUser?: { id: string; name: string | null; email: string | null } | null
  }>
  lead?: { id: string; nombre: string; status: string } | null
  channelConnection: { id: string; name: string; provider: string; bridgeKind?: string | null }
}

export type ConversationDetail = Omit<ConversationRow, 'messages'> & {
  cliente?: { id: string; nombre: string; documento: string | null; email: string | null; telefono: string | null; celular: string | null } | null
  opportunity?: { id: string; title: string; stage: string; expectedValue: number | null; probabilityPct: number | null } | null
  captures: Array<{ id: string; createdAt: string; payloadJson?: unknown }>
  messages: Array<{
    id: string
    direction: string
    bodyText: string | null
    occurredAt: string
    status?: string | null
    attachmentsJson?: Array<{ type?: string | null; url?: string | null; name?: string | null }> | null
    sentByUser?: { id: string; name: string | null; email: string | null } | null
    payloadJson?: Record<string, unknown> | null
  }>
}

export type BuilderState = {
  channelName: string
  status: ChannelStatus
  rawSettingsJson: Record<string, unknown>
  chatbotTitle: string
  chatbotPrompt: string
  assistantName: string
  publicEmbedEnabled: boolean
  allowedDomains: string
  nameLabel: string
  namePlaceholder: string
  emailLabel: string
  emailPlaceholder: string
  phoneLabel: string
  phonePlaceholder: string
  resetConversationAfterValue: string
  resetConversationAfterUnit: PublicChatbotResetConversationUnit
  resetConversationAfterAction: ChatbotInactivityAction
  preChatFormEnabled: boolean
  preChatFormInactivityEnabled: boolean
  preChatFormInactivityValue: string
  preChatFormInactivityUnit: ChatbotInactivityUnit
  preChatFormInactivityAction: ChatbotInactivityAction
  preChatFormTemplate: string
  preChatFormTitle: string
  preChatFormDescription: string
  preChatFormSubmitLabel: string
  preChatFormShowNameField: boolean
  preChatFormShowEmailField: boolean
  preChatFormShowPhoneField: boolean
  preChatFormRequireName: boolean
  preChatFormRequireEmail: boolean
  preChatFormRequirePhone: boolean
  preChatFormRequireContactMethod: boolean
  preChatFormShowDepartmentField: boolean
  preChatFormDepartmentLabel: string
  preChatFormDepartmentPlaceholder: string
  preChatFormDepartmentOptions: string
  termsEnabled: boolean
  termsLabel: string
  termsLinkText: string
  termsLinkUrl: string
  automationFlows: ChatbotAutomationFlow[]
  selectedFlowId: string
  startStageId: string
  quickActions: ChatbotQuickAction[]
  flowStages: ChatbotFlowStage[]
  flowTriggers: ChatbotFlowTrigger[]
  pauseNodes: ChatbotStudioPauseNode[]
  flowVariables: ChatbotFlowVariable[]
  assignmentRules: ChatbotAssignmentRules
  messageCoherence: ChatbotMessageCoherence
  studioNodeLayout: StudioNodeLayout
  studioViewport: StudioViewport
}

export type StudioNodeLayout = Record<string, { x: number; y: number }>

export type StudioViewport = {
  x: number
  y: number
  scale: number
}

export type StudioFocusNode = {
  kind: 'stage' | 'trigger' | 'action' | 'pause' | 'start'
  id: string
}

export type StudioEditingNode = StudioFocusNode | null
export type StudioPrimaryPanel = 'map' | 'general' | 'summary' | 'library' | 'flow' | 'triggers' | 'variables' | 'assignments' | 'conversations' | 'agent'

export const STUDIO_EMOJI_CHOICES = ['😀', '😁', '😂', '🙂', '😉', '😍', '🤩', '🤝', '👏', '🔥', '✅', '🙏', '📌', '📎', '🚀', '🎉', '🛒', '💬', '📞', '📦', '⭐', '💡', '🎯', '❤️']
export const RICH_TEXT_RENDER_CLASS = '[&_h1]:text-xl [&_h1]:font-semibold [&_h1]:leading-tight [&_h1]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:leading-tight [&_h3]:mb-2 [&_p]:my-0 [&_p+p]:mt-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_strong]:font-semibold [&_b]:font-semibold [&_em]:italic [&_u]:underline [&_span]:whitespace-pre-wrap [&_div]:whitespace-pre-wrap'

export const FILTER_VARIABLE_FALLBACK_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'productoCotizar', label: 'productoCotizar' },
  { key: 'contact_name', label: 'Nombre' },
  { key: 'lead_tags', label: 'Etiquetas' },
  { key: 'assigned_user', label: 'Asignado' },
  { key: 'contact_phone', label: 'Teléfono' },
  { key: 'country', label: 'País' },
  { key: 'was_in_flow', label: 'Estaba en flujo' },
  { key: 'ai_enabled', label: 'La integración de IA está activada.' },
  { key: 'was_in_campaign', label: 'Estaba en campaña' },
  { key: 'source', label: 'Fuente' },
  { key: 'last_activity', label: 'Última actividad' },
  { key: 'created_at', label: 'Fecha de registro' },
  { key: 'last_message_type', label: 'Tipo de último mensaje' },
  { key: 'ultimo_mensaje', label: 'Último mensaje' },
  { key: 'last_response_option_label', label: 'Última opción elegida' },
  { key: 'last_response_option_id', label: 'ID de última opción elegida' },
  { key: 'last_response_option_message', label: 'Texto de última opción elegida' },
  { key: 'selected_options_list', label: 'Opciones elegidas acumuladas' },
  { key: 'last_quick_action_label', label: 'Última acción ejecutada' },
  { key: 'last_quick_action_id', label: 'ID de última acción ejecutada' },
  { key: 'weekday', label: 'Días de la semana' },
  { key: 'execution_date', label: 'Fecha de ejecución' },
  { key: 'execution_time', label: 'Tiempo de ejecución' },
  { key: 'payment_complete', label: 'Pago completo' },
  { key: 'product_subscription', label: 'Suscripción al producto' },
  { key: 'chat_open', label: 'Chat está abierto' },
  { key: 'incoming_messages', label: 'Mensajes entrantes' },
  { key: 'unread_messages', label: 'Mensajes no leídos' },
]

export type StudioDragState = {
  nodeId: string
  startPointerX: number
  startPointerY: number
  originX: number
  originY: number
}

export type StudioPanState = {
  startPointerX: number
  startPointerY: number
  originX: number
  originY: number
}

export type StudioGraphNode = {
  id: string
  domId: string
  kind: StudioFocusNode['kind'] | 'start'
  title: string
  subtitle: string
  description: string
  richContentHtml?: string
  x: number
  y: number
  width: number
  height: number
  accentClass: string
  headerClass: string
  headerBadgeClass: string
  toneClass: string
}

export type StudioConnectionDraft = {
  fromId: string
  fromKind: StudioGraphNode['kind']
  sourceOptionId?: string
  sourceLabel?: string
  sourceOptionIndex?: number
  startX: number
  startY: number
  currentX: number
  currentY: number
}

export type StudioCreateMenuTarget = {
  sourceNode?: StudioFocusNode
  sourceOptionId?: string
}

export type StudioContextMenuState = {
  mode: 'node' | 'canvas' | 'create' | 'edge'
  node?: StudioFocusNode
  edge?: StudioGraphEdge
  createTarget?: StudioCreateMenuTarget
  x: number
  y: number
}

export type StudioPaletteKind = 'stage' | 'action' | 'trigger' | 'pause'

export type StudioTemplateItem = {
  id: string
  kind: StudioPaletteKind
  label: string
  description: string
  toneClass: string
}

export type StudioGraphEdge = {
  id: string
  fromId: string
  toId: string
  sourceKind: StudioGraphNode['kind']
  targetKind: StudioGraphNode['kind']
  label: string
  sourceOptionId?: string
  sourceOptionIndex?: number
  toneClass: string
  showLabel?: boolean
  dashed?: boolean
}

export const AUTOMATION_PROVIDER_OPTIONS: Array<{ value: ChatbotAutomationProvider; label: string }> = [
  { value: 'WEB_CHATBOT', label: 'Web chatbot' },
  { value: 'WHATSAPP_CLOUD', label: 'WhatsApp' },
  { value: 'INSTAGRAM_DM', label: 'Instagram' },
  { value: 'FACEBOOK_PAGE', label: 'Facebook' },
  { value: 'MESSENGER', label: 'Messenger' },
]

export const STUDIO_PALETTE_ITEMS: Array<{ kind: StudioPaletteKind; label: string; description: string; className: string }> = [
  {
    kind: 'stage',
    label: 'Mensaje',
    description: 'Bloque principal del flujo conversacional.',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-300',
  },
  {
    kind: 'action',
    label: 'Accion',
    description: 'Ejecuta una respuesta rapida o una accion auxiliar.',
    className: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-950 hover:border-fuchsia-300',
  },
  {
    kind: 'trigger',
    label: 'Filtro',
    description: 'Evalua palabras, eventos o condiciones antes de enrutar.',
    className: 'border-amber-200 bg-amber-50 text-amber-950 hover:border-amber-300',
  },
  {
    kind: 'pause',
    label: 'Pausa',
    description: 'Inserta una espera visible entre dos mensajes del flujo.',
    className: 'border-sky-200 bg-sky-50 text-sky-950 hover:border-sky-300',
  },
]

export const STUDIO_TEMPLATE_ITEMS: StudioTemplateItem[] = [
  {
    id: 'template-stage-form',
    kind: 'stage',
    label: 'Formulario',
    description: 'Mensaje base para pedir datos del cliente con una estructura guiada.',
    toneClass: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  },
  {
    id: 'template-stage-list',
    kind: 'stage',
    label: 'Lista guiada',
    description: 'Bloque con opciones listas para enrutar servicios o estados.',
    toneClass: 'border-teal-200 bg-teal-50 text-teal-950',
  },
  {
    id: 'template-stage-variables',
    kind: 'stage',
    label: 'Variables',
    description: 'Mensaje listo para reutilizar placeholders del asistente.',
    toneClass: 'border-cyan-200 bg-cyan-50 text-cyan-950',
  },
  {
    id: 'template-action-quote',
    kind: 'action',
    label: 'Acción cotizar',
    description: 'Acción rápida preconfigurada para crear una cotización.',
    toneClass: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-950',
  },
  {
    id: 'template-action-human',
    kind: 'action',
    label: 'Escalar a humano',
    description: 'Atajo para derivar la conversación a un asesor.',
    toneClass: 'border-rose-200 bg-rose-50 text-rose-950',
  },
  {
    id: 'template-trigger-product',
    kind: 'trigger',
    label: 'Filtro producto',
    description: 'Filtro de ejemplo para enrutar según el producto cotizado.',
    toneClass: 'border-amber-200 bg-amber-50 text-amber-950',
  },
]

export function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function formatDate(value: string | null | undefined) {
  if (!value) return 'Sin fecha'
  try {
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  } catch {
    return value
  }
}

export function requestJson<T>(url: string, init?: RequestInit): Promise<{ success?: boolean; data?: T; error?: string }> {
  return fetch(url, init).then((res) => res.json().catch(() => ({}))) as Promise<{ success?: boolean; data?: T; error?: string }>
}

export function normalizeStudioValue(value: unknown) {
  return typeof value === 'string' && value.trim() ? value.trim() : ''
}

export function parseStudioSettingsJson(value: unknown) {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

export type MessageOrigin = 'CUSTOMER' | 'PHONE_APP' | 'CRM_AGENT' | 'BOT' | 'SYSTEM'

export function getConversationMessageOrigin(payloadJson: Record<string, unknown> | null | undefined, direction: string): MessageOrigin {
  const origin = typeof payloadJson?.messageOrigin === 'string' ? payloadJson.messageOrigin : ''
  if (origin === 'CUSTOMER' || origin === 'PHONE_APP' || origin === 'CRM_AGENT' || origin === 'BOT' || origin === 'SYSTEM') {
    return origin
  }

  if (direction === 'OUTBOUND') return 'CRM_AGENT'
  if (direction === 'SYSTEM') return 'SYSTEM'
  return 'CUSTOMER'
}

export function getConversationMessageOriginMeta(origin: MessageOrigin) {
  switch (origin) {
    case 'PHONE_APP':
      return { label: 'Celular', className: 'bg-amber-100 text-amber-800' }
    case 'CRM_AGENT':
      return { label: 'CRM', className: 'bg-emerald-100 text-emerald-800' }
    case 'BOT':
      return { label: 'Bot', className: 'bg-fuchsia-100 text-fuchsia-800' }
    case 'SYSTEM':
      return { label: 'Sistema', className: 'bg-slate-200 text-slate-700' }
    default:
      return { label: 'Cliente', className: 'bg-white/80 text-slate-700' }
  }
}

export function hasConversationMessageCollision(payloadJson: Record<string, unknown> | null | undefined) {
  return payloadJson?.collisionDetected === true
}

export function renderConversationMessageStatusIcon(status: string | null | undefined) {
  if (status === 'READ') return <CheckCheck className="h-3.5 w-3.5 text-sky-600" />
  if (status === 'DELIVERED') return <Check className="h-3.5 w-3.5 text-sky-600" />
  if (status === 'SENT') return <Check className="h-3.5 w-3.5 text-slate-400" />
  if (status === 'QUEUED') return <Clock3 className="h-3.5 w-3.5 text-slate-400" />
  if (status === 'FAILED') return <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
  return null
}

export function getConversationMessageStatusLabel(status: string | null | undefined) {
  if (status === 'READ') return 'Visto'
  if (status === 'DELIVERED') return 'Llegó'
  if (status === 'SENT') return 'Enviado'
  if (status === 'QUEUED') return 'Enviando'
  if (status === 'FAILED') return 'Falló'
  return status || null
}

export function isWhatsAppChannelReadyForStudio(channel: WhatsAppChannelConnection) {
  const settings = parseStudioSettingsJson(channel.settingsJson)

  if (channel.provider === 'WHATSAPP_SANDBOX') {
    return ['TESTING', 'ACTIVE'].includes(channel.status) && Boolean(normalizeStudioValue(channel.externalPhoneNumberId))
  }

  return Boolean(
    normalizeStudioValue(settings.metaConnectedAt)
    && normalizeStudioValue(settings.metaAccessTokenEncrypted)
    && normalizeStudioValue(channel.externalAccountId)
    && normalizeStudioValue(channel.externalPhoneNumberId)
    && normalizeStudioValue(settings.metaSelectedPhoneNumberId) === normalizeStudioValue(channel.externalPhoneNumberId),
  )
}

export function getWhatsAppDeliveryReadiness(channels: WhatsAppChannelConnection[]): WhatsAppDeliveryReadiness {
  if (!channels.length) {
    return {
      ready: false,
      summary: 'WhatsApp no configurado',
      detail: 'No existe ningún canal WHATSAPP_CLOUD o WHATSAPP_SANDBOX en esta empresa.',
      channelName: null,
    }
  }

  const readyChannel = channels.find((channel) => isWhatsAppChannelReadyForStudio(channel) && ['TESTING', 'ACTIVE'].includes(channel.status))
  if (readyChannel) {
    return {
      ready: true,
      summary: 'WhatsApp listo para pruebas',
      detail: `El canal ${readyChannel.name} ya tiene configuración suficiente para enviar desde Notificarme.`,
      channelName: readyChannel.name,
    }
  }

  const activeButIncomplete = channels.find((channel) => ['TESTING', 'ACTIVE'].includes(channel.status))
  if (activeButIncomplete) {
    return {
      ready: false,
      summary: 'WhatsApp incompleto',
      detail: `Existe el canal ${activeButIncomplete.name}, pero aún le faltan credenciales o el número sincronizado en Meta.`,
      channelName: activeButIncomplete.name,
    }
  }

  return {
    ready: false,
    summary: 'WhatsApp inactivo',
    detail: 'Hay canales de WhatsApp creados, pero ninguno está en TESTING o ACTIVE.',
    channelName: channels[0]?.name || null,
  }
}

export function getWhatsAppChannelDisplayNumber(channel: WhatsAppChannelConnection) {
  const settings = parseStudioSettingsJson(channel.settingsJson)
  const assets = Array.isArray(settings.metaWhatsAppAssets) ? settings.metaWhatsAppAssets : []
  const matchedAsset = assets.find((item) => item && typeof item === 'object' && !Array.isArray(item) && normalizeStudioValue((item as Record<string, unknown>).phoneNumberId) === normalizeStudioValue(channel.externalPhoneNumberId)) as Record<string, unknown> | undefined
  return normalizeStudioValue(matchedAsset?.displayPhoneNumber) || normalizeStudioValue(channel.externalPhoneNumberId) || 'Sin número visible'
}

export function getWhatsAppChannelOptions(channels: WhatsAppChannelConnection[]): WhatsAppChannelOption[] {
  return channels
    .filter((channel) => isWhatsAppChannelReadyForStudio(channel) && ['TESTING', 'ACTIVE'].includes(channel.status))
    .map((channel) => ({
      id: channel.id,
      label: `${channel.name} · ${getWhatsAppChannelDisplayNumber(channel)}`,
    }))
}

export function normalizeStudioNodeLayout(value: unknown): StudioNodeLayout {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value)
      .map(([key, item]) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return null
        const x = typeof (item as { x?: unknown }).x === 'number' ? (item as { x: number }).x : null
        const y = typeof (item as { y?: unknown }).y === 'number' ? (item as { y: number }).y : null
        if (x === null || y === null) return null
        return [key, { x, y }] as const
      })
      .filter((item): item is readonly [string, { x: number; y: number }] => Boolean(item)),
  )
}

export function normalizeStudioViewport(value: unknown): StudioViewport {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { x: 48, y: 36, scale: 0.88 }
  }

  const x = typeof (value as { x?: unknown }).x === 'number' ? (value as { x: number }).x : 48
  const y = typeof (value as { y?: unknown }).y === 'number' ? (value as { y: number }).y : 36
  const scale = typeof (value as { scale?: unknown }).scale === 'number' ? (value as { scale: number }).scale : 0.88
  return {
    x,
    y,
    scale: Math.min(1.6, Math.max(0.45, scale)),
  }
}

export function clampStudioScale(value: number) {
  return Math.min(1.6, Math.max(0.45, value))
}

export function toDomId(kind: StudioFocusNode['kind'], id: string) {
  if (kind === 'start') return 'studio-start'
  return `studio-${kind}-${id}`
}

export function getNodeTypeLabel(kind: StudioGraphNode['kind']) {
  if (kind === 'stage') return 'Mensaje'
  if (kind === 'trigger') return 'Filtro'
  if (kind === 'action') return 'Accion'
  if (kind === 'pause') return 'Pausa'
  return 'Inicio'
}

export function getNodeAnchorX(node: StudioGraphNode, side: 'left' | 'right') {
  return side === 'left' ? node.x : node.x + node.width
}

export function getNodeAnchorY(node: StudioGraphNode) {
  return node.y + 52
}

export function getGraphNodeHeight(args: { kind: StudioGraphNode['kind']; responseCount?: number; actionCount?: number; messageLength?: number }) {
  const baseHeight = 120

  if (args.kind === 'trigger') {
    const responseCount = Math.min(args.responseCount ?? 0, 6)
    return baseHeight + (responseCount > 0 ? 24 + (responseCount * 40) : 0)
  }

  if (args.kind !== 'stage') {
    return baseHeight
  }

  const responseCount = Math.min(args.responseCount ?? 0, 6)
  const actionCount = Math.min(args.actionCount ?? 0, 6)
  let height = baseHeight

  if (args.kind === 'stage' && typeof args.messageLength === 'number') {
    const estimatedLines = Math.min(10, Math.max(2, Math.ceil(args.messageLength / 34)))
    height += estimatedLines * 16
  }

  if (responseCount > 0) {
    height += 24 + (responseCount * 40)
  }

  if (actionCount > 0) {
    height += 24 + (actionCount * 40)
  }

  return height
}

export function getStageOptionAnchorY(node: StudioGraphNode, optionIndex: number) {
  return node.y + 118 + (optionIndex * 42)
}

export function getStageOptionAnchorX(node: StudioGraphNode) {
  return node.x + node.width - 16
}

export function getTriggerConditionAnchorY(node: StudioGraphNode, optionIndex: number) {
  return node.y + 118 + (optionIndex * 42)
}

export function getTriggerConditionSummary(condition: ChatbotFlowTriggerCondition) {
  const value = condition.matchValue.trim() || 'sin valor'
  return `${condition.variableKey} ${condition.matchMode} ${value}`
}

export function getStageActionAnchorY(node: StudioGraphNode, responseCount: number, actionIndex: number) {
  return node.y + 134 + (responseCount * 42) + (actionIndex * 42)
}

export function getNodeDropAnchorY(node: StudioGraphNode, pointerY?: number) {
  if (typeof pointerY !== 'number') return getNodeAnchorY(node)
  const top = node.y + 24
  const bottom = node.y + Math.max(40, node.height - 24)
  return Math.max(top, Math.min(bottom, pointerY))
}

export function getBezierMidpoint(args: { startX: number; startY: number; control1X: number; control1Y: number; control2X: number; control2Y: number; endX: number; endY: number }) {
  const t = 0.5
  const x = ((1 - t) ** 3 * args.startX)
    + (3 * ((1 - t) ** 2) * t * args.control1X)
    + (3 * (1 - t) * (t ** 2) * args.control2X)
    + ((t ** 3) * args.endX)
  const y = ((1 - t) ** 3 * args.startY)
    + (3 * ((1 - t) ** 2) * t * args.control1Y)
    + (3 * (1 - t) * (t ** 2) * args.control2Y)
    + ((t ** 3) * args.endY)
  return { x, y }
}

export function getEdgeCurveMetrics(source: StudioGraphNode, target: StudioGraphNode, anchors?: { startX?: number; startY?: number; endX?: number; endY?: number }) {
  const startX = anchors?.startX ?? getNodeAnchorX(source, 'right')
  const startY = anchors?.startY ?? getNodeAnchorY(source)
  const endX = anchors?.endX ?? getNodeAnchorX(target, 'left')
  const endY = anchors?.endY ?? getNodeAnchorY(target)

  // Tramo recto de salida/llegada para que siempre se vea de dónde sale
  // y a dónde llega la línea, incluso cuando la conexión es larga.
  const leadOut = 12
  const leadIn = 12
  const curveStartX = startX + leadOut
  const curveEndX = endX - leadIn

  const deltaX = Math.max((curveEndX - curveStartX) / 2, 56)
  const control1X = curveStartX + deltaX
  const control2X = curveEndX - deltaX

  const midpoint = getBezierMidpoint({
    startX: curveStartX,
    startY,
    control1X,
    control1Y: startY,
    control2X,
    control2Y: endY,
    endX: curveEndX,
    endY,
  })

  return {
    startX,
    startY,
    endX,
    endY,
    deltaX,
    midpoint,
    path: `M ${startX} ${startY} L ${curveStartX} ${startY} C ${control1X} ${startY}, ${control2X} ${endY}, ${curveEndX} ${endY} L ${endX} ${endY}`,
  }
}

export function isPointInsideNode(node: StudioGraphNode, point: { x: number; y: number }, padding = 18) {
  return point.x >= (node.x - padding)
    && point.x <= (node.x + node.width + padding)
    && point.y >= (node.y - padding)
    && point.y <= (node.y + node.height + padding)
}

export function duplicateResponseOption(option: ChatbotFlowResponseOption): ChatbotFlowResponseOption {
  return {
    ...option,
    id: makeId('option'),
    label: `${option.label} copia`,
    targetStageId: '',
    targetActionId: '',
    targetTriggerId: '',
  }
}

export function createStageResponseOption(flowStages: ChatbotFlowStage[], currentStageId: string, patch?: Partial<ChatbotFlowResponseOption>): ChatbotFlowResponseOption {
  return {
    id: makeId('option'),
    label: 'Nueva opción',
    userMessage: 'Quiero continuar por esta ruta.',
    assistantReply: '',
    matchMode: 'contains',
    matchValue: '',
    targetStageId: '',
    targetActionId: '',
    targetTriggerId: '',
    ...patch,
  }
}

export function createTriggerCondition(triggerId: string, patch?: Partial<ChatbotFlowTriggerCondition>): ChatbotFlowTriggerCondition {
  return {
    id: makeId(`${triggerId}-condition`),
    variableKey: 'productoCotizar',
    matchMode: 'equals',
    matchValue: '',
    targetStageId: '',
    targetActionId: '',
    targetTriggerId: '',
    ...patch,
  }
}

export function reorderItems<T extends { id: string }>(items: T[], itemId: string, direction: -1 | 1) {
  const index = items.findIndex((item) => item.id === itemId)
  if (index < 0) return items
  const nextIndex = index + direction
  if (nextIndex < 0 || nextIndex >= items.length) return items
  const nextItems = [...items]
  const [item] = nextItems.splice(index, 1)
  nextItems.splice(nextIndex, 0, item)
  return nextItems
}

export function removeNodeLayoutEntry(layout: StudioNodeLayout, nodeId: string) {
  const nextLayout = { ...layout }
  delete nextLayout[nodeId]
  return nextLayout
}

export function moveStageToFirst<T extends { id: string }>(items: T[], stageId: string) {
  const stage = items.find((item) => item.id === stageId)
  if (!stage) return items
  return [stage, ...items.filter((item) => item.id !== stageId)]
}

export function getNodeKindLabel(kind: StudioFocusNode['kind']) {
  if (kind === 'start') return 'Inicio'
  if (kind === 'stage') return 'Mensaje'
  if (kind === 'action') return 'Accion'
  if (kind === 'trigger') return 'Filtro'
  return 'Pausa'
}

export function summarizeMatchValue(value: string, fallback: string) {
  const items = value
    .split(/[\n,;|]+/)
    .map((item) => item.trim())
    .filter(Boolean)
  if (!items.length) return fallback
  if (items.length === 1) return items[0]
  return `${items[0]} +${items.length - 1}`
}

export function summarizeTriggerConditions(trigger: ChatbotFlowTrigger) {
  if (!trigger.conditions.length) return 'Sin condiciones configuradas.'
  return trigger.conditions
    .slice(0, 3)
    .map((condition) => {
      const value = condition.matchValue.trim() || 'sin valor'
      return `${condition.variableKey} ${condition.matchMode} ${value}`
    })
    .join(' · ')
}

export function getStageMessageContent(stage: ChatbotFlowStage) {
  return stage.prompt.trim() || stage.description.trim()
}

export function escapePreviewHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function getPreChatPreviewFields(builder: BuilderState) {
  const fields: Array<{ label: string; placeholder: string; required?: boolean }> = []

  if (builder.preChatFormShowNameField) {
    fields.push({ label: builder.nameLabel || 'Nombre', placeholder: builder.namePlaceholder || 'Tu nombre', required: builder.preChatFormRequireName })
  }
  if (builder.preChatFormShowEmailField) {
    fields.push({ label: builder.emailLabel || 'Correo', placeholder: builder.emailPlaceholder || 'tu@correo.com', required: builder.preChatFormRequireEmail })
  }
  if (builder.preChatFormShowPhoneField) {
    fields.push({ label: builder.phoneLabel || 'Teléfono', placeholder: builder.phonePlaceholder || 'Tu WhatsApp o teléfono', required: builder.preChatFormRequirePhone })
  }
  if (builder.preChatFormShowDepartmentField) {
    fields.push({ label: builder.preChatFormDepartmentLabel || 'Campo adicional', placeholder: builder.preChatFormDepartmentPlaceholder || 'Selecciona una opción' })
  }

  return fields
}

export function getPreChatFormPreviewHtml(builder: BuilderState) {
  const fields = getPreChatPreviewFields(builder)
  const fieldsHtml = fields.length
    ? fields.map((field) => `<div><strong>${escapePreviewHtml(field.label)}${field.required ? ' *' : ''}</strong><br /><span>${escapePreviewHtml(field.placeholder)}</span></div>`).join('')
    : '<div><strong>Sin campos visibles</strong><br /><span>Activa al menos una entrada en el panel derecho.</span></div>'

  return `
    <div>
      <h3>${escapePreviewHtml(builder.preChatFormTitle || 'Formulario previo al chat')}</h3>
      <p>${escapePreviewHtml(builder.preChatFormDescription || 'Completa estos datos antes de iniciar la conversación.')}</p>
      ${fieldsHtml}
      <p><strong>Botón:</strong> ${escapePreviewHtml(builder.preChatFormSubmitLabel || 'Continuar')}</p>
    </div>
  `.trim()
}

export function getStageMessageHtml(stage: ChatbotFlowStage) {
  return normalizeRichTextHtml(getStageMessageContent(stage))
}

export function getStageMessageText(stage: ChatbotFlowStage) {
  return richTextToPlainText(getStageMessageHtml(stage))
}

export function getStageCardPreview(stage: ChatbotFlowStage) {
  const lines = getStageMessageText(stage)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  return lines.slice(0, 4)
}

export function getStageCardResponsePreview(stage: ChatbotFlowStage) {
  return stage.responseOptions
    .map((option) => option.label.trim())
    .filter(Boolean)
    .slice(0, 6)
}

export function getStageCardMeta(stage: ChatbotFlowStage) {
  const promptPreview = getStageCardPreview(stage)
  const hasCapture = stage.nextField !== 'none'

  if (stage.templateKey === 'prechat-form') {
    return {
      title: stage.title?.trim() || 'Formulario previo',
      subtitle: 'Vista previa del formulario',
      description: 'Muestra cómo verá el visitante este bloque antes de entrar al chat.',
    }
  }

  if (isHumanHandoffStage(stage)) {
    return {
      title: stage.title?.trim() || 'Handoff humano',
      subtitle: 'El bot se detiene aquí',
      description: 'Esta caja entrega la conversación al equipo humano y no debe seguir respondiendo automáticamente.',
    }
  }

  return {
    title: stage.title?.trim() || 'Mensaje',
    subtitle: hasCapture ? 'Espera respuesta del usuario' : 'Sin captura',
    description: promptPreview.join(' ') || 'Escribe el contenido principal del mensaje.',
  }
}

export function buildStudioGraph(builder: BuilderState, measuredNodeHeights: Record<string, number> = {}) {
  const applyMeasuredHeight = <T extends StudioGraphNode>(node: T): T => ({
    ...node,
    height: measuredNodeHeights[node.id] ?? node.height,
  })

  const laneY = {
    triggers: 44,
    stages: 232,
    pauses: 402,
    actions: 534,
  }
  const startX = 36
  const stageStartX = 248
  const stageSpacing = 352
  const triggerStackGap = 108
  const actionStackGap = 122
  const pauseStackGap = 112

  const startNode: StudioGraphNode = applyMeasuredHeight({
    id: 'start',
    domId: 'studio-start',
    kind: 'start',
    title: 'Inicio',
    subtitle: 'Entrada del chatbot',
    description: builder.chatbotTitle || 'Nuevo visitante',
    x: startX,
    y: laneY.stages,
    width: 172,
    height: getGraphNodeHeight({ kind: 'start' }),
    accentClass: 'border-emerald-200 bg-white text-slate-900',
    headerClass: 'bg-emerald-50 text-emerald-900',
    headerBadgeClass: 'bg-white/90 text-emerald-700',
    toneClass: 'stroke-emerald-400',
  })

  const stageNodes: StudioGraphNode[] = builder.flowStages.map((stage, index) => {
    const id = `stage:${stage.id}`
    const layout = builder.studioNodeLayout[id]
    const meta = getStageCardMeta(stage)
    const messageHtml = stage.templateKey === 'prechat-form' ? getPreChatFormPreviewHtml(builder) : getStageMessageHtml(stage)
    const messageText = stage.templateKey === 'prechat-form' ? `${builder.preChatFormTitle}\n${builder.preChatFormDescription}\n${getPreChatPreviewFields(builder).map((field) => `${field.label}: ${field.placeholder}`).join('\n')}` : getStageMessageText(stage)
    return applyMeasuredHeight({
      id,
      domId: toDomId('stage', stage.id),
      kind: 'stage',
      title: meta.title,
      subtitle: meta.subtitle,
      description: meta.description,
      richContentHtml: messageHtml,
      x: layout?.x ?? stageStartX + (index * stageSpacing),
      y: layout?.y ?? laneY.stages,
      width: 232,
      height: getGraphNodeHeight({ kind: 'stage', responseCount: stage.responseOptions.length, actionCount: 0, messageLength: messageText.length }),
      accentClass: isHumanHandoffStage(stage) ? 'border-amber-200 bg-white text-slate-900' : 'border-emerald-200 bg-white text-slate-900',
      headerClass: isHumanHandoffStage(stage) ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900',
      headerBadgeClass: isHumanHandoffStage(stage) ? 'bg-white/90 text-amber-700' : 'bg-white/90 text-emerald-700',
      toneClass: isHumanHandoffStage(stage) ? 'stroke-amber-400' : 'stroke-emerald-400',
    })
  })

  const stageIndexById = new Map(builder.flowStages.map((stage, index) => [stage.id, index]))
  const stageNodeByStageId = new Map(builder.flowStages.map((stage, index) => [stage.id, stageNodes[index]]))
  const triggerCountByStageId = new Map<string, number>()

  const triggerNodes: StudioGraphNode[] = builder.flowTriggers.map((trigger, index) => {
    const id = `trigger:${trigger.id}`
    const layout = builder.studioNodeLayout[id]
    const targetStageNode = stageNodeByStageId.get(trigger.targetStageId)
    const triggerCount = triggerCountByStageId.get(trigger.targetStageId) ?? 0
    triggerCountByStageId.set(trigger.targetStageId, triggerCount + 1)

    return applyMeasuredHeight({
      id,
      domId: toDomId('trigger', trigger.id),
      kind: 'trigger',
      title: trigger.label || `Disparador ${index + 1}`,
      subtitle: 'Filtro',
      description: summarizeTriggerConditions(trigger),
      x: layout?.x ?? (targetStageNode ? targetStageNode.x + 18 : stageStartX + ((stageIndexById.get(trigger.targetStageId) ?? index) * stageSpacing)),
      y: layout?.y ?? laneY.triggers + (triggerCount * triggerStackGap),
      width: 220,
      height: getGraphNodeHeight({ kind: 'trigger', responseCount: trigger.conditions.length }),
      accentClass: 'border-slate-200 bg-white text-slate-900',
      headerClass: trigger.enabled ? 'bg-amber-400 text-white' : 'bg-slate-200 text-slate-600',
      headerBadgeClass: trigger.enabled ? 'bg-white/90 text-amber-700' : 'bg-white/75 text-slate-500',
      toneClass: trigger.enabled ? 'stroke-amber-400' : 'stroke-slate-300',
    })
  })

  const actionStageIndex = new Map<string, number>()
  builder.flowStages.forEach((stage, index) => {
    stage.responseOptions.forEach((option) => {
      if (option.targetActionId && !actionStageIndex.has(option.targetActionId)) {
        actionStageIndex.set(option.targetActionId, index)
      }
    })
    stage.quickActionIds.forEach((actionId) => {
      if (!actionStageIndex.has(actionId)) {
        actionStageIndex.set(actionId, index)
      }
    })
  })
  const actionCountByStageIndex = new Map<number, number>()

  const actionNodes: StudioGraphNode[] = builder.quickActions.map((action, index) => {
    const id = `action:${action.id}`
    const layout = builder.studioNodeLayout[id]
    const sourceIndex = actionStageIndex.get(action.id) ?? index
    const actionCount = actionCountByStageIndex.get(sourceIndex) ?? 0
    actionCountByStageIndex.set(sourceIndex, actionCount + 1)

    return applyMeasuredHeight({
      id,
      domId: toDomId('action', action.id),
      kind: 'action',
      title: action.label || `Acción ${index + 1}`,
      subtitle: 'Acción rápida',
      description: action.message?.trim() || 'Configura el efecto o mensaje auxiliar de esta acción.',
      x: layout?.x ?? stageStartX + (sourceIndex * stageSpacing) + 20,
      y: layout?.y ?? laneY.actions + (actionCount * actionStackGap),
      width: 220,
      height: getGraphNodeHeight({ kind: 'action' }),
      accentClass: 'border-slate-200 bg-white text-slate-900',
      headerClass: action.enabled ? 'bg-fuchsia-500 text-white' : 'bg-slate-200 text-slate-600',
      headerBadgeClass: action.enabled ? 'bg-white/90 text-fuchsia-700' : 'bg-white/75 text-slate-500',
      toneClass: action.enabled ? 'stroke-fuchsia-400' : 'stroke-slate-300',
    })
  })

  const pauseCountBySourceIndex = new Map<number, number>()
  const pauseNodes: StudioGraphNode[] = builder.pauseNodes.map((pause, index) => {
    const id = `pause:${pause.id}`
    const layout = builder.studioNodeLayout[id]
    const sourceIndex = stageIndexById.get(pause.sourceStageId) ?? index
    const targetIndex = stageIndexById.get(pause.targetStageId) ?? sourceIndex + 1
    const pauseCount = pauseCountBySourceIndex.get(sourceIndex) ?? 0
    pauseCountBySourceIndex.set(sourceIndex, pauseCount + 1)
    const midpointIndex = sourceIndex + Math.max(0.45, (targetIndex - sourceIndex) * 0.5)

    return applyMeasuredHeight({
      id,
      domId: toDomId('pause', pause.id),
      kind: 'pause',
      title: pause.title || `Pausa ${index + 1}`,
      subtitle: 'Espera',
      description: pause.description || `Espera ${pause.durationMinutes} min antes del siguiente mensaje.`,
      x: layout?.x ?? stageStartX + (midpointIndex * stageSpacing) - 94,
      y: layout?.y ?? laneY.pauses + (pauseCount * pauseStackGap),
      width: 206,
      height: getGraphNodeHeight({ kind: 'pause' }),
      accentClass: 'border-slate-200 bg-white text-slate-900',
      headerClass: pause.enabled ? 'bg-sky-500 text-white' : 'bg-slate-200 text-slate-600',
      headerBadgeClass: pause.enabled ? 'bg-white/90 text-sky-700' : 'bg-white/75 text-slate-500',
      toneClass: pause.enabled ? 'stroke-sky-400' : 'stroke-slate-300',
    })
  })

  const nodes = [startNode, ...triggerNodes, ...stageNodes, ...pauseNodes, ...actionNodes]
  const edges: StudioGraphEdge[] = []

  const startTargetStageId = builder.startStageId
  const startTargetNode = startTargetStageId ? stageNodes.find((node) => node.id === `stage:${startTargetStageId}`) : null

  if (startTargetNode) {
    edges.push({
      id: 'start-to-first-stage',
      fromId: startNode.id,
      toId: startTargetNode.id,
      sourceKind: 'start',
      targetKind: 'stage',
      label: 'inicio',
      toneClass: 'stroke-emerald-300',
      showLabel: false,
    })
  }

  builder.flowStages.forEach((stage) => {
    const sourceId = `stage:${stage.id}`
    stage.responseOptions.forEach((option, optionIndex) => {
      const actionTarget = option.targetActionId ? builder.quickActions.find((action) => action.id === option.targetActionId) : null
      const triggerTarget = option.targetTriggerId ? builder.flowTriggers.find((trigger) => trigger.id === option.targetTriggerId) : null
      if (!actionTarget && !triggerTarget && (!option.targetStageId || !stageIndexById.has(option.targetStageId))) return
      edges.push({
        id: `${sourceId}-option-${option.id}`,
        fromId: sourceId,
        toId: actionTarget ? `action:${actionTarget.id}` : triggerTarget ? `trigger:${triggerTarget.id}` : `stage:${option.targetStageId}`,
        sourceKind: 'stage',
        targetKind: actionTarget ? 'action' : triggerTarget ? 'trigger' : 'stage',
        label: option.label || 'ruta',
        sourceOptionId: option.id,
        sourceOptionIndex: optionIndex,
        toneClass: actionTarget ? 'stroke-fuchsia-300' : triggerTarget ? 'stroke-amber-300' : 'stroke-sky-300',
        showLabel: true,
      })
    })
  })

  builder.quickActions.forEach((action) => {
    const triggerTarget = action.targetTriggerId ? builder.flowTriggers.find((trigger) => trigger.id === action.targetTriggerId) : null
    if (!triggerTarget && (!action.targetStageId || !stageIndexById.has(action.targetStageId))) return
    edges.push({
      id: `action-${action.id}-to-${triggerTarget ? `trigger-${triggerTarget.id}` : `stage-${action.targetStageId}`}`,
      fromId: `action:${action.id}`,
      toId: triggerTarget ? `trigger:${triggerTarget.id}` : `stage:${action.targetStageId}`,
      sourceKind: 'action',
      targetKind: triggerTarget ? 'trigger' : 'stage',
      label: 'continua',
      toneClass: action.enabled ? 'stroke-fuchsia-300' : 'stroke-slate-300',
      showLabel: false,
      dashed: true,
    })
  })

  builder.flowTriggers.forEach((trigger) => {
    trigger.conditions.forEach((condition, conditionIndex) => {
      const actionTarget = condition.targetActionId ? builder.quickActions.find((action) => action.id === condition.targetActionId) : null
      if (!actionTarget && (!condition.targetStageId || !stageIndexById.has(condition.targetStageId))) return
      edges.push({
        id: `trigger-${trigger.id}-condition-${condition.id}`,
        fromId: `trigger:${trigger.id}`,
        toId: actionTarget ? `action:${actionTarget.id}` : `stage:${condition.targetStageId}`,
        sourceKind: 'trigger',
        targetKind: actionTarget ? 'action' : 'stage',
        label: getTriggerConditionSummary(condition),
        sourceOptionId: condition.id,
        sourceOptionIndex: conditionIndex,
        toneClass: actionTarget ? 'stroke-fuchsia-300' : 'stroke-amber-300',
        showLabel: true,
      })
    })

    if (trigger.conditions.length) return
    if (!stageIndexById.has(trigger.targetStageId)) return
    edges.push({
      id: `trigger-${trigger.id}-to-stage-${trigger.targetStageId}`,
      fromId: `trigger:${trigger.id}`,
      toId: `stage:${trigger.targetStageId}`,
      sourceKind: 'trigger',
      targetKind: 'stage',
      label: trigger.event === 'message' ? 'salto' : trigger.event.replaceAll('_', ' '),
      toneClass: trigger.enabled ? 'stroke-amber-300' : 'stroke-slate-300',
      showLabel: false,
    })
  })

  builder.pauseNodes.forEach((pause) => {
    const pauseNodeId = `pause:${pause.id}`
    if (stageIndexById.has(pause.sourceStageId)) {
      edges.push({
        id: `stage-${pause.sourceStageId}-to-pause-${pause.id}`,
        fromId: `stage:${pause.sourceStageId}`,
        toId: pauseNodeId,
        sourceKind: 'stage',
        targetKind: 'pause',
        label: `espera ${pause.durationMinutes} min`,
        toneClass: pause.enabled ? 'stroke-sky-300' : 'stroke-slate-300',
        showLabel: false,
      })
    }
    if (stageIndexById.has(pause.targetStageId)) {
      edges.push({
        id: `pause-${pause.id}-to-stage-${pause.targetStageId}`,
        fromId: pauseNodeId,
        toId: `stage:${pause.targetStageId}`,
        sourceKind: 'pause',
        targetKind: 'stage',
        label: 'continua',
        toneClass: pause.enabled ? 'stroke-sky-300' : 'stroke-slate-300',
        showLabel: false,
      })
    }
  })

  const contentWidth = Math.max(...nodes.map((node) => node.x + node.width), 1320) + 180
  const contentHeight = Math.max(...nodes.map((node) => node.y + node.height + 24), 820)

  return { nodes, edges, contentWidth, contentHeight }
}

export function applySelectedFlowToBuilder(base: BuilderState, flowId?: string) {
  const selectedFlow = base.automationFlows.find((flow) => flow.id === (flowId || base.selectedFlowId))
    ?? base.automationFlows.find((flow) => flow.isDefault)
    ?? base.automationFlows[0]
    ?? getDefaultChatbotAutomationFlow()

  return {
    ...base,
    selectedFlowId: selectedFlow.id,
    startStageId: selectedFlow.startStageId,
    quickActions: selectedFlow.quickActions,
    flowStages: selectedFlow.flowStages,
    flowTriggers: selectedFlow.flowTriggers,
    pauseNodes: selectedFlow.pauseNodes,
    studioNodeLayout: selectedFlow.studioNodeLayout,
    studioViewport: selectedFlow.studioViewport,
  }
}

export function updateSelectedFlowInBuilder(current: BuilderState, patch: Partial<ChatbotAutomationFlow>) {
  const nextFlows = current.automationFlows.map((flow) => flow.id === current.selectedFlowId ? { ...flow, ...patch } : flow)
  return applySelectedFlowToBuilder({
    ...current,
    automationFlows: nextFlows,
  })
}

export function materializeSelectedFlow(current: BuilderState) {
  return {
    ...current,
    automationFlows: current.automationFlows.map((flow) => flow.id === current.selectedFlowId
      ? {
          ...flow,
          startStageId: current.startStageId,
          quickActions: current.quickActions,
          flowStages: current.flowStages,
          flowTriggers: current.flowTriggers,
          pauseNodes: current.pauseNodes,
          studioNodeLayout: current.studioNodeLayout,
          studioViewport: current.studioViewport,
        }
      : flow),
  }
}

export function hydrateBuilder(channel?: ChannelConnection | null): BuilderState {
  const settingsJson = (channel?.settingsJson as Record<string, unknown> | null | undefined) ?? {}
  const publicSettings = getPublicChatbotSettings(settingsJson)
  const studioSettings = getChatbotStudioSettings(settingsJson)
  const defaultFlow = getDefaultChatbotAutomationFlowFromSettings(studioSettings)

  return applySelectedFlowToBuilder({
    channelName: channel?.name ?? 'Chatbot web principal',
    status: channel?.status ?? 'TESTING',
    rawSettingsJson: settingsJson,
    chatbotTitle: publicSettings.chatbotTitle,
    chatbotPrompt: publicSettings.chatbotPrompt,
    assistantName: publicSettings.assistantName,
    publicEmbedEnabled: publicSettings.publicEmbedEnabled,
    allowedDomains: publicSettings.allowedDomains.join('\n'),
    nameLabel: publicSettings.nameLabel,
    namePlaceholder: publicSettings.namePlaceholder,
    emailLabel: publicSettings.emailLabel,
    emailPlaceholder: publicSettings.emailPlaceholder,
    phoneLabel: publicSettings.phoneLabel,
    phonePlaceholder: publicSettings.phonePlaceholder,
    resetConversationAfterValue: String(publicSettings.resetConversationAfterValue),
    resetConversationAfterUnit: publicSettings.resetConversationAfterUnit,
    resetConversationAfterAction: publicSettings.resetConversationAfterAction,
    preChatFormEnabled: publicSettings.preChatFormEnabled,
    preChatFormInactivityEnabled: publicSettings.preChatFormInactivityRule.enabled,
    preChatFormInactivityValue: String(publicSettings.preChatFormInactivityRule.timeoutValue),
    preChatFormInactivityUnit: publicSettings.preChatFormInactivityRule.timeoutUnit,
    preChatFormInactivityAction: publicSettings.preChatFormInactivityRule.action,
    preChatFormTemplate: publicSettings.preChatFormTemplate,
    preChatFormTitle: publicSettings.preChatFormTitle,
    preChatFormDescription: publicSettings.preChatFormDescription,
    preChatFormSubmitLabel: publicSettings.preChatFormSubmitLabel,
    preChatFormShowNameField: publicSettings.preChatFormShowNameField,
    preChatFormShowEmailField: publicSettings.preChatFormShowEmailField,
    preChatFormShowPhoneField: publicSettings.preChatFormShowPhoneField,
    preChatFormRequireName: publicSettings.preChatFormRequireName,
    preChatFormRequireEmail: publicSettings.preChatFormRequireEmail,
    preChatFormRequirePhone: publicSettings.preChatFormRequirePhone,
    preChatFormRequireContactMethod: publicSettings.preChatFormRequireContactMethod,
    preChatFormShowDepartmentField: publicSettings.preChatFormShowDepartmentField,
    preChatFormDepartmentLabel: publicSettings.preChatFormDepartmentLabel,
    preChatFormDepartmentPlaceholder: publicSettings.preChatFormDepartmentPlaceholder,
    preChatFormDepartmentOptions: publicSettings.preChatFormDepartmentOptions.map((item) => item.label).join('\n'),
    termsEnabled: publicSettings.termsEnabled,
    termsLabel: publicSettings.termsLabel,
    termsLinkText: publicSettings.termsLinkText,
    termsLinkUrl: publicSettings.termsLinkUrl,
    automationFlows: studioSettings.automationFlows,
    selectedFlowId: defaultFlow.id,
    startStageId: defaultFlow.startStageId,
    quickActions: defaultFlow.quickActions,
    flowStages: defaultFlow.flowStages,
    flowTriggers: defaultFlow.flowTriggers,
    pauseNodes: defaultFlow.pauseNodes,
    flowVariables: studioSettings.flowVariables,
    assignmentRules: studioSettings.assignmentRules,
    messageCoherence: studioSettings.messageCoherence,
    studioNodeLayout: defaultFlow.studioNodeLayout || normalizeStudioNodeLayout(settingsJson.studioNodeLayout),
    studioViewport: defaultFlow.studioViewport || normalizeStudioViewport(settingsJson.studioViewport),
  })
}

export function createChannelBuilderPreset(mode: 'empty' | 'template'): BuilderState {
  if (mode === 'template') return hydrateBuilder(null)

  const emptyFlow = getEmptyChatbotAutomationFlow()
  return applySelectedFlowToBuilder({
    ...hydrateBuilder(null),
    automationFlows: [emptyFlow],
    selectedFlowId: emptyFlow.id,
    startStageId: emptyFlow.startStageId,
    quickActions: emptyFlow.quickActions,
    flowStages: emptyFlow.flowStages,
    flowTriggers: emptyFlow.flowTriggers,
    pauseNodes: emptyFlow.pauseNodes,
    studioNodeLayout: emptyFlow.studioNodeLayout,
    studioViewport: emptyFlow.studioViewport,
  }, emptyFlow.id)
}

export function hasInitializedStudioFlow(settingsJson: Record<string, unknown> | null | undefined) {
  if (settingsJson?.studioInitialized === true) return true

  const rootLayout = settingsJson?.studioNodeLayout
  if (rootLayout && typeof rootLayout === 'object' && !Array.isArray(rootLayout) && Object.keys(rootLayout).length > 0) return true

  if (!Array.isArray(settingsJson?.automationFlows)) return false
  return settingsJson.automationFlows.some((flow) => {
    if (!flow || typeof flow !== 'object' || Array.isArray(flow)) return false
    const layout = (flow as Record<string, unknown>).studioNodeLayout
    return Boolean(layout && typeof layout === 'object' && !Array.isArray(layout) && Object.keys(layout).length > 0)
  })
}

export function buildSettingsPayload(state: BuilderState) {
  const snapshot = materializeSelectedFlow(state)
  const selectedFlow = snapshot.automationFlows.find((flow) => flow.id === snapshot.selectedFlowId) ?? getDefaultChatbotAutomationFlow()
  const automationFlows = snapshot.automationFlows.map((flow) => flow.id === selectedFlow.id ? selectedFlow : flow)
  const defaultFlow = automationFlows.find((flow) => flow.isDefault) ?? selectedFlow

  return {
    ...snapshot.rawSettingsJson,
    studioInitialized: true,
    chatbotTitle: snapshot.chatbotTitle,
    chatbotPrompt: snapshot.chatbotPrompt,
    assistantName: snapshot.assistantName,
    publicEmbedEnabled: snapshot.publicEmbedEnabled,
    allowedDomains: snapshot.allowedDomains,
    nameLabel: snapshot.nameLabel,
    namePlaceholder: snapshot.namePlaceholder,
    emailLabel: snapshot.emailLabel,
    emailPlaceholder: snapshot.emailPlaceholder,
    phoneLabel: snapshot.phoneLabel,
    phonePlaceholder: snapshot.phonePlaceholder,
    chatResetConversationAfterHours: undefined,
    chatResetConversationAfterValue: snapshot.resetConversationAfterValue,
    chatResetConversationAfterUnit: snapshot.resetConversationAfterUnit,
    chatResetConversationAfterAction: snapshot.resetConversationAfterAction,
    preChatFormEnabled: snapshot.preChatFormEnabled,
    preChatFormInactivityRule: {
      enabled: snapshot.preChatFormInactivityEnabled,
      timeoutValue: Math.max(1, Number(snapshot.preChatFormInactivityValue) || 1),
      timeoutUnit: snapshot.preChatFormInactivityUnit,
      action: snapshot.preChatFormInactivityAction,
    },
    preChatFormTemplate: snapshot.preChatFormTemplate,
    preChatFormTitle: snapshot.preChatFormTitle,
    preChatFormDescription: snapshot.preChatFormDescription,
    preChatFormSubmitLabel: snapshot.preChatFormSubmitLabel,
    preChatFormShowNameField: snapshot.preChatFormShowNameField,
    preChatFormShowEmailField: snapshot.preChatFormShowEmailField,
    preChatFormShowPhoneField: snapshot.preChatFormShowPhoneField,
    preChatFormRequireName: snapshot.preChatFormRequireName,
    preChatFormRequireEmail: snapshot.preChatFormRequireEmail,
    preChatFormRequirePhone: snapshot.preChatFormRequirePhone,
    preChatFormRequireContactMethod: snapshot.preChatFormRequireContactMethod,
    preChatFormShowDepartmentField: snapshot.preChatFormShowDepartmentField,
    preChatFormDepartmentLabel: snapshot.preChatFormDepartmentLabel,
    preChatFormDepartmentPlaceholder: snapshot.preChatFormDepartmentPlaceholder,
    preChatFormDepartmentOptions: snapshot.preChatFormDepartmentOptions,
    termsEnabled: snapshot.termsEnabled,
    termsLabel: snapshot.termsLabel,
    termsLinkText: snapshot.termsLinkText,
    termsLinkUrl: snapshot.termsLinkUrl,
    automationFlows,
    defaultFlowId: defaultFlow.id,
    quickActions: defaultFlow.quickActions,
    flowStages: defaultFlow.flowStages,
    flowTriggers: defaultFlow.flowTriggers,
    pauseNodes: defaultFlow.pauseNodes,
    flowVariables: snapshot.flowVariables,
    assignmentRules: snapshot.assignmentRules,
    messageCoherence: snapshot.messageCoherence,
    studioNodeLayout: defaultFlow.studioNodeLayout,
    studioViewport: defaultFlow.studioViewport,
    allowHumanHandoff: true,
  }
}

export function buildFlowFromAgentDraft(draft: ChatbotStudioFlowDraft): ChatbotAutomationFlow {
  const stageIdByKey = new Map<string, string>()
  const actionIdByKey = new Map<string, string>()

  const flowStages: ChatbotFlowStage[] = draft.stages.map((stage) => {
    const id = makeId('stage')
    stageIdByKey.set(stage.key, id)
    return {
      id,
      title: stage.title,
      description: stage.description,
      prompt: plainTextToRichTextHtml(stage.prompt),
      templateKey: null,
      nextField: stage.nextField,
      endChatbotSession: stage.endChatbotSession,
      quickActionIds: [],
      responseOptions: [],
      inactivityRule: getDefaultChatbotInactivityRule(),
    }
  })

  const quickActions: ChatbotQuickAction[] = draft.quickActions.map((action) => {
    const id = makeId('action')
    actionIdByKey.set(action.key, id)
    return {
      id,
      label: action.label,
      kind: action.kind,
      message: action.message,
      targetStageId: '',
      targetTriggerId: '',
      actionUrl: null,
      responseAttachmentType: null,
      responseAttachmentUrl: null,
      responseAttachmentName: null,
      enabled: true,
      inactivityRule: getDefaultChatbotInactivityRule(),
      automation: getDefaultChatbotQuickActionAutomationConfig(),
    }
  })

  const stageById = new Map(flowStages.map((stage) => [stage.id, stage]))

  draft.stages.forEach((stage) => {
    const currentStage = stageById.get(stageIdByKey.get(stage.key) ?? '')
    if (!currentStage) return
    currentStage.quickActionIds = stage.quickActionKeys
      .map((key) => actionIdByKey.get(key))
      .filter((id): id is string => Boolean(id))
    currentStage.responseOptions = stage.responseOptions.map((option): ChatbotFlowResponseOption => ({
      id: makeId('option'),
      label: option.label,
      userMessage: option.userMessage,
      assistantReply: option.assistantReply,
      matchMode: option.matchMode,
      matchValue: option.matchValue || option.label,
      targetStageId: option.targetStageKey ? (stageIdByKey.get(option.targetStageKey) ?? '') : '',
      targetActionId: '',
      targetTriggerId: '',
    }))
  })

  const flowTriggers: ChatbotFlowTrigger[] = draft.triggers.map((trigger) => ({
    id: makeId('trigger'),
    label: trigger.label,
    event: trigger.event,
    matchMode: trigger.matchMode,
    matchValue: trigger.matchValue,
    targetStageId: trigger.targetStageKey ? (stageIdByKey.get(trigger.targetStageKey) ?? '') : '',
    targetActionId: '',
    targetTriggerId: '',
    assistantReply: trigger.assistantReply,
    enabled: true,
    conditions: [],
    inactivityRule: getDefaultChatbotInactivityRule(),
  }))

  const studioNodeLayout: StudioNodeLayout = {}
  flowStages.forEach((stage, index) => {
    studioNodeLayout[`stage:${stage.id}`] = { x: 112, y: 56 + index * 236 }
  })
  quickActions.forEach((action, index) => {
    studioNodeLayout[`action:${action.id}`] = { x: 588, y: 56 + index * 148 }
  })
  flowTriggers.forEach((trigger, index) => {
    studioNodeLayout[`trigger:${trigger.id}`] = { x: 112, y: 56 + (flowStages.length + index) * 236 }
  })

  return {
    id: makeId('flow'),
    name: draft.flowName,
    description: draft.flowDescription,
    enabled: true,
    isDefault: true,
    providers: getDefaultChatbotAutomationProviders(),
    startStageId: draft.startStageKey ? (stageIdByKey.get(draft.startStageKey) ?? flowStages[0]?.id ?? '') : (flowStages[0]?.id ?? ''),
    quickActions,
    flowStages,
    flowTriggers,
    pauseNodes: [],
    studioNodeLayout,
    studioViewport: { x: 48, y: 36, scale: 0.88 },
  }
}

export function serializeBuilderState(state: BuilderState) {
  return JSON.stringify(state)
}

export function renderInactivityRuleFields(args: {
  title: string
  description: string
  rule: ChatbotInactivityRule
  onChange: (rule: ChatbotInactivityRule) => void
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-slate-900">{args.title}</div>
          <div className="text-xs text-slate-500">{args.description}</div>
        </div>
        <Switch checked={args.rule.enabled} onCheckedChange={(checked) => args.onChange({ ...args.rule, enabled: checked })} />
      </div>
      {args.rule.enabled ? (
        <div className="grid gap-3 md:grid-cols-3">
          <div className="grid gap-2">
            <Label>Tiempo</Label>
            <Input value={String(args.rule.timeoutValue)} onChange={(event) => args.onChange({ ...args.rule, timeoutValue: Math.max(1, Number(event.target.value.replace(/[^0-9]/g, '')) || 1) })} />
          </div>
          <div className="grid gap-2">
            <Label>Unidad</Label>
            <Select value={args.rule.timeoutUnit} onValueChange={(value) => args.onChange({ ...args.rule, timeoutUnit: value as ChatbotInactivityUnit })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="minutes">Minutos</SelectItem>
                <SelectItem value="hours">Horas</SelectItem>
                <SelectItem value="days">Días</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Al vencer</Label>
            <Select value={args.rule.action} onValueChange={(value) => args.onChange({ ...args.rule, action: value as ChatbotInactivityAction })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="restart">Volver al inicio</SelectItem>
                <SelectItem value="close">Cerrar conversación</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function renderQuickActionAttachmentFields(args: {
  action: ChatbotQuickAction
  update: (patch: Partial<ChatbotQuickAction>) => void
}) {
  const attachmentEnabled = Boolean(args.action.responseAttachmentType)

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-slate-900">Adjunto de respuesta</div>
          <div className="text-xs text-slate-500">Envía una imagen o PDF junto con la respuesta de esta acción.</div>
        </div>
        <Switch
          checked={attachmentEnabled}
          onCheckedChange={(checked) => args.update(checked
            ? { responseAttachmentType: 'image', responseAttachmentUrl: args.action.responseAttachmentUrl || '', responseAttachmentName: args.action.responseAttachmentName || '' }
            : { responseAttachmentType: null, responseAttachmentUrl: null, responseAttachmentName: null })}
        />
      </div>
      {attachmentEnabled ? (
        <>
          <div className="grid gap-2">
            <Label>Tipo de adjunto</Label>
            <Select value={args.action.responseAttachmentType || 'image'} onValueChange={(value) => args.update({ responseAttachmentType: value as ChatbotQuickActionAttachmentType })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="image">Imagen</SelectItem>
                <SelectItem value="document">PDF o documento</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>URL del adjunto</Label>
            <Input value={args.action.responseAttachmentUrl || ''} onChange={(event) => args.update({ responseAttachmentUrl: event.target.value })} placeholder="https://..." />
          </div>
          <div className="grid gap-2">
            <Label>Nombre visible</Label>
            <Input value={args.action.responseAttachmentName || ''} onChange={(event) => args.update({ responseAttachmentName: event.target.value })} placeholder="Catálogo julio 2026.pdf" />
          </div>
        </>
      ) : null}
    </div>
  )
}

