import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { Activity, Bot, Copy, Download, Eye, Facebook, Globe, Goal, Info, Instagram, MessageCircle, MoreHorizontal, Target, TrendingUp, Upload } from 'lucide-react'
import { CrmAddonsMarketplaceCard } from '@/components/crm/crm-addons-marketplace-card'
import { CrmBridgeDiagnostics } from '@/components/crm/crm-bridge-diagnostics'
import {
  FacebookBrandLogo,
  GmailBrandLogo,
  GoogleCalendarBrandLogo,
  GoogleSheetsBrandLogo,
  InstagramBrandLogo,
  MessengerBrandLogo,
  MetaBrandLogo,
  MicrosoftBrandLogo,
  OutlookBrandLogo,
  SlackBrandLogo,
  TeamsBrandLogo,
  TikTokBrandLogo,
  WhatsAppBrandLogo,
  YouTubeBrandLogo,
} from '@/components/crm/crm-brand-logos'
import { CrmIntegrationsChatbotBuilderSections } from '@/components/crm/crm-integrations-chatbot-builder-sections'
import { CrmIntegrationsChatbotFlowSection } from '@/components/crm/crm-integrations-chatbot-flow-section'
import type { ChatbotCanvasConnection, ChatbotCanvasNode } from '@/components/crm/crm-integrations-chatbot-flow-types'
import { useI18n } from '@/components/providers/i18n-provider'
import { CrmIntegrationsChatbotBuilderModal } from '@/components/crm/crm-integrations-chatbot-builder-modal'
import { CrmIntegrationsMetricsTab } from '@/components/crm/crm-integrations-metrics-tab'
import { CrmMessagingConsumption } from '@/components/crm/crm-messaging-consumption'
import { CrmMarketingSeoTab } from '@/components/crm/crm-marketing-seo-tab'
import { CrmGoogleChannelConnectors } from '@/components/crm/crm-google-channel-connectors'
import { CrmIntegrationsChatbotWizardSections } from '@/components/crm/crm-integrations-chatbot-wizard-sections'
import { CrmIntegrationsWebFormBuilderModal } from '@/components/crm/crm-integrations-web-form-builder-modal'
import { CrmIntegrationsWebFormSections } from '@/components/crm/crm-integrations-web-form-sections'
import { ErpPageHero, ErpSectionHeading } from '@/components/dashboard/erp-page-chrome'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  getDefaultChatbotFlowStages,
  getDefaultChatbotQuickActions,
  normalizeChatbotFlowStages,
  normalizeChatbotQuickActions,
  type ChatbotFlowNextField,
  type ChatbotFlowResponseMatchMode,
  type ChatbotFlowResponseOption,
  type ChatbotFlowStage,
  type ChatbotQuickAction,
} from '@/lib/crm-chatbot-flow'
import {
  getChatbotStudioSettings,
  getDefaultChatbotAutomationFlowFromSettings,
  mergeChatbotDefaultFlowSettings,
  type ChatbotAutomationProvider,
} from '@/lib/crm-chatbot-studio'
import {
  getPublicChatbotPreChatFormPreset,
  getPublicChatbotPreChatFormPresets,
  getPublicChatbotSettings,
  type PublicChatbotResetConversationUnit,
} from '@/lib/crm-public-chatbot'
import { type ChatbotInactivityAction, type ChatbotInactivityUnit } from '@/lib/crm-chatbot-inactivity'
import {
  buildBookingEmbedUrl,
  buildBookingIframeSnippet,
  buildBookingSnippet,
  buildChatbotEmbedUrl,
  buildChatbotIframeSnippet,
  buildChatbotSnippet,
  buildGmailAppsScriptSnippet,
  buildOutlookPayloadExample,
  buildWebFormEmbedUrl,
  buildWebFormIframeSnippet,
  buildWebFormSnippet,
  buildWebhookPayloadExample,
  getChannelProviderLabel,
  makeDemoToken,
  type CrmBridgeKind,
  type CrmChannelProvider,
} from '@/lib/crm-integration-assets'
import { channelHasActivity, getChannelArchiveState, isChannelArchived } from '@/lib/crm-channel-archive'
import {
  getDefaultWebFormPurposeFormState,
  getWebFormPurposeFormState,
  getWebFormPurposeLabel,
  pickWebFormPurposeFormState,
  type WebFormPurposeFormState,
} from '@/lib/crm-web-form-purpose'
import {
  getBookingSettingsFormState,
  serializeBookingSettingsFormState,
  type BookingSettingsFormState,
} from '@/lib/crm-booking-settings'
import {
  getCrmResponseEmailFormState,
  serializeCrmResponseEmailFormState,
  type CrmResponseEmailFormState,
} from '@/lib/crm-response-email'
import { CrmIntegrationsWebFormPurposeSection } from '@/components/crm/crm-integrations-web-form-purpose-section'
import {
  createWebFormEntityId,
  normalizeWebFormCustomFields,
  normalizeWebFormVariables,
  type WebFormCustomField,
  type WebFormCustomFieldType,
  type WebFormVariable,
} from '@/lib/crm-web-form-schema'

export type ChannelStatus = 'DRAFT' | 'TESTING' | 'ACTIVE' | 'DISABLED' | 'ERROR'

export type ChannelListTab = 'active' | 'disabled' | 'archived'

export type ChannelRemovalStep = 'confirm' | 'testing' | 'blocked' | 'deactivated'

export type WhatsAppConnectionMode = 'CRM_ONLY' | 'HYBRID_CRM_PHONE'

export type ChannelConnection = {
  id: string
  name: string
  provider: CrmChannelProvider
  status: ChannelStatus
  sede?: {
    id: string
    nombre: string
    codigo?: string | null
  } | null
  verifyTokenPreview?: string | null
  settingsJson?: Record<string, unknown> | null
  externalAccountId?: string | null
  externalPageId?: string | null
  externalPhoneNumberId?: string | null
  lastWebhookAt?: string | null
  lastErrorAt?: string | null
  lastErrorMessage?: string | null
  updatedAt: string
  createdAt: string
  archivedAt?: string | null
  _count?: { conversations: number; captures: number }
  outboundMessagingStats?: {
    config?: {
      perChannelDaily?: number | null
      perChannelMonthly?: number | null
      perEmpresaDaily?: number | null
      perEmpresaMonthly?: number | null
    } | null
    usage?: {
      perChannelDaily: number
      perChannelMonthly: number
      perEmpresaDaily: number
      perEmpresaMonthly: number
    } | null
    meters?: Array<{
      key: string
      label: string
      limit: number
      used: number
      percentage: number
    }>
  }
}

export type MetaPageAsset = {
  pageId: string
  pageName: string
  instagramAccountId?: string | null
  instagramUsername?: string | null
  instagramName?: string | null
}

export type MetaWhatsAppAsset = {
  businessId: string
  businessName: string
  wabaId: string
  wabaName: string
  phoneNumberId: string
  displayPhoneNumber?: string | null
  verifiedName?: string | null
}

export type JsonResponse<T> = { success?: boolean; data?: T; error?: string; code?: string }


export type TemplatePreset = {
  key: string
  name: string
  provider: CrmChannelProvider
  bridgeKind?: CrmBridgeKind
  description: string
  connectionModel: string
  readiness: string
  focus: string
}

export type IntegrationGuideKey = TemplatePreset['key']
export type GuideAccent = 'sky' | 'emerald' | 'violet' | 'amber' | 'blue' | 'fuchsia' | 'slate'

export type IntegrationGuideStep = {
  title: string
  detail: string
  bullets: string[]
}

export type IntegrationGuide = {
  title: string
  summary: string
  audience: string
  estimatedTime: string
  accent: GuideAccent
  prerequisites: string[]
  steps: IntegrationGuideStep[]
  validations: string[]
  troubleshooting: string[]
  assets: Array<{ label: string; value: string }>
  visualTitle: string
  visualDescription: string
  visualNodes: Array<{ label: string; caption: string }>
}

export type IntegrationSnippets = {
  webForm: string
  webFormIframe: string
  webFormEmbedUrl: string
  chatbot: string
  chatbotIframe: string
  chatbotEmbedUrl: string
  gmail: string
  outlook: string
  webhook: string
  googleSheetsPreview: string
  googleSheetsImport: string
  googleSheetsExport: string
}

export type ImplementationAssetCard = {
  id: string
  title: string
  description: string
  value: string
  copyLabel: string
  disabled?: boolean
}

export type WizardStep = 'template' | 'purpose' | 'config' | 'review' | 'implementation'
export type ChatbotPreviewMode = 'floating' | 'compact' | 'expanded'
export type ChatbotPreviewViewport = 'desktop' | 'mobile'
export type CrmWorkspaceView = 'operations' | 'chatbots' | 'google' | 'marketing' | 'addons' | 'metrics' | 'messaging'
export type ChatbotsPanelView = 'channels' | 'studio'
export type CrmOperationsPanelView = 'preview' | 'readiness' | 'assets'
export type LauncherPosition = 'left' | 'center' | 'right'
export type LauncherSize = 'compact' | 'standard' | 'large'
export type LauncherPlacement = 'fixed' | 'absolute'
export type PanelShadowPreset = 'soft' | 'medium' | 'strong'
export type ChatbotBuilderSection = 'brand' | 'flow' | 'launcher' | 'copy'
export type ChatbotWizardSection = 'base' | 'brand' | 'launcher' | 'copy'
export type WebFormConfigSection = 'purpose' | 'booking' | 'base' | 'styles' | 'fields' | 'variables' | 'size' | 'texts' | 'terms' | 'email' | 'technical'

export type GoogleSheetsActionState = {
  loadingPreview: boolean
  loadingImport: boolean
  previewResult: null | {
    csvUrl: string
    totalRows: number
    headers: string[]
    preview: Array<Record<string, unknown>>
  }
  importResult: null | {
    importedRows: number
    skippedRows: number
    opportunitiesCreated: number
    processedRows: number
  }
  error: string
}

export type ChannelGoalTargets = {
  operational: string
  captures: string
  conversations: string
  conversion: string
  acceptance: string
}

export type KpiScopeType = 'COMPANY' | 'SEDE' | 'CHANNEL' | 'CAMPAIGN'

export type KpiGoalSettings = {
  operationalTarget: number | null
  capturesTarget: number | null
  conversationsTarget: number | null
  conversionTargetPct: number | null
  minimumAcceptancePct: number | null
}

export type KpiCampaignOption = {
  id: string
  label: string
  channelId: string
  channelName: string
  captures: number
  conversations: number
  timeline: Array<{
    key: string
    label: string
    captures: number
    conversations: number
    channels: number
  }>
}

export type KpiSettingsResponse = {
  companyName: string
  currentSede: { id: string; nombre: string } | null
  settings: {
    company: KpiGoalSettings
    bySede: Record<string, KpiGoalSettings>
    byChannel: Record<string, KpiGoalSettings>
    byCampaign: Record<string, KpiGoalSettings>
  }
  campaignOptions: KpiCampaignOption[]
}

export type KpiFeedback = {
  tone: 'success' | 'error'
  message: string
} | null

export type ReadinessItem = {
  label: string
  done: boolean
  hint: string
}

export type MetaConnectionFeedback = {
  status: 'connected' | 'error'
  message: string
}

export type MetaOnboardingState = 'idle' | 'waiting' | 'success' | 'error'

export type MetaSelectionTarget = 'phone' | 'page' | 'instagram' | null

export type WebFormBuilderState = Pick<ChannelFormState,
  'publicEmbedEnabled'
  | 'iframeHeight'
  | 'allowedDomains'
  | 'accentColor'
  | 'pageBackgroundColor'
  | 'backgroundColor'
  | 'fontFamily'
  | 'formTitle'
  | 'formDescription'
  | 'submitCtaLabel'
  | 'formSuccessMessage'
  | 'formCardRadius'
  | 'formInputRadius'
  | 'formFieldSpacing'
  | 'formPadding'
  | 'formFontSize'
  | 'formLabelColor'
  | 'formInputTextColor'
  | 'formInputBackgroundColor'
  | 'formInputBorderColor'
  | 'formCtaColor'
  | 'formCtaTextColor'
  | 'showNameField'
  | 'showEmailField'
  | 'showPhoneField'
  | 'showCompanyField'
  | 'showCityField'
  | 'showProductField'
  | 'showMessageField'
  | 'nameLabel'
  | 'namePlaceholder'
  | 'emailLabel'
  | 'emailPlaceholder'
  | 'phoneLabel'
  | 'phonePlaceholder'
  | 'companyLabel'
  | 'companyPlaceholder'
  | 'cityLabel'
  | 'cityPlaceholder'
  | 'productLabel'
  | 'productPlaceholder'
  | 'messageLabel'
  | 'messagePlaceholder'
  | 'webFormCustomFields'
  | 'webFormVariables'
  | 'termsEnabled'
  | 'termsRequired'
  | 'termsLabel'
  | 'termsLinkText'
  | 'termsLinkUrl'
> & WebFormPurposeFormState & BookingSettingsFormState & CrmResponseEmailFormState

export type ChatbotBuilderState = Pick<ChannelFormState,
  'chatbotTitle'
  | 'chatbotPrompt'
  | 'assistantName'
  | 'publicEmbedEnabled'
  | 'iframeHeight'
  | 'allowedDomains'
  | 'accentColor'
  | 'pageBackgroundColor'
  | 'backgroundColor'
  | 'fontFamily'
  | 'floatingLauncherEnabled'
  | 'launcherLabel'
  | 'launcherIcon'
  | 'launcherIconImageUrl'
  | 'launcherPlacement'
  | 'launcherPosition'
  | 'launcherSize'
  | 'launcherStartsCollapsed'
  | 'launcherOffsetX'
  | 'launcherOffsetY'
  | 'launcherZIndex'
  | 'panelZIndex'
  | 'backdropZIndex'
  | 'headerBadgeLabel'
  | 'statusBadgeLabel'
  | 'chatShellRadius'
  | 'messageBubbleRadius'
  | 'panelShadowPreset'
  | 'showProductField'
  | 'nameLabel'
  | 'namePlaceholder'
  | 'emailLabel'
  | 'emailPlaceholder'
  | 'phoneLabel'
  | 'phonePlaceholder'
  | 'productLabel'
  | 'productPlaceholder'
  | 'messageLabel'
  | 'messagePlaceholder'
  | 'chatResetConversationAfterValue'
  | 'chatResetConversationAfterUnit'
  | 'chatResetConversationAfterAction'
  | 'preChatFormEnabled'
  | 'preChatFormInactivityEnabled'
  | 'preChatFormInactivityValue'
  | 'preChatFormInactivityUnit'
  | 'preChatFormInactivityAction'
  | 'preChatFormTemplate'
  | 'preChatFormTitle'
  | 'preChatFormDescription'
  | 'preChatFormSubmitLabel'
  | 'preChatFormShowNameField'
  | 'preChatFormShowEmailField'
  | 'preChatFormShowPhoneField'
  | 'preChatFormRequireName'
  | 'preChatFormRequireEmail'
  | 'preChatFormRequirePhone'
  | 'preChatFormRequireContactMethod'
  | 'preChatFormShowDepartmentField'
  | 'preChatFormDepartmentLabel'
  | 'preChatFormDepartmentPlaceholder'
  | 'preChatFormDepartmentOptions'
  | 'termsEnabled'
  | 'termsLabel'
  | 'termsLinkText'
  | 'termsLinkUrl'
  | 'chatLegalNoticeEnabled'
  | 'chatPrivacyPolicyUrl'
  | 'chatTermsOfUseUrl'
  | 'quickActions'
  | 'flowStages'
>

export type ChatbotFlowStageId = ChannelFormState['flowStages'][number]['id']

export const WEB_FORM_SECTION_OPTIONS: Array<{ id: WebFormConfigSection; label: string }> = [
  { id: 'purpose', label: 'Finalidad' },
  { id: 'fields', label: 'Campos personalizados' },
  { id: 'base', label: 'Base del canal' },
  { id: 'styles', label: 'Estilos' },
  { id: 'variables', label: 'Variables' },
  { id: 'size', label: 'Tamaño' },
  { id: 'texts', label: 'Textos' },
  { id: 'terms', label: 'Términos' },
  { id: 'email', label: 'Correo de respuesta' },
  { id: 'technical', label: 'Configuración técnica' },
]

export const BOOKING_SECTION_OPTIONS: Array<{ id: WebFormConfigSection; label: string }> = [
  { id: 'booking', label: 'Agenda y disponibilidad' },
  { id: 'base', label: 'Base del canal' },
  { id: 'styles', label: 'Estilos' },
  { id: 'texts', label: 'Textos' },
  { id: 'email', label: 'Correo de respuesta' },
  { id: 'size', label: 'Tamaño' },
  { id: 'technical', label: 'Configuración técnica' },
]

export const WEB_FORM_CUSTOM_FIELD_TYPE_OPTIONS: Array<{ value: WebFormCustomFieldType; label: string }> = [
  { value: 'input', label: 'Texto' },
  { value: 'textarea', label: 'Texto largo' },
  { value: 'phone', label: 'Teléfono' },
  { value: 'email', label: 'Correo' },
  { value: 'number', label: 'Número' },
  { value: 'date', label: 'Fecha' },
  { value: 'url', label: 'URL' },
  { value: 'select', label: 'Desplegable' },
  { value: 'radio', label: 'Opciones' },
  { value: 'check', label: 'Check' },
  { value: 'file', label: 'Archivo' },
]

export const CHATBOT_WIZARD_SECTION_OPTIONS: Array<{ id: ChatbotWizardSection; label: string }> = [
  { id: 'base', label: 'Base del canal' },
  { id: 'brand', label: 'Apariencia del Widget' },
  { id: 'launcher', label: 'Launcher' },
  { id: 'copy', label: 'Captura y copy' },
]

export function getWebFormFieldTypeLabel(type: WebFormCustomFieldType) {
  return WEB_FORM_CUSTOM_FIELD_TYPE_OPTIONS.find((item) => item.value === type)?.label ?? type
}

export function getInitialChannelForm() {
  const preChatPreset = getPublicChatbotPreChatFormPreset('sales-support')

  return {
    templateKey: 'web-form',
    name: 'Formulario Web Principal',
    provider: 'WEB_FORM' as CrmChannelProvider,
    status: 'TESTING' as ChannelStatus,
    testingToken: makeDemoToken(),
    bridgeKind: 'GENERIC' as CrmBridgeKind,
    googleSheetsSpreadsheetId: '',
    googleSheetsSheetName: 'Leads',
    googleSheetsPublishedCsvUrl: '',
    googleSheetsRowLimit: '200',
    googleSheetsImportMode: 'LEADS_ONLY' as 'LEADS_ONLY' | 'LEADS_AND_OPPORTUNITIES',
    googleSheetsOpportunityStage: 'QUALIFIED',
    bookingNotifyByEmail: true,
    bookingNotifyByWhatsApp: true,
    ...getBookingSettingsFormState(null),
    ...getCrmResponseEmailFormState(null),
    outgoingWebhookUrl: '',
    externalAccountId: '',
    externalPageId: '',
    externalPhoneNumberId: '',
    whatsappConnectionMode: 'CRM_ONLY' as WhatsAppConnectionMode,
    whatsappDisplayPhoneNumber: '',
    whatsappAccessToken: '',
    whatsappApiVersion: 'v23.0',
    outboundLimitPerChannelDay: '',
    outboundLimitPerChannelMonth: '',
    outboundLimitPerEmpresaDay: '',
    outboundLimitPerEmpresaMonth: '',
    formSelector: '#lead-form',
    chatbotTitle: 'Asesor virtual SGDigital',
    chatbotPrompt: 'Cuéntanos tu proyecto y te contactamos.',
    assistantName: 'Asesor virtual SGDigital',
    chatResetConversationAfterValue: '12',
    chatResetConversationAfterUnit: 'hours' as PublicChatbotResetConversationUnit,
    chatResetConversationAfterAction: 'restart' as ChatbotInactivityAction,
    preChatFormEnabled: false,
    preChatFormInactivityEnabled: false,
    preChatFormInactivityValue: '12',
    preChatFormInactivityUnit: 'hours' as ChatbotInactivityUnit,
    preChatFormInactivityAction: 'restart' as ChatbotInactivityAction,
    preChatFormTemplate: preChatPreset.value,
    preChatFormTitle: preChatPreset.title,
    preChatFormDescription: preChatPreset.description,
    preChatFormSubmitLabel: preChatPreset.submitLabel,
    preChatFormShowNameField: preChatPreset.showNameField,
    preChatFormShowEmailField: preChatPreset.showEmailField,
    preChatFormShowPhoneField: preChatPreset.showPhoneField,
    preChatFormRequireName: preChatPreset.requireName,
    preChatFormRequireEmail: preChatPreset.requireEmail,
    preChatFormRequirePhone: preChatPreset.requirePhone,
    preChatFormRequireContactMethod: preChatPreset.requireContactMethod,
    preChatFormShowDepartmentField: preChatPreset.showDepartmentField,
    preChatFormDepartmentLabel: preChatPreset.departmentLabel,
    preChatFormDepartmentPlaceholder: preChatPreset.departmentPlaceholder,
    preChatFormDepartmentOptions: preChatPreset.departmentOptions.map((item) => item.label).join('\n'),
    publicEmbedEnabled: true,
    iframeHeight: '720',
    allowedDomains: '',
    accentColor: '#1d4ed8',
    pageBackgroundColor: 'transparent',
    backgroundColor: '#ffffff',
    fontFamily: 'ui-sans-serif, system-ui, sans-serif',
    floatingLauncherEnabled: true,
    launcherLabel: 'Abrir asesor virtual',
    launcherIcon: 'bot',
    launcherIconImageUrl: '',
    launcherPosition: 'right' as LauncherPosition,
    launcherPlacement: 'fixed' as LauncherPlacement,
    launcherSize: 'standard' as LauncherSize,
    launcherStartsCollapsed: true,
    launcherOffsetX: '60',
    launcherOffsetY: '60',
    launcherZIndex: '2147483647',
    panelZIndex: '2147483646',
    backdropZIndex: '2147483645',
    headerBadgeLabel: 'Chatbot CRM',
    statusBadgeLabel: 'En linea',
    chatShellRadius: '30',
    messageBubbleRadius: '22',
    panelShadowPreset: 'medium' as PanelShadowPreset,
    formTitle: 'Solicita tu cotización',
    formDescription: 'Completa el formulario y nuestro equipo comercial te contactará.',
    submitCtaLabel: 'Enviar solicitud',
    formSuccessMessage: 'Gracias. Ya recibimos tu solicitud y la estamos enviando al CRM.',
    formCardRadius: '28',
    formInputRadius: '16',
    formFieldSpacing: '14',
    formPadding: '24',
    formFontSize: '14',
    formLabelColor: '#0f172a',
    formInputTextColor: '#0f172a',
    formInputBackgroundColor: '#ffffff',
    formInputBorderColor: '#cbd5e1',
    formCtaColor: '#1d4ed8',
    formCtaTextColor: '#ffffff',
    showNameField: true,
    showEmailField: true,
    showPhoneField: true,
    showCompanyField: false,
    showCityField: false,
    showProductField: true,
    quickActions: getDefaultChatbotQuickActions(),
    flowStages: getDefaultChatbotFlowStages(),
    showMessageField: true,
    nameLabel: 'Nombre',
    namePlaceholder: 'Tu nombre',
    emailLabel: 'Correo',
    emailPlaceholder: 'tu@correo.com',
    phoneLabel: 'Teléfono o WhatsApp',
    phonePlaceholder: '300 000 0000',
    companyLabel: 'Empresa',
    companyPlaceholder: 'Nombre de la empresa',
    cityLabel: 'Ciudad',
    cityPlaceholder: 'Ciudad o sede',
    productLabel: 'Producto',
    productPlaceholder: '¿Qué producto necesitas?',
    messageLabel: 'Mensaje',
    messagePlaceholder: 'Cuéntanos qué necesitas y para cuándo.',
    ...getDefaultWebFormPurposeFormState(),
    webFormCustomFields: [] as WebFormCustomField[],
    webFormVariables: [] as WebFormVariable[],
    termsEnabled: false,
    termsRequired: true,
    termsLabel: 'Acepto el tratamiento de datos personales.',
    termsLinkText: 'Leer términos',
    termsLinkUrl: '',
    chatLegalNoticeEnabled: true,
    chatPrivacyPolicyUrl: '',
    chatTermsOfUseUrl: '',
  }
}

export function getInitialGoogleSheetsActionState(): GoogleSheetsActionState {
  return {
    loadingPreview: false,
    loadingImport: false,
    previewResult: null,
    importResult: null,
    error: '',
  }
}

export type ChannelFormState = ReturnType<typeof getInitialChannelForm>

export const CHANNEL_STATUS_OPTIONS: ChannelStatus[] = ['DRAFT', 'TESTING', 'ACTIVE', 'DISABLED', 'ERROR']

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  { key: 'web-form', name: 'Formulario Web', provider: 'WEB_FORM', description: 'Captura leads con finalidad configurable: captura básica, regalo por correo o WhatsApp, thank you page o cupón de descuento.', connectionModel: 'Iframe + script', readiness: 'Operativo hoy', focus: 'Captura de formularios, regalos y campañas' },
  { key: 'web-booking', name: 'Agenda Web', provider: 'WEB_FORM', bridgeKind: 'BOOKING', description: 'Agenda citas desde un iframe en la web y consúmelas directo en el CRM con confirmación automática.', connectionModel: 'Iframe + API', readiness: 'Operativo hoy', focus: 'Citas, seguimiento y notificación al usuario' },
  { key: 'web-chatbot', name: 'Chatbot Web', provider: 'WEB_CHATBOT', description: 'Chat embebible por iframe con hilo en tiempo real dentro del CRM.', connectionModel: 'Iframe publico', readiness: 'Operativo hoy', focus: 'Conversación, handoff y lead capture' },
  { key: 'whatsapp-cloud', name: 'WhatsApp Cloud', provider: 'WHATSAPP_CLOUD', description: 'Webhook listo para pruebas y conexión oficial.', connectionModel: 'Webhook nativo', readiness: 'Demo avanzada', focus: 'Inbox y mensajes inbound' },
  { key: 'facebook-page', name: 'Facebook / Messenger', provider: 'FACEBOOK_PAGE', description: 'Inbox social vía webhook para mensajes de páginas Meta.', connectionModel: 'Webhook nativo', readiness: 'Demo avanzada', focus: 'Social inbox y conversaciones' },
  { key: 'instagram-dm', name: 'Instagram DM', provider: 'INSTAGRAM_DM', description: 'Captura mensajes de Instagram y llévalos al inbox del CRM.', connectionModel: 'Webhook nativo', readiness: 'Demo avanzada', focus: 'DMs y campañas de performance' },
  { key: 'gmail-bridge', name: 'Gmail Inbox Bridge', provider: 'WEB_FORM', bridgeKind: 'GMAIL', description: 'Apps Script para empujar correos comerciales al inbox omnicanal.', connectionModel: 'Bridge Apps Script', readiness: 'Operativo hoy', focus: 'Correos de prospectos a CRM' },
  { key: 'outlook-bridge', name: 'Outlook Inbox Bridge', provider: 'WEB_FORM', bridgeKind: 'OUTLOOK', description: 'Bridge operativo para Power Automate y Microsoft 365.', connectionModel: 'Bridge Power Automate', readiness: 'Operativo hoy', focus: 'Inbox comercial de Microsoft' },
  { key: 'google-sheets-bridge', name: 'Google Sheets Bridge', provider: 'WEB_FORM', bridgeKind: 'GOOGLE_SHEETS', description: 'Importa y exporta leads desde hojas comerciales sin crear otro módulo.', connectionModel: 'CSV bridge', readiness: 'Operativo hoy', focus: 'Backoffice comercial y campañas' },
  { key: 'google-calendar-bridge', name: 'Google Calendar Bridge', provider: 'WEB_FORM', bridgeKind: 'GOOGLE_CALENDAR', description: 'Empuja tareas y citas del CRM hacia Google Calendar mediante webhook saliente.', connectionModel: 'Outgoing webhook', readiness: 'Operativo hoy', focus: 'Agenda comercial sincronizada' },
  { key: 'microsoft-365-calendar-bridge', name: 'Microsoft 365 Calendar Bridge', provider: 'WEB_FORM', bridgeKind: 'MICROSOFT_365_CALENDAR', description: 'Sincroniza tareas agendadas del CRM hacia Microsoft 365 Calendar con webhook saliente.', connectionModel: 'Outgoing webhook', readiness: 'Operativo hoy', focus: 'Agenda comercial en Microsoft 365' },
  { key: 'slack-bridge', name: 'Slack Alerts Bridge', provider: 'WEB_FORM', bridgeKind: 'SLACK', description: 'Recibe alertas internas de CRM en Slack vía webhook saliente.', connectionModel: 'Outgoing webhook', readiness: 'Operativo hoy', focus: 'Coordinación comercial interna' },
  { key: 'teams-bridge', name: 'Microsoft Teams Alerts Bridge', provider: 'WEB_FORM', bridgeKind: 'TEAMS', description: 'Envía alertas internas de CRM a Teams usando webhook saliente.', connectionModel: 'Outgoing webhook', readiness: 'Operativo hoy', focus: 'Coordinación comercial interna' },
  { key: 'meta-lead-ads-bridge', name: 'Meta Lead Ads Bridge', provider: 'WEB_FORM', bridgeKind: 'META_LEAD_ADS', description: 'Recibe leads de Meta Lead Ads por webhook bridge, n8n, Make o middleware propio.', connectionModel: 'Bridge automation', readiness: 'Operativo hoy', focus: 'Captura de campañas Lead Ads' },
  { key: 'external-form-bridge', name: 'Formulario Externo Bridge', provider: 'WEB_FORM', bridgeKind: 'EXTERNAL_FORM', description: 'Conecta formularios de terceros al CRM sin reescribir el frontend del cliente.', connectionModel: 'Bridge API', readiness: 'Operativo hoy', focus: 'Captura externa unificada' },
  { key: 'tiktok-bridge', name: 'TikTok Lead Bridge', provider: 'WEB_FORM', bridgeKind: 'TIKTOK', description: 'Usa Make/Zapier o webhook para llevar leads al CRM.', connectionModel: 'Bridge automation', readiness: 'Demo guiada', focus: 'Lead Ads y formularios externos' },
  { key: 'youtube-bridge', name: 'YouTube Lead Bridge', provider: 'WEB_FORM', bridgeKind: 'YOUTUBE', description: 'Bridge para formularios, comentarios o capturas desde campañas.', connectionModel: 'Bridge automation', readiness: 'Demo guiada', focus: 'Captura desde video y campañas' },
  { key: 'tiktok-ads-leads', name: 'TikTok Ads Leads', provider: 'TIKTOK_LEADS', description: 'Captura automática de formularios instantáneos de TikTok Ads.', connectionModel: 'OAuth + webhook', readiness: 'Requiere credenciales', focus: 'Leads de campañas publicitarias' },
  { key: 'tiktok-inbox', name: 'TikTok Inbox', provider: 'TIKTOK_MESSAGING', description: 'Recepción, consulta y envío de mensajes privados con TikTok Business Messaging.', connectionModel: 'OAuth + webhook', readiness: 'Requiere credenciales', focus: 'Mensajería privada y conversaciones' },
]

export function guideAccentClasses(accent: GuideAccent) {
  switch (accent) {
    case 'emerald':
      return { soft: 'border-emerald-200 bg-emerald-50/70 text-emerald-900', node: 'border-emerald-200 bg-white text-emerald-900', arrow: 'text-emerald-500' }
    case 'violet':
      return { soft: 'border-violet-200 bg-violet-50/70 text-violet-900', node: 'border-violet-200 bg-white text-violet-900', arrow: 'text-violet-500' }
    case 'amber':
      return { soft: 'border-amber-200 bg-amber-50/70 text-amber-900', node: 'border-amber-200 bg-white text-amber-900', arrow: 'text-amber-500' }
    case 'blue':
      return { soft: 'border-blue-200 bg-blue-50/70 text-blue-900', node: 'border-blue-200 bg-white text-blue-900', arrow: 'text-blue-500' }
    case 'fuchsia':
      return { soft: 'border-fuchsia-200 bg-fuchsia-50/70 text-fuchsia-900', node: 'border-fuchsia-200 bg-white text-fuchsia-900', arrow: 'text-fuchsia-500' }
    case 'slate':
      return { soft: 'border-slate-200 bg-slate-50/70 text-slate-900', node: 'border-slate-200 bg-white text-slate-900', arrow: 'text-slate-500' }
    default:
      return { soft: 'border-sky-200 bg-sky-50/70 text-sky-900', node: 'border-sky-200 bg-white text-sky-900', arrow: 'text-sky-500' }
  }
}

export function getIntegrationGuideKey(channel: ChannelConnection, bridgeKind: string): IntegrationGuideKey {
  if (channel.provider === 'WEB_CHATBOT') return 'web-chatbot'
  if (channel.provider === 'WHATSAPP_CLOUD' || channel.provider === 'WHATSAPP_SANDBOX') return 'whatsapp-cloud'
  if (channel.provider === 'FACEBOOK_PAGE' || channel.provider === 'MESSENGER') return 'facebook-page'
  if (channel.provider === 'INSTAGRAM_DM') return 'instagram-dm'
  if (bridgeKind === 'BOOKING') return 'web-booking'
  if (bridgeKind === 'GMAIL') return 'gmail-bridge'
  if (bridgeKind === 'OUTLOOK') return 'outlook-bridge'
  if (bridgeKind === 'GOOGLE_SHEETS') return 'google-sheets-bridge'
  if (bridgeKind === 'GOOGLE_CALENDAR') return 'google-calendar-bridge'
  if (bridgeKind === 'MICROSOFT_365_CALENDAR') return 'microsoft-365-calendar-bridge'
  if (bridgeKind === 'SLACK') return 'slack-bridge'
  if (bridgeKind === 'TEAMS') return 'teams-bridge'
  if (bridgeKind === 'META_LEAD_ADS') return 'meta-lead-ads-bridge'
  if (bridgeKind === 'EXTERNAL_FORM') return 'external-form-bridge'
  if (bridgeKind === 'TIKTOK') return 'tiktok-bridge'
  if (bridgeKind === 'YOUTUBE') return 'youtube-bridge'
  return 'web-form'
}

export function renderIntegrationGuideVisual(guide: IntegrationGuide): ReactNode {
  const accent = guideAccentClasses(guide.accent)
  return (
    <div className={`rounded-[26px] border p-4 ${accent.soft}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.16em]">{guide.visualTitle}</p>
      <p className="mt-2 text-sm leading-6">{guide.visualDescription}</p>
      <div className="mt-4 grid gap-3 lg:grid-cols-4">
        {guide.visualNodes.map((node, index) => (
          <div key={`${node.label}-${index}`} className="flex items-center gap-3 lg:contents">
            <div className={`rounded-[22px] border p-4 ${accent.node}`}>
              <p className="text-sm font-semibold">{node.label}</p>
              <p className="mt-1 text-xs leading-5 text-slate-600">{node.caption}</p>
            </div>
            {index < guide.visualNodes.length - 1 ? <div className={`hidden items-center justify-center text-xl font-semibold lg:flex ${accent.arrow}`}>→</div> : null}
          </div>
        ))}
      </div>
    </div>
  )
}

export function renderBookingPreviewLegend() {
  const items = [
    {
      step: '01',
      title: 'Dia',
      detail: 'El usuario navega el calendario y toma una fecha disponible.',
    },
    {
      step: '02',
      title: 'Hora',
      detail: 'Luego elige el bloque horario que mejor le funcione.',
    },
    {
      step: '03',
      title: 'Confirmacion',
      detail: 'Completa sus datos y el CRM registra la cita con notificacion opcional.',
    },
  ]

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {items.map((item) => (
        <div key={item.step} className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-950 text-[11px] font-semibold text-white">{item.step}</span>
            <p className="text-sm font-semibold text-slate-900">{item.title}</p>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">{item.detail}</p>
        </div>
      ))}
    </div>
  )
}

export function getDetailedIntegrationGuide(args: {
  channel: ChannelConnection
  bridgeKind: string
  endpoint: string
  token: string
  language: 'es' | 'en'
  snippets: IntegrationSnippets | null
}): IntegrationGuide {
  const key = getIntegrationGuideKey(args.channel, args.bridgeKind)
  const tokenLabel = args.token || args.channel.verifyTokenPreview || (args.language === 'en' ? 'Set a token or channel credential.' : 'Define un token o credencial del canal.')
  const snippets = args.snippets
  const tx = (es: string, en: string) => args.language === 'en' ? en : es

  const buildGuide = (guide: IntegrationGuide) => guide
  const buildBridgeGuide = (
    title: string,
    summary: string,
    accent: GuideAccent,
    audience: string,
    prerequisites: string[],
    steps: IntegrationGuideStep[],
    validations: string[],
    troubleshooting: string[],
    assets: Array<{ label: string; value: string }>,
    visualNodes: Array<{ label: string; caption: string }>,
  ) => buildGuide({
    title,
    summary,
    audience,
    estimatedTime: args.language === 'en' ? '20 to 40 minutes' : '20 a 40 minutos',
    accent,
    prerequisites,
    steps,
    validations,
    troubleshooting,
    assets,
    visualTitle: args.language === 'en' ? 'Visual integration flow' : 'Flujo visual de integración',
    visualDescription: args.language === 'en' ? 'Visual summary of the recommended order to make the channel operational end to end.' : 'Resumen visual del orden recomendado para dejar el canal operativo de punta a punta.',
    visualNodes,
  })

  if (key === 'web-chatbot') {
    return buildBridgeGuide(
      tx('Integración detallada de Chatbot Web', 'Detailed Web Chatbot integration'),
      tx('Inserta el chatbot del CRM por iframe o widget flotante y convierte conversaciones en leads e inbox operativo.', 'Insert the CRM chatbot through an iframe or floating widget and convert conversations into leads and operational inbox threads.'),
      'emerald',
      tx('Webmaster, marketing y equipo de ventas.', 'Webmaster, marketing, and sales team.'),
      [tx('Configurar título, prompt, asistente y launcher.', 'Configure title, prompt, assistant, and launcher.'), tx('Definir dominios permitidos.', 'Define allowed domains.'), tx('Tener lista la URL o iframe que se publicará.', 'Have the URL or iframe that will be published ready.')],
      [
        { title: tx('1. Ajusta el constructor del bot', '1. Adjust the bot builder'), detail: tx('Configura marca, flujo, quick actions, handoff y launcher.', 'Configure brand, flow, quick actions, handoff, and launcher.'), bullets: [tx('Valida el canvas si usarás ramas guiadas.', 'Validate the canvas if you will use guided branches.'), tx('Ajusta colores y copy visibles.', 'Adjust visible colors and copy.'), tx('Decide si el widget flotante quedará activo.', 'Decide whether the floating widget will remain active.')] },
        { title: tx('2. Publica por iframe o widget', '2. Publish through iframe or widget'), detail: tx('Elige si el cliente usará un bloque fijo o un launcher flotante.', 'Choose whether the client will use a fixed block or a floating launcher.'), bullets: [`${tx('URL pública', 'Public URL')}: ${snippets?.chatbotEmbedUrl || tx('Disponible al seleccionar el canal.', 'Available when selecting the channel.')}`, tx('Iframe para bloque fijo.', 'Iframe for a fixed block.'), tx('Widget flotante si prefieren activación discreta.', 'Floating widget if they prefer discreet activation.')] },
        { title: tx('3. Ejecuta pruebas de conversación', '3. Run conversation tests'), detail: tx('Abre la demo, conversa y revisa el inbox CRM.', 'Open the demo, chat, and review the CRM inbox.'), bullets: [tx('Prueba quick actions y escalamiento.', 'Test quick actions and escalation.'), tx('Valida captura de lead si el flujo pide datos.', 'Validate lead capture if the flow requests data.'), tx('Revisa el inbox en paralelo.', 'Review the inbox in parallel.')] },
        { title: tx('4. Activa monitoreo y go-live', '4. Activate monitoring and go live'), detail: tx('Documenta dominios, owner y canal de seguimiento.', 'Document domains, owner, and follow-up channel.'), bullets: [tx('Prueba mobile y desktop.', 'Test mobile and desktop.'), tx('Revisa que el launcher no tape elementos críticos.', 'Make sure the launcher does not cover critical elements.'), tx('Pasa a ACTIVE tras una prueba funcional real.', 'Move to ACTIVE after a real functional test.')] },
      ],
      [tx('El iframe abre con el layout esperado.', 'The iframe opens with the expected layout.'), tx('Las conversaciones llegan al inbox.', 'Conversations reach the inbox.'), tx('El widget no rompe la experiencia del sitio.', 'The widget does not break the site experience.')],
      [tx('Si no aparece el widget, revisa floatingLauncherEnabled.', 'If the widget does not appear, check floatingLauncherEnabled.'), tx('Si no entra al inbox, recopia endpoint y token.', 'If it does not reach the inbox, recopy endpoint and token.'), tx('Si responde mal, revisa el flujo y quick actions configuradas.', 'If it responds poorly, review the configured flow and quick actions.')],
      [{ label: tx('URL pública', 'Public URL'), value: snippets?.chatbotEmbedUrl || tx('Disponible al seleccionar el canal.', 'Available when selecting the channel.') }, { label: 'Iframe', value: snippets?.chatbotIframe || tx('Disponible en la pestaña Chatbot.', 'Available in the Chatbot tab.') }, { label: 'Widget', value: snippets?.chatbot || tx('Disponible en la pestaña Chatbot.', 'Available in the Chatbot tab.') }],
      [{ label: tx('Constructor', 'Builder'), caption: tx('Marca y flujo del bot', 'Bot brand and flow') }, { label: tx('Sitio web', 'Website'), caption: tx('Iframe o widget publicado', 'Published iframe or widget') }, { label: 'Inbox CRM', caption: tx('Conversación centralizada', 'Centralized conversation') }, { label: tx('Ventas', 'Sales'), caption: tx('Handoff y seguimiento', 'Handoff and follow-up') }],
    )
  }

  if (key === 'whatsapp-cloud' || key === 'facebook-page' || key === 'instagram-dm') {
    const isWhatsApp = key === 'whatsapp-cloud'
    const isFacebook = key === 'facebook-page'
    const platform = isWhatsApp ? 'WhatsApp Cloud' : isFacebook ? 'Facebook / Messenger' : 'Instagram DM'
    const accent = isWhatsApp ? 'emerald' : key === 'instagram-dm' ? 'fuchsia' : 'blue'
    const activeLabel = isWhatsApp ? tx('número activo', 'active number') : isFacebook ? tx('página activa', 'active page') : tx('cuenta activa', 'active account')
    return buildBridgeGuide(
      tx(`Integración detallada de ${platform}`, `Detailed ${platform} integration`),
      isWhatsApp
        ? tx('Conecta WhatsApp Cloud al CRM mediante OAuth de Meta, aplica el número correcto y valida el webhook nativo del canal.', 'Connect WhatsApp Cloud to the CRM through Meta OAuth, apply the correct number, and validate the channel native webhook.')
        : isFacebook
          ? tx('Conecta la página de Facebook al CRM mediante OAuth de Meta, deja activa la página correcta y valida el flujo de Messenger por webhook.', 'Connect the Facebook page to the CRM through Meta OAuth, keep the correct page active, and validate Messenger webhook flow.')
          : tx('Conecta Instagram DM al CRM mediante OAuth de Meta, deja activa la cuenta profesional correcta y valida el flujo de DMs por webhook.', 'Connect Instagram DM to the CRM through Meta OAuth, keep the correct professional account active, and validate the DM webhook flow.'),
      accent,
      tx('Administrador técnico y responsable del activo en Meta.', 'Technical administrator and owner of the asset in Meta.'),
      isWhatsApp
        ? [tx('Acceso al Business Manager y al número de WhatsApp correspondiente.', 'Access to Business Manager and the corresponding WhatsApp number.'), tx('Abrir la conexión oficial desde el canal.', 'Open the official connection from the channel.'), tx('Definir exactamente qué número quedará operativo en el CRM.', 'Define exactly which number will remain operational in the CRM.')]
        : isFacebook
          ? [tx('Acceso a la página de Facebook correcta dentro de Meta.', 'Access to the correct Facebook page inside Meta.'), tx('Abrir la conexión oficial desde este canal.', 'Open the official connection from this channel.'), tx('Definir exactamente qué página quedará operativa en el inbox.', 'Define exactly which page will remain operational in the inbox.')]
          : [tx('Acceso a la cuenta profesional de Instagram y a su página Meta asociada.', 'Access to the Instagram professional account and its linked Meta page.'), tx('Abrir la conexión oficial desde este canal.', 'Open the official connection from this channel.'), tx('Definir exactamente qué cuenta quedará operativa para DMs.', 'Define exactly which account will remain operational for DMs.')],
      [
        { title: tx('1. Inicia OAuth desde el canal', '1. Start OAuth from the channel'), detail: tx('Conecta Meta usando la cuenta que sí administra el activo correcto.', 'Connect Meta using the account that actually manages the correct asset.'), bullets: [tx('Hazlo desde este canal específico.', 'Do it from this specific channel.'), tx('Si el activo no aparece, revisa permisos del usuario en Meta.', 'If the asset does not appear, review the user permissions in Meta.'), tx('Evita mover la operación sin reconectar el canal.', 'Avoid moving the operation without reconnecting the channel.')] },
        { title: tx('2. Aplica el activo correcto', '2. Apply the correct asset'), detail: tx(`Selecciona y guarda el ${activeLabel} que operará en el CRM.`, `Select and save the ${activeLabel} that will operate in the CRM.`), bullets: isWhatsApp
          ? [tx('Valida que el número visible y el ID técnico sí correspondan.', 'Validate that the display number and the technical id do correspond.'), tx('No cierres el proceso hasta ver el número aplicado.', 'Do not close the process until you see the number applied.'), tx('Revisa el checklist de onboarding del panel.', 'Review the onboarding checklist in the panel.')]
          : isFacebook
            ? [tx('Valida que la página seleccionada sea la misma que responde a clientes.', 'Validate that the selected page is the same one that responds to customers.'), tx('No cierres el proceso hasta ver la página aplicada.', 'Do not close the process until you see the page applied.'), tx('Revisa el checklist de onboarding del panel.', 'Review the onboarding checklist in the panel.')]
            : [tx('Valida que la cuenta seleccionada sea la que recibirá los DMs reales.', 'Validate that the selected account is the one that will receive real DMs.'), tx('No cierres el proceso hasta ver la cuenta aplicada.', 'Do not close the process until you see the account applied.'), tx('Confirma también la página Meta vinculada detrás de Instagram.', 'Also confirm the Meta page linked behind Instagram.')] },
        { title: tx('3. Verifica el webhook', '3. Verify the webhook'), detail: tx('Meta debe apuntar al endpoint del canal y validar el token correctamente.', 'Meta must point to the channel endpoint and validate the token correctly.'), bullets: [`${tx('Webhook del canal', 'Channel webhook')}: ${args.endpoint}`, `${tx('Token de verificación', 'Verification token')}: ${tokenLabel}`, isWhatsApp ? tx('Luego ejecuta una prueba real con el número de WhatsApp.', 'Then run a real test using the WhatsApp number.') : isFacebook ? tx('Luego ejecuta una prueba real desde Messenger o la página.', 'Then run a real test from Messenger or the page.') : tx('Luego ejecuta una prueba real enviando un DM a Instagram.', 'Then run a real test by sending an Instagram DM.')] },
        { title: tx('4. Valida cómo responde el CRM', '4. Validate how the CRM responds'), detail: isWhatsApp ? tx('Confirma que el inbound, la respuesta del agente y los estados del mensaje se reflejen en el inbox.', 'Confirm that inbound, the agent reply, and message statuses are reflected in the inbox.') : isFacebook ? tx('Confirma que Messenger abra o actualice la conversación y que el CRM pueda responder desde la página activa.', 'Confirm that Messenger opens or updates the conversation and that the CRM can reply from the active page.') : tx('Confirma que el DM abra o actualice la conversación y que el CRM pueda responder desde la cuenta activa de Instagram.', 'Confirm that the DM opens or updates the conversation and that the CRM can reply from the active Instagram account.'), bullets: isWhatsApp
          ? [tx('Revisa último webhook y errores recientes.', 'Review the latest webhook and recent errors.'), tx('Confirma que el número aplicado es el mismo de la prueba.', 'Confirm that the applied number is the same one used in the test.'), tx('Pasa a ACTIVE solo cuando cierre la validación real.', 'Move to ACTIVE only when the real validation is closed.')]
          : isFacebook
            ? [tx('Valida inbound, reply desde CRM y eventos delivered/read.', 'Validate inbound, CRM reply, and delivered/read events.'), tx('Confirma que la página aplicada es la misma de la prueba.', 'Confirm that the applied page is the same one used in the test.'), tx('Pasa a ACTIVE solo cuando cierre la validación real.', 'Move to ACTIVE only when the real validation is closed.')]
            : [tx('Valida DM inbound, reply desde CRM y eventos delivered/read.', 'Validate inbound DMs, CRM reply, and delivered/read events.'), tx('Confirma que la cuenta aplicada es la misma de la prueba.', 'Confirm that the applied account is the same one used in the test.'), tx('Pasa a ACTIVE solo cuando cierre la validación real.', 'Move to ACTIVE only when the real validation is closed.')] },
      ],
      isWhatsApp
        ? [tx('El número quedó aplicado.', 'The number was applied.'), tx('Meta verifica el webhook.', 'Meta verifies the webhook.'), tx('La prueba entra al inbox correcto y los checks avanzan.', 'The test reaches the correct inbox and the checks advance.')]
        : isFacebook
          ? [tx('La página quedó aplicada.', 'The page was applied.'), tx('Meta verifica el webhook.', 'Meta verifies the webhook.'), tx('Messenger entra al inbox correcto y los checks avanzan.', 'Messenger reaches the correct inbox and the checks advance.')]
          : [tx('La cuenta quedó aplicada.', 'The account was applied.'), tx('Meta verifica el webhook.', 'Meta verifies the webhook.'), tx('El DM entra al inbox correcto y los checks avanzan.', 'The DM reaches the correct inbox and the checks advance.')],
      isWhatsApp
        ? [tx('Si el número no aparece, revisa permisos o reconecta Meta.', 'If the number does not appear, review permissions or reconnect Meta.'), tx('Si falla la verificación, recopia endpoint y token.', 'If verification fails, recopy endpoint and token.'), tx('Si el hilo cae en otro canal, revisa el número realmente aplicado.', 'If the thread lands in another channel, review the number actually applied.')]
        : isFacebook
          ? [tx('Si la página no aparece, revisa permisos o reconecta Meta.', 'If the page does not appear, review permissions or reconnect Meta.'), tx('Si falla la verificación, recopia endpoint y token.', 'If verification fails, recopy endpoint and token.'), tx('Si la conversación cae en otro canal, revisa la página realmente aplicada.', 'If the conversation lands in another channel, review the page actually applied.')]
          : [tx('Si la cuenta no aparece, revisa permisos o reconecta Meta.', 'If the account does not appear, review permissions or reconnect Meta.'), tx('Si falla la verificación, recopia endpoint y token.', 'If verification fails, recopy endpoint and token.'), tx('Si el DM cae en otro canal, revisa la cuenta realmente aplicada y su página vinculada.', 'If the DM lands in another channel, review the applied account and its linked page.')],
      isWhatsApp
        ? [{ label: 'Webhook', value: args.endpoint }, { label: tx('Token de verificación', 'Verification token'), value: tokenLabel }, { label: tx('Activo principal', 'Main asset'), value: tx('Número de WhatsApp', 'WhatsApp number') }]
        : isFacebook
          ? [{ label: 'Webhook', value: args.endpoint }, { label: tx('Token de verificación', 'Verification token'), value: tokenLabel }, { label: tx('Activo principal', 'Main asset'), value: tx('Página de Facebook', 'Facebook page') }]
          : [{ label: 'Webhook', value: args.endpoint }, { label: tx('Token de verificación', 'Verification token'), value: tokenLabel }, { label: tx('Activo principal', 'Main asset'), value: tx('Cuenta profesional de Instagram', 'Instagram professional account') }],
      isWhatsApp
        ? [{ label: 'OAuth Meta', caption: tx('Autorizas cuenta y activos', 'Authorize account and assets') }, { label: tx('Número', 'Number'), caption: tx(`Eliges ${activeLabel}`, `Choose the ${activeLabel}`) }, { label: 'Webhook', caption: tx('Meta verifica y envía eventos', 'Meta verifies and sends events') }, { label: 'Inbox CRM', caption: tx('Conversaciones listas para operar', 'Conversations ready to operate') }]
        : isFacebook
          ? [{ label: 'OAuth Meta', caption: tx('Autorizas cuenta y activos', 'Authorize account and assets') }, { label: tx('Página', 'Page'), caption: tx(`Eliges ${activeLabel}`, `Choose the ${activeLabel}`) }, { label: 'Webhook', caption: tx('Messenger entrega eventos', 'Messenger sends events') }, { label: 'Inbox CRM', caption: tx('Conversaciones listas para operar', 'Conversations ready to operate') }]
          : [{ label: 'OAuth Meta', caption: tx('Autorizas cuenta y activos', 'Authorize account and assets') }, { label: tx('Cuenta IG', 'IG account'), caption: tx(`Eliges ${activeLabel}`, `Choose the ${activeLabel}`) }, { label: 'Webhook', caption: tx('Instagram entrega DMs y estados', 'Instagram sends DMs and statuses') }, { label: 'Inbox CRM', caption: tx('Conversaciones listas para operar', 'Conversations ready to operate') }],
    )
  }

  if (key === 'gmail-bridge' || key === 'outlook-bridge') {
    const isGmail = key === 'gmail-bridge'
    return buildBridgeGuide(
      tx(`Integración detallada de ${isGmail ? 'Gmail Inbox Bridge' : 'Outlook Inbox Bridge'}`, `Detailed ${isGmail ? 'Gmail Inbox Bridge' : 'Outlook Inbox Bridge'} integration`),
      isGmail ? tx('Usa Apps Script para empujar correos de Gmail al inbox omnicanal.', 'Use Apps Script to push Gmail emails into the omnichannel inbox.') : tx('Configura Power Automate para enviar correos de Outlook al bridge CRM.', 'Configure Power Automate to send Outlook emails to the CRM bridge.'),
      isGmail ? 'amber' : 'blue',
      isGmail ? tx('Implementador Google Workspace u operaciones.', 'Google Workspace implementer or operations.') : tx('Administrador Microsoft 365 u operaciones.', 'Microsoft 365 administrator or operations.'),
      [isGmail ? tx('Acceso a script.google.com.', 'Access to script.google.com.') : tx('Acceso a Power Automate.', 'Access to Power Automate.'), tx('Canal bridge creado en el CRM.', 'Bridge channel created in the CRM.'), tx('Definir qué correos sí deben entrar al CRM.', 'Define which emails should enter the CRM.')],
      [
        { title: tx('1. Crea la automatización del correo', '1. Create the email automation'), detail: isGmail ? tx('Abre Apps Script, crea un proyecto y pega el script base del canal.', 'Open Apps Script, create a project, and paste the channel base script.') : tx('Crea un flujo en Power Automate con trigger de correo entrante y acción HTTP.', 'Create a Power Automate flow with an incoming email trigger and an HTTP action.'), bullets: [isGmail ? tx('Nombra el proyecto claramente.', 'Name the project clearly.') : tx('Filtra por carpeta, categoría o remitente.', 'Filter by folder, category, or sender.'), `${tx('Endpoint del bridge', 'Bridge endpoint')}: ${args.endpoint}`, isGmail ? tx('No edites token ni endpoint hasta validar.', 'Do not edit token or endpoint until validation.') : tx('Mantén el flujo acotado a prospectos reales.', 'Keep the flow limited to real prospects.')] },
        { title: tx('2. Ajusta filtro y payload', '2. Adjust filter and payload'), detail: tx('Define qué correos se enviarán y confirma la estructura del payload.', 'Define which emails will be sent and confirm the payload structure.'), bullets: [isGmail ? tx('Usa etiquetas o reglas de Gmail.', 'Use Gmail labels or rules.') : tx('Usa el body de referencia del canal.', 'Use the channel reference body.'), `${tx('Snippet de referencia', 'Reference snippet')}: ${isGmail ? snippets?.gmail || tx('Disponible en Bridges.', 'Available in Bridges.') : snippets?.outlook || tx('Disponible en Bridges.', 'Available in Bridges.')}`, `${tx('Token de referencia', 'Reference token')}: ${tokenLabel}`] },
        { title: tx('3. Ejecuta una prueba controlada', '3. Run a controlled test'), detail: tx('Dispara un correo real y revisa el resultado en el CRM.', 'Trigger a real email and review the result in the CRM.'), bullets: [tx('Confirma remitente, asunto y cuerpo en el inbox.', 'Confirm sender, subject, and body in the inbox.'), tx('Revisa que el endpoint responda correctamente.', 'Check that the endpoint responds correctly.'), tx('Ajusta el filtro si entra demasiado ruido.', 'Adjust the filter if too much noise enters.')] },
        { title: tx('4. Formaliza el ownership', '4. Formalize ownership'), detail: tx('Documenta quién mantiene el script o flujo y qué regla dispara la automatización.', 'Document who maintains the script or flow and which rule triggers the automation.'), bullets: [tx('Evita duplicar automatizaciones sobre la misma bandeja.', 'Avoid duplicating automations on the same inbox.'), tx('Monitorea errores los primeros días.', 'Monitor errors during the first few days.'), tx('Activa producción cuando la trazabilidad sea consistente.', 'Activate production when traceability is consistent.')] },
      ],
      [tx('La automatización corre sin error.', 'The automation runs without error.'), tx('El correo aparece en el inbox CRM.', 'The email appears in the CRM inbox.'), tx('El filtro solo procesa correos comerciales.', 'The filter processes only commercial emails.')],
      [tx('Si falla la automatización, revisa permisos y autenticación.', 'If the automation fails, review permissions and authentication.'), tx('Si el payload no entra, recopia endpoint y cuerpo base.', 'If the payload does not enter, recopy the endpoint and base body.'), tx('Si duplica hilos, revisa trigger, etiqueta o regla.', 'If it duplicates threads, review the trigger, label, or rule.')],
      [{ label: tx('Endpoint bridge', 'Bridge endpoint'), value: args.endpoint }, { label: isGmail ? 'Apps Script' : tx('Body Power Automate', 'Power Automate body'), value: isGmail ? snippets?.gmail || tx('Disponible en Bridges.', 'Available in Bridges.') : snippets?.outlook || tx('Disponible en Bridges.', 'Available in Bridges.') }],
      [{ label: isGmail ? 'Gmail' : 'Outlook', caption: tx('Correo llega a la bandeja', 'Email reaches the inbox') }, { label: isGmail ? 'Apps Script' : 'Power Automate', caption: tx('Filtra y arma el payload', 'Filter and build the payload') }, { label: 'Bridge CRM', caption: tx('Recibe y normaliza el correo', 'Receive and normalize the email') }, { label: 'Inbox', caption: tx('Seguimiento comercial centralizado', 'Centralized sales follow-up') }],
    )
  }

  if (key === 'google-sheets-bridge') {
    return buildBridgeGuide(
      tx('Integración detallada de Google Sheets Bridge', 'Detailed Google Sheets Bridge integration'),
      tx('Usa una hoja como entrada o salida comercial del CRM mediante preview, import y export CSV.', 'Use a spreadsheet as a commercial input or output for the CRM through preview, import, and CSV export.'),
      'emerald',
      tx('Backoffice comercial, analista o integrador ligero.', 'Sales back office, analyst, or lightweight integrator.'),
      [tx('Hoja publicada o Spreadsheet ID configurado.', 'Published sheet or configured Spreadsheet ID.'), tx('Columnas mínimas definidas.', 'Minimum columns defined.'), tx('Canal creado con sheetName o CSV URL.', 'Channel created with sheetName or CSV URL.')],
      [
        { title: tx('1. Configura el origen', '1. Configure the source'), detail: tx('Define CSV publicado o Spreadsheet ID + pestaña dentro del canal.', 'Define a published CSV or Spreadsheet ID plus the tab inside the channel.'), bullets: [tx('Usa una estructura estable de columnas.', 'Use a stable column structure.'), tx('La hoja debe ser accesible para el proceso.', 'The sheet must be accessible for the process.'), tx('Confirma el origen antes de importar masivamente.', 'Confirm the source before importing in bulk.')] },
        { title: tx('2. Lanza un preview', '2. Run a preview'), detail: tx('Usa el preview para revisar headers y filas detectadas.', 'Use the preview to review detected headers and rows.'), bullets: [`Preview: ${snippets?.googleSheetsPreview || tx('Disponible en Bridges.', 'Available in Bridges.')}`, tx('Corrige columnas antes de importar.', 'Correct columns before importing.'), tx('Valida que la hoja correcta sí sea la que responde.', 'Validate that the correct sheet is the one responding.')] },
        { title: tx('3. Ejecuta la importación', '3. Run the import'), detail: tx('Cuando el preview esté correcto, dispara el import desde el canal.', 'When the preview is correct, trigger the import from the channel.'), bullets: [`Import: ${snippets?.googleSheetsImport || tx('Disponible en Bridges.', 'Available in Bridges.')}`, tx('Revisa procesadas, importadas y omitidas.', 'Review processed, imported, and skipped rows.'), tx('Si aplica, valida oportunidades creadas.', 'If applicable, validate created opportunities.')] },
        { title: tx('4. Usa el export operativamente', '4. Use export operationally'), detail: tx('Comparte el CSV de salida cuando el equipo necesite consumo fuera del CRM.', 'Share the output CSV when the team needs consumption outside the CRM.'), bullets: [`Export: ${snippets?.googleSheetsExport || tx('Disponible en Bridges.', 'Available in Bridges.')}`, tx('Útil para checklist o consolidado manual.', 'Useful for checklist or manual consolidation.'), tx('No reemplaza al CRM como fuente principal.', 'It does not replace the CRM as the main source.') ] },
      ],
      [tx('Preview detecta headers correctos.', 'Preview detects correct headers.'), tx('Importa las filas esperadas.', 'It imports the expected rows.'), tx('Export genera un CSV consumible.', 'Export generates a usable CSV.')],
      [tx('Si no lee la hoja, revisa publicación CSV o Spreadsheet ID.', 'If it does not read the sheet, review CSV publication or Spreadsheet ID.'), tx('Si omite filas, revisa columnas obligatorias.', 'If it skips rows, review required columns.'), tx('Si el export falla, revisa el estado y configuración del canal.', 'If export fails, review the channel status and configuration.')],
      [{ label: 'Preview', value: snippets?.googleSheetsPreview || tx('Disponible en Bridges.', 'Available in Bridges.') }, { label: 'Import', value: snippets?.googleSheetsImport || tx('Disponible en Bridges.', 'Available in Bridges.') }, { label: 'Export', value: snippets?.googleSheetsExport || tx('Disponible en Bridges.', 'Available in Bridges.') }],
      [{ label: tx('Hoja', 'Sheet'), caption: tx('Origen comercial o ferial', 'Commercial or event source') }, { label: 'Preview', caption: tx('Valida headers y filas', 'Validate headers and rows') }, { label: 'Import CRM', caption: tx('Crea leads u oportunidades', 'Create leads or opportunities') }, { label: 'Export', caption: tx('Devuelve salida operativa', 'Return operational output') }],
    )
  }

  if (key === 'google-calendar-bridge' || key === 'microsoft-365-calendar-bridge') {
    const calendarName = key === 'google-calendar-bridge' ? 'Google Calendar' : 'Microsoft 365 Calendar'
    return buildBridgeGuide(
      tx(`Integración detallada de ${calendarName} Bridge`, `Detailed ${calendarName} Bridge integration`),
      tx(`Sincroniza tareas o citas del CRM hacia ${calendarName} usando un receptor de webhook saliente.`, `Synchronize CRM tasks or appointments to ${calendarName} using an outgoing webhook receiver.`),
      'blue',
      tx('Integrador de automatización o backend ligero.', 'Automation integrator or lightweight backend owner.'),
      [tx('Canal bridge creado.', 'Bridge channel created.'), tx('Webhook receptor o flujo externo listo.', 'Receiver webhook or external flow ready.'), tx(`Cuenta o calendario de ${calendarName} identificado.`, `${calendarName} account or calendar identified.`)],
      [
        { title: tx('1. Define el receptor externo', '1. Define the external receiver'), detail: tx('Este canal emite un payload saliente; el receptor debe consumirlo y crear el evento real.', 'This channel emits an outgoing payload; the receiver must consume it and create the real event.'), bullets: [tx('Puedes usar Make, n8n, Power Automate o una función propia.', 'You can use Make, n8n, Power Automate, or a custom function.'), tx('Guarda la URL en outgoingWebhookUrl.', 'Save the URL in outgoingWebhookUrl.'), tx(`Ese receptor será quien autentique contra ${calendarName}.`, `That receiver will be responsible for authenticating against ${calendarName}.`)] },
        { title: tx('2. Mapea el payload a evento', '2. Map the payload to the event'), detail: tx('Convierte la tarea CRM a la estructura del calendario final.', 'Convert the CRM task to the final calendar structure.'), bullets: [tx('Conserva el id CRM como referencia.', 'Keep the CRM id as a reference.'), tx('Define duración, timezone y calendario destino.', 'Define duration, timezone, and target calendar.'), tx('Prueba primero con una cita interna.', 'Test first with an internal appointment.')] },
        { title: tx('3. Dispara una tarea de prueba', '3. Trigger a test task'), detail: tx('Crea o agenda una tarea desde el CRM y revisa el resultado en el calendario.', 'Create or schedule a task from the CRM and review the result in the calendar.'), bullets: [tx('Revisa logs del flujo externo.', 'Review logs from the external flow.'), tx(`Confirma que ${calendarName} reciba título y horario correctos.`, `Confirm that ${calendarName} receives the correct title and time.`), tx('Si la tarea cambia, vuelve a probar la sincronización.', 'If the task changes, test synchronization again.')] },
        { title: tx('4. Documenta ownership', '4. Document ownership'), detail: tx('Deja claro quién mantiene el receptor externo y cómo se recupera si falla.', 'Make it clear who maintains the external receiver and how recovery happens if it fails.'), bullets: [tx('No dejes el bridge sin owner técnico.', 'Do not leave the bridge without a technical owner.'), tx('Monitorea expiración de credenciales.', 'Monitor credential expiration.'), tx('Define fallback operativo para reprogramaciones o fallos.', 'Define an operational fallback for rescheduling or failures.')] },
      ],
      [tx('El webhook saliente se dispara.', 'The outgoing webhook is triggered.'), tx(`El receptor crea el evento en ${calendarName}.`, `The receiver creates the event in ${calendarName}.`), tx('La fecha y hora final coinciden con CRM.', 'The final date and time match the CRM.')],
      [tx('Si no sale el webhook, revisa outgoingWebhookUrl.', 'If the webhook does not go out, review outgoingWebhookUrl.'), tx(`Si ${calendarName} no crea el evento, revisa la automatización externa.`, `If ${calendarName} does not create the event, review the external automation.`), tx('Si la hora se mueve, revisa timezone en ambos lados.', 'If the time shifts, review timezone on both sides.')],
      [{ label: tx('Punto clave', 'Key point'), value: tx('Configura outgoingWebhookUrl y mantenlo con un receptor externo activo.', 'Configure outgoingWebhookUrl and keep it connected to an active external receiver.') }],
      [{ label: 'CRM', caption: tx('Se crea tarea o cita', 'Task or appointment is created') }, { label: 'Webhook', caption: tx('Sale el payload del canal', 'The channel payload is sent') }, { label: tx('Automatización', 'Automation'), caption: tx('Transforma y autentica', 'Transforms and authenticates') }, { label: calendarName, caption: tx('Evento publicado', 'Published event') }],
    )
  }

  if (key === 'slack-bridge' || key === 'teams-bridge') {
    const platform = key === 'slack-bridge' ? 'Slack' : 'Microsoft Teams'
    return buildBridgeGuide(
      tx(`Integración detallada de ${platform} Alerts Bridge`, `Detailed ${platform} Alerts Bridge integration`),
      tx(`Envía alertas internas del CRM a ${platform} mediante un webhook saliente configurado en el canal.`, `Send internal CRM alerts to ${platform} through an outgoing webhook configured on the channel.`),
      'slate',
      tx('Operaciones internas, RevOps o administrador corporativo.', 'Internal operations, RevOps, or corporate administrator.'),
      [tx(`Webhook o flujo de ${platform} disponible.`, `${platform} webhook or flow available.`), tx('Canal bridge creado en el CRM.', 'Bridge channel created in the CRM.'), tx('Definir qué canal interno recibirá las alertas.', 'Define which internal channel will receive the alerts.')],
      [
        { title: tx('1. Prepara el destino interno', '1. Prepare the internal destination'), detail: tx(`Crea el webhook o flujo que recibirá las alertas en ${platform}.`, `Create the webhook or flow that will receive alerts in ${platform}.`), bullets: [tx('Usa un canal útil para coordinación comercial.', 'Use a channel that is useful for sales coordination.'), tx('Evita destinos demasiado ruidosos.', 'Avoid overly noisy destinations.'), tx('Conserva la URL como secreto operativo.', 'Keep the URL as an operational secret.')] },
        { title: tx('2. Configura outgoingWebhookUrl', '2. Configure outgoingWebhookUrl'), detail: tx('Guarda la URL destino dentro del canal CRM.', 'Save the destination URL inside the CRM channel.'), bullets: [tx('Mantén el canal en TESTING al inicio.', 'Keep the channel in TESTING at the beginning.'), tx('No reutilices una URL sin saber a qué equipo publica.', 'Do not reuse a URL without knowing which team it posts to.'), tx('Documenta la dependencia externa.', 'Document the external dependency.')] },
        { title: tx('3. Ejecuta una alerta de prueba', '3. Run a test alert'), detail: tx('Provoca el evento comercial y revisa el mensaje publicado.', 'Trigger the commercial event and review the published message.'), bullets: [tx('Puede ser una asignación, captura o alerta interna.', 'It can be an assignment, capture, or internal alert.'), tx('Valida claridad, formato y destinatario.', 'Validate clarity, format, and recipient.'), tx('Ajusta el flujo si el mensaje no se entiende.', 'Adjust the flow if the message is not clear.')] },
        { title: tx('4. Formaliza la operación', '4. Formalize the operation'), detail: tx('Deja claro qué eventos llegan, quién mantiene el bridge y cuál es el fallback.', 'Make clear which events arrive, who maintains the bridge, and what the fallback is.'), bullets: [tx('Pasa a ACTIVE cuando cierre la prueba.', 'Move to ACTIVE when the test closes.'), tx('Define prioridad de alertas para no saturar al equipo.', 'Define alert priority so the team is not overwhelmed.'), tx('Monitorea errores al inicio de operación.', 'Monitor errors at the start of operation.')] },
      ],
      [tx(`${platform} recibe el mensaje esperado.`, `${platform} receives the expected message.`), tx('El receptor responde correctamente.', 'The receiver responds correctly.'), tx('El equipo confirma que el canal interno es el correcto.', 'The team confirms that the internal channel is the correct one.')],
      [tx('Si no llega nada, revisa outgoingWebhookUrl.', 'If nothing arrives, review outgoingWebhookUrl.'), tx('Si el formato es malo, adapta el flujo externo.', 'If the format is poor, adapt the external flow.'), tx('Si no sabes qué equipo lo recibe, documenta el destino antes de activar.', 'If you do not know which team receives it, document the destination before activating.')],
      [{ label: tx('Dato clave', 'Key data'), value: tx(`Configura outgoingWebhookUrl con el receptor de ${platform}.`, `Configure outgoingWebhookUrl with the ${platform} receiver.`) }],
      [{ label: tx('Evento CRM', 'CRM event'), caption: tx('Cambio operativo o alerta', 'Operational change or alert') }, { label: 'Bridge', caption: tx('Tiene outgoingWebhookUrl', 'Has outgoingWebhookUrl') }, { label: platform, caption: tx('Recibe el POST o flujo', 'Receives the POST or flow') }, { label: tx('Equipo', 'Team'), caption: tx('Ve la notificación', 'Sees the notification') }],
    )
  }

  if (key === 'meta-lead-ads-bridge' || key === 'external-form-bridge' || key === 'tiktok-bridge' || key === 'youtube-bridge') {
    const origin = key === 'meta-lead-ads-bridge' ? 'Meta Lead Ads' : key === 'external-form-bridge' ? 'Formulario Externo' : key === 'tiktok-bridge' ? 'TikTok' : 'YouTube'
    return buildBridgeGuide(
      tx(`Integración detallada de ${origin} Bridge`, `Detailed ${origin} Bridge integration`),
      tx(`Conecta ${origin} al CRM mediante bridge HTTP o automatización intermedia sin abrir otro módulo comercial paralelo.`, `Connect ${origin} to the CRM through an HTTP bridge or intermediate automation without opening another parallel sales module.`),
      key === 'meta-lead-ads-bridge' ? 'blue' : 'sky',
      tx('Marketing, automatización o desarrollo web.', 'Marketing, automation, or web development.'),
      [tx('Definir origen exacto del lead o formulario.', 'Define the exact origin of the lead or form.'), tx('Tener middleware, flujo o frontend capaz de hacer POST HTTP.', 'Have middleware, flow, or frontend capable of making an HTTP POST.'), tx('Canal bridge creado en el CRM.', 'Bridge channel created in the CRM.')],
      [
        { title: tx('1. Define la fuente de captura', '1. Define the capture source'), detail: tx('Aclara si el payload saldrá desde frontend, backend, middleware o una automatización externa.', 'Clarify whether the payload will come from frontend, backend, middleware, or external automation.'), bullets: [tx('Evita tener dos rutas activas para el mismo origen.', 'Avoid having two active routes for the same origin.'), tx('Mantén un owner claro del bridge.', 'Keep a clear owner for the bridge.'), `${tx('Endpoint operativo', 'Operational endpoint')}: ${args.endpoint}`] },
        { title: tx('2. Mapea el payload al CRM', '2. Map the payload to the CRM'), detail: tx('Envía nombre, email, teléfono y contexto comercial del origen.', 'Send name, email, phone, and the commercial context from the source.'), bullets: [tx('Incluye campaña, formulario o asset si está disponible.', 'Include campaign, form, or asset if available.'), key === 'meta-lead-ads-bridge' ? tx('Si tienes leadgen_id, no lo pierdas en el flujo.', 'If you have leadgen_id, do not lose it in the flow.') : tx('Usa metadata para campos propios del origen.', 'Use metadata for source-specific fields.'), tx('Mantén consistencia en los nombres de campo.', 'Keep field names consistent.')] },
        { title: tx('3. Ejecuta una prueba real o simulada', '3. Run a real or simulated test'), detail: tx('Lanza un POST controlado y revisa la captura dentro del CRM.', 'Launch a controlled POST and review the capture inside the CRM.'), bullets: [tx('Valida lead, actividad y fuente.', 'Validate lead, activity, and source.'), tx('Revisa deduplicación sobre contactos existentes.', 'Review deduplication against existing contacts.'), tx('Confirma owner y tarea inicial si aplica.', 'Confirm owner and initial task if applicable.')] },
        { title: tx('4. Documenta y opera', '4. Document and operate'), detail: tx('Deja documentado el contrato del payload y el owner técnico del origen.', 'Document the payload contract and the technical owner of the source.'), bullets: [tx('Guarda un payload ejemplo que funcione.', 'Save a sample payload that works.'), tx('Monitorea errores del canal al salir a producción.', 'Monitor channel errors when going to production.'), tx('Separa canales si dos fuentes distintas requieren trazabilidad propia.', 'Separate channels if two different sources require their own traceability.')] },
      ],
      [tx('El lead entra con contexto del origen.', 'The lead enters with the source context.'), tx('La deduplicación funciona.', 'Deduplication works.'), tx('El equipo puede identificar de dónde vino la captura.', 'The team can identify where the capture came from.')],
      [tx('Si no entra, revisa la automatización o middleware.', 'If it does not enter, review the automation or middleware.'), tx('Si falta contexto, amplía metadata.', 'If context is missing, expand the metadata.'), tx('Si duplica, evita múltiples rutas activas sobre el mismo origen.', 'If it duplicates, avoid multiple active routes on the same source.')],
      [{ label: tx('Endpoint bridge', 'Bridge endpoint'), value: args.endpoint }, { label: tx('Referencia payload', 'Payload reference'), value: snippets?.webForm || tx('Usa el contrato base del canal.', 'Use the channel base contract.') }],
      [{ label: origin, caption: tx('Fuente original de la captura', 'Original capture source') }, { label: 'Middleware', caption: tx('Transforma o envía el payload', 'Transforms or sends the payload') }, { label: 'Bridge CRM', caption: tx('Ingesta y deduplicación', 'Ingestion and deduplication') }, { label: 'Pipeline', caption: tx('Seguimiento comercial', 'Commercial follow-up') }],
    )
  }

  return buildBridgeGuide(
    args.language === 'en' ? 'Detailed channel integration' : 'Integración detallada del canal',
    args.language === 'en' ? 'Select a channel to see the detailed implementation walkthrough.' : 'Selecciona un canal para ver el paso a paso detallado de implementación.',
    'sky',
    args.language === 'en' ? 'Channel implementer.' : 'Implementador del canal.',
    [args.language === 'en' ? 'Channel selected.' : 'Canal seleccionado.'],
    [{ title: args.language === 'en' ? '1. Select the channel' : '1. Selecciona el canal', detail: args.language === 'en' ? 'The panel will show the appropriate guide depending on the integration type.' : 'El panel mostrará la guía apropiada según el tipo de integración.', bullets: [args.language === 'en' ? 'Content changes by channel, provider, and bridgeKind.' : 'El contenido cambia por canal, provider y bridgeKind.'] }],
    [args.language === 'en' ? 'Channel identified.' : 'Canal identificado.'],
    [args.language === 'en' ? 'Select a channel on the left.' : 'Selecciona un canal a la izquierda.'],
    [],
    [{ label: args.language === 'en' ? 'Channel' : 'Canal', caption: args.language === 'en' ? 'Select an integration' : 'Selecciona una integración' }, { label: args.language === 'en' ? 'Guide' : 'Guía', caption: args.language === 'en' ? 'Steps and assets are loaded' : 'Se cargan pasos y assets' }, { label: args.language === 'en' ? 'Validation' : 'Validación', caption: args.language === 'en' ? 'QA is executed' : 'Se ejecuta QA' }, { label: args.language === 'en' ? 'Production' : 'Producción', caption: args.language === 'en' ? 'Channel ready to operate' : 'Canal listo para operar' }],
  )
}

export function requestJson<T>(url: string, init?: RequestInit): Promise<JsonResponse<T>> {
  return fetch(url, init).then((res) => res.json().catch(() => ({}))) as Promise<JsonResponse<T>>
}

export const EMPTY_CHANNEL_GOAL_TARGETS: ChannelGoalTargets = {
  operational: '',
  captures: '',
  conversations: '',
  conversion: '',
  acceptance: '',
}

export function sanitizeNumericInput(value: string) {
  return value.replace(/[^0-9]/g, '')
}

export function buildGoalTargetsDraft(settings?: Partial<KpiGoalSettings> | null): ChannelGoalTargets {
  return {
    operational: settings?.operationalTarget != null ? String(settings.operationalTarget) : '',
    captures: settings?.capturesTarget != null ? String(settings.capturesTarget) : '',
    conversations: settings?.conversationsTarget != null ? String(settings.conversationsTarget) : '',
    conversion: settings?.conversionTargetPct != null ? String(settings.conversionTargetPct) : '',
    acceptance: settings?.minimumAcceptancePct != null ? String(settings.minimumAcceptancePct) : '',
  }
}

export function buildGoalScopeKey(scopeType: KpiScopeType, scopeId?: string | null) {
  return scopeType === 'COMPANY' ? 'COMPANY' : `${scopeType}:${scopeId || ''}`
}

export function buildGoalTargetsByScope(settings: KpiSettingsResponse['settings']) {
  const next: Record<string, ChannelGoalTargets> = {
    COMPANY: buildGoalTargetsDraft(settings.company),
  }

  for (const [sedeId, sedeSettings] of Object.entries(settings.bySede || {})) {
    next[buildGoalScopeKey('SEDE', sedeId)] = buildGoalTargetsDraft(sedeSettings)
  }

  for (const [channelId, channelSettings] of Object.entries(settings.byChannel || {})) {
    next[buildGoalScopeKey('CHANNEL', channelId)] = buildGoalTargetsDraft(channelSettings)
  }

  for (const [campaignId, campaignSettings] of Object.entries(settings.byCampaign || {})) {
    next[buildGoalScopeKey('CAMPAIGN', campaignId)] = buildGoalTargetsDraft(campaignSettings)
  }

  return next
}

export function serializeGoalTargets(settings: ChannelGoalTargets): KpiGoalSettings {
  const asNumberOrNull = (value: string) => {
    const sanitized = sanitizeNumericInput(value)
    return sanitized ? Number(sanitized) : null
  }

  return {
    operationalTarget: asNumberOrNull(settings.operational),
    capturesTarget: asNumberOrNull(settings.captures),
    conversationsTarget: asNumberOrNull(settings.conversations),
    conversionTargetPct: asNumberOrNull(settings.conversion),
    minimumAcceptancePct: asNumberOrNull(settings.acceptance),
  }
}

export function isOutgoingWebhookBridge(bridgeKind: string) {
  return bridgeKind === 'SLACK' || bridgeKind === 'TEAMS' || bridgeKind === 'GOOGLE_CALENDAR' || bridgeKind === 'MICROSOFT_365_CALENDAR'
}

export function formatDate(value: string | null | undefined, language: 'es' | 'en' = 'es') {
  if (!value) return '—'
  try {
    return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  } catch {
    return String(value)
  }
}

export function formatCompactNumber(value: number, language: 'es' | 'en' = 'es') {
  return new Intl.NumberFormat(language === 'en' ? 'en-US' : 'es-CO', {
    notation: 'compact',
    maximumFractionDigits: value >= 100 ? 0 : 1,
  }).format(value)
}

export function getProviderChartColor(provider: CrmChannelProvider) {
  switch (provider) {
    case 'WEB_FORM':
      return '#0ea5e9'
    case 'WEB_CHATBOT':
      return '#10b981'
    case 'WHATSAPP_CLOUD':
    case 'WHATSAPP_SANDBOX':
      return '#22c55e'
    case 'FACEBOOK_PAGE':
    case 'MESSENGER':
      return '#2563eb'
    case 'INSTAGRAM_DM':
      return '#f97316'
    default:
      return '#64748b'
  }
}

export function getTemplatePresetLogo(preset: TemplatePreset): ComponentType<{ className?: string }> {
  if (preset.bridgeKind === 'GMAIL') return GmailBrandLogo
  if (preset.bridgeKind === 'OUTLOOK') return OutlookBrandLogo
  if (preset.bridgeKind === 'GOOGLE_SHEETS') return GoogleSheetsBrandLogo
  if (preset.bridgeKind === 'GOOGLE_CALENDAR') return GoogleCalendarBrandLogo
  if (preset.bridgeKind === 'MICROSOFT_365_CALENDAR') return MicrosoftBrandLogo
  if (preset.bridgeKind === 'SLACK') return SlackBrandLogo
  if (preset.bridgeKind === 'TEAMS') return TeamsBrandLogo
  if (preset.bridgeKind === 'META_LEAD_ADS') return MetaBrandLogo
  if (preset.bridgeKind === 'TIKTOK') return TikTokBrandLogo
  if (preset.bridgeKind === 'YOUTUBE') return YouTubeBrandLogo
  if (preset.provider === 'WHATSAPP_CLOUD' || preset.provider === 'WHATSAPP_SANDBOX') return WhatsAppBrandLogo
  if (preset.provider === 'INSTAGRAM_DM') return InstagramBrandLogo
  if (preset.provider === 'MESSENGER') return MessengerBrandLogo
  if (preset.provider === 'FACEBOOK_PAGE') return FacebookBrandLogo
  if (preset.provider === 'WEB_CHATBOT') return Bot
  if (preset.bridgeKind === 'BOOKING') return Target
  return Globe
}

export function getChannelLogo(provider: CrmChannelProvider, bridgeKind: CrmBridgeKind): ComponentType<{ className?: string }> {
  if (bridgeKind === 'GMAIL') return GmailBrandLogo
  if (bridgeKind === 'OUTLOOK') return OutlookBrandLogo
  if (bridgeKind === 'GOOGLE_SHEETS') return GoogleSheetsBrandLogo
  if (bridgeKind === 'GOOGLE_CALENDAR') return GoogleCalendarBrandLogo
  if (bridgeKind === 'MICROSOFT_365_CALENDAR') return MicrosoftBrandLogo
  if (bridgeKind === 'SLACK') return SlackBrandLogo
  if (bridgeKind === 'TEAMS') return TeamsBrandLogo
  if (bridgeKind === 'META_LEAD_ADS') return MetaBrandLogo
  if (bridgeKind === 'TIKTOK') return TikTokBrandLogo
  if (bridgeKind === 'YOUTUBE') return YouTubeBrandLogo
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') return WhatsAppBrandLogo
  if (provider === 'INSTAGRAM_DM') return InstagramBrandLogo
  if (provider === 'FACEBOOK_PAGE') return FacebookBrandLogo
  if (provider === 'MESSENGER') return MessengerBrandLogo
  if (provider === 'WEB_CHATBOT') return Bot
  if (bridgeKind === 'BOOKING') return Target
  return Globe
}

export function getChannelLogoWrapClass(provider: CrmChannelProvider, bridgeKind: CrmBridgeKind) {
  if (bridgeKind === 'BOOKING') return 'border-sky-200 bg-sky-100 text-sky-700'
  if (bridgeKind === 'SLACK' || bridgeKind === 'TEAMS') return 'border-slate-200 bg-slate-100 text-slate-700'
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') return 'border-emerald-200 bg-emerald-100 text-emerald-700'
  if (provider === 'INSTAGRAM_DM') return 'border-fuchsia-200 bg-fuchsia-100 text-fuchsia-700'
  if (provider === 'FACEBOOK_PAGE' || provider === 'MESSENGER') return 'border-blue-200 bg-blue-100 text-blue-700'
  if (provider === 'WEB_CHATBOT') return 'border-violet-200 bg-violet-100 text-violet-700'
  if (bridgeKind === 'GMAIL' || bridgeKind === 'OUTLOOK') return 'border-amber-200 bg-amber-100 text-amber-700'
  if (bridgeKind === 'GOOGLE_SHEETS') return 'border-emerald-200 bg-emerald-100 text-emerald-700'
  if (bridgeKind === 'GOOGLE_CALENDAR' || bridgeKind === 'MICROSOFT_365_CALENDAR') return 'border-cyan-200 bg-cyan-100 text-cyan-700'
  if (bridgeKind === 'META_LEAD_ADS' || bridgeKind === 'EXTERNAL_FORM') return 'border-fuchsia-200 bg-fuchsia-100 text-fuchsia-700'
  return 'border-sky-200 bg-sky-100 text-sky-700'
}

export function getTemplatePresetSurface(preset: TemplatePreset) {
  if (preset.bridgeKind === 'BOOKING') {
    return {
      card: 'border-sky-200 bg-[linear-gradient(180deg,rgba(240,249,255,0.92),rgba(255,255,255,0.98))]',
      selected: 'border-sky-300 bg-sky-50/90 ring-2 ring-sky-200',
      iconWrap: 'border-sky-200 bg-sky-100 text-sky-700',
      pill: 'bg-sky-100 text-sky-700',
      accent: 'text-sky-800',
    }
  }

  if (preset.bridgeKind === 'SLACK' || preset.bridgeKind === 'TEAMS') {
    return {
      card: 'border-slate-200 bg-[linear-gradient(180deg,rgba(248,250,252,0.96),rgba(255,255,255,0.98))]',
      selected: 'border-slate-300 bg-slate-50/90 ring-2 ring-slate-200',
      iconWrap: 'border-slate-200 bg-slate-100 text-slate-700',
      pill: 'bg-slate-100 text-slate-700',
      accent: 'text-slate-800',
    }
  }

  if (preset.provider === 'WHATSAPP_CLOUD' || preset.provider === 'WHATSAPP_SANDBOX') {
    return {
      card: 'border-emerald-200 bg-[linear-gradient(180deg,rgba(236,253,245,0.92),rgba(255,255,255,0.98))]',
      selected: 'border-emerald-300 bg-emerald-50/90 ring-2 ring-emerald-200',
      iconWrap: 'border-emerald-200 bg-emerald-100 text-emerald-700',
      pill: 'bg-emerald-100 text-emerald-700',
      accent: 'text-emerald-800',
    }
  }

  if (preset.provider === 'INSTAGRAM_DM') {
    return {
      card: 'border-fuchsia-200 bg-[linear-gradient(180deg,rgba(253,244,255,0.92),rgba(255,255,255,0.98))]',
      selected: 'border-fuchsia-300 bg-fuchsia-50/90 ring-2 ring-fuchsia-200',
      iconWrap: 'border-fuchsia-200 bg-fuchsia-100 text-fuchsia-700',
      pill: 'bg-fuchsia-100 text-fuchsia-700',
      accent: 'text-fuchsia-800',
    }
  }

  if (preset.provider === 'FACEBOOK_PAGE' || preset.provider === 'MESSENGER') {
    return {
      card: 'border-blue-200 bg-[linear-gradient(180deg,rgba(239,246,255,0.92),rgba(255,255,255,0.98))]',
      selected: 'border-blue-300 bg-blue-50/90 ring-2 ring-blue-200',
      iconWrap: 'border-blue-200 bg-blue-100 text-blue-700',
      pill: 'bg-blue-100 text-blue-700',
      accent: 'text-blue-800',
    }
  }

  if (preset.provider === 'WEB_CHATBOT') {
    return {
      card: 'border-violet-200 bg-[linear-gradient(180deg,rgba(245,243,255,0.92),rgba(255,255,255,0.98))]',
      selected: 'border-violet-300 bg-violet-50/90 ring-2 ring-violet-200',
      iconWrap: 'border-violet-200 bg-violet-100 text-violet-700',
      pill: 'bg-violet-100 text-violet-700',
      accent: 'text-violet-800',
    }
  }

  if (preset.bridgeKind === 'GMAIL' || preset.bridgeKind === 'OUTLOOK') {
    return {
      card: 'border-amber-200 bg-[linear-gradient(180deg,rgba(255,251,235,0.92),rgba(255,255,255,0.98))]',
      selected: 'border-amber-300 bg-amber-50/90 ring-2 ring-amber-200',
      iconWrap: 'border-amber-200 bg-amber-100 text-amber-700',
      pill: 'bg-amber-100 text-amber-700',
      accent: 'text-amber-800',
    }
  }

  if (preset.bridgeKind === 'GOOGLE_SHEETS') {
    return {
      card: 'border-emerald-200 bg-[linear-gradient(180deg,rgba(236,253,245,0.92),rgba(255,255,255,0.98))]',
      selected: 'border-emerald-300 bg-emerald-50/90 ring-2 ring-emerald-200',
      iconWrap: 'border-emerald-200 bg-emerald-100 text-emerald-700',
      pill: 'bg-emerald-100 text-emerald-700',
      accent: 'text-emerald-800',
    }
  }

  return {
    card: 'border-sky-200 bg-[linear-gradient(180deg,rgba(240,249,255,0.92),rgba(255,255,255,0.98))]',
    selected: 'border-sky-300 bg-sky-50/90 ring-2 ring-sky-200',
    iconWrap: 'border-sky-200 bg-sky-100 text-sky-700',
    pill: 'bg-sky-100 text-sky-700',
    accent: 'text-sky-800',
  }
}

export function getTokenFromSettings(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.testingToken === 'string' ? settingsJson.testingToken : ''
}

export function getBridgeKind(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.bridgeKind === 'string' ? settingsJson.bridgeKind : ''
}

export function getFormSelector(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.formSelector === 'string' ? settingsJson.formSelector : '#lead-form'
}

export function getGoogleSheetsCsvUrl(settingsJson: Record<string, unknown> | null | undefined) {
  const publishedCsvUrl = typeof settingsJson?.googleSheetsPublishedCsvUrl === 'string'
    ? settingsJson.googleSheetsPublishedCsvUrl.trim()
    : ''
  if (publishedCsvUrl) return publishedCsvUrl

  const spreadsheetId = typeof settingsJson?.googleSheetsSpreadsheetId === 'string'
    ? settingsJson.googleSheetsSpreadsheetId.trim()
    : ''
  const sheetName = typeof settingsJson?.googleSheetsSheetName === 'string' && settingsJson.googleSheetsSheetName.trim()
    ? settingsJson.googleSheetsSheetName.trim()
    : 'Leads'

  if (!spreadsheetId) return ''

  const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/gviz/tq?tqx=out:csv`
  return sheetName ? `${base}&sheet=${encodeURIComponent(sheetName)}` : base
}

export function getGoogleSheetsSpreadsheetId(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.googleSheetsSpreadsheetId === 'string' ? settingsJson.googleSheetsSpreadsheetId : ''
}

export function getGoogleSheetsSheetName(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.googleSheetsSheetName === 'string' && settingsJson.googleSheetsSheetName.trim() ? settingsJson.googleSheetsSheetName : 'Leads'
}

export function getGoogleSheetsPublishedCsvUrl(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.googleSheetsPublishedCsvUrl === 'string' ? settingsJson.googleSheetsPublishedCsvUrl : ''
}

export function getGoogleSheetsRowLimit(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.googleSheetsRowLimit === 'string' && settingsJson.googleSheetsRowLimit.trim() ? settingsJson.googleSheetsRowLimit : '200'
}

export function getGoogleSheetsImportMode(settingsJson: Record<string, unknown> | null | undefined) {
  return settingsJson?.googleSheetsImportMode === 'LEADS_AND_OPPORTUNITIES' ? 'LEADS_AND_OPPORTUNITIES' : 'LEADS_ONLY'
}

export function getGoogleSheetsOpportunityStage(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.googleSheetsOpportunityStage === 'string' && settingsJson.googleSheetsOpportunityStage.trim() ? settingsJson.googleSheetsOpportunityStage : 'QUALIFIED'
}

export function getBookingNotifyByEmail(settingsJson: Record<string, unknown> | null | undefined) {
  return getBooleanSetting(settingsJson, 'bookingNotifyByEmail', true)
}

export function getBookingNotifyByWhatsApp(settingsJson: Record<string, unknown> | null | undefined) {
  return getBooleanSetting(settingsJson, 'bookingNotifyByWhatsApp', true)
}

export function getOutgoingWebhookUrl(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.outgoingWebhookUrl === 'string' ? settingsJson.outgoingWebhookUrl : ''
}

export function getWhatsAppAccessToken(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.whatsappAccessToken === 'string' ? settingsJson.whatsappAccessToken : ''
}

export function getWhatsAppDisplayPhoneNumber(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.whatsappDisplayPhoneNumber === 'string' ? settingsJson.whatsappDisplayPhoneNumber : ''
}

export function getWhatsAppConnectionMode(settingsJson: Record<string, unknown> | null | undefined): WhatsAppConnectionMode {
  return settingsJson?.whatsappConnectionMode === 'HYBRID_CRM_PHONE' ? 'HYBRID_CRM_PHONE' : 'CRM_ONLY'
}

export function getWhatsAppConnectionModeLabel(mode: WhatsAppConnectionMode, language: 'es' | 'en') {
  if (mode === 'HYBRID_CRM_PHONE') {
    return language === 'en' ? 'Hybrid CRM + phone' : 'Híbrido CRM + celular'
  }

  return language === 'en' ? 'CRM only' : 'Solo CRM'
}

export function getWhatsAppConnectionModeSummary(mode: WhatsAppConnectionMode, language: 'es' | 'en') {
  if (mode === 'HYBRID_CRM_PHONE') {
    return {
      title: language === 'en' ? 'Hybrid CRM + phone' : 'Híbrido CRM + celular',
      summary: language === 'en'
        ? 'The same number can still have activity from the phone app while the CRM keeps visibility, controls, and anti-collision rules.'
        : 'El mismo número puede seguir teniendo actividad desde la app del celular mientras el CRM conserva visibilidad, controles y reglas anti-colisión.',
      bullets: language === 'en'
        ? [
            'Use it when the client still needs WhatsApp Business App.',
            'Requires official coexistence or compatible Meta behavior.',
            'There is a higher operational risk of duplicate replies if the team does not follow the alerts.',
          ]
        : [
            'Úsalo cuando el cliente todavía necesita atender también desde WhatsApp Business App.',
            'Requiere coexistencia oficial o comportamiento compatible de Meta.',
            'Tiene más riesgo operativo de doble respuesta si el equipo no sigue las alertas.',
          ],
    }
  }

  return {
    title: language === 'en' ? 'CRM only' : 'Solo CRM',
    summary: language === 'en'
      ? 'The number is operated mainly from the CRM inbox, with stronger control, cleaner audit, and lower operational ambiguity.'
      : 'El número se opera principalmente desde el inbox del CRM, con más control, auditoría más limpia y menor ambigüedad operativa.',
    bullets: language === 'en'
      ? [
          'Use it when the sales team will answer from the CRM.',
          'It is the recommended mode for multi-agent operation and automation.',
          'It reduces collisions because the phone is not the main operating surface.',
        ]
      : [
          'Úsalo cuando el equipo comercial va a responder desde el CRM.',
          'Es el modo recomendado para operación multiagente y automatización.',
          'Reduce colisiones porque el celular no es la superficie operativa principal.',
        ],
  }
}

export function getWhatsAppApproxPricingRows(language: 'es' | 'en') {
  return language === 'en'
    ? [
        { range: '0 - 1,000 utility templates / month', approximate: 'USD 0.01 - 0.03 each', note: 'Utility or transactional templates. Country and Meta billing table may vary.' },
        { range: '1,001 - 10,000 utility templates / month', approximate: 'USD 0.008 - 0.025 each', note: 'Volume may lower the effective average in some markets.' },
        { range: 'Authentication templates', approximate: 'USD 0.01 - 0.04 each', note: 'Usually priced differently from utility or marketing.' },
        { range: 'Marketing templates', approximate: 'USD 0.03 - 0.12 each', note: 'Usually the most expensive category.' },
        { range: 'Service responses inside allowed window', approximate: 'Low or zero incremental template cost', note: 'Depends on Meta rules, active window, and country.' },
      ]
    : [
        { range: '0 - 1.000 plantillas utilitarias / mes', approximate: 'USD 0,01 - 0,03 c/u', note: 'Plantillas utilitarias o transaccionales. Puede variar por país y tabla vigente de Meta.' },
        { range: '1.001 - 10.000 plantillas utilitarias / mes', approximate: 'USD 0,008 - 0,025 c/u', note: 'El promedio puede bajar por volumen en algunos mercados.' },
        { range: 'Plantillas de autenticación', approximate: 'USD 0,01 - 0,04 c/u', note: 'Suelen tener precio distinto a utilitarias o marketing.' },
        { range: 'Plantillas de marketing', approximate: 'USD 0,03 - 0,12 c/u', note: 'Normalmente es la categoría más costosa.' },
        { range: 'Respuestas de servicio dentro de ventana permitida', approximate: 'Costo incremental bajo o cero por plantilla', note: 'Depende de reglas vigentes de Meta, ventana activa y país.' },
      ]
}

export function getMetaSocialOperationalSummary(provider: ChannelConnection['provider'], language: 'es' | 'en') {
  if (provider === 'FACEBOOK_PAGE' || provider === 'MESSENGER') {
    return {
      title: language === 'en' ? 'Facebook / Messenger operating model' : 'Modelo operativo de Facebook / Messenger',
      summary: language === 'en'
        ? 'This channel does not use a hybrid phone-number model. What matters is linking the correct Meta page and validating the webhook for Messenger events.'
        : 'Este canal no usa un modelo híbrido de número. Lo importante es enlazar la página correcta de Meta y validar el webhook para eventos de Messenger.',
      connectTitle: language === 'en' ? 'What to connect' : 'Qué conectar',
      connectBullets: language === 'en'
        ? [
            'Connect the Meta account that actually manages the Facebook page.',
            'Apply the active page inside this specific CRM channel.',
            'Keep the page token and CRM sync current after OAuth.',
          ]
        : [
            'Conecta la cuenta Meta que realmente administra la página de Facebook.',
            'Aplica la página activa dentro de este canal específico del CRM.',
            'Mantén vigente el token de página y la sincronización del CRM después del OAuth.',
          ],
      verifyTitle: language === 'en' ? 'What to verify' : 'Qué verificar',
      verifyBullets: language === 'en'
        ? [
            'The selected page is the same one the team uses publicly.',
            'Meta verifies the webhook and the channel has a valid verification token.',
            'A real inbound test creates the conversation in the correct inbox.',
          ]
        : [
            'Que la página seleccionada sea la misma que usa el equipo públicamente.',
            'Que Meta verifique el webhook y el canal tenga token de verificación válido.',
            'Que una prueba inbound real cree la conversación en la bandeja correcta.',
          ],
      respondTitle: language === 'en' ? 'How it responds' : 'Cómo responde',
      respondBullets: language === 'en'
        ? [
            'Inbound messages arrive through the Meta webhook and open or update the CRM thread.',
            'Replies sent from the CRM go out through Meta Messaging Send API to the linked page.',
            'Delivery and read events feed the same visual status checks used in the inbox.',
          ]
        : [
            'Los mensajes inbound llegan por el webhook de Meta y abren o actualizan el hilo en el CRM.',
            'Las respuestas enviadas desde el CRM salen por Meta Messaging Send API usando la página vinculada.',
            'Los eventos de entrega y lectura alimentan los mismos checks visuales del inbox.',
          ],
    }
  }

  if (provider === 'INSTAGRAM_DM') {
    return {
      title: language === 'en' ? 'Instagram DM operating model' : 'Modelo operativo de Instagram DM',
      summary: language === 'en'
        ? 'Instagram does not reuse the WhatsApp hybrid-number model either. The key is linking the correct Instagram professional account and its backing Meta page.'
        : 'Instagram tampoco reutiliza el modelo híbrido de número de WhatsApp. La clave es enlazar la cuenta profesional correcta de Instagram y su página Meta de respaldo.',
      connectTitle: language === 'en' ? 'What to connect' : 'Qué conectar',
      connectBullets: language === 'en'
        ? [
            'Connect the Meta account that manages the Instagram professional account.',
            'Apply the active Instagram account in this CRM channel.',
            'Confirm the linked Facebook page behind that Instagram account stays available.',
          ]
        : [
            'Conecta la cuenta Meta que administra la cuenta profesional de Instagram.',
            'Aplica la cuenta activa de Instagram en este canal del CRM.',
            'Confirma que la página de Facebook vinculada a esa cuenta siga disponible.',
          ],
      verifyTitle: language === 'en' ? 'What to verify' : 'Qué verificar',
      verifyBullets: language === 'en'
        ? [
            'The selected account matches the brand profile that will receive DMs.',
            'Meta verifies the webhook and sync preserves the Instagram account id.',
            'A real DM creates the conversation in the CRM without falling into another social channel.',
          ]
        : [
            'Que la cuenta seleccionada coincida con el perfil de marca que recibirá los DMs.',
            'Que Meta verifique el webhook y la sincronización conserve el id de la cuenta de Instagram.',
            'Que un DM real cree la conversación en el CRM sin caer en otro canal social.',
          ],
      respondTitle: language === 'en' ? 'How it responds' : 'Cómo responde',
      respondBullets: language === 'en'
        ? [
            'Incoming DMs land through the Meta webhook and are normalized to the CRM inbox.',
            'CRM replies go out with Meta Messaging Send API using the linked Instagram account context.',
            'Read and delivery signals update the same conversation statuses shown for WhatsApp and Messenger.',
          ]
        : [
            'Los DMs entrantes aterrizan por el webhook de Meta y se normalizan hacia la bandeja del CRM.',
            'Las respuestas del CRM salen con Meta Messaging Send API usando el contexto de la cuenta de Instagram vinculada.',
            'Las señales de lectura y entrega actualizan los mismos estados de conversación que se muestran para WhatsApp y Messenger.',
          ],
    }
  }

  return null
}

export function getMetaManualFieldCopy(provider: ChannelConnection['provider'], language: 'es' | 'en') {
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') {
    return {
      accountLabel: language === 'en' ? 'Business Account ID' : 'Business Account ID',
      assetLabel: language === 'en' ? 'Phone Number ID' : 'Phone Number ID',
      accountPlaceholder: language === 'en' ? 'Connected business account' : 'Cuenta business conectada',
      assetPlaceholder: language === 'en' ? 'WhatsApp number identifier' : 'Identificador del número de WhatsApp',
    }
  }

  if (provider === 'INSTAGRAM_DM') {
    return {
      accountLabel: language === 'en' ? 'Instagram Account ID' : 'Instagram Account ID',
      assetLabel: language === 'en' ? 'Linked Facebook Page ID' : 'Linked Facebook Page ID',
      accountPlaceholder: language === 'en' ? 'Instagram professional account id' : 'Identificador de la cuenta profesional de Instagram',
      assetPlaceholder: language === 'en' ? 'Linked Facebook page id' : 'Identificador de la página de Facebook vinculada',
    }
  }

  return {
    accountLabel: language === 'en' ? 'Meta Account ID' : 'Meta Account ID',
    assetLabel: language === 'en' ? 'Facebook Page ID' : 'Facebook Page ID',
    accountPlaceholder: language === 'en' ? 'Connected Meta account' : 'Cuenta Meta conectada',
    assetPlaceholder: language === 'en' ? 'Facebook page identifier' : 'Identificador de la página de Facebook',
  }
}

export function getWhatsAppApiVersion(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.whatsappApiVersion === 'string' ? settingsJson.whatsappApiVersion : 'v23.0'
}

export function getOperationalLimitValue(settingsJson: Record<string, unknown> | null | undefined, key: 'outboundLimitPerChannelDay' | 'outboundLimitPerChannelMonth' | 'outboundLimitPerEmpresaDay' | 'outboundLimitPerEmpresaMonth') {
  return typeof settingsJson?.[key] === 'string' ? settingsJson[key] : ''
}

export function getChatbotTitle(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.chatbotTitle === 'string' ? settingsJson.chatbotTitle : 'Asesor virtual SGDigital'
}

export function getChatbotPrompt(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.chatbotPrompt === 'string' ? settingsJson.chatbotPrompt : 'Cuéntanos tu proyecto y te contactamos.'
}

export function getAssistantName(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.assistantName === 'string' ? settingsJson.assistantName : 'Asesor virtual SGDigital'
}

export function getIframeHeight(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.iframeHeight === 'string' ? settingsJson.iframeHeight : '720'
}

export function getAccentColor(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.accentColor === 'string' ? settingsJson.accentColor : '#1d4ed8'
}

export function getAllowedDomains(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.allowedDomains === 'string' ? settingsJson.allowedDomains : ''
}

export function getBackgroundColor(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.backgroundColor === 'string' ? settingsJson.backgroundColor : '#f8fbff'
}

export function getPageBackgroundColor(settingsJson: Record<string, unknown> | null | undefined) {
  const value = typeof settingsJson?.pageBackgroundColor === 'string' ? settingsJson.pageBackgroundColor.trim() : ''
  return value || 'transparent'
}

export function getFontFamily(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.fontFamily === 'string' ? settingsJson.fontFamily : 'ui-sans-serif, system-ui, sans-serif'
}

export function getFloatingLauncherEnabled(settingsJson: Record<string, unknown> | null | undefined) {
  return settingsJson?.floatingLauncherEnabled !== false
}

export function getLauncherLabel(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.launcherLabel === 'string' ? settingsJson.launcherLabel : 'Abrir asesor virtual'
}

export function getLauncherIcon(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.launcherIcon === 'string' ? settingsJson.launcherIcon : 'bot'
}

export function getLauncherIconImageUrl(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.launcherIconImageUrl === 'string' ? settingsJson.launcherIconImageUrl : ''
}

export function getLauncherPosition(settingsJson: Record<string, unknown> | null | undefined): LauncherPosition {
  if (settingsJson?.launcherPosition === 'left') return 'left'
  if (settingsJson?.launcherPosition === 'center') return 'center'
  return 'right'
}

export function getLauncherPlacement(settingsJson: Record<string, unknown> | null | undefined): LauncherPlacement {
  return settingsJson?.launcherPlacement === 'absolute' ? 'absolute' : 'fixed'
}

export function getLauncherSize(settingsJson: Record<string, unknown> | null | undefined): LauncherSize {
  if (settingsJson?.launcherSize === 'compact') return 'compact'
  if (settingsJson?.launcherSize === 'large') return 'large'
  return 'standard'
}

export function getLauncherStartsCollapsed(settingsJson: Record<string, unknown> | null | undefined) {
  return getBooleanSetting(settingsJson ?? {}, 'launcherStartsCollapsed', true)
}

export function getLauncherOffsetX(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.launcherOffsetX === 'string' && settingsJson.launcherOffsetX.trim() ? settingsJson.launcherOffsetX : '60'
}

export function getLauncherOffsetY(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.launcherOffsetY === 'string' && settingsJson.launcherOffsetY.trim() ? settingsJson.launcherOffsetY : '60'
}

export function getLauncherZIndex(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.launcherZIndex === 'string' && settingsJson.launcherZIndex.trim() ? settingsJson.launcherZIndex : '2147483647'
}

export function getPanelZIndex(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.panelZIndex === 'string' && settingsJson.panelZIndex.trim() ? settingsJson.panelZIndex : '2147483646'
}

export function getBackdropZIndex(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.backdropZIndex === 'string' && settingsJson.backdropZIndex.trim() ? settingsJson.backdropZIndex : '2147483645'
}

export function getLauncherPositionLabel(position: LauncherPosition) {
  if (position === 'left') return 'Izquierda'
  if (position === 'center') return 'Centro'
  return 'Derecha'
}

export function getHeaderBadgeLabel(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.headerBadgeLabel === 'string' && settingsJson.headerBadgeLabel.trim() ? settingsJson.headerBadgeLabel : 'Chatbot CRM'
}

export function getStatusBadgeLabel(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.statusBadgeLabel === 'string' && settingsJson.statusBadgeLabel.trim() ? settingsJson.statusBadgeLabel : 'En linea'
}

export function getChatShellRadius(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.chatShellRadius === 'string' && settingsJson.chatShellRadius.trim() ? settingsJson.chatShellRadius : '30'
}

export function getMessageBubbleRadius(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.messageBubbleRadius === 'string' && settingsJson.messageBubbleRadius.trim() ? settingsJson.messageBubbleRadius : '22'
}

export function getPanelShadowPreset(settingsJson: Record<string, unknown> | null | undefined): PanelShadowPreset {
  if (settingsJson?.panelShadowPreset === 'soft') return 'soft'
  if (settingsJson?.panelShadowPreset === 'strong') return 'strong'
  return 'medium'
}

export function getChatbotCustomCss(settingsJson: Record<string, unknown> | null | undefined) {
  return typeof settingsJson?.chatbotCustomCss === 'string' ? settingsJson.chatbotCustomCss : ''
}

export function getShowProductField(settingsJson: Record<string, unknown> | null | undefined) {
  return settingsJson?.showProductField !== false
}

export function getBooleanSetting(settingsJson: Record<string, unknown> | null | undefined, key: string, fallback = false) {
  return typeof settingsJson?.[key] === 'boolean' ? settingsJson[key] as boolean : fallback
}

export function getSettingText(settingsJson: Record<string, unknown> | null | undefined, key: string, fallback: string) {
  return typeof settingsJson?.[key] === 'string' ? settingsJson[key] as string : fallback
}

export function getLauncherPreviewIcon(icon: string) {
  if (icon === 'sparkles') return '✦'
  if (icon === 'message-circle') return '◔'
  if (icon === 'bot') return '🤖'
  return '◔'
}

export function getPublicEmbedEnabled(settingsJson: Record<string, unknown> | null | undefined) {
  return settingsJson?.publicEmbedEnabled !== false
}

export function normalizePixelValue(rawValue: string, fallback: string) {
  const digits = rawValue.replace(/[^0-9]/g, '')
  return digits || fallback
}

export function normalizeZIndexValue(rawValue: string, fallback: string) {
  const digits = rawValue.replace(/[^0-9-]/g, '')
  return digits || fallback
}

export function getPreviewJustifyContent(position: LauncherPosition) {
  if (position === 'left') return 'flex-start'
  if (position === 'center') return 'center'
  return 'flex-end'
}

export function getPreviewAnchorStyle(position: LauncherPosition, offsetX: number, offsetY: number) {
  if (position === 'left') {
    return { bottom: offsetY, left: offsetX, maxWidth: `calc(100% - ${offsetX * 2}px)` }
  }
  if (position === 'center') {
    return { bottom: offsetY, left: '50%', transform: 'translateX(-50%)', maxWidth: `calc(100% - ${offsetX * 2}px)` }
  }
  return { bottom: offsetY, right: offsetX, maxWidth: `calc(100% - ${offsetX * 2}px)` }
}

export function getInitialChatbotPreviewMode(builderState: Pick<ChatbotBuilderState, 'floatingLauncherEnabled' | 'launcherStartsCollapsed'>): ChatbotPreviewMode {
  if (!builderState.floatingLauncherEnabled) return 'expanded'
  return builderState.launcherStartsCollapsed ? 'floating' : 'expanded'
}

export function getWebFormCustomFieldPlaceholder(field: WebFormCustomField) {
  if (field.type === 'check') return field.defaultValue || 'Acepto esta opción'
  if (field.type === 'file') return field.defaultValue || 'Selecciona uno o más archivos'
  if (field.type === 'select' || field.type === 'radio') return field.defaultValue || field.options[0] || 'Selecciona una opción'
  if (field.type === 'number') return field.placeholder || '0'
  if (field.type === 'date') return field.placeholder || 'dd/mm/aaaa'
  if (field.type === 'url') return field.placeholder || 'https://'
  return field.placeholder || field.defaultValue || 'Campo personalizado'
}

export function renderWebFormCustomFieldPreview(field: WebFormCustomField, args: {
  borderColor: string
  backgroundColor: string
  textColor: string
  inputRadius: string
  labelColor: string
  messageMinHeight: number
}) {
  const inputClassName = field.fullWidth ? 'grid gap-2 md:col-span-2' : 'grid gap-2'
  const inputStyle = {
    borderRadius: `${normalizePixelValue(args.inputRadius, '16')}px`,
    border: `1px solid ${args.borderColor}`,
    backgroundColor: args.backgroundColor,
    color: args.textColor,
  }

  return (
    <div key={field.id} className={inputClassName}>
      <p className="text-xs font-semibold" style={{ color: args.labelColor }}>
        {field.label}
        {field.required ? ' *' : ''}
      </p>
      {field.type === 'textarea' ? (
        <div className="px-4 py-3" style={{ ...inputStyle, minHeight: args.messageMinHeight }}>{getWebFormCustomFieldPlaceholder(field)}</div>
      ) : field.type === 'check' ? (
        <div className="flex items-center gap-3 px-4 py-3" style={inputStyle}>
          <span className="inline-flex h-5 w-5 items-center justify-center rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-500">{field.defaultValue ? 'OK' : ''}</span>
          <span>{getWebFormCustomFieldPlaceholder(field)}</span>
        </div>
      ) : field.type === 'file' ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3" style={inputStyle}>
          <span>{getWebFormCustomFieldPlaceholder(field)}</span>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-500">Adjuntar</span>
        </div>
      ) : field.type === 'select' ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3" style={inputStyle}>
          <span>{getWebFormCustomFieldPlaceholder(field)}</span>
          <span className="text-xs text-slate-400">{field.options.length} opciones</span>
        </div>
      ) : field.type === 'radio' ? (
        <div className="grid gap-2 px-4 py-3" style={inputStyle}>
          {(field.options.length ? field.options : ['Opción 1']).slice(0, 4).map((option) => (
            <span key={option} className="flex items-center gap-2 text-sm">
              <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-slate-300 bg-white" />
              {option}
            </span>
          ))}
        </div>
      ) : (
        <div className="px-4 py-3" style={inputStyle}>{getWebFormCustomFieldPlaceholder(field)}</div>
      )}
      {field.helpText ? <p className="text-[11px] leading-5 text-slate-500">{field.helpText}</p> : null}
    </div>
  )
}

export function renderWebFormPreview(builderState: WebFormBuilderState, options?: {
  maxWidthClassName?: string
  outerPaddingClassName?: string
  titleClassName?: string
  messageMinHeight?: number
}) {
  const maxWidthClassName = options?.maxWidthClassName ?? 'max-w-3xl'
  const outerPaddingClassName = options?.outerPaddingClassName ?? 'p-5'
  const titleClassName = options?.titleClassName ?? 'text-xl'
  const messageMinHeight = options?.messageMinHeight ?? 120
  const previewShowsEmail = builderState.showEmailField || (builderState.webFormPurpose === 'INCENTIVE' && builderState.incentiveDeliveryMode !== 'WHATSAPP')
  const previewShowsPhone = builderState.showPhoneField || (builderState.webFormPurpose === 'INCENTIVE' && builderState.incentiveDeliveryMode !== 'EMAIL')

  return (
    <div className="overflow-hidden rounded-[24px] border border-sky-200 shadow-sm" style={{ background: `radial-gradient(circle at top, rgba(14,165,233,.16), transparent 34%), linear-gradient(180deg, ${builderState.pageBackgroundColor} 0%, ${builderState.backgroundColor} 100%)` }}>
      <div className={`mx-auto ${maxWidthClassName} ${outerPaddingClassName}`} style={{ fontFamily: builderState.fontFamily }}>
        <div className="border border-slate-200 bg-white shadow-[0_28px_70px_-34px_rgba(15,23,42,.32)]" style={{ borderRadius: `${normalizePixelValue(builderState.formCardRadius, '28')}px`, padding: `${normalizePixelValue(builderState.formPadding, '24')}px`, backgroundColor: builderState.backgroundColor }}>
          <div className="flex items-center gap-3">
            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: builderState.accentColor, boxShadow: `0 0 0 6px ${builderState.accentColor}22` }} />
            <div>
              <p className={`${titleClassName} font-semibold text-slate-950`}>{builderState.formTitle}</p>
              <p className="mt-1 text-sm leading-6 text-slate-500">{builderState.formDescription}</p>
            </div>
          </div>
          <div className="mt-5 grid" style={{ gap: `${normalizePixelValue(builderState.formFieldSpacing, '14')}px`, fontSize: `${normalizePixelValue(builderState.formFontSize, '14')}px` }}>
            {builderState.showNameField ? <div className="grid gap-2"><p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.nameLabel}</p><div className="px-4 py-3" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>{builderState.namePlaceholder}</div></div> : null}
            <div className="grid gap-3 md:grid-cols-2">
              {previewShowsEmail ? <div className="grid gap-2"><p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.emailLabel}</p><div className="px-4 py-3" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>{builderState.emailPlaceholder}</div></div> : null}
              {previewShowsPhone ? <div className="grid gap-2"><p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.phoneLabel}</p><div className="px-4 py-3" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>{builderState.phonePlaceholder}</div></div> : null}
            </div>
            {(builderState.showCompanyField || builderState.showCityField) ? <div className="grid gap-3 md:grid-cols-2">{builderState.showCompanyField ? <div className="grid gap-2"><p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.companyLabel}</p><div className="px-4 py-3" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>{builderState.companyPlaceholder}</div></div> : null}{builderState.showCityField ? <div className="grid gap-2"><p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.cityLabel}</p><div className="px-4 py-3" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>{builderState.cityPlaceholder}</div></div> : null}</div> : null}
            {builderState.showProductField ? <div className="grid gap-2"><p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.productLabel}</p><div className="px-4 py-3" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>{builderState.productPlaceholder}</div></div> : null}
            {builderState.showMessageField ? <div className="grid gap-2"><p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.messageLabel}</p><div className="px-4 py-3" style={{ minHeight: messageMinHeight, borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>{builderState.messagePlaceholder}</div></div> : null}
            {builderState.webFormPurpose === 'INCENTIVE' ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                <p className="font-semibold">{builderState.incentiveRewardLabel || 'Tu regalo'}</p>
                <p className="mt-1 text-xs leading-5">
                  {builderState.incentiveDeliveryMode === 'BOTH'
                    ? 'El visitante elige si lo recibe por correo o por WhatsApp.'
                    : builderState.incentiveDeliveryMode === 'WHATSAPP'
                      ? 'Se entrega automáticamente por WhatsApp al enviar.'
                      : 'Se entrega automáticamente por correo al enviar.'}
                </p>
              </div>
            ) : null}
            {(builderState.couponEnabled || builderState.webFormPurpose === 'COUPON') ? (
              <div className="grid gap-2">
                <p className="text-xs font-semibold" style={{ color: builderState.formLabelColor }}>{builderState.couponLabel || 'Cupón de descuento'}</p>
                <div className="px-4 py-3" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, border: `1px solid ${builderState.formInputBorderColor}`, backgroundColor: builderState.formInputBackgroundColor, color: builderState.formInputTextColor }}>
                  {builderState.couponCode || 'Código de cupón'}
                </div>
              </div>
            ) : null}
            {builderState.webFormCustomFields.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {builderState.webFormCustomFields.map((field) => renderWebFormCustomFieldPreview(field, {
                  borderColor: builderState.formInputBorderColor,
                  backgroundColor: builderState.formInputBackgroundColor,
                  textColor: builderState.formInputTextColor,
                  inputRadius: builderState.formInputRadius,
                  labelColor: builderState.formLabelColor,
                  messageMinHeight,
                }))}
              </div>
            ) : null}
            {builderState.termsEnabled ? (
              <div className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-600">
                <p className="font-medium text-slate-900">{builderState.termsLabel}{builderState.termsRequired ? ' *' : ''}</p>
                {builderState.termsLinkUrl ? <p className="mt-1 text-xs text-slate-500">{builderState.termsLinkText} · {builderState.termsLinkUrl}</p> : null}
              </div>
            ) : null}
            <div className="px-4 py-3 text-center text-sm font-semibold" style={{ borderRadius: `${normalizePixelValue(builderState.formInputRadius, '16')}px`, background: `linear-gradient(135deg, ${builderState.formCtaColor}, ${builderState.accentColor})`, color: builderState.formCtaTextColor }}>{builderState.submitCtaLabel}</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function renderChatbotPreview(builderState: ChatbotBuilderState, options?: {
  mode?: ChatbotPreviewMode
  viewport?: ChatbotPreviewViewport
  minHeight?: number
}) {
  const mode = options?.mode ?? 'expanded'
  const viewport = options?.viewport ?? 'desktop'
  const minHeight = options?.minHeight ?? (viewport === 'mobile' ? 620 : 560)
  const launcherMetrics = getLauncherPreviewMetrics(builderState.launcherSize)
  const panelShadow = getPanelShadowValue(builderState.panelShadowPreset)
  const previewOffsetX = Number.parseInt(normalizePixelValue(builderState.launcherOffsetX, '60'), 10)
  const previewOffsetY = Number.parseInt(normalizePixelValue(builderState.launcherOffsetY, '60'), 10)
  const welcomeStage = builderState.flowStages.find((item) => item.id === 'welcome') ?? builderState.flowStages[0] ?? null
  const catalogStage = builderState.flowStages.find((item) => item.id === 'catalog') ?? builderState.flowStages[1] ?? welcomeStage
  const welcomeActions = builderState.quickActions.filter((item) => welcomeStage?.quickActionIds.includes(item.id) && item.enabled)
  const welcomeResponses = welcomeStage?.responseOptions ?? []
  const effectiveMode = mode === 'floating' ? getInitialChatbotPreviewMode(builderState) : mode
  const panelVisible = !builderState.floatingLauncherEnabled || effectiveMode === 'expanded'
  const launcherVisible = builderState.floatingLauncherEnabled && !panelVisible
  const safeLauncherOffsetX = Math.min(Math.max(previewOffsetX, 8), viewport === 'mobile' ? 34 : 56)
  const safeLauncherOffsetY = Math.min(Math.max(previewOffsetY, 8), 24)
  const previewAnchorStyle = getPreviewAnchorStyle(
    builderState.launcherPosition,
    launcherVisible ? safeLauncherOffsetX : previewOffsetX,
    launcherVisible ? safeLauncherOffsetY : previewOffsetY,
  )
  const launcherLabelVisible = effectiveMode !== 'compact' && launcherMetrics.labelVisible
  const previewHeight = launcherVisible
    ? Math.max(viewport === 'mobile' ? 220 : 200, safeLauncherOffsetY + Number.parseInt(launcherMetrics.buttonHeight, 10) + 72)
    : minHeight
  const preChatDepartmentOptions = builderState.preChatFormDepartmentOptions.split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean)

  return (
    <div className="relative overflow-hidden rounded-[26px] border border-emerald-200 p-3 shadow-sm" style={{ background: `radial-gradient(circle at top, rgba(16,185,129,0.12), transparent 30%), linear-gradient(180deg, ${builderState.pageBackgroundColor} 0%, ${builderState.pageBackgroundColor} 55%, ${builderState.backgroundColor} 100%)`, height: launcherVisible ? previewHeight : undefined, minHeight: previewHeight }}>
      <div className="flex h-full px-3 pt-4" style={{ justifyContent: getPreviewJustifyContent(builderState.launcherPosition), paddingBottom: launcherVisible ? 12 : 96 }}>
        <div className="relative flex min-h-full w-full items-end" style={{ maxWidth: viewport === 'mobile' ? 340 : '100%', fontFamily: builderState.fontFamily }}>
          {panelVisible ? <div className="w-full overflow-hidden border border-slate-200 bg-white" style={{ marginTop: 24, marginLeft: builderState.launcherPosition === 'right' ? 'auto' : builderState.launcherPosition === 'center' ? 'auto' : 0, marginRight: builderState.launcherPosition === 'left' ? 'auto' : builderState.launcherPosition === 'center' ? 'auto' : 0, borderRadius: `${normalizePixelValue(builderState.chatShellRadius, '30')}px`, boxShadow: panelShadow }}>
            <div className="px-4 py-4 text-white" style={{ background: `linear-gradient(135deg, #0f172a, ${builderState.accentColor})` }}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-100">{builderState.headerBadgeLabel}</p>
                  <p className="mt-1 text-base font-semibold">{builderState.chatbotTitle}</p>
                </div>
                <div className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/90">{builderState.statusBadgeLabel}</div>
              </div>
            </div>
            <div className="space-y-3 px-4 py-4" style={{ backgroundColor: builderState.backgroundColor }}>
              {builderState.preChatFormEnabled && welcomeStage ? (
                <div className="max-w-[84%] border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-700 shadow-sm" style={{ borderRadius: `${normalizePixelValue(builderState.messageBubbleRadius, '22')}px` }}>{welcomeStage.prompt || builderState.chatbotPrompt}</div>
              ) : welcomeStage ? (
                <div className="rounded-[20px] border border-slate-200 bg-slate-50/80 px-4 py-3 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Etapa activa</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{welcomeStage.title}</p>
                    </div>
                    <div className={`rounded-full bg-gradient-to-r ${getFlowStageAccent(welcomeStage.id)} px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white`}>{getFlowStageNextFieldLabel(welcomeStage.nextField)}</div>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-slate-600">{welcomeStage.description}</p>
                </div>
              ) : null}
              {builderState.preChatFormEnabled ? (
                <div className="max-w-[92%] rounded-[22px] border border-slate-200 bg-slate-50/80 px-4 py-4 shadow-sm">
                  <p className="text-sm font-semibold text-slate-900">{builderState.preChatFormTitle}</p>
                  <p className="mt-2 text-xs leading-5 text-slate-600">{builderState.preChatFormDescription}</p>
                  <div className="mt-3 grid gap-2">
                    {builderState.preChatFormShowNameField ? <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-400">{builderState.nameLabel}: {builderState.namePlaceholder}</div> : null}
                    {builderState.preChatFormShowEmailField ? <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-400">{builderState.emailLabel}: {builderState.emailPlaceholder}</div> : null}
                    {builderState.preChatFormShowPhoneField ? <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-400">{builderState.phoneLabel}: {builderState.phonePlaceholder}</div> : null}
                    {builderState.preChatFormShowDepartmentField && preChatDepartmentOptions.length ? <div className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-400">{builderState.preChatFormDepartmentLabel}: {preChatDepartmentOptions.join(' / ')}</div> : null}
                    {builderState.termsEnabled ? <div className="text-[11px] leading-5 text-slate-500">{builderState.termsLabel}</div> : null}
                    <div className="rounded-xl px-3 py-2 text-center text-xs font-semibold text-white" style={{ backgroundColor: builderState.accentColor }}>{builderState.preChatFormSubmitLabel}</div>
                  </div>
                </div>
              ) : <div className="max-w-[84%] border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-700 shadow-sm" style={{ borderRadius: `${normalizePixelValue(builderState.messageBubbleRadius, '22')}px` }}>{welcomeStage?.prompt || builderState.chatbotPrompt}</div>}
              {!builderState.preChatFormEnabled && welcomeResponses.length ? (
                <div className="flex max-w-[92%] flex-wrap gap-2">
                  {welcomeResponses.map((option) => (
                    <div key={option.id} className="rounded-2xl border border-violet-200 bg-violet-50 px-3 py-2 text-[11px] font-semibold text-violet-900 shadow-sm">
                      <div>{option.label}</div>
                      <div className="mt-0.5 text-[10px] font-medium opacity-75">Salta a {builderState.flowStages.find((stage) => stage.id === option.targetStageId)?.title || option.targetStageId}</div>
                    </div>
                  ))}
                </div>
              ) : null}
              {!builderState.preChatFormEnabled && builderState.showProductField ? <div className="max-w-[84%] border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-700 shadow-sm" style={{ borderRadius: `${normalizePixelValue(builderState.messageBubbleRadius, '22')}px` }}>También puedo tomar producto y contexto inicial para enrutar mejor el lead.</div> : null}
              <div className="ml-auto max-w-[78%] px-4 py-3 text-xs leading-5 text-white shadow-sm" style={{ backgroundColor: builderState.accentColor, borderRadius: `${normalizePixelValue(builderState.messageBubbleRadius, '22')}px` }}>{builderState.preChatFormEnabled ? 'Listo, ya completé mis datos.' : 'Hola, necesito ayuda para una nueva cotización.'}</div>
              <div className="max-w-[84%] border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-700 shadow-sm" style={{ borderRadius: `${normalizePixelValue(builderState.messageBubbleRadius, '22')}px` }}>{catalogStage?.prompt || `Perfecto. Soy ${builderState.assistantName} y te ayudo a capturar lo necesario.`}</div>
            </div>
            <div className="border-t border-slate-100 bg-white px-4 py-4">
              <div className="grid gap-2">
                {welcomeActions.length ? (
                  <div className="flex flex-wrap gap-2">
                    {welcomeActions.map((action) => (
                      <div key={action.id} className={`rounded-2xl border px-3 py-2 text-[11px] font-semibold shadow-sm ${getQuickActionTone(action.kind)}`}>
                        <div>{action.label}</div>
                        <div className="mt-0.5 text-[10px] font-medium opacity-80">{action.kind === 'catalog' ? 'Explora catálogo' : action.kind === 'stock' ? 'Consulta inventario' : action.kind === 'human' ? 'Escala al equipo' : action.kind === 'create_quote' ? 'Genera cotización' : action.kind === 'create_invoice' ? 'Genera factura' : action.kind === 'create_work_order' ? 'Genera orden' : 'Acción rápida'}</div>
                      </div>
                    ))}
                  </div>
                ) : null}
                {builderState.showProductField ? <div className="rounded-2xl border border-slate-200 px-3 py-2 text-xs text-slate-400">{builderState.productLabel}: {builderState.productPlaceholder}</div> : null}
                <div className="rounded-2xl border border-slate-200 px-3 py-3 text-xs text-slate-400">{builderState.messageLabel}: {builderState.messagePlaceholder}</div>
                <div className="flex gap-2">
                  <div className="flex-1 rounded-xl px-3 py-2 text-center text-xs font-semibold text-white" style={{ backgroundColor: builderState.accentColor }}>Responder</div>
                  <div className="rounded-xl border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-600">Asesor humano</div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {builderState.chatLegalNoticeEnabled ? (
                    <p className="max-w-[240px] text-[10px] leading-4 text-slate-400">
                      Al chatear, aceptas los términos y condiciones establecidos en la{' '}
                      {builderState.chatPrivacyPolicyUrl ? <span className="underline underline-offset-2">Política de privacidad</span> : <span>Política de privacidad</span>}{' '}
                      y los{' '}
                      {builderState.chatTermsOfUseUrl ? <span className="underline underline-offset-2">Términos de uso</span> : <span>Términos de uso</span>}
                      .
                    </p>
                  ) : null}
                  <span className="text-[11px] font-medium text-rose-600">Terminar conversación</span>
                </div>
              </div>
            </div>
          </div> : null}

          {launcherVisible ? (
            <div className="absolute" style={{ zIndex: Number.parseInt(normalizeZIndexValue(builderState.launcherZIndex, '2147483647'), 10), ...previewAnchorStyle }}>
              <div className="flex max-w-full items-center justify-center whitespace-nowrap text-white shadow-[0_18px_44px_-26px_rgba(15,23,42,0.55)]" style={{ backgroundColor: builderState.accentColor, borderRadius: launcherMetrics.buttonRadius, padding: launcherMetrics.buttonPadding, height: launcherMetrics.buttonHeight, gap: effectiveMode === 'compact' ? '0' : launcherMetrics.buttonGap, minWidth: effectiveMode === 'compact' ? launcherMetrics.buttonHeight : undefined, fontSize: launcherMetrics.fontSize, fontWeight: 700 }}>
                {builderState.launcherIcon === 'custom' && builderState.launcherIconImageUrl ? <img src={builderState.launcherIconImageUrl} alt="" style={{ width: 40, height: 40, objectFit: 'contain', borderRadius: 6, display: 'block' }} /> : <span style={{ fontSize: launcherMetrics.iconSize, lineHeight: 1 }}>{getLauncherPreviewIcon(builderState.launcherIcon)}</span>}
                {launcherLabelVisible ? <span>{builderState.launcherLabel}</span> : null}
              </div>
            </div>
          ) : <div className="absolute bottom-0 rounded-full border border-dashed border-slate-300 bg-white/80 px-3 py-2 text-[11px] font-semibold text-slate-500">Launcher flotante desactivado</div>}
        </div>
      </div>
    </div>
  )
}

export function getPanelShadowValue(preset: PanelShadowPreset) {
  if (preset === 'soft') return '0 18px 44px -30px rgba(15,23,42,0.26)'
  if (preset === 'strong') return '0 34px 90px -36px rgba(15,23,42,0.46)'
  return '0 24px 60px -36px rgba(15,23,42,0.36)'
}

export function buildFriendlyChatbotCustomCss(args: {
  chatShellRadius: string
  messageBubbleRadius: string
  panelShadowPreset: PanelShadowPreset
}) {
  const shellRadius = normalizePixelValue(args.chatShellRadius, '30')
  const bubbleRadius = normalizePixelValue(args.messageBubbleRadius, '22')
  const panelShadow = getPanelShadowValue(args.panelShadowPreset)

  return [
    `.sgd-chatbot-shell{border-radius:${shellRadius}px;box-shadow:${panelShadow};}`,
    `.sgd-preview-panel{border-radius:${shellRadius}px;box-shadow:${panelShadow};}`,
    `.sgd-chatbot-bubble-assistant,.sgd-chatbot-bubble-user,.sgd-chatbot-bubble-system{border-radius:${bubbleRadius}px;}`,
  ].join('\n')
}

export function getLauncherPreviewMetrics(size: LauncherSize) {
  if (size === 'compact') {
    return {
      buttonPadding: '0 16px',
      buttonHeight: '56px',
      buttonRadius: '999px',
      buttonGap: '0',
      iconSize: '20px',
      labelVisible: false,
      fontSize: '14px',
    }
  }

  if (size === 'large') {
    return {
      buttonPadding: '0 24px',
      buttonHeight: '66px',
      buttonRadius: '999px',
      buttonGap: '12px',
      iconSize: '22px',
      labelVisible: true,
      fontSize: '15px',
    }
  }

  return {
    buttonPadding: '0 20px',
    buttonHeight: '60px',
    buttonRadius: '999px',
    buttonGap: '10px',
    iconSize: '20px',
    labelVisible: true,
    fontSize: '14px',
  }
}

export function getEndpoint(baseUrl: string, channel: ChannelConnection | null) {
  if (!channel) return ''
  if (channel.provider === 'WEB_FORM') {
    const settings = (channel.settingsJson as Record<string, unknown> | null | undefined) ?? null
    const bridgeKind = getBridgeKind(settings)
    if (isOutgoingWebhookBridge(bridgeKind)) return getOutgoingWebhookUrl(settings)
    if (bridgeKind === 'GOOGLE_SHEETS') return `${baseUrl}/api/crm/channels/${channel.id}/google-sheets/import`
    if (bridgeKind === 'BOOKING') return `${baseUrl}/api/crm/captures/booking`
    return bridgeKind && bridgeKind !== 'GENERIC' ? `${baseUrl}/api/crm/captures/bridge` : `${baseUrl}/api/crm/captures/web-form`
  }
  if (channel.provider === 'WEB_CHATBOT') return `${baseUrl}/api/crm/captures/chatbot`
  if (usesMetaProvider(channel.provider)) return `${baseUrl}/api/webhooks/meta`
  return `${baseUrl}/api/crm/channels/${channel.id}/webhook`
}

export function buildIntegrationSnippets(args: {
  baseUrl: string
  channelId: string
  provider: CrmChannelProvider
  bridgeKind: string
  settingsJson: Record<string, unknown> | null | undefined
  token: string
}): IntegrationSnippets {
  return {
    webForm: args.bridgeKind === 'BOOKING'
      ? buildBookingSnippet({
          baseUrl: args.baseUrl,
          channelId: args.channelId,
          token: args.token,
          selector: getFormSelector(args.settingsJson),
        })
      : buildWebFormSnippet({
          baseUrl: args.baseUrl,
          channelId: args.channelId,
          token: args.token,
          selector: getFormSelector(args.settingsJson),
        }),
    webFormIframe: args.bridgeKind === 'BOOKING'
      ? buildBookingIframeSnippet({
          baseUrl: args.baseUrl,
          channelId: args.channelId,
          height: getIframeHeight(args.settingsJson),
        })
      : buildWebFormIframeSnippet({
          baseUrl: args.baseUrl,
          channelId: args.channelId,
          height: getIframeHeight(args.settingsJson),
        }),
    webFormEmbedUrl: args.bridgeKind === 'BOOKING' ? buildBookingEmbedUrl(args.baseUrl, args.channelId) : buildWebFormEmbedUrl(args.baseUrl, args.channelId),
    chatbot: buildChatbotSnippet({
      baseUrl: args.baseUrl,
      channelId: args.channelId,
      token: args.token,
      title: getChatbotTitle(args.settingsJson),
      prompt: getChatbotPrompt(args.settingsJson),
      accentColor: getAccentColor(args.settingsJson),
      backgroundColor: getBackgroundColor(args.settingsJson),
      launcherLabel: getLauncherLabel(args.settingsJson),
      launcherIcon: getLauncherIcon(args.settingsJson),
      launcherIconImageUrl: getLauncherIconImageUrl(args.settingsJson),
      launcherPosition: getLauncherPosition(args.settingsJson),
      launcherPlacement: getLauncherPlacement(args.settingsJson),
      launcherSize: getLauncherSize(args.settingsJson),
      launcherOffsetX: getLauncherOffsetX(args.settingsJson),
      launcherOffsetY: getLauncherOffsetY(args.settingsJson),
      launcherZIndex: getLauncherZIndex(args.settingsJson),
      panelZIndex: getPanelZIndex(args.settingsJson),
      backdropZIndex: getBackdropZIndex(args.settingsJson),
      customCss: getChatbotCustomCss(args.settingsJson),
    }),
    chatbotIframe: buildChatbotIframeSnippet({
      baseUrl: args.baseUrl,
      channelId: args.channelId,
      height: getIframeHeight(args.settingsJson),
      floatingLauncherEnabled: getFloatingLauncherEnabled(args.settingsJson),
      launcherStartsCollapsed: getLauncherStartsCollapsed(args.settingsJson),
      launcherPosition: getLauncherPosition(args.settingsJson),
      launcherPlacement: getLauncherPlacement(args.settingsJson),
      launcherOffsetX: getLauncherOffsetX(args.settingsJson),
      launcherOffsetY: getLauncherOffsetY(args.settingsJson),
      panelZIndex: getPanelZIndex(args.settingsJson),
      chatShellRadius: getChatShellRadius(args.settingsJson),
      backgroundColor: getBackgroundColor(args.settingsJson),
      pageBackgroundColor: getPageBackgroundColor(args.settingsJson),
    }),
    chatbotEmbedUrl: buildChatbotEmbedUrl(args.baseUrl, args.channelId),
    gmail: buildGmailAppsScriptSnippet({
      baseUrl: args.baseUrl,
      channelId: args.channelId,
      token: args.token,
    }),
    outlook: buildOutlookPayloadExample(args.baseUrl, args.channelId, args.token),
    webhook: buildWebhookPayloadExample(args.provider, args.bridgeKind as CrmBridgeKind | null),
    googleSheetsPreview: `${args.baseUrl}/api/crm/channels/${args.channelId}/google-sheets/preview`,
    googleSheetsImport: `${args.baseUrl}/api/crm/channels/${args.channelId}/google-sheets/import`,
    googleSheetsExport: `${args.baseUrl}/api/crm/channels/${args.channelId}/google-sheets/export`,
  }
}

export function channelTone(provider: CrmChannelProvider, bridgeKind: string) {
  if (provider === 'WEB_CHATBOT') return 'border-emerald-200 bg-[linear-gradient(180deg,rgba(236,253,245,.92),rgba(255,255,255,.98))]'
  if (provider === 'WEB_FORM' && bridgeKind === 'BOOKING') return 'border-sky-200 bg-[linear-gradient(180deg,rgba(224,242,254,.95),rgba(255,255,255,.98))]'
  if (provider === 'WEB_FORM' && bridgeKind === 'GOOGLE_SHEETS') return 'border-emerald-200 bg-[linear-gradient(180deg,rgba(236,253,245,.95),rgba(255,255,255,.98))]'
  if (provider === 'WEB_FORM' && (bridgeKind === 'GOOGLE_CALENDAR' || bridgeKind === 'MICROSOFT_365_CALENDAR')) return 'border-cyan-200 bg-[linear-gradient(180deg,rgba(236,254,255,.95),rgba(255,255,255,.98))]'
  if (provider === 'WEB_FORM' && (bridgeKind === 'META_LEAD_ADS' || bridgeKind === 'EXTERNAL_FORM')) return 'border-fuchsia-200 bg-[linear-gradient(180deg,rgba(253,244,255,.95),rgba(255,255,255,.98))]'
  if (provider === 'WEB_FORM' && (bridgeKind === 'GMAIL' || bridgeKind === 'OUTLOOK')) return 'border-amber-200 bg-[linear-gradient(180deg,rgba(255,251,235,.95),rgba(255,255,255,.98))]'
  if (provider === 'WEB_FORM' && (bridgeKind === 'SLACK' || bridgeKind === 'TEAMS')) return 'border-slate-200 bg-[linear-gradient(180deg,rgba(248,250,252,.96),rgba(255,255,255,.98))]'
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') return 'border-emerald-200 bg-[linear-gradient(180deg,rgba(220,252,231,.95),rgba(255,255,255,.98))]'
  return 'border-sky-200 bg-[linear-gradient(180deg,rgba(240,249,255,.96),rgba(255,255,255,.98))]'
}

export function providerSummary(provider: CrmChannelProvider, bridgeKind: CrmBridgeKind) {
  if (provider === 'WEB_CHATBOT') return 'Canal conversacional embebible por iframe con captura en tiempo real.'
  if (provider === 'WEB_FORM' && bridgeKind === 'BOOKING') return 'Agenda embebible por iframe que crea cita, tarea CRM y dispara confirmaciones automáticas.'
  if (provider === 'WEB_FORM' && bridgeKind === 'GENERIC') return 'Canal de captura vía formularios y landings con tracking comercial.'
  if (provider === 'WEB_FORM' && bridgeKind === 'GOOGLE_SHEETS') return 'Bridge manual para importar y exportar leads desde hojas comerciales ya operativas.'
  if (provider === 'WEB_FORM' && bridgeKind === 'GOOGLE_CALENDAR') return 'Bridge saliente que publica tareas y citas del CRM hacia Google Calendar.'
  if (provider === 'WEB_FORM' && bridgeKind === 'MICROSOFT_365_CALENDAR') return 'Bridge saliente que sincroniza tareas y citas del CRM hacia Microsoft 365 Calendar.'
  if (provider === 'WEB_FORM' && bridgeKind === 'SLACK') return 'Bridge saliente para avisar eventos CRM a canales internos de Slack.'
  if (provider === 'WEB_FORM' && bridgeKind === 'TEAMS') return 'Bridge saliente para publicar eventos CRM en Microsoft Teams.'
  if (provider === 'WEB_FORM' && bridgeKind === 'META_LEAD_ADS') return 'Bridge inbound para campañas de Meta Lead Ads sin depender de una integración nativa cerrada.'
  if (provider === 'WEB_FORM' && bridgeKind === 'EXTERNAL_FORM') return 'Bridge inbound para formularios externos, landings third-party y capturas server-to-server.'
  if (provider === 'WEB_FORM') return 'Bridge operativo para automatizaciones externas y fuentes no nativas.'
  return 'Canal omnicanal basado en webhook para inbox y mensajería inbound.'
}

export function SectionTitleWithTooltip({ title, tooltip }: { title: string; tooltip: string }) {
  return (
    <div className="flex items-center gap-2">
      <CardTitle>{title}</CardTitle>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600" aria-label={title}>
            <Info className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-sm text-xs leading-5">{tooltip}</TooltipContent>
      </Tooltip>
    </div>
  )
}

export function usesMetaProvider(provider: CrmChannelProvider) {
  return provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX' || provider === 'FACEBOOK_PAGE' || provider === 'MESSENGER' || provider === 'INSTAGRAM_DM'
}

export function isQuickConnectProvider(provider: CrmChannelProvider) {
  return usesMetaProvider(provider) || provider === 'TIKTOK_LEADS' || provider === 'TIKTOK_MESSAGING'
}

export function getUsageMeterTone(percentage: number) {
  if (percentage >= 100) return 'bg-rose-500'
  if (percentage >= 80) return 'bg-amber-500'
  return 'bg-emerald-500'
}

export function getMetaConnectionState(settingsJson: Record<string, unknown> | null | undefined) {
  return {
    connectedUserName: typeof settingsJson?.metaConnectedUserName === 'string' ? settingsJson.metaConnectedUserName : '',
    connectedAt: typeof settingsJson?.metaConnectedAt === 'string' ? settingsJson.metaConnectedAt : '',
    lastSyncAt: typeof settingsJson?.metaLastSyncAt === 'string' ? settingsJson.metaLastSyncAt : '',
    tokenExpiresAt: typeof settingsJson?.metaTokenExpiresAt === 'string' ? settingsJson.metaTokenExpiresAt : '',
    selectedPageId: typeof settingsJson?.metaSelectedPageId === 'string' ? settingsJson.metaSelectedPageId : '',
    selectedInstagramAccountId: typeof settingsJson?.metaSelectedInstagramAccountId === 'string' ? settingsJson.metaSelectedInstagramAccountId : '',
    selectedPhoneNumberId: typeof settingsJson?.metaSelectedPhoneNumberId === 'string' ? settingsJson.metaSelectedPhoneNumberId : '',
    pages: Array.isArray(settingsJson?.metaPages) ? settingsJson.metaPages as MetaPageAsset[] : [],
    whatsappAssets: Array.isArray(settingsJson?.metaWhatsAppAssets) ? settingsJson.metaWhatsAppAssets as MetaWhatsAppAsset[] : [],
    hasConnection: Boolean(settingsJson?.metaAccessTokenEncrypted || settingsJson?.metaConnectedAt),
  }
}

export function isPublicAppUrl(baseUrl: string) {
  return Boolean(baseUrl) && !/localhost|127\.0\.0\.1/i.test(baseUrl)
}

export function hasManualMetaConfiguration(form: ChannelFormState) {
  return Boolean(
    form.externalAccountId.trim()
    || form.externalPageId.trim()
    || form.externalPhoneNumberId.trim()
    || form.whatsappAccessToken.trim()
    || form.whatsappApiVersion.trim() !== 'v23.0'
  )
}

export function requiresMetaOAuthBeforeActive(form: ChannelFormState) {
  return form.provider === 'WHATSAPP_CLOUD' && form.status === 'ACTIVE'
}

export function requiresTikTokOAuthBeforeActive(form: ChannelFormState) {
  return (form.provider === 'TIKTOK_LEADS' || form.provider === 'TIKTOK_MESSAGING') && form.status === 'ACTIVE'
}

export function getMetaWizardChecklist(form: ChannelFormState, baseUrl: string): ReadinessItem[] {
  const isWhatsApp = form.provider === 'WHATSAPP_CLOUD' || form.provider === 'WHATSAPP_SANDBOX'

  return [
    {
      label: 'Canal en modo de prueba o activo',
      done: form.status === 'TESTING' || form.status === 'ACTIVE',
      hint: 'Meta y el webhook operan mejor cuando el canal ya quedó en TESTING o ACTIVE.',
    },
    {
      label: 'Token de verificación listo',
      done: Boolean(form.testingToken.trim()),
      hint: 'Úsalo para pruebas, validaciones iniciales y fallback de verificación por canal.',
    },
    {
      label: 'URL base detectada',
      done: Boolean(baseUrl),
      hint: isPublicAppUrl(baseUrl) ? 'La URL detectada parece pública y sirve como base para callback y webhook.' : 'Si vas a conectar clientes externos, cambia localhost por un dominio público en HTTPS.',
    },
    {
      label: isWhatsApp ? 'OAuth recomendado antes de credenciales manuales' : 'OAuth recomendado antes de IDs manuales',
      done: !hasManualMetaConfiguration(form),
      hint: isWhatsApp ? 'Primero conecta Meta; deja Business Account, Phone Number ID y Access Token manuales solo para casos especiales.' : 'Primero conecta Meta; deja Account ID o Page ID manuales solo como respaldo.',
    },
    {
      label: 'ACTIVE solo con conexión Meta real del cliente',
      done: !requiresMetaOAuthBeforeActive(form),
      hint: 'Para evitar cobros en activos equivocados, WhatsApp Cloud no debe crearse en ACTIVE con credenciales manuales. Déjalo en TESTING y pásalo a ACTIVE solo después de Conectar con Meta y aplicar el número sincronizado.',
    },
  ]
}

export function getMetaSelectionGuide(channel: ChannelConnection, metaState: ReturnType<typeof getMetaConnectionState>) {
  if (channel.provider === 'WHATSAPP_CLOUD' || channel.provider === 'WHATSAPP_SANDBOX') {
    if (!metaState.whatsappAssets.length) {
      return {
        tone: 'amber' as const,
        title: 'Meta ya respondió, pero aún no hay números sincronizados',
        description: 'Pulsa Sincronizar Meta y confirma que la cuenta conectada sí tenga acceso al WhatsApp Business Account y al número correcto.',
      }
    }

    if (!metaState.selectedPhoneNumberId && !channel.externalPhoneNumberId) {
      return {
        tone: 'amber' as const,
        title: 'Falta elegir el número activo',
        description: 'La cuenta ya quedó conectada. El siguiente paso es seleccionar el número sincronizado y pulsar Aplicar número activo.',
      }
    }

    return {
      tone: 'emerald' as const,
      title: 'Número activo aplicado',
      description: 'El canal ya tiene un número seleccionado. Ahora solo falta validar webhook y hacer una prueba real de conversación.',
    }
  }

  if (channel.provider === 'INSTAGRAM_DM') {
    if (!metaState.pages.some((item) => item.instagramAccountId)) {
      return {
        tone: 'amber' as const,
        title: 'No se encontró una cuenta de Instagram sincronizada',
        description: 'Revisa permisos de Meta y vuelve a sincronizar para traer la cuenta de Instagram vinculada a la página correcta.',
      }
    }

    if (!metaState.selectedInstagramAccountId && !channel.externalAccountId) {
      return {
        tone: 'amber' as const,
        title: 'Falta elegir la cuenta activa',
        description: 'Selecciona la cuenta de Instagram sincronizada y pulsa Aplicar cuenta activa para terminar el enlace del canal.',
      }
    }

    return {
      tone: 'emerald' as const,
      title: 'Cuenta de Instagram aplicada',
      description: 'El canal ya quedó apuntando al activo correcto. Continúa con webhook y una prueba de DM real.',
    }
  }

  if (!metaState.pages.length) {
    return {
      tone: 'amber' as const,
      title: 'Meta ya respondió, pero aún no hay páginas sincronizadas',
      description: 'Pulsa Sincronizar Meta y confirma que la cuenta conectada sí tenga acceso a la página que quieres llevar al inbox.',
    }
  }

  if (!metaState.selectedPageId && !channel.externalPageId) {
    return {
      tone: 'amber' as const,
      title: 'Falta elegir la página activa',
      description: 'Selecciona la página sincronizada y pulsa Aplicar página activa para terminar el enlace del canal.',
    }
  }

  return {
    tone: 'emerald' as const,
    title: 'Página activa aplicada',
    description: 'El activo principal ya quedó seleccionado. Continúa con webhook y una prueba real desde Meta.',
  }
}

export function getMetaOnboardingChecklist(channel: ChannelConnection, baseUrl: string): ReadinessItem[] {
  const settings = (channel.settingsJson as Record<string, unknown> | null | undefined) ?? null
  const token = getTokenFromSettings(settings)
  const isWhatsApp = channel.provider === 'WHATSAPP_CLOUD' || channel.provider === 'WHATSAPP_SANDBOX'
  const isInstagram = channel.provider === 'INSTAGRAM_DM'
  const hasActiveAsset = isWhatsApp
    ? Boolean(channel.externalPhoneNumberId)
    : isInstagram
      ? Boolean(channel.externalAccountId)
      : Boolean(channel.externalPageId)

  return [
    {
      label: 'Canal en TESTING o ACTIVE',
      done: channel.status === 'TESTING' || channel.status === 'ACTIVE',
      hint: 'El webhook y las pruebas reales operan mejor cuando el canal ya está listo para test controlado.',
    },
    {
      label: 'Token del canal disponible',
      done: Boolean(token || channel.verifyTokenPreview),
      hint: 'Sirve como respaldo para verificaciones y pruebas internas del canal.',
    },
    {
      label: 'Ruta base detectada',
      done: Boolean(baseUrl),
      hint: isPublicAppUrl(baseUrl) ? 'La URL actual parece pública y sirve bien para callback y webhook.' : 'Estás en localhost. Funciona para pruebas internas, pero no para onboarding externo de clientes.',
    },
    {
      label: isWhatsApp ? 'Número activo aplicado' : isInstagram ? 'Cuenta activa de Instagram aplicada' : 'Página activa aplicada',
      done: hasActiveAsset,
      hint: isWhatsApp
        ? 'El canal debe terminar apuntando al número sincronizado correcto antes de salir a operación real.'
        : isInstagram
          ? 'El canal debe terminar apuntando a la cuenta profesional correcta antes de responder DMs reales.'
          : 'El canal debe terminar apuntando a la página correcta antes de responder conversaciones reales.',
    },
    {
      label: 'Webhook con tráfico reciente',
      done: Boolean(channel.lastWebhookAt),
      hint: channel.lastWebhookAt
        ? 'Ya hubo actividad webhook reciente. Aun así, conviene validar una conversación real end to end.'
        : isWhatsApp
          ? 'Cuando conectes Meta, dispara una prueba real de WhatsApp para confirmar inbound, reply y checks.'
          : isInstagram
            ? 'Cuando conectes Meta, dispara un DM real para confirmar inbound, reply y checks.'
            : 'Cuando conectes Meta, dispara una prueba real de Messenger para confirmar inbound, reply y checks.',
    },
  ]
}

export function getMetaSelectionTarget(provider: CrmChannelProvider): MetaSelectionTarget {
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') return 'phone'
  if (provider === 'INSTAGRAM_DM') return 'instagram'
  if (provider === 'FACEBOOK_PAGE' || provider === 'MESSENGER') return 'page'
  return null
}

export function getMetaConnectBrandIcon(provider: CrmChannelProvider): ComponentType<{ className?: string }> {
  // El boton azul de Meta usa iconos monocromos (currentColor) para mantener contraste.
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') return MessageCircle
  if (provider === 'INSTAGRAM_DM') return Instagram
  return Facebook
}

export function getMetaConnectActionCopy(provider: CrmChannelProvider, hasConnection: boolean, language: string) {
  const reconnect = language === 'en'
	  ? 'Reconnect'
	  : 'Reconectar'
  const connect = language === 'en'
	  ? 'Connect'
	  : 'Conectar'

  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') {
    return hasConnection
	    ? `${reconnect} con WhatsApp`
	    : `${connect} con WhatsApp`
  }

  if (provider === 'INSTAGRAM_DM') {
    return hasConnection
	    ? `${reconnect} con Instagram`
	    : `${connect} con Instagram`
  }

  return hasConnection
	    ? `${reconnect} con Facebook`
	    : `${connect} con Facebook`
}

export function getMetaRedirectExpectationCopy(provider: CrmChannelProvider, language: string) {
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') {
    return language === 'en'
	      ? 'Meta will open the Facebook authorization flow because WhatsApp Cloud permissions are granted from the Meta account.'
	      : 'Meta abrirá la autorización de Facebook porque los permisos de WhatsApp Cloud se conceden desde la cuenta Meta.'
  }

  if (provider === 'INSTAGRAM_DM') {
    return language === 'en'
	      ? 'Meta will open the Facebook authorization flow because Instagram DM permissions are granted from the linked Meta account.'
	      : 'Meta abrirá la autorización de Facebook porque los permisos de Instagram DM se conceden desde la cuenta Meta vinculada.'
  }

  return language === 'en'
	    ? 'Meta will open Facebook so you can authorize the page and its related assets.'
	    : 'Meta abrirá Facebook para que autorices la página y sus activos relacionados.'
}

export function getMetaWaitingCopy(provider: CrmChannelProvider, language: string) {
  if (language === 'en') {
    if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') return 'Waiting for Meta authorization for WhatsApp. Complete the popup flow and come back here.'
    if (provider === 'INSTAGRAM_DM') return 'Waiting for Meta authorization for Instagram. Complete the popup flow and come back here.'
    return 'Waiting for Meta authorization for Facebook. Complete the popup flow and come back here.'
  }

  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') {
    return 'Esperando autorización de Meta para WhatsApp. Completa el flujo en la ventana emergente y vuelve aquí.'
  }

  if (provider === 'INSTAGRAM_DM') {
    return 'Esperando autorización de Meta para Instagram. Completa el flujo en la ventana emergente y vuelve aquí.'
  }

  return 'Esperando autorización de Meta para Facebook. Completa el flujo en la ventana emergente y vuelve aquí.'
}

export function getMetaPopupBlockedCopy(provider: CrmChannelProvider, language: string) {
  const action = getMetaConnectActionCopy(provider, false, language)
  return language === 'en'
	    ? `The browser blocked the popup. Allow popups to continue with ${action.replace(/^Connect /, '').replace(/^Reconnect /, '')}.`
	    : `El navegador bloqueó la ventana emergente. Permite popups para continuar con ${action.replace(/^Conectar /, '').replace(/^Reconectar /, '')}.`
}

export function getChannelReadiness(channel: ChannelConnection, baseUrl: string) {
  const settings = (channel.settingsJson as Record<string, unknown> | null | undefined) ?? null
  const token = getTokenFromSettings(settings)
  const bridgeKind = getBridgeKind(settings)
  const isChatbot = channel.provider === 'WEB_CHATBOT'
  const isPublicWebForm = channel.provider === 'WEB_FORM' && (bridgeKind === 'GENERIC' || bridgeKind === 'BOOKING')
  const isWebhook = channel.provider !== 'WEB_FORM' && channel.provider !== 'WEB_CHATBOT'
  const isMeta = usesMetaProvider(channel.provider)
  const publicEmbed = getPublicEmbedEnabled(settings)
  const allowedDomains = getAllowedDomains(settings)
  const hasExternalId = Boolean(channel.externalAccountId || channel.externalPageId || channel.externalPhoneNumberId)
  const hasMetaConnection = !isMeta || Boolean(settings?.metaAccessTokenEncrypted || settings?.metaConnectedAt)
  const hasWhatsAppCredentials = channel.provider !== 'WHATSAPP_CLOUD' && channel.provider !== 'WHATSAPP_SANDBOX'
    ? true
    : Boolean(getWhatsAppAccessToken(settings))
  const hasOutgoingWebhook = !isOutgoingWebhookBridge(bridgeKind) || Boolean(getOutgoingWebhookUrl(settings))

  const configured: ReadinessItem[] = [
    { label: 'Base configurada', done: Boolean(channel.name && channel.provider), hint: 'Nombre y proveedor definidos.' },
    { label: 'Token listo', done: Boolean(token || channel.verifyTokenPreview), hint: 'Token de pruebas o verificación disponible.' },
    { label: 'Ruta operativa', done: Boolean(getEndpoint(baseUrl, channel)), hint: 'Endpoint o webhook listo para usarse.' },
  ]

  const demo: ReadinessItem[] = [
    { label: 'Listo para demo', done: channel.status === 'TESTING' || channel.status === 'ACTIVE', hint: 'El canal debe estar en TESTING o ACTIVE.' },
    { label: 'Preview comercial', done: isChatbot ? Boolean(buildChatbotEmbedUrl(baseUrl, channel.id)) : isPublicWebForm ? Boolean(bridgeKind === 'BOOKING' ? buildBookingEmbedUrl(baseUrl, channel.id) : buildWebFormEmbedUrl(baseUrl, channel.id)) : true, hint: 'Debe existir forma visible de mostrar la integración.' },
    { label: 'Fuente de demo', done: !isWebhook || hasExternalId || bridgeKind !== 'GENERIC', hint: 'Webhook o IDs externos mínimos para una demo guiada.' },
  ]

  const production: ReadinessItem[] = [
    { label: 'Estado productivo', done: channel.status === 'ACTIVE', hint: 'Para producción el canal debe estar activo.' },
    { label: 'Dominio endurecido', done: (!isChatbot && !isPublicWebForm) || !publicEmbed || Boolean(allowedDomains.trim()), hint: 'Los embeds públicos deberían restringirse por dominios.' },
    { label: 'Webhook saliente configurado', done: hasOutgoingWebhook, hint: 'Slack, Teams y calendarios requieren un destino HTTP configurado.' },
    { label: 'Conexión Meta', done: hasMetaConnection, hint: 'WhatsApp, Messenger e Instagram deben quedar enlazados por OAuth real.' },
    { label: 'Identificadores externos', done: !isWebhook || hasExternalId, hint: 'Meta o proveedor externo debe quedar identificado.' },
    { label: 'Credenciales proveedor', done: hasWhatsAppCredentials, hint: 'WhatsApp Cloud requiere access token para enviar desde el inbox.' },
  ]

  return { configured, demo, production }
}

export function getWebFormBuilderState(settingsJson: Record<string, unknown> | null | undefined): WebFormBuilderState {
  return {
    publicEmbedEnabled: getPublicEmbedEnabled(settingsJson),
    iframeHeight: getIframeHeight(settingsJson),
    allowedDomains: getAllowedDomains(settingsJson),
    accentColor: getAccentColor(settingsJson),
    pageBackgroundColor: getPageBackgroundColor(settingsJson),
    backgroundColor: getBackgroundColor(settingsJson),
    fontFamily: getFontFamily(settingsJson),
    formTitle: getSettingText(settingsJson, 'formTitle', 'Solicita tu cotización'),
    formDescription: getSettingText(settingsJson, 'formDescription', 'Completa el formulario y nuestro equipo comercial te contactará.'),
    submitCtaLabel: getSettingText(settingsJson, 'submitCtaLabel', 'Enviar solicitud'),
    formSuccessMessage: getSettingText(settingsJson, 'formSuccessMessage', 'Gracias. Ya recibimos tu solicitud y la estamos enviando al CRM.'),
    formCardRadius: getSettingText(settingsJson, 'formCardRadius', '28'),
    formInputRadius: getSettingText(settingsJson, 'formInputRadius', '16'),
    formFieldSpacing: getSettingText(settingsJson, 'formFieldSpacing', '14'),
    formPadding: getSettingText(settingsJson, 'formPadding', '24'),
    formFontSize: getSettingText(settingsJson, 'formFontSize', '14'),
    formLabelColor: getSettingText(settingsJson, 'formLabelColor', '#0f172a'),
    formInputTextColor: getSettingText(settingsJson, 'formInputTextColor', '#0f172a'),
    formInputBackgroundColor: getSettingText(settingsJson, 'formInputBackgroundColor', '#ffffff'),
    formInputBorderColor: getSettingText(settingsJson, 'formInputBorderColor', '#cbd5e1'),
    formCtaColor: getSettingText(settingsJson, 'formCtaColor', getAccentColor(settingsJson)),
    formCtaTextColor: getSettingText(settingsJson, 'formCtaTextColor', '#ffffff'),
    showNameField: getBooleanSetting(settingsJson, 'showNameField', true),
    showEmailField: getBooleanSetting(settingsJson, 'showEmailField', true),
    showPhoneField: getBooleanSetting(settingsJson, 'showPhoneField', true),
    showCompanyField: getBooleanSetting(settingsJson, 'showCompanyField', false),
    showCityField: getBooleanSetting(settingsJson, 'showCityField', false),
    showProductField: getShowProductField(settingsJson),
    showMessageField: getBooleanSetting(settingsJson, 'showMessageField', true),
    nameLabel: getSettingText(settingsJson, 'nameLabel', 'Nombre'),
    namePlaceholder: getSettingText(settingsJson, 'namePlaceholder', 'Tu nombre'),
    emailLabel: getSettingText(settingsJson, 'emailLabel', 'Correo'),
    emailPlaceholder: getSettingText(settingsJson, 'emailPlaceholder', 'tu@correo.com'),
    phoneLabel: getSettingText(settingsJson, 'phoneLabel', 'Teléfono o WhatsApp'),
    phonePlaceholder: getSettingText(settingsJson, 'phonePlaceholder', '300 000 0000'),
    companyLabel: getSettingText(settingsJson, 'companyLabel', 'Empresa'),
    companyPlaceholder: getSettingText(settingsJson, 'companyPlaceholder', 'Nombre de la empresa'),
    cityLabel: getSettingText(settingsJson, 'cityLabel', 'Ciudad'),
    cityPlaceholder: getSettingText(settingsJson, 'cityPlaceholder', 'Ciudad o sede'),
    productLabel: getSettingText(settingsJson, 'productLabel', 'Producto'),
    productPlaceholder: getSettingText(settingsJson, 'productPlaceholder', '¿Qué producto necesitas?'),
    messageLabel: getSettingText(settingsJson, 'messageLabel', 'Mensaje'),
    messagePlaceholder: getSettingText(settingsJson, 'messagePlaceholder', 'Cuéntanos qué necesitas y para cuándo.'),
    webFormCustomFields: normalizeWebFormCustomFields(settingsJson?.webFormCustomFields),
    webFormVariables: normalizeWebFormVariables(settingsJson?.webFormVariables),
    termsEnabled: getBooleanSetting(settingsJson, 'termsEnabled', false),
    termsRequired: getBooleanSetting(settingsJson, 'termsRequired', true),
    termsLabel: getSettingText(settingsJson, 'termsLabel', 'Acepto el tratamiento de datos personales.'),
    termsLinkText: getSettingText(settingsJson, 'termsLinkText', 'Leer términos'),
    termsLinkUrl: getSettingText(settingsJson, 'termsLinkUrl', ''),
    ...getWebFormPurposeFormState(settingsJson),
    ...getBookingSettingsFormState(settingsJson),
    ...getCrmResponseEmailFormState(settingsJson),
  }
}

export function getChatbotBuilderState(settingsJson: Record<string, unknown> | null | undefined): ChatbotBuilderState {
  const studioSettings = getChatbotStudioSettings(settingsJson)
  const defaultFlow = getDefaultChatbotAutomationFlowFromSettings(studioSettings)
  const publicSettings = getPublicChatbotSettings(settingsJson)

  return {
    chatbotTitle: publicSettings.chatbotTitle,
    chatbotPrompt: publicSettings.chatbotPrompt,
    assistantName: publicSettings.assistantName,
    chatResetConversationAfterValue: String(publicSettings.resetConversationAfterValue),
    chatResetConversationAfterUnit: publicSettings.resetConversationAfterUnit,
    chatResetConversationAfterAction: publicSettings.resetConversationAfterAction,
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
    chatLegalNoticeEnabled: publicSettings.chatLegalNoticeEnabled,
    chatPrivacyPolicyUrl: publicSettings.chatPrivacyPolicyUrl,
    chatTermsOfUseUrl: publicSettings.chatTermsOfUseUrl,
    publicEmbedEnabled: getPublicEmbedEnabled(settingsJson),
    iframeHeight: getIframeHeight(settingsJson),
    allowedDomains: getAllowedDomains(settingsJson),
    accentColor: getAccentColor(settingsJson),
    pageBackgroundColor: getPageBackgroundColor(settingsJson),
    backgroundColor: getBackgroundColor(settingsJson),
    fontFamily: getFontFamily(settingsJson),
    floatingLauncherEnabled: getFloatingLauncherEnabled(settingsJson),
    launcherLabel: getLauncherLabel(settingsJson),
    launcherIcon: getLauncherIcon(settingsJson),
    launcherIconImageUrl: getLauncherIconImageUrl(settingsJson),
    launcherPosition: getLauncherPosition(settingsJson),
    launcherPlacement: getLauncherPlacement(settingsJson),
    launcherSize: getLauncherSize(settingsJson),
    launcherStartsCollapsed: getLauncherStartsCollapsed(settingsJson),
    launcherOffsetX: getLauncherOffsetX(settingsJson),
    launcherOffsetY: getLauncherOffsetY(settingsJson),
    launcherZIndex: getLauncherZIndex(settingsJson),
    panelZIndex: getPanelZIndex(settingsJson),
    backdropZIndex: getBackdropZIndex(settingsJson),
    headerBadgeLabel: getHeaderBadgeLabel(settingsJson),
    statusBadgeLabel: getStatusBadgeLabel(settingsJson),
    chatShellRadius: getChatShellRadius(settingsJson),
    messageBubbleRadius: getMessageBubbleRadius(settingsJson),
    panelShadowPreset: getPanelShadowPreset(settingsJson),
    showProductField: getShowProductField(settingsJson),
    nameLabel: getSettingText(settingsJson, 'nameLabel', 'Nombre'),
    namePlaceholder: getSettingText(settingsJson, 'namePlaceholder', 'Tu nombre'),
    emailLabel: getSettingText(settingsJson, 'emailLabel', 'Correo'),
    emailPlaceholder: getSettingText(settingsJson, 'emailPlaceholder', 'tu@correo.com'),
    phoneLabel: getSettingText(settingsJson, 'phoneLabel', 'Teléfono o WhatsApp'),
    phonePlaceholder: getSettingText(settingsJson, 'phonePlaceholder', '300 000 0000'),
    productLabel: getSettingText(settingsJson, 'productLabel', 'Producto'),
    productPlaceholder: getSettingText(settingsJson, 'productPlaceholder', '¿Qué producto necesitas?'),
    messageLabel: getSettingText(settingsJson, 'messageLabel', 'Mensaje'),
    messagePlaceholder: getSettingText(settingsJson, 'messagePlaceholder', 'Cuéntanos qué necesitas y para cuándo.'),
    quickActions: defaultFlow.quickActions.length
      ? defaultFlow.quickActions
      : normalizeChatbotQuickActions(settingsJson?.quickActions),
    flowStages: defaultFlow.flowStages.length
      ? defaultFlow.flowStages
      : normalizeChatbotFlowStages(settingsJson?.flowStages),
  }
}

export function getFlowStageAccent(stageId: string) {
  if (stageId === 'welcome') return 'from-sky-500 to-cyan-400'
  if (stageId === 'catalog') return 'from-emerald-500 to-lime-400'
  if (stageId === 'qualification') return 'from-amber-500 to-orange-400'
  return 'from-slate-700 to-slate-500'
}

export function getFlowStageNextFieldLabel(nextField: ChatbotFlowNextField) {
  if (nextField === 'name') return 'Pide nombre'
  if (nextField === 'email') return 'Pide correo'
  if (nextField === 'phone') return 'Pide teléfono'
  if (nextField === 'whatsapp') return 'Pide WhatsApp'
  if (nextField === 'product') return 'Pide producto'
  if (nextField === 'quantity') return 'Pide cantidad'
  if (nextField === 'company') return 'Pide empresa'
  if (nextField === 'document') return 'Pide documento o NIT'
  if (nextField === 'city') return 'Pide ciudad'
  if (nextField === 'address') return 'Pide dirección'
  if (nextField === 'confirmation') return 'Resumen y confirmación'
  return 'Cierre / handoff'
}

export function getQuickActionTone(kind: ChatbotQuickAction['kind']) {
  if (kind === 'catalog') return 'border-emerald-200 bg-emerald-50 text-emerald-800'
  if (kind === 'stock') return 'border-sky-200 bg-sky-50 text-sky-800'
  if (kind === 'human') return 'border-amber-200 bg-amber-50 text-amber-900'
  if (kind === 'create_quote') return 'border-indigo-200 bg-indigo-50 text-indigo-900'
  if (kind === 'create_invoice') return 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-900'
  if (kind === 'create_work_order') return 'border-cyan-200 bg-cyan-50 text-cyan-900'
  return 'border-slate-200 bg-slate-50 text-slate-700'
}

export const PROTECTED_CHATBOT_STAGE_IDS = new Set(['welcome', 'catalog', 'qualification', 'handoff'])

export function createChatbotStageId(stages: ChatbotFlowStage[]) {
  let index = stages.length + 1
  let candidate = `stage-${index}`
  while (stages.some((stage) => stage.id === candidate)) {
    index += 1
    candidate = `stage-${index}`
  }
  return candidate
}

export function getResponseMatchModeLabel(mode: ChatbotFlowResponseMatchMode) {
  return mode === 'exact' ? 'Coincidencia exacta' : 'Coincidencia por palabras'
}

export function buildChatbotCanvasModel(stages: ChatbotFlowStage[]) {
  const nodeWidth = 268
  const nodeHeight = 152
  const columns = stages.length <= 4 ? 2 : 3
  const colGap = 92
  const rowGap = 72
  const padding = 24
  const nodes: ChatbotCanvasNode[] = stages.map((stage, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    const x = padding + column * (nodeWidth + colGap)
    const y = padding + row * (nodeHeight + rowGap)
    return { stage, x, y, width: nodeWidth, height: nodeHeight }
  })

  const nodeMap = new Map(nodes.map((node) => [node.stage.id, node]))
  const connections: ChatbotCanvasConnection[] = []

  nodes.forEach((node) => {
    node.stage.responseOptions.forEach((option, optionIndex) => {
      const targetNode = nodeMap.get(option.targetStageId)
      if (!targetNode) return

      const startX = node.x + node.width
      const startY = node.y + 56 + Math.min(optionIndex, 3) * 18
      const endX = targetNode.x
      const endY = targetNode.y + targetNode.height / 2

      if (node.stage.id === targetNode.stage.id) {
        const loopX = startX + 44
        const loopY = startY - 32
        connections.push({
          id: `${node.stage.id}-${option.id}`,
          fromStageId: node.stage.id,
          toStageId: targetNode.stage.id,
          optionId: option.id,
          label: option.label,
          path: `M ${startX} ${startY} C ${loopX} ${startY}, ${loopX} ${loopY}, ${startX - 10} ${loopY} C ${startX - 54} ${loopY}, ${startX - 54} ${startY + 28}, ${startX} ${startY + 28}`,
          labelX: startX - 18,
          labelY: loopY - 16,
        })
        return
      }

      const delta = Math.max(60, Math.abs(endX - startX) / 2)
      connections.push({
        id: `${node.stage.id}-${option.id}`,
        fromStageId: node.stage.id,
        toStageId: targetNode.stage.id,
        optionId: option.id,
        label: option.label,
        path: `M ${startX} ${startY} C ${startX + delta} ${startY}, ${endX - delta} ${endY}, ${endX} ${endY}`,
        labelX: startX + (endX - startX) / 2,
        labelY: startY + (endY - startY) / 2 - 14,
      })
    })
  })

  const maxY = nodes.length ? Math.max(...nodes.map((node) => node.y + node.height)) : 0
  return {
    width: padding * 2 + nodeWidth * columns + colGap * Math.max(0, columns - 1),
    height: maxY + padding,
    nodes,
    connections,
  }
}

export const CHANNEL_STATUS_META: Record<ChannelStatus, { es: string; en: string; className: string }> = {
  DRAFT: { es: 'Borrador', en: 'Draft', className: 'border-slate-200 bg-white/85 text-slate-600' },
  TESTING: { es: 'Pruebas', en: 'Testing', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  ACTIVE: { es: 'Activo', en: 'Active', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  DISABLED: { es: 'Desactivado', en: 'Disabled', className: 'border-slate-300 bg-slate-100 text-slate-600' },
  ERROR: { es: 'Error', en: 'Error', className: 'border-rose-200 bg-rose-50 text-rose-700' },
}

export function channelIsArchived(channel: ChannelConnection | null | undefined) {
  if (!channel) return false
  return Boolean(channel.archivedAt) || isChannelArchived(channel.settingsJson)
}

export function getChannelStatusMeta(channel: ChannelConnection, language: string) {
  if (channelIsArchived(channel)) {
    return {
      label: language === 'en' ? 'Archived' : 'Archivado',
      className: 'border-slate-300 bg-slate-100 text-slate-600',
    }
  }

  const meta = CHANNEL_STATUS_META[channel.status]
  return {
    label: language === 'en' ? meta.en : meta.es,
    className: meta.className,
  }
}

export function formatChannelArchiveDate(value: string | null | undefined, language: string) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(language === 'en' ? 'en-US' : 'es-CO', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  })
}

