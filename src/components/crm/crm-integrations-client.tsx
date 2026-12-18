"use client"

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

import {
  ChannelStatus,
  ChannelListTab,
  ChannelRemovalStep,
  WhatsAppConnectionMode,
  ChannelConnection,
  MetaPageAsset,
  MetaWhatsAppAsset,
  JsonResponse,
  TemplatePreset,
  IntegrationGuideKey,
  GuideAccent,
  IntegrationGuideStep,
  IntegrationGuide,
  IntegrationSnippets,
  ImplementationAssetCard,
  WizardStep,
  ChatbotPreviewMode,
  ChatbotPreviewViewport,
  CrmWorkspaceView,
  ChatbotsPanelView,
  CrmOperationsPanelView,
  LauncherPosition,
  LauncherSize,
  LauncherPlacement,
  PanelShadowPreset,
  ChatbotBuilderSection,
  ChatbotWizardSection,
  WebFormConfigSection,
  GoogleSheetsActionState,
  ChannelGoalTargets,
  KpiScopeType,
  KpiGoalSettings,
  KpiCampaignOption,
  KpiSettingsResponse,
  KpiFeedback,
  ReadinessItem,
  MetaConnectionFeedback,
  MetaOnboardingState,
  MetaSelectionTarget,
  WebFormBuilderState,
  ChatbotBuilderState,
  ChatbotFlowStageId,
  WEB_FORM_SECTION_OPTIONS,
  BOOKING_SECTION_OPTIONS,
  WEB_FORM_CUSTOM_FIELD_TYPE_OPTIONS,
  CHATBOT_WIZARD_SECTION_OPTIONS,
  getWebFormFieldTypeLabel,
  getInitialChannelForm,
  getInitialGoogleSheetsActionState,
  ChannelFormState,
  CHANNEL_STATUS_OPTIONS,
  TEMPLATE_PRESETS,
  guideAccentClasses,
  getIntegrationGuideKey,
  renderIntegrationGuideVisual,
  renderBookingPreviewLegend,
  getDetailedIntegrationGuide,
  requestJson,
  EMPTY_CHANNEL_GOAL_TARGETS,
  sanitizeNumericInput,
  buildGoalTargetsDraft,
  buildGoalScopeKey,
  buildGoalTargetsByScope,
  serializeGoalTargets,
  isOutgoingWebhookBridge,
  formatDate,
  formatCompactNumber,
  getProviderChartColor,
  getTemplatePresetLogo,
  getChannelLogo,
  getChannelLogoWrapClass,
  getTemplatePresetSurface,
  getTokenFromSettings,
  getBridgeKind,
  getFormSelector,
  getGoogleSheetsCsvUrl,
  getGoogleSheetsSpreadsheetId,
  getGoogleSheetsSheetName,
  getGoogleSheetsPublishedCsvUrl,
  getGoogleSheetsRowLimit,
  getGoogleSheetsImportMode,
  getGoogleSheetsOpportunityStage,
  getBookingNotifyByEmail,
  getBookingNotifyByWhatsApp,
  getOutgoingWebhookUrl,
  getWhatsAppAccessToken,
  getWhatsAppDisplayPhoneNumber,
  getWhatsAppConnectionMode,
  getWhatsAppConnectionModeLabel,
  getWhatsAppConnectionModeSummary,
  getWhatsAppApproxPricingRows,
  getMetaSocialOperationalSummary,
  getMetaManualFieldCopy,
  getWhatsAppApiVersion,
  getOperationalLimitValue,
  getChatbotTitle,
  getChatbotPrompt,
  getAssistantName,
  getIframeHeight,
  getAccentColor,
  getAllowedDomains,
  getBackgroundColor,
  getPageBackgroundColor,
  getFontFamily,
  getFloatingLauncherEnabled,
  getLauncherLabel,
  getLauncherIcon,
  getLauncherIconImageUrl,
  getLauncherPosition,
  getLauncherPlacement,
  getLauncherSize,
  getLauncherStartsCollapsed,
  getLauncherOffsetX,
  getLauncherOffsetY,
  getLauncherZIndex,
  getPanelZIndex,
  getBackdropZIndex,
  getLauncherPositionLabel,
  getHeaderBadgeLabel,
  getStatusBadgeLabel,
  getChatShellRadius,
  getMessageBubbleRadius,
  getPanelShadowPreset,
  getChatbotCustomCss,
  getShowProductField,
  getBooleanSetting,
  getSettingText,
  getLauncherPreviewIcon,
  getPublicEmbedEnabled,
  normalizePixelValue,
  normalizeZIndexValue,
  getPreviewJustifyContent,
  getPreviewAnchorStyle,
  getInitialChatbotPreviewMode,
  getWebFormCustomFieldPlaceholder,
  renderWebFormCustomFieldPreview,
  renderWebFormPreview,
  renderChatbotPreview,
  getPanelShadowValue,
  buildFriendlyChatbotCustomCss,
  getLauncherPreviewMetrics,
  getEndpoint,
  buildIntegrationSnippets,
  channelTone,
  providerSummary,
  SectionTitleWithTooltip,
  usesMetaProvider,
  isQuickConnectProvider,
  getUsageMeterTone,
  getMetaConnectionState,
  isPublicAppUrl,
  hasManualMetaConfiguration,
  requiresMetaOAuthBeforeActive,
  requiresTikTokOAuthBeforeActive,
  getMetaWizardChecklist,
  getMetaSelectionGuide,
  getMetaOnboardingChecklist,
  getMetaSelectionTarget,
  getMetaConnectBrandIcon,
  getMetaConnectActionCopy,
  getMetaRedirectExpectationCopy,
  getMetaWaitingCopy,
  getMetaPopupBlockedCopy,
  getChannelReadiness,
  getWebFormBuilderState,
  getChatbotBuilderState,
  getFlowStageAccent,
  getFlowStageNextFieldLabel,
  getQuickActionTone,
  PROTECTED_CHATBOT_STAGE_IDS,
  createChatbotStageId,
  getResponseMatchModeLabel,
  buildChatbotCanvasModel,
  CHANNEL_STATUS_META,
  channelIsArchived,
  getChannelStatusMeta,
  formatChannelArchiveDate,
} from './crm-integrations-support'
import { CrmIntegrationsModals } from './crm-integrations-modals'
import { OperationsPanel } from './crm-integrations-operations-panel'
import { ChatbotTabPanel } from './crm-integrations-chatbot-tab'

function removeOAuthParamsFromUrl(keys: string[]) {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  for (const key of keys) params.delete(key)
  const next = params.toString()
  window.history.replaceState({}, '', next ? `${window.location.pathname}?${next}` : window.location.pathname)
}

export function CrmIntegrationsClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { language } = useI18n()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingChannelId, setDeletingChannelId] = useState<string | null>(null)
  const [updatingChannelId, setUpdatingChannelId] = useState<string | null>(null)
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null)
  const [pendingWizardChannelId, setPendingWizardChannelId] = useState<string | null>(null)
  const [deleteCandidate, setDeleteCandidate] = useState<ChannelConnection | null>(null)
  const [removalStep, setRemovalStep] = useState<ChannelRemovalStep>('confirm')
  const [removalError, setRemovalError] = useState<string | null>(null)
  const [removalAcceptDataLoss, setRemovalAcceptDataLoss] = useState(false)
  const [channelsTab, setChannelsTab] = useState<ChannelListTab>('active')
  const [channels, setChannels] = useState<ChannelConnection[]>([])
  const [archivedChannels, setArchivedChannels] = useState<ChannelConnection[]>([])
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [wizardStep, setWizardStep] = useState<WizardStep>('template')
  const [workspaceView, setWorkspaceView] = useState<CrmWorkspaceView>(() => {
    const requestedView = searchParams?.get('view')
    return requestedView === 'marketing' || requestedView === 'google' ? requestedView : 'operations'
  })
  const [chatbotsPanelView, setChatbotsPanelView] = useState<ChatbotsPanelView>('channels')
  const [operationsPanelView, setOperationsPanelView] = useState<CrmOperationsPanelView>('preview')
  const [metricsExpanded, setMetricsExpanded] = useState(false)
  const [baseUrl, setBaseUrl] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [activeAssetTab, setActiveAssetTab] = useState('overview')
  const [kpiScopeType, setKpiScopeType] = useState<KpiScopeType>('SEDE')
  const [goalTargetsByScope, setGoalTargetsByScope] = useState<Record<string, ChannelGoalTargets>>({ COMPANY: { ...EMPTY_CHANNEL_GOAL_TARGETS } })
  const [kpiCompanyName, setKpiCompanyName] = useState('Empresa')
  const [kpiCurrentSede, setKpiCurrentSede] = useState<{ id: string; nombre: string } | null>(null)
  const [campaignOptions, setCampaignOptions] = useState<KpiCampaignOption[]>([])
  const [selectedCampaignScopeId, setSelectedCampaignScopeId] = useState('')
  const [savingKpiGoals, setSavingKpiGoals] = useState(false)
  const [kpiGoalsFeedback, setKpiGoalsFeedback] = useState<KpiFeedback>(null)
  const [createForm, setCreateForm] = useState<ChannelFormState>(getInitialChannelForm())
  const [wizardMetaAdvancedOpen, setWizardMetaAdvancedOpen] = useState(false)
  const [metaConnectionFeedback, setMetaConnectionFeedback] = useState<MetaConnectionFeedback | null>(null)
  const [tiktokConnectionFeedback, setTikTokConnectionFeedback] = useState<MetaConnectionFeedback | null>(null)
  const [tiktokLeadsPanel, setTikTokLeadsPanel] = useState<{
    loading: boolean
    syncing: boolean
    error: string
    message: string
    advertiserId: string
    formId: string
    advertisers: Array<{ id: string; name: string }>
    forms: Array<{ id: string; name: string }>
    leads: Array<Record<string, unknown>>
  }>({ loading: false, syncing: false, error: '', message: '', advertiserId: '', formId: '', advertisers: [], forms: [], leads: [] })
  const [metaOnboardingOpen, setMetaOnboardingOpen] = useState(false)
  const [metaOnboardingState, setMetaOnboardingState] = useState<MetaOnboardingState>('idle')
  const [metaOnboardingMessage, setMetaOnboardingMessage] = useState('')
  const [metaSelectionFocusTarget, setMetaSelectionFocusTarget] = useState<MetaSelectionTarget>(null)
  const [chatbotBuilderDraft, setChatbotBuilderDraft] = useState<ChatbotBuilderState>(getChatbotBuilderState(null))
  const [chatbotBuilderModalOpen, setChatbotBuilderModalOpen] = useState(false)
  const [savingChatbotBuilder, setSavingChatbotBuilder] = useState(false)
  const [chatbotBuilderPreviewMode, setChatbotBuilderPreviewMode] = useState<ChatbotPreviewMode>(getInitialChatbotPreviewMode(getChatbotBuilderState(null)))
  const [chatbotBuilderPreviewViewport, setChatbotBuilderPreviewViewport] = useState<ChatbotPreviewViewport>('desktop')
  const [chatbotBuilderSection, setChatbotBuilderSection] = useState<ChatbotBuilderSection>('flow')
  const [wizardChatbotSection, setWizardChatbotSection] = useState<ChatbotWizardSection>('base')
  const [selectedChatbotStageId, setSelectedChatbotStageId] = useState<ChatbotFlowStageId>('welcome')
  const [selectedChatbotConnectionId, setSelectedChatbotConnectionId] = useState<string | null>(null)
  const [webFormBuilderDraft, setWebFormBuilderDraft] = useState<WebFormBuilderState>(getWebFormBuilderState(null))
  const [webFormBuilderModalOpen, setWebFormBuilderModalOpen] = useState(false)
  const [savingWebFormBuilder, setSavingWebFormBuilder] = useState(false)
  const [webFormBuilderSection, setWebFormBuilderSection] = useState<WebFormConfigSection>('fields')
  const [wizardWebFormSection, setWizardWebFormSection] = useState<WebFormConfigSection>('base')
  const [metaSelectionDraft, setMetaSelectionDraft] = useState({ selectedPageId: '', selectedInstagramAccountId: '', selectedPhoneNumberId: '' })
  const [floatingPreviewOpen, setFloatingPreviewOpen] = useState(false)
  const [wizardChatPreviewMode, setWizardChatPreviewMode] = useState<ChatbotPreviewMode>(getInitialChatbotPreviewMode(getInitialChannelForm()))
  const [wizardChatPreviewViewport, setWizardChatPreviewViewport] = useState<ChatbotPreviewViewport>('desktop')
  const [googleSheetsActions, setGoogleSheetsActions] = useState<GoogleSheetsActionState>(getInitialGoogleSheetsActionState())
  const [selectedChannelUsageStats, setSelectedChannelUsageStats] = useState<ChannelConnection['outboundMessagingStats'] | null>(null)
  const metaPopupRef = useRef<Window | null>(null)
  const metaPopupIntervalRef = useRef<number | null>(null)
  const metaPhoneSelectionRef = useRef<HTMLDivElement | null>(null)
  const metaPageSelectionRef = useRef<HTMLDivElement | null>(null)
  const metaInstagramSelectionRef = useRef<HTMLDivElement | null>(null)

  const loadChannels = useCallback(async () => {
    setLoading(true)
    try {
      const json = await requestJson<ChannelConnection[]>('/api/crm/channels?includeArchived=1')
      const rows = Array.isArray(json.data) ? json.data : []
      const visibleRows = rows.filter((row) => !channelIsArchived(row))
      const archivedRows = rows.filter((row) => channelIsArchived(row))
      setChannels(visibleRows)
      setArchivedChannels(archivedRows)
      setSelectedChannelId((current) => {
        if (current && rows.some((row) => row.id === current)) return current
        return visibleRows[0]?.id ?? archivedRows[0]?.id ?? null
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    if (typeof window !== 'undefined') {
      setBaseUrl(window.location.origin)
    }

    void requestJson<KpiSettingsResponse>('/api/crm/kpis').then((json) => {
      if (!active) return
      if (!json.success || !json.data) {
        setKpiGoalsFeedback({
          tone: 'error',
          message: language === 'en' ? 'The KPI policy could not be loaded. You can still work with the current defaults.' : 'No se pudo cargar la política de KPIs. Puedes seguir trabajando con los sugeridos actuales.',
        })
        return
      }

      setKpiCompanyName(json.data.companyName || 'Empresa')
      setKpiCurrentSede(json.data.currentSede ?? null)
      setGoalTargetsByScope(buildGoalTargetsByScope(json.data.settings))
      setCampaignOptions(Array.isArray(json.data.campaignOptions) ? json.data.campaignOptions : [])
      setKpiScopeType(json.data.currentSede?.id ? 'SEDE' : 'COMPANY')
    })

    void loadChannels()

    return () => {
      active = false
    }
  }, [language, loadChannels])

  useEffect(() => {
    if (!copiedKey) return
    const timeout = window.setTimeout(() => setCopiedKey(''), 1800)
    return () => window.clearTimeout(timeout)
  }, [copiedKey])

  useEffect(() => {
    if (kpiScopeType !== 'CHANNEL' || selectedChannelId) return
    setKpiScopeType(kpiCurrentSede?.id ? 'SEDE' : 'COMPANY')
  }, [kpiCurrentSede?.id, kpiScopeType, selectedChannelId])

  useEffect(() => {
    if (!selectedChannelId) {
      setSelectedCampaignScopeId('')
      if (kpiScopeType === 'CAMPAIGN') {
        setKpiScopeType(kpiCurrentSede?.id ? 'SEDE' : 'COMPANY')
      }
      return
    }

    const availableCampaigns = campaignOptions.filter((item) => item.channelId === selectedChannelId)
    const hasCurrentSelection = availableCampaigns.some((item) => item.id === selectedCampaignScopeId)

    if (!hasCurrentSelection) {
      setSelectedCampaignScopeId(availableCampaigns[0]?.id ?? '')
    }

    if (kpiScopeType === 'CAMPAIGN' && !availableCampaigns.length) {
      setKpiScopeType('CHANNEL')
    }
  }, [campaignOptions, kpiCurrentSede?.id, kpiScopeType, selectedCampaignScopeId, selectedChannelId])

  useEffect(() => {
    return () => {
      if (metaPopupIntervalRef.current) {
        window.clearInterval(metaPopupIntervalRef.current)
      }
      metaPopupIntervalRef.current = null
      metaPopupRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!metaSelectionFocusTarget) return

    const target = metaSelectionFocusTarget === 'phone'
      ? metaPhoneSelectionRef.current
      : metaSelectionFocusTarget === 'page'
        ? metaPageSelectionRef.current
        : metaInstagramSelectionRef.current

    if (!target) return

    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const timeout = window.setTimeout(() => setMetaSelectionFocusTarget(null), 2600)
    return () => window.clearTimeout(timeout)
  }, [metaSelectionFocusTarget, selectedChannelId])

  useEffect(() => {
    if (metaConnectionFeedback?.status !== 'connected' || metaSelectionFocusTarget) return
    const currentChannel = channels.find((item) => item.id === selectedChannelId) ?? null
    if (!currentChannel) return
    const target = getMetaSelectionTarget(currentChannel.provider)
    if (!target) return
    setMetaSelectionFocusTarget(target)
  }, [channels, metaConnectionFeedback?.status, metaSelectionFocusTarget, selectedChannelId])

  const openEditWizard = useCallback((channel: ChannelConnection, options?: { forceWizard?: boolean }) => {
    if (channel.provider === 'WEB_CHATBOT' && !options?.forceWizard) {
      router.push(`/dashboard/crm/chatbot?channelId=${encodeURIComponent(channel.id)}`)
      return
    }

    const settings = (channel.settingsJson as Record<string, unknown> | null | undefined) ?? null
    const bridgeKind = getBridgeKind(settings) as CrmBridgeKind
    const templateMatch = TEMPLATE_PRESETS.find((preset) => preset.provider === channel.provider && (preset.bridgeKind ?? 'GENERIC') === (bridgeKind || 'GENERIC'))

    setEditingChannelId(channel.id)
    setWizardMetaAdvancedOpen(Boolean(channel.externalAccountId || channel.externalPageId || channel.externalPhoneNumberId || getWhatsAppAccessToken(settings) || getWhatsAppApiVersion(settings) !== 'v23.0'))
    const nextForm: ChannelFormState = {
      ...getInitialChannelForm(),
      templateKey: templateMatch?.key ?? 'web-form',
      name: channel.name,
      provider: channel.provider,
      status: channel.status,
      testingToken: getTokenFromSettings(settings) || '',
      bridgeKind: (bridgeKind || 'GENERIC') as CrmBridgeKind,
      googleSheetsSpreadsheetId: getGoogleSheetsSpreadsheetId(settings),
      googleSheetsSheetName: getGoogleSheetsSheetName(settings),
      googleSheetsPublishedCsvUrl: getGoogleSheetsPublishedCsvUrl(settings),
      googleSheetsRowLimit: getGoogleSheetsRowLimit(settings),
      googleSheetsImportMode: getGoogleSheetsImportMode(settings),
      googleSheetsOpportunityStage: getGoogleSheetsOpportunityStage(settings),
      bookingNotifyByEmail: getBookingNotifyByEmail(settings),
      bookingNotifyByWhatsApp: getBookingNotifyByWhatsApp(settings),
      outgoingWebhookUrl: getOutgoingWebhookUrl(settings),
      externalAccountId: channel.externalAccountId || '',
      externalPageId: channel.externalPageId || '',
      externalPhoneNumberId: channel.externalPhoneNumberId || '',
      whatsappConnectionMode: getWhatsAppConnectionMode(settings),
      whatsappDisplayPhoneNumber: getWhatsAppDisplayPhoneNumber(settings),
      whatsappAccessToken: getWhatsAppAccessToken(settings),
      whatsappApiVersion: getWhatsAppApiVersion(settings),
      outboundLimitPerChannelDay: getOperationalLimitValue(settings, 'outboundLimitPerChannelDay'),
      outboundLimitPerChannelMonth: getOperationalLimitValue(settings, 'outboundLimitPerChannelMonth'),
      outboundLimitPerEmpresaDay: getOperationalLimitValue(settings, 'outboundLimitPerEmpresaDay'),
      outboundLimitPerEmpresaMonth: getOperationalLimitValue(settings, 'outboundLimitPerEmpresaMonth'),
      formSelector: getFormSelector(settings),
      chatbotTitle: getChatbotTitle(settings),
      chatbotPrompt: getChatbotPrompt(settings),
      assistantName: getAssistantName(settings),
      publicEmbedEnabled: getPublicEmbedEnabled(settings),
      iframeHeight: getIframeHeight(settings),
      allowedDomains: getAllowedDomains(settings),
      accentColor: getAccentColor(settings),
      pageBackgroundColor: getPageBackgroundColor(settings),
      backgroundColor: getBackgroundColor(settings),
      fontFamily: getFontFamily(settings),
      floatingLauncherEnabled: getFloatingLauncherEnabled(settings),
      launcherLabel: getLauncherLabel(settings),
      launcherIcon: getLauncherIcon(settings),
      launcherIconImageUrl: getLauncherIconImageUrl(settings),
      launcherPosition: getLauncherPosition(settings),
      launcherPlacement: getLauncherPlacement(settings),
      launcherSize: getLauncherSize(settings),
      launcherStartsCollapsed: getLauncherStartsCollapsed(settings),
      launcherOffsetX: getLauncherOffsetX(settings),
      launcherOffsetY: getLauncherOffsetY(settings),
      launcherZIndex: getLauncherZIndex(settings),
      panelZIndex: getPanelZIndex(settings),
      backdropZIndex: getBackdropZIndex(settings),
      headerBadgeLabel: getHeaderBadgeLabel(settings),
      statusBadgeLabel: getStatusBadgeLabel(settings),
      chatShellRadius: getChatShellRadius(settings),
      messageBubbleRadius: getMessageBubbleRadius(settings),
      panelShadowPreset: getPanelShadowPreset(settings),
      formTitle: getSettingText(settings, 'formTitle', 'Solicita tu cotización'),
      formDescription: getSettingText(settings, 'formDescription', 'Completa el formulario y nuestro equipo comercial te contactará.'),
      submitCtaLabel: getSettingText(settings, 'submitCtaLabel', 'Enviar solicitud'),
      formSuccessMessage: getSettingText(settings, 'formSuccessMessage', 'Gracias. Ya recibimos tu solicitud y la estamos enviando al CRM.'),
      formCardRadius: getSettingText(settings, 'formCardRadius', '28'),
      formInputRadius: getSettingText(settings, 'formInputRadius', '16'),
      formFieldSpacing: getSettingText(settings, 'formFieldSpacing', '14'),
      formPadding: getSettingText(settings, 'formPadding', '24'),
      formFontSize: getSettingText(settings, 'formFontSize', '14'),
      formLabelColor: getSettingText(settings, 'formLabelColor', '#0f172a'),
      formInputTextColor: getSettingText(settings, 'formInputTextColor', '#0f172a'),
      formInputBackgroundColor: getSettingText(settings, 'formInputBackgroundColor', '#ffffff'),
      formInputBorderColor: getSettingText(settings, 'formInputBorderColor', '#cbd5e1'),
      formCtaColor: getSettingText(settings, 'formCtaColor', getAccentColor(settings)),
      formCtaTextColor: getSettingText(settings, 'formCtaTextColor', '#ffffff'),
      showNameField: getBooleanSetting(settings, 'showNameField', true),
      showEmailField: getBooleanSetting(settings, 'showEmailField', true),
      showPhoneField: getBooleanSetting(settings, 'showPhoneField', true),
      showCompanyField: getBooleanSetting(settings, 'showCompanyField', false),
      showCityField: getBooleanSetting(settings, 'showCityField', false),
      showProductField: getShowProductField(settings),
      quickActions: normalizeChatbotQuickActions(settings?.quickActions),
      flowStages: normalizeChatbotFlowStages(settings?.flowStages),
      showMessageField: getBooleanSetting(settings, 'showMessageField', true),
      nameLabel: getSettingText(settings, 'nameLabel', 'Nombre'),
      namePlaceholder: getSettingText(settings, 'namePlaceholder', 'Tu nombre'),
      emailLabel: getSettingText(settings, 'emailLabel', 'Correo'),
      emailPlaceholder: getSettingText(settings, 'emailPlaceholder', 'tu@correo.com'),
      phoneLabel: getSettingText(settings, 'phoneLabel', 'Teléfono o WhatsApp'),
      phonePlaceholder: getSettingText(settings, 'phonePlaceholder', '300 000 0000'),
      companyLabel: getSettingText(settings, 'companyLabel', 'Empresa'),
      companyPlaceholder: getSettingText(settings, 'companyPlaceholder', 'Nombre de la empresa'),
      cityLabel: getSettingText(settings, 'cityLabel', 'Ciudad'),
      cityPlaceholder: getSettingText(settings, 'cityPlaceholder', 'Ciudad o sede'),
      productLabel: getSettingText(settings, 'productLabel', 'Producto'),
      productPlaceholder: getSettingText(settings, 'productPlaceholder', '¿Qué producto necesitas?'),
      messageLabel: getSettingText(settings, 'messageLabel', 'Mensaje'),
      messagePlaceholder: getSettingText(settings, 'messagePlaceholder', 'Cuéntanos qué necesitas y para cuándo.'),
      webFormCustomFields: normalizeWebFormCustomFields(settings?.webFormCustomFields),
      webFormVariables: normalizeWebFormVariables(settings?.webFormVariables),
      termsEnabled: getBooleanSetting(settings, 'termsEnabled', false),
      termsRequired: getBooleanSetting(settings, 'termsRequired', true),
      termsLabel: getSettingText(settings, 'termsLabel', 'Acepto el tratamiento de datos personales.'),
      termsLinkText: getSettingText(settings, 'termsLinkText', 'Leer términos'),
      termsLinkUrl: getSettingText(settings, 'termsLinkUrl', ''),
      chatLegalNoticeEnabled: getBooleanSetting(settings, 'chatLegalNoticeEnabled', true),
      chatPrivacyPolicyUrl: getSettingText(settings, 'chatPrivacyPolicyUrl', ''),
      chatTermsOfUseUrl: getSettingText(settings, 'chatTermsOfUseUrl', ''),
      ...getWebFormPurposeFormState(settings),
      ...getBookingSettingsFormState(settings),
      ...getCrmResponseEmailFormState(settings),
    }
    setCreateForm(nextForm)
    setWizardChatPreviewMode(getInitialChatbotPreviewMode(nextForm))
    setWizardChatPreviewViewport('desktop')
    setWizardChatbotSection('base')
    setWizardWebFormSection(nextForm.bridgeKind === 'BOOKING' ? 'booking' : 'base')
    setWizardStep('config')
    setCreateOpen(true)
  }, [router])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const search = new URLSearchParams(window.location.search)
    const channelId = search.get('channelId')
    const open = search.get('open')
    const tab = search.get('tab')
    const metaStatus = search.get('meta')
    const tiktokStatus = search.get('tiktok')
    const message = search.get('message')

    if (tab === 'chatbots') {
      setWorkspaceView('chatbots')
    }

    if (channelId) {
      setSelectedChannelId(channelId)
      if (open === 'wizard') {
        setPendingWizardChannelId(channelId)
      }
    }

    if (metaStatus === 'connected') {
      setMetaConnectionFeedback({
        status: 'connected',
        message: 'Meta quedó conectada. Revisa los activos sincronizados y aplica el número, página o cuenta correcta antes de pasar a producción.',
      })
      window.history.replaceState({}, '', window.location.pathname)
    } else if (metaStatus === 'error') {
      setMetaConnectionFeedback({
        status: 'error',
        message: message || 'No se pudo completar la conexión con Meta.',
      })
      window.history.replaceState({}, '', window.location.pathname)
    } else if (tiktokStatus === 'connected') {
      setTikTokConnectionFeedback({
        status: 'connected',
        message: 'Cuenta de TikTok conectada correctamente.',
      })
      void loadChannels()
      removeOAuthParamsFromUrl(['tiktok', 'channelId', 'message'])
    } else if (tiktokStatus === 'error') {
      setTikTokConnectionFeedback({
        status: 'error',
        message: message || 'No se pudo completar la conexión con TikTok.',
      })
      removeOAuthParamsFromUrl(['tiktok', 'channelId', 'message'])
    }
  }, [loadChannels])

  useEffect(() => {
    if (!pendingWizardChannelId || !channels.length) return
    const channel = channels.find((item) => item.id === pendingWizardChannelId) ?? null
    setPendingWizardChannelId(null)
    if (!channel) return
    openEditWizard(channel, { forceWizard: true })
    window.history.replaceState({}, '', window.location.pathname)
  }, [channels, openEditWizard, pendingWizardChannelId])

  useEffect(() => {
    let cancelled = false

    async function loadSelectedChannelUsage() {
      if (!selectedChannelId) {
        if (!cancelled) setSelectedChannelUsageStats(null)
        return
      }

      const json = await requestJson<ChannelConnection>(`/api/crm/channels/${selectedChannelId}`)
      if (cancelled) return
      setSelectedChannelUsageStats(json.data?.outboundMessagingStats ?? null)
    }

    void loadSelectedChannelUsage()

    return () => {
      cancelled = true
    }
  }, [selectedChannelId, channels])

  const selectedChannel = useMemo(
    () => channels.find((item) => item.id === selectedChannelId)
      ?? archivedChannels.find((item) => item.id === selectedChannelId)
      ?? null,
    [channels, archivedChannels, selectedChannelId],
  )
  const campaignOptionsForSelectedChannel = useMemo(() => {
    if (!selectedChannelId) return []
    return campaignOptions.filter((item) => item.channelId === selectedChannelId)
  }, [campaignOptions, selectedChannelId])
  const selectedCampaignOption = useMemo(() => campaignOptions.find((item) => item.id === selectedCampaignScopeId) ?? null, [campaignOptions, selectedCampaignScopeId])
  const activeGoalScopeId = kpiScopeType === 'SEDE'
    ? kpiCurrentSede?.id ?? null
    : kpiScopeType === 'CHANNEL'
      ? selectedChannelId
      : kpiScopeType === 'CAMPAIGN'
        ? selectedCampaignScopeId || null
      : null
  const activeGoalScopeKey = buildGoalScopeKey(kpiScopeType, activeGoalScopeId)
  const goalTargets = goalTargetsByScope[activeGoalScopeKey] ?? EMPTY_CHANNEL_GOAL_TARGETS
  const setGoalTargets = useCallback((value: ChannelGoalTargets | ((current: ChannelGoalTargets) => ChannelGoalTargets)) => {
    setGoalTargetsByScope((current) => {
      const previous = current[activeGoalScopeKey] ?? EMPTY_CHANNEL_GOAL_TARGETS
      const next = typeof value === 'function' ? value(previous) : value
      return {
        ...current,
        [activeGoalScopeKey]: next,
      }
    })
  }, [activeGoalScopeKey])

  const saveKpiGoals = useCallback(async () => {
    const scopeId = kpiScopeType === 'COMPANY' ? null : activeGoalScopeId
    if (kpiScopeType !== 'COMPANY' && !scopeId) return

    setSavingKpiGoals(true)
    try {
      const json = await requestJson<KpiSettingsResponse>('/api/crm/kpis', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scopeType: kpiScopeType,
          scopeId,
          settings: serializeGoalTargets(goalTargets),
        }),
      })

      if (!json.success || !json.data) {
        setKpiGoalsFeedback({
          tone: 'error',
          message: json.error || (language === 'en' ? 'The KPI policy could not be saved.' : 'No se pudo guardar la política de KPIs.'),
        })
        return
      }

      setGoalTargetsByScope(buildGoalTargetsByScope(json.data.settings))
      setKpiCompanyName(json.data.companyName || kpiCompanyName)
      setCampaignOptions(Array.isArray(json.data.campaignOptions) ? json.data.campaignOptions : [])
      setKpiGoalsFeedback({
        tone: 'success',
        message: language === 'en' ? 'KPI policy saved for this context.' : 'Política de KPIs guardada para este contexto.',
      })
    } finally {
      setSavingKpiGoals(false)
    }
  }, [activeGoalScopeId, goalTargets, kpiCompanyName, kpiScopeType, language])

  const resetKpiGoals = useCallback(() => {
    setGoalTargets({ ...EMPTY_CHANNEL_GOAL_TARGETS })
    setKpiGoalsFeedback(null)
  }, [setGoalTargets])
  const createPreset = useMemo(() => TEMPLATE_PRESETS.find((item) => item.key === createForm.templateKey) ?? TEMPLATE_PRESETS[0], [createForm.templateKey])
  const createIsChatbot = createForm.provider === 'WEB_CHATBOT'
  const createIsPublicWebForm = createForm.provider === 'WEB_FORM' && (createForm.bridgeKind === 'GENERIC' || createForm.bridgeKind === 'BOOKING')
  const wizardSupportsPurpose = createForm.provider === 'WEB_FORM' && createForm.bridgeKind === 'GENERIC'
  const createIsBridge = createForm.provider === 'WEB_FORM' && !createIsPublicWebForm
  const createUsesWebhook = createForm.provider === 'WHATSAPP_CLOUD' || createForm.provider === 'WHATSAPP_SANDBOX' || createForm.provider === 'FACEBOOK_PAGE' || createForm.provider === 'MESSENGER' || createForm.provider === 'INSTAGRAM_DM'
  const derivedChatbotCustomCss = useMemo(() => buildFriendlyChatbotCustomCss({ chatShellRadius: createForm.chatShellRadius, messageBubbleRadius: createForm.messageBubbleRadius, panelShadowPreset: createForm.panelShadowPreset }), [createForm.chatShellRadius, createForm.messageBubbleRadius, createForm.panelShadowPreset])
  const createSettingsJson = useMemo(() => {
    const settingsJsonBase = {
      testingToken: createForm.testingToken,
      bridgeKind: createForm.bridgeKind,
      googleSheetsSpreadsheetId: createForm.googleSheetsSpreadsheetId,
      googleSheetsSheetName: createForm.googleSheetsSheetName,
      googleSheetsPublishedCsvUrl: createForm.googleSheetsPublishedCsvUrl,
      googleSheetsRowLimit: createForm.googleSheetsRowLimit,
      googleSheetsImportMode: createForm.googleSheetsImportMode,
      googleSheetsOpportunityStage: createForm.googleSheetsOpportunityStage,
      bookingNotifyByEmail: createForm.bookingNotifyByEmail,
      bookingNotifyByWhatsApp: createForm.bookingNotifyByWhatsApp,
      outgoingWebhookUrl: createForm.outgoingWebhookUrl,
      externalAccountId: createForm.externalAccountId,
      externalPageId: createForm.externalPageId,
      externalPhoneNumberId: createForm.externalPhoneNumberId,
      whatsappConnectionMode: createForm.whatsappConnectionMode,
      whatsappDisplayPhoneNumber: createForm.whatsappDisplayPhoneNumber,
      whatsappAccessToken: createForm.whatsappAccessToken,
      whatsappApiVersion: createForm.whatsappApiVersion,
      outboundLimitPerChannelDay: createForm.outboundLimitPerChannelDay.replace(/[^0-9]/g, ''),
      outboundLimitPerChannelMonth: createForm.outboundLimitPerChannelMonth.replace(/[^0-9]/g, ''),
      outboundLimitPerEmpresaDay: createForm.outboundLimitPerEmpresaDay.replace(/[^0-9]/g, ''),
      outboundLimitPerEmpresaMonth: createForm.outboundLimitPerEmpresaMonth.replace(/[^0-9]/g, ''),
      formSelector: createForm.formSelector,
      chatbotTitle: createForm.chatbotTitle,
      chatbotPrompt: createForm.chatbotPrompt,
      assistantName: createForm.assistantName,
      chatResetConversationAfterHours: undefined,
      chatResetConversationAfterValue: createForm.chatResetConversationAfterValue,
      chatResetConversationAfterUnit: createForm.chatResetConversationAfterUnit,
      chatResetConversationAfterAction: createForm.chatResetConversationAfterAction,
      preChatFormEnabled: createForm.preChatFormEnabled,
      preChatFormTemplate: createForm.preChatFormTemplate,
      preChatFormTitle: createForm.preChatFormTitle,
      preChatFormDescription: createForm.preChatFormDescription,
      preChatFormSubmitLabel: createForm.preChatFormSubmitLabel,
      preChatFormShowNameField: createForm.preChatFormShowNameField,
      preChatFormShowEmailField: createForm.preChatFormShowEmailField,
      preChatFormShowPhoneField: createForm.preChatFormShowPhoneField,
      preChatFormRequireName: createForm.preChatFormRequireName,
      preChatFormRequireEmail: createForm.preChatFormRequireEmail,
      preChatFormRequirePhone: createForm.preChatFormRequirePhone,
      preChatFormRequireContactMethod: createForm.preChatFormRequireContactMethod,
      preChatFormShowDepartmentField: createForm.preChatFormShowDepartmentField,
      preChatFormDepartmentLabel: createForm.preChatFormDepartmentLabel,
      preChatFormDepartmentPlaceholder: createForm.preChatFormDepartmentPlaceholder,
      preChatFormDepartmentOptions: createForm.preChatFormDepartmentOptions,
      preChatFormInactivityRule: {
        enabled: createForm.preChatFormInactivityEnabled,
        timeoutValue: Math.max(1, Number(createForm.preChatFormInactivityValue) || 1),
        timeoutUnit: createForm.preChatFormInactivityUnit,
        action: createForm.preChatFormInactivityAction,
      },
      publicEmbedEnabled: createForm.publicEmbedEnabled,
      iframeHeight: createForm.iframeHeight,
      allowedDomains: createForm.allowedDomains,
      accentColor: createForm.accentColor,
      pageBackgroundColor: createForm.pageBackgroundColor,
      backgroundColor: createForm.backgroundColor,
      fontFamily: createForm.fontFamily,
      floatingLauncherEnabled: createForm.floatingLauncherEnabled,
      launcherLabel: createForm.launcherLabel,
      launcherIcon: createForm.launcherIcon,
      launcherIconImageUrl: createForm.launcherIconImageUrl,
      launcherPosition: createForm.launcherPosition,
      launcherPlacement: createForm.launcherPlacement,
      launcherSize: createForm.launcherSize,
      launcherStartsCollapsed: createForm.launcherStartsCollapsed,
      launcherOffsetX: normalizePixelValue(createForm.launcherOffsetX, '60'),
      launcherOffsetY: normalizePixelValue(createForm.launcherOffsetY, '60'),
      launcherZIndex: normalizeZIndexValue(createForm.launcherZIndex, '2147483647'),
      panelZIndex: normalizeZIndexValue(createForm.panelZIndex, '2147483646'),
      backdropZIndex: normalizeZIndexValue(createForm.backdropZIndex, '2147483645'),
      headerBadgeLabel: createForm.headerBadgeLabel,
      statusBadgeLabel: createForm.statusBadgeLabel,
      chatShellRadius: normalizePixelValue(createForm.chatShellRadius, '30'),
      messageBubbleRadius: normalizePixelValue(createForm.messageBubbleRadius, '22'),
      panelShadowPreset: createForm.panelShadowPreset,
      chatbotCustomCss: derivedChatbotCustomCss,
      formTitle: createForm.formTitle,
      formDescription: createForm.formDescription,
      submitCtaLabel: createForm.submitCtaLabel,
      formSuccessMessage: createForm.formSuccessMessage,
      formCardRadius: normalizePixelValue(createForm.formCardRadius, '28'),
      formInputRadius: normalizePixelValue(createForm.formInputRadius, '16'),
      formFieldSpacing: normalizePixelValue(createForm.formFieldSpacing, '14'),
      formPadding: normalizePixelValue(createForm.formPadding, '24'),
      formFontSize: normalizePixelValue(createForm.formFontSize, '14'),
      formLabelColor: createForm.formLabelColor,
      formInputTextColor: createForm.formInputTextColor,
      formInputBackgroundColor: createForm.formInputBackgroundColor,
      formInputBorderColor: createForm.formInputBorderColor,
      formCtaColor: createForm.formCtaColor,
      formCtaTextColor: createForm.formCtaTextColor,
      showNameField: createForm.showNameField,
      showEmailField: createForm.showEmailField,
      showPhoneField: createForm.showPhoneField,
      showCompanyField: createForm.showCompanyField,
      showCityField: createForm.showCityField,
      showProductField: createForm.showProductField,
      showMessageField: createForm.showMessageField,
      nameLabel: createForm.nameLabel,
      namePlaceholder: createForm.namePlaceholder,
      emailLabel: createForm.emailLabel,
      emailPlaceholder: createForm.emailPlaceholder,
      phoneLabel: createForm.phoneLabel,
      phonePlaceholder: createForm.phonePlaceholder,
      companyLabel: createForm.companyLabel,
      companyPlaceholder: createForm.companyPlaceholder,
      cityLabel: createForm.cityLabel,
      cityPlaceholder: createForm.cityPlaceholder,
      productLabel: createForm.productLabel,
      productPlaceholder: createForm.productPlaceholder,
      messageLabel: createForm.messageLabel,
      messagePlaceholder: createForm.messagePlaceholder,
      webFormCustomFields: createForm.webFormCustomFields,
      webFormVariables: createForm.webFormVariables,
      termsEnabled: createForm.termsEnabled,
      termsRequired: createForm.termsRequired,
      termsLabel: createForm.termsLabel,
      termsLinkText: createForm.termsLinkText,
      termsLinkUrl: createForm.termsLinkUrl,
      chatLegalNoticeEnabled: createForm.chatLegalNoticeEnabled,
      chatPrivacyPolicyUrl: createForm.chatPrivacyPolicyUrl,
      chatTermsOfUseUrl: createForm.chatTermsOfUseUrl,
      ...pickWebFormPurposeFormState(createForm),
      ...serializeBookingSettingsFormState(createForm),
      ...serializeCrmResponseEmailFormState(createForm),
      allowHumanHandoff: true,
    }

    return createForm.provider === 'WEB_CHATBOT'
      ? mergeChatbotDefaultFlowSettings({
          settingsJson: settingsJsonBase,
          quickActions: createForm.quickActions,
          flowStages: createForm.flowStages,
        })
      : settingsJsonBase
  }, [createForm, derivedChatbotCustomCss])
  const wizardImplementationBaseUrl = baseUrl || 'https://tu-dominio.com'
  const wizardImplementationChannelId = editingChannelId || selectedChannel?.id || '<canal-generado>'
  const wizardImplementationChannel = useMemo<ChannelConnection>(() => ({
    id: wizardImplementationChannelId,
    name: createForm.name || createPreset.name,
    provider: createForm.provider,
    status: createForm.status,
    verifyTokenPreview: createForm.testingToken || null,
    settingsJson: createSettingsJson,
    updatedAt: '',
    createdAt: '',
  }), [createForm.name, createForm.provider, createForm.status, createForm.testingToken, createPreset.name, createSettingsJson, wizardImplementationChannelId])
  const wizardImplementationSnippets = useMemo(() => buildIntegrationSnippets({
    baseUrl: wizardImplementationBaseUrl,
    channelId: wizardImplementationChannelId,
    provider: createForm.provider,
    bridgeKind: createForm.bridgeKind,
    settingsJson: createSettingsJson,
    token: createForm.testingToken || '<TOKEN>',
  }), [createForm.bridgeKind, createForm.provider, createForm.testingToken, createSettingsJson, wizardImplementationBaseUrl, wizardImplementationChannelId])
  const wizardImplementationGuide = useMemo(() => getDetailedIntegrationGuide({
    channel: wizardImplementationChannel,
    bridgeKind: createForm.bridgeKind,
    endpoint: getEndpoint(wizardImplementationBaseUrl, wizardImplementationChannel),
    token: createForm.testingToken,
    language,
    snippets: wizardImplementationSnippets,
  }), [createForm.bridgeKind, createForm.testingToken, language, wizardImplementationChannel, wizardImplementationBaseUrl, wizardImplementationSnippets])
  const wizardImplementationCards = useMemo<ImplementationAssetCard[]>(() => {
    const cards: ImplementationAssetCard[] = []

    if (createForm.provider === 'WEB_CHATBOT') {
      cards.push(
        {
          id: 'wizard-chatbot-widget',
          title: 'Código del Widget',
          description: 'Copia y pega este código en tu sitio web para mostrar el widget de chat.',
          value: wizardImplementationSnippets.chatbot,
          copyLabel: 'Copiar Código',
        },
      )
      return cards
    }

    if (createIsPublicWebForm) {
      cards.push(
        {
          id: 'wizard-webform-url',
          title: createForm.bridgeKind === 'BOOKING' ? 'URL pública de agenda' : 'URL pública del formulario',
          description: 'Enlace directo para demo o integración rápida.',
          value: wizardImplementationSnippets.webFormEmbedUrl,
          copyLabel: 'Copiar URL',
        },
        {
          id: 'wizard-webform-iframe',
          title: createForm.bridgeKind === 'BOOKING' ? 'Iframe de agenda' : 'Iframe del formulario',
          description: 'Snippet listo para pegar en el sitio del cliente.',
          value: wizardImplementationSnippets.webFormIframe,
          copyLabel: 'Copiar iframe',
        },
        {
          id: 'wizard-webform-script',
          title: createForm.bridgeKind === 'BOOKING' ? 'Script sobre formulario existente' : 'Script bridge sobre formulario existente',
          description: 'Úsalo si el cliente ya tiene un formulario propio y no usará el iframe completo.',
          value: wizardImplementationSnippets.webForm,
          copyLabel: 'Copiar script',
        },
      )
      return cards
    }

    if (createForm.provider === 'WEB_FORM' && createForm.bridgeKind === 'GMAIL') {
      cards.push({ id: 'wizard-gmail-script', title: 'Apps Script', description: 'Base para enrutar correos comerciales hacia el CRM.', value: wizardImplementationSnippets.gmail, copyLabel: 'Copiar script' })
      return cards
    }

    if (createForm.provider === 'WEB_FORM' && createForm.bridgeKind === 'OUTLOOK') {
      cards.push({ id: 'wizard-outlook-payload', title: 'Payload de Power Automate', description: 'Referencia para la acción HTTP o flujo equivalente.', value: wizardImplementationSnippets.outlook, copyLabel: 'Copiar payload' })
      return cards
    }

    if (createForm.provider === 'WEB_FORM' && createForm.bridgeKind === 'GOOGLE_SHEETS') {
      cards.push(
        { id: 'wizard-sheets-preview', title: 'Endpoint preview', description: 'Valida headers y primeras filas antes de importar.', value: wizardImplementationSnippets.googleSheetsPreview, copyLabel: 'Copiar endpoint' },
        { id: 'wizard-sheets-import', title: 'Endpoint import', description: 'Dispara la importación cuando el preview ya esté aprobado.', value: wizardImplementationSnippets.googleSheetsImport, copyLabel: 'Copiar endpoint' },
        { id: 'wizard-sheets-export', title: 'Endpoint export', description: 'Entrega la salida CSV operativa del canal.', value: wizardImplementationSnippets.googleSheetsExport, copyLabel: 'Copiar endpoint' },
      )
      return cards
    }

    cards.push(
      {
        id: 'wizard-endpoint',
        title: 'Endpoint del canal',
        description: 'Destino principal para la aplicación o middleware elegido.',
        value: getEndpoint(wizardImplementationBaseUrl, wizardImplementationChannel),
        copyLabel: 'Copiar endpoint',
      },
      {
        id: 'wizard-token',
        title: 'Token de referencia',
        description: 'Útil para pruebas, payloads de demo y verificación.',
        value: createForm.testingToken || '<TOKEN>',
        copyLabel: 'Copiar token',
        disabled: !Boolean(createForm.testingToken.trim()),
      },
    )

    if (createForm.provider === 'WEB_FORM') {
      cards.push({ id: 'wizard-webhook-payload', title: 'Payload de referencia', description: 'Contrato base para puentes HTTP y automatizaciones.', value: wizardImplementationSnippets.webhook, copyLabel: 'Copiar payload' })
    }

    return cards
  }, [createForm, createIsPublicWebForm, wizardImplementationBaseUrl, wizardImplementationChannel, wizardImplementationSnippets])

  const stats = useMemo(() => {
    return {
      active: channels.filter((item) => item.status === 'ACTIVE').length,
      testing: channels.filter((item) => item.status === 'TESTING').length,
      captures: channels.reduce((sum, item) => sum + (item._count?.captures ?? 0), 0),
      conversations: channels.reduce((sum, item) => sum + (item._count?.conversations ?? 0), 0),
    }
  }, [channels])

  const kpiScopedChannels = useMemo(() => {
    if (kpiScopeType === 'SEDE' && kpiCurrentSede?.id) {
      return channels.filter((item) => item.sede?.id === kpiCurrentSede.id)
    }

    if ((kpiScopeType === 'CHANNEL' || kpiScopeType === 'CAMPAIGN') && selectedChannelId) {
      return channels.filter((item) => item.id === selectedChannelId)
    }

    return channels
  }, [channels, kpiCurrentSede?.id, kpiScopeType, selectedChannelId])

  const kpiStats = useMemo(() => {
    if (kpiScopeType === 'CAMPAIGN' && selectedCampaignOption) {
      return {
        captures: selectedCampaignOption.captures,
        conversations: selectedCampaignOption.conversations,
        active: selectedChannel?.status === 'ACTIVE' ? 1 : 0,
        testing: selectedChannel?.status === 'TESTING' ? 1 : 0,
      }
    }

    return {
      captures: kpiScopedChannels.reduce((sum, item) => sum + (item._count?.captures ?? 0), 0),
      conversations: kpiScopedChannels.reduce((sum, item) => sum + (item._count?.conversations ?? 0), 0),
      active: kpiScopedChannels.filter((item) => item.status === 'ACTIVE').length,
      testing: kpiScopedChannels.filter((item) => item.status === 'TESTING').length,
    }
  }, [kpiScopeType, kpiScopedChannels, selectedCampaignOption, selectedChannel?.status])

  const channelAnalytics = useMemo(() => {
    if (kpiScopeType === 'CAMPAIGN' && selectedCampaignOption) {
      const selectedProvider = selectedChannel ? getProviderChartColor(selectedChannel.provider) : '#0ea5e9'
      const selectedBridgeKind = getBridgeKind((selectedChannel?.settingsJson as Record<string, unknown> | null | undefined) ?? null)
      const readiness = selectedChannel ? getChannelReadiness(selectedChannel, baseUrl) : { configured: [], demo: [], production: [] }
      const readinessSummary = {
        configured: readiness.configured.length > 0 && readiness.configured.every((item) => item.done) ? 1 : 0,
        demo: readiness.demo.length > 0 && readiness.demo.every((item) => item.done) ? 1 : 0,
        production: readiness.production.length > 0 && readiness.production.every((item) => item.done) ? 1 : 0,
      }
      const totalCaptures = selectedCampaignOption.captures
      const totalConversations = selectedCampaignOption.conversations
      const conversionRate = totalCaptures > 0 ? Math.round((totalConversations / totalCaptures) * 100) : 0
      const campaignGoalDefault = 1
      const captureGoalDefault = Math.max(20, Math.ceil(totalCaptures / 25) * 25)
      const conversationGoalDefault = Math.max(20, Math.ceil(totalConversations / 25) * 25)
      const conversionGoalDefault = Math.max(5, Math.ceil(conversionRate / 5) * 5 || 20)
      const acceptanceGoalDefault = 75
      const campaignGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.operational)) || campaignGoalDefault)
      const captureGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.captures)) || captureGoalDefault)
      const conversationGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.conversations)) || conversationGoalDefault)
      const conversionGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.conversion)) || conversionGoalDefault)
      const acceptanceGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.acceptance)) || acceptanceGoalDefault)

      return {
        performance: [
          {
            id: selectedCampaignOption.id,
            name: selectedCampaignOption.label.length > 18 ? `${selectedCampaignOption.label.slice(0, 18)}…` : selectedCampaignOption.label,
            fullName: selectedCampaignOption.label,
            provider: selectedChannel ? `${selectedChannel.name} · ${getChannelProviderLabel(selectedChannel.provider, selectedBridgeKind)}` : selectedCampaignOption.channelName,
            captures: totalCaptures,
            conversations: totalConversations,
            color: selectedProvider,
          },
        ],
        distribution: [
          {
            label: selectedCampaignOption.label,
            value: Math.max(1, totalCaptures + totalConversations),
            color: selectedProvider,
          },
        ],
        timeline: selectedCampaignOption.timeline,
        defaultTargets: {
          operational: campaignGoalDefault,
          captures: captureGoalDefault,
          conversations: conversationGoalDefault,
          conversion: conversionGoalDefault,
          acceptance: acceptanceGoal,
        },
        goals: [
          {
            label: 'Campaña activa',
            value: totalCaptures + totalConversations > 0 ? 1 : 0,
            target: campaignGoal,
            progress: Math.min(100, Math.round(((totalCaptures + totalConversations > 0 ? 1 : 0) / campaignGoal) * 100)),
            caption: language === 'en' ? `Inside ${selectedChannel?.name || selectedCampaignOption.channelName}` : `Dentro de ${selectedChannel?.name || selectedCampaignOption.channelName}`,
            icon: Goal,
            accent: 'from-sky-500 to-cyan-400',
          },
          {
            label: 'Capturas de campaña',
            value: totalCaptures,
            target: captureGoal,
            progress: Math.min(100, Math.round((totalCaptures / captureGoal) * 100)),
            caption: language === 'en' ? `${formatCompactNumber(totalCaptures, language)} captures attributed to this campaign` : `${formatCompactNumber(totalCaptures, language)} capturas atribuidas a esta campaña`,
            icon: TrendingUp,
            accent: 'from-emerald-500 to-lime-400',
          },
          {
            label: 'Conversaciones de campaña',
            value: totalConversations,
            target: conversationGoal,
            progress: Math.min(100, Math.round((totalConversations / conversationGoal) * 100)),
            caption: language === 'en' ? `${formatCompactNumber(totalConversations, language)} linked threads from the campaign` : `${formatCompactNumber(totalConversations, language)} hilos vinculados desde la campaña`,
            icon: Activity,
            accent: 'from-amber-500 to-orange-400',
          },
        ],
        scorecards: {
          activationRate: selectedChannel?.status === 'ACTIVE' || selectedChannel?.status === 'TESTING' ? 100 : 0,
          conversionRate,
          productionRate: readinessSummary.production ? 100 : 0,
          configured: readinessSummary.configured,
          demo: readinessSummary.demo,
          production: readinessSummary.production,
        },
      }
    }

    const totalChannels = kpiScopedChannels.length || 1
    const sortedByVolume = [...kpiScopedChannels]
      .sort((left, right) => ((right._count?.captures ?? 0) + (right._count?.conversations ?? 0)) - ((left._count?.captures ?? 0) + (left._count?.conversations ?? 0)))

    const performance = sortedByVolume.slice(0, 6).map((channel) => {
      const bridgeKind = getBridgeKind((channel.settingsJson as Record<string, unknown> | null | undefined) ?? null)
      return {
        id: channel.id,
        name: channel.name.length > 18 ? `${channel.name.slice(0, 18)}…` : channel.name,
        fullName: channel.name,
        provider: getChannelProviderLabel(channel.provider, bridgeKind),
        captures: channel._count?.captures ?? 0,
        conversations: channel._count?.conversations ?? 0,
        color: getProviderChartColor(channel.provider),
      }
    })

    const distribution = Object.values(kpiScopedChannels.reduce<Record<string, { label: string; value: number; color: string }>>((accumulator, channel) => {
      const bridgeKind = getBridgeKind((channel.settingsJson as Record<string, unknown> | null | undefined) ?? null)
      const key = `${channel.provider}:${bridgeKind || 'GENERIC'}`
      if (!accumulator[key]) {
        accumulator[key] = {
          label: getChannelProviderLabel(channel.provider, bridgeKind),
          value: 0,
          color: getProviderChartColor(channel.provider),
        }
      }
      accumulator[key].value += 1
      return accumulator
    }, {})).sort((left, right) => right.value - left.value)

    const lastSixMonths = Array.from({ length: 6 }, (_, index) => {
      const base = new Date()
      const month = new Date(base.getFullYear(), base.getMonth() - (5 - index), 1)
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
      return {
        key,
        label: month.toLocaleDateString('es-CO', { month: 'short' }),
        captures: 0,
        conversations: 0,
        channels: 0,
      }
    })

    const monthMap = new Map(lastSixMonths.map((item) => [item.key, item]))
    kpiScopedChannels.forEach((channel) => {
      const referenceDate = channel.lastWebhookAt || channel.updatedAt || channel.createdAt
      const date = new Date(referenceDate)
      if (Number.isNaN(date.getTime())) return
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      const bucket = monthMap.get(key)
      if (!bucket) return
      bucket.captures += channel._count?.captures ?? 0
      bucket.conversations += channel._count?.conversations ?? 0
      bucket.channels += 1
    })

    const readiness = kpiScopedChannels.reduce((accumulator, channel) => {
      const summary = getChannelReadiness(channel, baseUrl)
      const configuredDone = summary.configured.filter((item) => item.done).length === summary.configured.length
      const demoDone = summary.demo.filter((item) => item.done).length === summary.demo.length
      const productionDone = summary.production.filter((item) => item.done).length === summary.production.length

      if (configuredDone) accumulator.configured += 1
      if (demoDone) accumulator.demo += 1
      if (productionDone) accumulator.production += 1
      return accumulator
    }, { configured: 0, demo: 0, production: 0 })

    const totalCaptures = kpiScopedChannels.reduce((sum, item) => sum + (item._count?.captures ?? 0), 0)
    const totalConversations = kpiScopedChannels.reduce((sum, item) => sum + (item._count?.conversations ?? 0), 0)
    const activationRate = Math.round(((kpiStats.active + kpiStats.testing) / totalChannels) * 100)
    const productionRate = Math.round((readiness.production / totalChannels) * 100)
    const conversionRate = totalCaptures > 0 ? Math.round((totalConversations / totalCaptures) * 100) : 0
    const channelGoalDefault = Math.max(4, Math.ceil(totalChannels / 4) * 4)
    const captureGoalDefault = Math.max(20, Math.ceil(totalCaptures / 25) * 25)
    const conversationGoalDefault = Math.max(20, Math.ceil(totalConversations / 25) * 25)
    const conversionGoalDefault = Math.max(5, Math.ceil(conversionRate / 5) * 5 || 20)
    const acceptanceGoalDefault = 75
    const channelGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.operational)) || channelGoalDefault)
    const captureGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.captures)) || captureGoalDefault)
    const conversationGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.conversations)) || conversationGoalDefault)
    const conversionGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.conversion)) || conversionGoalDefault)
    const acceptanceGoal = Math.max(1, Number(sanitizeNumericInput(goalTargets.acceptance)) || acceptanceGoalDefault)

    return {
      performance,
      distribution,
      timeline: lastSixMonths,
      defaultTargets: {
        operational: channelGoalDefault,
        captures: captureGoalDefault,
        conversations: conversationGoalDefault,
        conversion: conversionGoalDefault,
        acceptance: acceptanceGoal,
      },
      goals: [
        {
          label: 'Canales operativos',
          value: kpiStats.active + kpiStats.testing,
          target: channelGoal,
          progress: Math.min(100, Math.round(((kpiStats.active + kpiStats.testing) / channelGoal) * 100)),
          caption: `${kpiStats.active} activos y ${kpiStats.testing} en testing`,
          icon: Goal,
          accent: 'from-sky-500 to-cyan-400',
        },
        {
          label: 'Capturas del ecosistema',
          value: totalCaptures,
          target: captureGoal,
          progress: Math.min(100, Math.round((totalCaptures / captureGoal) * 100)),
          caption: language === 'en' ? `${formatCompactNumber(totalCaptures, language)} leads already entered the CRM` : `${formatCompactNumber(totalCaptures, language)} leads ya entraron al CRM`,
          icon: TrendingUp,
          accent: 'from-emerald-500 to-lime-400',
        },
        {
          label: 'Conversaciones trazadas',
          value: totalConversations,
          target: conversationGoal,
          progress: Math.min(100, Math.round((totalConversations / conversationGoal) * 100)),
          caption: language === 'en' ? `${formatCompactNumber(totalConversations, language)} linked sales threads` : `${formatCompactNumber(totalConversations, language)} hilos comerciales vinculados`,
          icon: Activity,
          accent: 'from-amber-500 to-orange-400',
        },
      ],
      scorecards: {
        activationRate,
        conversionRate,
        productionRate,
        configured: readiness.configured,
        demo: readiness.demo,
        production: readiness.production,
      },
    }
  }, [baseUrl, formatCompactNumber, goalTargets.acceptance, goalTargets.captures, goalTargets.conversations, goalTargets.conversion, goalTargets.operational, kpiScopedChannels, kpiScopeType, kpiStats.active, kpiStats.testing, language, selectedCampaignOption, selectedChannel])

  const endpoint = getEndpoint(baseUrl, selectedChannel)
  const selectedSettings = (selectedChannel?.settingsJson as Record<string, unknown> | null | undefined) ?? null
  const selectedToken = getTokenFromSettings(selectedSettings)
  const selectedBridgeKind = getBridgeKind(selectedSettings)
  const selectedIsBookingBridge = selectedBridgeKind === 'BOOKING'
  const selectedGoogleSheetsCsvUrl = getGoogleSheetsCsvUrl(selectedSettings)
  const selectedChatbotEmbedUrl = selectedChannel?.provider === 'WEB_CHATBOT' ? buildChatbotEmbedUrl(baseUrl, selectedChannel.id) : ''
  const selectedWebFormEmbedUrl = selectedChannel?.provider === 'WEB_FORM' && (selectedBridgeKind === 'GENERIC' || selectedBridgeKind === 'BOOKING')
    ? (selectedBridgeKind === 'BOOKING' ? buildBookingEmbedUrl(baseUrl, selectedChannel.id) : buildWebFormEmbedUrl(baseUrl, selectedChannel.id))
    : ''
  const selectedChatbotTitle = getChatbotTitle(selectedSettings)
  const selectedChatbotAssistant = getAssistantName(selectedSettings)
  const selectedReadiness = useMemo(() => selectedChannel ? getChannelReadiness(selectedChannel, baseUrl) : null, [baseUrl, selectedChannel])
  const selectedMeta = useMemo(() => getMetaConnectionState(selectedSettings), [selectedSettings])
  const wizardMetaChecklist = useMemo(() => createUsesWebhook && usesMetaProvider(createForm.provider) ? getMetaWizardChecklist(createForm, baseUrl) : [], [baseUrl, createForm, createUsesWebhook])
  const selectedMetaGuide = useMemo(() => selectedChannel && usesMetaProvider(selectedChannel.provider) ? getMetaSelectionGuide(selectedChannel, selectedMeta) : null, [selectedChannel, selectedMeta])
  const selectedMetaOnboardingChecklist = useMemo(() => selectedChannel && usesMetaProvider(selectedChannel.provider) ? getMetaOnboardingChecklist(selectedChannel, baseUrl) : [], [baseUrl, selectedChannel])
  const operationsPanelSwitcher = selectedChannel ? (
    <div className="flex flex-col items-stretch gap-2 md:items-end">
      <div className="inline-flex h-auto items-center self-start rounded-[18px] border border-slate-200 bg-slate-50 p-1 md:self-auto">
        <button
          type="button"
          onClick={() => setOperationsPanelView('preview')}
          className={operationsPanelView === 'preview' ? 'rounded-[14px] bg-white px-4 py-2 text-sm font-medium text-slate-900 shadow-sm' : 'rounded-[14px] px-4 py-2 text-sm font-medium text-slate-500 transition hover:text-slate-800'}
        >
          Vista previa
        </button>
        <button
          type="button"
          onClick={() => setOperationsPanelView('readiness')}
          className={operationsPanelView === 'readiness' ? 'rounded-[14px] bg-white px-4 py-2 text-sm font-medium text-slate-900 shadow-sm' : 'rounded-[14px] px-4 py-2 text-sm font-medium text-slate-500 transition hover:text-slate-800'}
        >
          Readiness
        </button>
        <button
          type="button"
          onClick={() => setOperationsPanelView('assets')}
          className={operationsPanelView === 'assets' ? 'rounded-[14px] bg-white px-4 py-2 text-sm font-medium text-slate-900 shadow-sm' : 'rounded-[14px] px-4 py-2 text-sm font-medium text-slate-500 transition hover:text-slate-800'}
        >
          Studio de assets
        </button>
      </div>
    </div>
  ) : null
  const selectedIsChatbot = selectedChannel?.provider === 'WEB_CHATBOT'
  const selectedIsPublicWebForm = selectedChannel?.provider === 'WEB_FORM' && (selectedBridgeKind === 'GENERIC' || selectedBridgeKind === 'BOOKING')
  const selectedIsGoogleSheetsBridge = selectedChannel?.provider === 'WEB_FORM' && selectedBridgeKind === 'GOOGLE_SHEETS'
  const operationsPanelTitle = operationsPanelView === 'preview'
    ? (language === 'en' ? 'Channel preview' : 'Vista previa del canal')
    : (language === 'en' ? 'Readiness checklist' : 'Checklist de readiness')
  const operationsPanelTooltip = operationsPanelView === 'preview'
    ? (language === 'en' ? 'Visual summary and quick actions for the active channel.' : 'Resumen visual y accesos rápidos del canal activo.')
    : (language === 'en' ? 'Focus the review on preparation and pending items before moving to demo or production.' : 'Enfoca la revisión de preparación y pendientes antes de pasar a demo o producción.')
  const assetsPanelTooltip = selectedChannel
    ? (language === 'en' ? `Active channel: ${selectedChannel.name}. Copy scripts, payloads, tokens, and URLs for forms, chatbot, email, and social from here.` : `Canal activo: ${selectedChannel.name}. Desde aquí copias scripts, payloads, tokens y URLs para formularios, chatbot, correo y social.`)
    : (language === 'en' ? 'Select a channel to view the operational setup.' : 'Selecciona un canal para ver el setup operativo.')
  const selectedChatbotFlowStage = useMemo(() => chatbotBuilderDraft.flowStages.find((item) => item.id === selectedChatbotStageId) ?? chatbotBuilderDraft.flowStages[0] ?? null, [chatbotBuilderDraft.flowStages, selectedChatbotStageId])
  const chatbotCanvasModel = useMemo(() => buildChatbotCanvasModel(chatbotBuilderDraft.flowStages), [chatbotBuilderDraft.flowStages])
  const selectedChatbotConnection = useMemo(
    () => chatbotCanvasModel.connections.find((item) => item.id === selectedChatbotConnectionId) ?? null,
    [chatbotCanvasModel.connections, selectedChatbotConnectionId],
  )
  const selectedChatbotConnectionSourceStage = useMemo(
    () => selectedChatbotConnection ? chatbotBuilderDraft.flowStages.find((item) => item.id === selectedChatbotConnection.fromStageId) ?? null : null,
    [chatbotBuilderDraft.flowStages, selectedChatbotConnection],
  )
  const selectedChatbotConnectionOption = useMemo(
    () => selectedChatbotConnectionSourceStage?.responseOptions.find((item) => item.id === selectedChatbotConnection?.optionId) ?? null,
    [selectedChatbotConnection?.optionId, selectedChatbotConnectionSourceStage],
  )

  useEffect(() => {
    setMetaSelectionDraft({
      selectedPageId: selectedMeta.selectedPageId || selectedChannel?.externalPageId || '',
      selectedInstagramAccountId: selectedMeta.selectedInstagramAccountId || selectedChannel?.externalAccountId || '',
      selectedPhoneNumberId: selectedMeta.selectedPhoneNumberId || selectedChannel?.externalPhoneNumberId || '',
    })
  }, [selectedChannel?.externalAccountId, selectedChannel?.externalPageId, selectedChannel?.externalPhoneNumberId, selectedMeta.selectedInstagramAccountId, selectedMeta.selectedPageId, selectedMeta.selectedPhoneNumberId])

  useEffect(() => {
    const nextBuilderState = getChatbotBuilderState(selectedSettings)
    setChatbotBuilderDraft(nextBuilderState)
    setChatbotBuilderPreviewMode(getInitialChatbotPreviewMode(nextBuilderState))
  }, [selectedChannelId, selectedSettings])

  useEffect(() => {
    setSelectedChatbotStageId((current) => chatbotBuilderDraft.flowStages.some((item) => item.id === current) ? current : chatbotBuilderDraft.flowStages[0]?.id ?? 'welcome')
  }, [chatbotBuilderDraft.flowStages])

  useEffect(() => {
    if (!selectedChatbotConnectionId) return
    if (!chatbotCanvasModel.connections.some((item) => item.id === selectedChatbotConnectionId)) {
      setSelectedChatbotConnectionId(null)
    }
  }, [chatbotCanvasModel.connections, selectedChatbotConnectionId])

  useEffect(() => {
    if (!selectedIsChatbot) {
      setChatbotBuilderModalOpen(false)
    }
  }, [selectedIsChatbot])

  useEffect(() => {
    setWebFormBuilderDraft(getWebFormBuilderState(selectedSettings))
    setWebFormBuilderSection(selectedIsBookingBridge ? 'booking' : 'fields')
  }, [selectedChannelId, selectedSettings, selectedIsBookingBridge])

  useEffect(() => {
    if (wizardStep === 'purpose' && !wizardSupportsPurpose) {
      setWizardStep('config')
    }
  }, [wizardSupportsPurpose, wizardStep])

  useEffect(() => {
    setGoogleSheetsActions(getInitialGoogleSheetsActionState())
  }, [selectedChannelId])

  useEffect(() => {
    if (!selectedIsPublicWebForm) {
      setWebFormBuilderModalOpen(false)
    }
  }, [selectedIsPublicWebForm])

  const snippets = useMemo<IntegrationSnippets | null>(() => {
    if (!selectedChannel || !baseUrl) return null

    return buildIntegrationSnippets({
      baseUrl,
      channelId: selectedChannel.id,
      provider: selectedChannel.provider,
      bridgeKind: selectedBridgeKind,
      settingsJson: selectedSettings,
      token: selectedToken || '<TOKEN>',
    })
  }, [baseUrl, selectedBridgeKind, selectedChannel, selectedSettings, selectedToken])

  const selectedIntegrationGuide = useMemo(() => {
    if (!selectedChannel) return null
    return getDetailedIntegrationGuide({
      channel: selectedChannel,
      bridgeKind: selectedBridgeKind,
      endpoint,
      token: selectedToken,
      language,
      snippets,
    })
  }, [endpoint, language, selectedBridgeKind, selectedChannel, selectedToken, snippets])

  function applyTemplate(templateKey: string) {
    const preset = TEMPLATE_PRESETS.find((item) => item.key === templateKey)
    if (!preset) return
    setWizardMetaAdvancedOpen(false)
    setCreateForm((prev) => ({
      ...prev,
      templateKey,
      name: preset.name,
      provider: preset.provider,
      status: preset.provider === 'WEB_CHATBOT' ? 'ACTIVE' : prev.status,
      bridgeKind: preset.bridgeKind ?? 'GENERIC',
      testingToken: prev.testingToken || makeDemoToken(),
      publicEmbedEnabled: preset.provider === 'WEB_CHATBOT' || (preset.provider === 'WEB_FORM' && (!preset.bridgeKind || preset.bridgeKind === 'BOOKING')),
      ...(preset.bridgeKind === 'BOOKING'
        ? {
            formTitle: 'Agenda tu cita',
            formDescription: 'Elige el día y la hora que mejor te funcionen. La agenda se sincroniza en tiempo real y confirmamos por correo o WhatsApp.',
            submitCtaLabel: 'Confirmar cita',
            formSuccessMessage: 'Tu cita quedó registrada correctamente.',
          }
        : {}),
    }))
    setWizardWebFormSection(preset.bridgeKind === 'BOOKING' ? 'booking' : 'base')
    setWizardStep(preset.provider === 'WEB_FORM' && (!preset.bridgeKind || preset.bridgeKind === 'GENERIC') ? 'purpose' : 'config')
  }

  async function quickConnectChannel(templateKey: string) {
    const preset = TEMPLATE_PRESETS.find((item) => item.key === templateKey)
    if (!preset || !isQuickConnectProvider(preset.provider)) return

    // TikTok (Ads Leads / Inbox): el alta del canal y la autorización OAuth
    // se hacen en la ruta de conexión, que redirige a TikTok y vuelve al dashboard
    // con `?tiktok=connected|error`.
    if (preset.provider === 'TIKTOK_LEADS' || preset.provider === 'TIKTOK_MESSAGING') {
      const params = new URLSearchParams({ provider: preset.provider })
      window.location.href = `/api/integrations/tiktok/account/connect?${params.toString()}`
      return
    }

    const testingToken = makeDemoToken()
    const nextForm: ChannelFormState = {
      ...getInitialChannelForm(),
      templateKey,
      name: preset.name,
      provider: preset.provider,
      status: 'TESTING',
      bridgeKind: (preset.bridgeKind ?? 'GENERIC') as CrmBridgeKind,
      testingToken,
    }
    setCreateForm(nextForm)

    setSaving(true)
    try {
      const json = await requestJson<ChannelConnection>('/api/crm/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nextForm.name,
          provider: nextForm.provider,
          status: 'TESTING',
          verifyToken: testingToken,
          settingsJson: { testingToken, bridgeKind: nextForm.bridgeKind },
        }),
      })

      if (!json.success || !json.data) {
        alert(json.error || 'No se pudo crear el canal.')
        return
      }

      const created = json.data
      setCreateOpen(false)
      setWizardStep('template')
      setWizardChatPreviewMode(getInitialChatbotPreviewMode(getInitialChannelForm()))
      setWizardChatPreviewViewport('desktop')
      setActiveAssetTab('overview')
      setCreateForm(getInitialChannelForm())
      await loadChannels()
      setSelectedChannelId(created.id)
      openMetaOnboarding(created)
    } finally {
      setSaving(false)
    }
  }

  function openCreateWizard() {
    setEditingChannelId(null)
    const nextForm = getInitialChannelForm()
    setCreateForm(nextForm)
    setWizardMetaAdvancedOpen(false)
    setWizardChatPreviewMode(getInitialChatbotPreviewMode(nextForm))
    setWizardChatPreviewViewport('desktop')
    setWizardChatbotSection('base')
    setWizardWebFormSection('base')
    setWizardStep('template')
    setCreateOpen(true)
  }

  async function copyText(key: string, value: string) {
    if (!value) return
    await navigator.clipboard.writeText(value)
    setCopiedKey(key)
  }

  async function runGoogleSheetsPreview() {
    if (!selectedChannel || !selectedIsGoogleSheetsBridge || !snippets) return

    setOperationsPanelView('preview')
    setGoogleSheetsActions((current) => ({
      ...current,
      loadingPreview: true,
      error: '',
    }))

    try {
      const json = await requestJson<{
        csvUrl: string
        totalRows: number
        headers: string[]
        preview: Array<Record<string, unknown>>
      }>(snippets.googleSheetsPreview)

      if (!json.success || !json.data) {
        setGoogleSheetsActions((current) => ({
          ...current,
          loadingPreview: false,
          error: json.error || 'No se pudo previsualizar la hoja.',
        }))
        return
      }

      setGoogleSheetsActions((current) => ({
        ...current,
        loadingPreview: false,
        error: '',
        previewResult: json.data ?? null,
      }))
    } catch {
      setGoogleSheetsActions((current) => ({
        ...current,
        loadingPreview: false,
        error: 'No se pudo previsualizar la hoja.',
      }))
    }
  }

  async function runGoogleSheetsImport() {
    if (!selectedChannel || !selectedIsGoogleSheetsBridge || !snippets) return

    setOperationsPanelView('preview')
    setGoogleSheetsActions((current) => ({
      ...current,
      loadingImport: true,
      error: '',
    }))

    try {
      const json = await requestJson<{
        importedRows: number
        skippedRows: number
        opportunitiesCreated: number
        processedRows: number
      }>(snippets.googleSheetsImport, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })

      if (!json.success || !json.data) {
        setGoogleSheetsActions((current) => ({
          ...current,
          loadingImport: false,
          error: json.error || 'No se pudo importar la hoja.',
        }))
        return
      }

      setGoogleSheetsActions((current) => ({
        ...current,
        loadingImport: false,
        error: '',
        importResult: json.data ?? null,
      }))

      await loadChannels()
    } catch {
      setGoogleSheetsActions((current) => ({
        ...current,
        loadingImport: false,
        error: 'No se pudo importar la hoja.',
      }))
    }
  }

  function stopMetaPopupTracking() {
    if (metaPopupIntervalRef.current) {
      window.clearInterval(metaPopupIntervalRef.current)
    }
    metaPopupIntervalRef.current = null
    metaPopupRef.current = null
  }

  function openMetaOnboarding(channel: ChannelConnection) {
    setMetaOnboardingOpen(true)
    setMetaOnboardingState('idle')
    setMetaOnboardingMessage('')

    if (channel.status !== 'TESTING' && channel.status !== 'ACTIVE') {
      setMetaOnboardingState('error')
      setMetaOnboardingMessage('Pon el canal en TESTING o ACTIVE antes de iniciar la conexión guiada con Meta.')
      return
    }
  }

  async function launchMetaPopup(channel: ChannelConnection) {
    stopMetaPopupTracking()
    setMetaOnboardingState('waiting')
    setMetaOnboardingMessage(getMetaWaitingCopy(channel.provider, language))

    const popup = window.open(`/api/crm/channels/${channel.id}/meta/connect`, 'sgdigital-meta-connect', 'popup=yes,width=720,height=820,left=120,top=80')
    if (!popup) {
      setMetaOnboardingState('error')
      setMetaOnboardingMessage(getMetaPopupBlockedCopy(channel.provider, language))
      setMetaConnectionFeedback({
        status: 'error',
        message: language === 'en'
          ? 'The browser blocked the Meta popup. Allow popups and try again.'
          : 'El navegador bloqueó la ventana emergente de Meta. Permite popups e intenta de nuevo.',
      })
      return
    }

    metaPopupRef.current = popup
    popup.focus()

    metaPopupIntervalRef.current = window.setInterval(async () => {
      const currentPopup = metaPopupRef.current
      if (!currentPopup) {
        stopMetaPopupTracking()
        return
      }

      if (currentPopup.closed) {
        stopMetaPopupTracking()
        setMetaOnboardingState('idle')
        setMetaOnboardingMessage('La ventana se cerró antes de devolver el resultado. Puedes volver a lanzarla cuando quieras.')
        return
      }

      try {
        const href = currentPopup.location.href
        if (!href || !href.startsWith(window.location.origin)) return

        const url = new URL(href)
        const metaStatus = url.searchParams.get('meta')
        const message = url.searchParams.get('message') || ''
        const channelId = url.searchParams.get('channelId') || channel.id

        if (url.pathname !== '/dashboard/crm/integraciones' || (metaStatus !== 'connected' && metaStatus !== 'error')) {
          return
        }

        currentPopup.close()
        stopMetaPopupTracking()

        if (metaStatus === 'connected') {
          setMetaOnboardingState('success')
          setMetaOnboardingMessage('Meta devolvió autorización y el canal ya se sincronizó. Revisa abajo si quedó autoaplicado el activo o si debes elegirlo manualmente.')
          setMetaConnectionFeedback({
            status: 'connected',
            message: 'Meta quedó conectada. Revisa los activos sincronizados y aplica el número, página o cuenta correcta antes de pasar a producción.',
          })
          await loadChannels()
          setSelectedChannelId(channelId)
          return
        }

        const errorMessage = message || 'No se pudo completar la conexión con Meta.'
        setMetaOnboardingState('error')
        setMetaOnboardingMessage(errorMessage)
        setMetaConnectionFeedback({ status: 'error', message: errorMessage })
      } catch {
        // Mientras el popup esté en dominio de Meta, leer location lanzará error cross-origin.
      }
    }, 700)
  }

  async function syncMeta(channelId: string, selection?: { externalAccountId?: string; externalPageId?: string; externalPhoneNumberId?: string }) {
    setUpdatingChannelId(channelId)
    try {
      const json = await requestJson<ChannelConnection>(`/api/crm/channels/${channelId}/meta/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(selection ?? {}),
      })
      if (!json.success) {
        setMetaConnectionFeedback({
          status: 'error',
          message: json.error || 'No se pudo sincronizar Meta.',
        })
        return
      }
      setMetaConnectionFeedback(null)
      await loadChannels()
      setSelectedChannelId(channelId)
    } finally {
      setUpdatingChannelId(null)
    }
  }

  async function applyMetaSelection(channel: ChannelConnection) {
    const selection = channel.provider === 'WHATSAPP_CLOUD' || channel.provider === 'WHATSAPP_SANDBOX'
      ? { externalPhoneNumberId: metaSelectionDraft.selectedPhoneNumberId }
      : channel.provider === 'INSTAGRAM_DM'
        ? {
            externalPageId: metaSelectionDraft.selectedPageId,
            externalAccountId: metaSelectionDraft.selectedInstagramAccountId,
          }
        : { externalPageId: metaSelectionDraft.selectedPageId }

    await syncMeta(channel.id, selection)
  }

  async function loadTikTokLeads(channelId: string) {
    setTikTokLeadsPanel((current) => ({ ...current, loading: true, error: '' }))
    try {
      const json = await requestJson<{
        advertiserId: string
        advertisers: Array<{ id: string; name: string }>
        forms: Array<{ id: string; name: string }>
        leads: Array<Record<string, unknown>>
      }>(`/api/crm/channels/${channelId}/tiktok/leads`)

      if (!json.success || !json.data) {
        setTikTokLeadsPanel((current) => ({ ...current, loading: false, error: json.error || 'No se pudo consultar TikTok.' }))
        return
      }

      const data = json.data
      setTikTokLeadsPanel((current) => ({
        ...current,
        loading: false,
        advertisers: data.advertisers ?? [],
        forms: data.forms ?? [],
        leads: data.leads ?? [],
        advertiserId: data.advertiserId || current.advertiserId,
      }))
    } catch (error) {
      setTikTokLeadsPanel((current) => ({ ...current, loading: false, error: error instanceof Error ? error.message : 'No se pudo consultar TikTok.' }))
    }
  }

  async function syncTikTokLeads(channelId: string) {
    setTikTokLeadsPanel((current) => ({ ...current, syncing: true, error: '', message: '' }))
    try {
      const json = await requestJson<{ ingested: number; skipped: number; total: number }>(`/api/crm/channels/${channelId}/tiktok/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ advertiserId: tiktokLeadsPanel.advertiserId, formId: tiktokLeadsPanel.formId }),
      })

      if (!json.success || !json.data) {
        setTikTokLeadsPanel((current) => ({ ...current, syncing: false, error: json.error || 'No se pudo sincronizar TikTok.' }))
        return
      }

      const { ingested, skipped, total } = json.data
      setTikTokLeadsPanel((current) => ({
        ...current,
        syncing: false,
        message: `Sincronizados ${ingested} · omitidos ${skipped} · total ${total}`,
      }))
      await loadTikTokLeads(channelId)
    } catch (error) {
      setTikTokLeadsPanel((current) => ({ ...current, syncing: false, error: error instanceof Error ? error.message : 'No se pudo sincronizar TikTok.' }))
    }
  }

  async function saveChannel() {
    if (!createForm.name.trim()) {
      alert('El nombre del canal es requerido.')
      return
    }

    if (!editingChannelId && requiresMetaOAuthBeforeActive(createForm)) {
      alert('WhatsApp Cloud debe crearse en TESTING. Pásalo a ACTIVE solo después de Conectar con Meta y aplicar el número sincronizado del cliente.')
      return
    }

    if (!editingChannelId && requiresTikTokOAuthBeforeActive(createForm)) {
      alert('TikTok Ads Leads y TikTok Inbox requieren conexión OAuth de TikTok. Crea el canal en TESTING y conéctalo cuando la app de TikTok esté aprobada.')
      return
    }

    setSaving(true)
    try {
      const isEditing = Boolean(editingChannelId)
      // Al editar un canal existente se conserva todo el settingsJson previo
      // (flujo del Studio: automationFlows, flowTriggers, pauseNodes, layout,
      // variables, reglas, coherencia, etc.) para no borrar lo ya construido.
      const existingSettingsJson = isEditing
        ? (channels.find((channel) => channel.id === editingChannelId)?.settingsJson as Record<string, unknown> | null | undefined) ?? null
        : null

      const settingsJsonBase = {
        ...(existingSettingsJson ?? {}),
        testingToken: createForm.testingToken,
        bridgeKind: createForm.bridgeKind,
        googleSheetsSpreadsheetId: createForm.googleSheetsSpreadsheetId,
        googleSheetsSheetName: createForm.googleSheetsSheetName,
        googleSheetsPublishedCsvUrl: createForm.googleSheetsPublishedCsvUrl,
        googleSheetsRowLimit: createForm.googleSheetsRowLimit,
        googleSheetsImportMode: createForm.googleSheetsImportMode,
        googleSheetsOpportunityStage: createForm.googleSheetsOpportunityStage,
        whatsappConnectionMode: createForm.whatsappConnectionMode,
        whatsappDisplayPhoneNumber: createForm.whatsappDisplayPhoneNumber,
        whatsappAccessToken: createForm.whatsappAccessToken,
        whatsappApiVersion: createForm.whatsappApiVersion,
        outboundLimitPerChannelDay: createForm.outboundLimitPerChannelDay.replace(/[^0-9]/g, ''),
        outboundLimitPerChannelMonth: createForm.outboundLimitPerChannelMonth.replace(/[^0-9]/g, ''),
        outboundLimitPerEmpresaDay: createForm.outboundLimitPerEmpresaDay.replace(/[^0-9]/g, ''),
        outboundLimitPerEmpresaMonth: createForm.outboundLimitPerEmpresaMonth.replace(/[^0-9]/g, ''),
        formSelector: createForm.formSelector,
        chatbotTitle: createForm.chatbotTitle,
        chatbotPrompt: createForm.chatbotPrompt,
        assistantName: createForm.assistantName,
        chatResetConversationAfterHours: undefined,
        chatResetConversationAfterValue: createForm.chatResetConversationAfterValue,
        chatResetConversationAfterUnit: createForm.chatResetConversationAfterUnit,
        chatResetConversationAfterAction: createForm.chatResetConversationAfterAction,
        preChatFormInactivityRule: {
          enabled: createForm.preChatFormInactivityEnabled,
          timeoutValue: Math.max(1, Number(createForm.preChatFormInactivityValue) || 1),
          timeoutUnit: createForm.preChatFormInactivityUnit,
          action: createForm.preChatFormInactivityAction,
        },
        publicEmbedEnabled: createForm.publicEmbedEnabled,
        iframeHeight: createForm.iframeHeight,
        allowedDomains: createForm.allowedDomains,
        accentColor: createForm.accentColor,
        pageBackgroundColor: createForm.pageBackgroundColor,
        backgroundColor: createForm.backgroundColor,
        fontFamily: createForm.fontFamily,
        floatingLauncherEnabled: createForm.floatingLauncherEnabled,
        launcherLabel: createForm.launcherLabel,
        launcherIcon: createForm.launcherIcon,
        launcherIconImageUrl: createForm.launcherIconImageUrl,
        launcherPosition: createForm.launcherPosition,
        launcherPlacement: createForm.launcherPlacement,
        launcherSize: createForm.launcherSize,
        launcherStartsCollapsed: createForm.launcherStartsCollapsed,
        launcherOffsetX: normalizePixelValue(createForm.launcherOffsetX, '60'),
        launcherOffsetY: normalizePixelValue(createForm.launcherOffsetY, '60'),
        launcherZIndex: normalizeZIndexValue(createForm.launcherZIndex, '2147483647'),
        panelZIndex: normalizeZIndexValue(createForm.panelZIndex, '2147483646'),
        backdropZIndex: normalizeZIndexValue(createForm.backdropZIndex, '2147483645'),
        headerBadgeLabel: createForm.headerBadgeLabel,
        statusBadgeLabel: createForm.statusBadgeLabel,
        chatShellRadius: normalizePixelValue(createForm.chatShellRadius, '30'),
        messageBubbleRadius: normalizePixelValue(createForm.messageBubbleRadius, '22'),
        panelShadowPreset: createForm.panelShadowPreset,
        chatbotCustomCss: derivedChatbotCustomCss,
        formTitle: createForm.formTitle,
        formDescription: createForm.formDescription,
        submitCtaLabel: createForm.submitCtaLabel,
        formSuccessMessage: createForm.formSuccessMessage,
        formCardRadius: normalizePixelValue(createForm.formCardRadius, '28'),
        formInputRadius: normalizePixelValue(createForm.formInputRadius, '16'),
        formFieldSpacing: normalizePixelValue(createForm.formFieldSpacing, '14'),
        formPadding: normalizePixelValue(createForm.formPadding, '24'),
        formFontSize: normalizePixelValue(createForm.formFontSize, '14'),
        formLabelColor: createForm.formLabelColor,
        formInputTextColor: createForm.formInputTextColor,
        formInputBackgroundColor: createForm.formInputBackgroundColor,
        formInputBorderColor: createForm.formInputBorderColor,
        formCtaColor: createForm.formCtaColor,
        formCtaTextColor: createForm.formCtaTextColor,
        showNameField: createForm.showNameField,
        showEmailField: createForm.showEmailField,
        showPhoneField: createForm.showPhoneField,
        showCompanyField: createForm.showCompanyField,
        showCityField: createForm.showCityField,
        showProductField: createForm.showProductField,
        showMessageField: createForm.showMessageField,
        nameLabel: createForm.nameLabel,
        namePlaceholder: createForm.namePlaceholder,
        emailLabel: createForm.emailLabel,
        emailPlaceholder: createForm.emailPlaceholder,
        phoneLabel: createForm.phoneLabel,
        phonePlaceholder: createForm.phonePlaceholder,
        companyLabel: createForm.companyLabel,
        companyPlaceholder: createForm.companyPlaceholder,
        cityLabel: createForm.cityLabel,
        cityPlaceholder: createForm.cityPlaceholder,
        productLabel: createForm.productLabel,
        productPlaceholder: createForm.productPlaceholder,
        messageLabel: createForm.messageLabel,
        messagePlaceholder: createForm.messagePlaceholder,
        webFormCustomFields: createForm.webFormCustomFields,
        webFormVariables: createForm.webFormVariables,
        termsEnabled: createForm.termsEnabled,
        termsRequired: createForm.termsRequired,
        termsLabel: createForm.termsLabel,
        termsLinkText: createForm.termsLinkText,
        termsLinkUrl: createForm.termsLinkUrl,
        chatLegalNoticeEnabled: createForm.chatLegalNoticeEnabled,
        chatPrivacyPolicyUrl: createForm.chatPrivacyPolicyUrl,
        chatTermsOfUseUrl: createForm.chatTermsOfUseUrl,
        ...pickWebFormPurposeFormState(createForm),
        allowHumanHandoff: true,
      }
      const settingsJson = createForm.provider === 'WEB_CHATBOT'
        ? mergeChatbotDefaultFlowSettings({
            settingsJson: settingsJsonBase,
            quickActions: createForm.quickActions,
            flowStages: createForm.flowStages,
          })
        : settingsJsonBase

      const json = await requestJson<ChannelConnection>(isEditing ? `/api/crm/channels/${editingChannelId}` : '/api/crm/channels', {
        method: isEditing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: createForm.name,
          provider: createForm.provider,
          status: createForm.status,
          verifyToken: createForm.testingToken,
          externalAccountId: createForm.externalAccountId,
          externalPageId: createForm.externalPageId,
          externalPhoneNumberId: createForm.externalPhoneNumberId,
          settingsJson,
        }),
      })

      if (!json.success || !json.data) {
        alert(json.error || 'No se pudo crear el canal.')
        return
      }

      setCreateOpen(false)
      setWizardStep('template')
      setWizardChatPreviewMode(getInitialChatbotPreviewMode(getInitialChannelForm()))
      setWizardChatPreviewViewport('desktop')
      setActiveAssetTab(json.data.provider === 'WEB_CHATBOT' ? 'chatbot' : json.data.provider === 'WEB_FORM' ? 'form' : 'overview')
      setCreateForm(getInitialChannelForm())
      await loadChannels()
      setSelectedChannelId(json.data.id)
      if (json.data.provider === 'WEB_CHATBOT') {
        router.push(`/dashboard/crm/chatbot?channelId=${encodeURIComponent(json.data.id)}`)
      }
    } finally {
      setSaving(false)
    }
  }

  async function updateChannelStatus(channelId: string, status: ChannelStatus) {
    setUpdatingChannelId(channelId)
    try {
      const json = await requestJson<ChannelConnection>(`/api/crm/channels/${channelId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (!json.success) {
        alert(json.error || 'No se pudo actualizar el canal.')
        return false
      }
      await loadChannels()
      return true
    } finally {
      setUpdatingChannelId(null)
    }
  }

  async function setChannelArchived(channelId: string, archived: boolean) {
    setUpdatingChannelId(channelId)
    try {
      const json = await requestJson<ChannelConnection>(`/api/crm/channels/${channelId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived }),
      })
      if (!json.success) {
        alert(json.error || (archived ? 'No se pudo archivar el canal.' : 'No se pudo restaurar el canal.'))
        return false
      }
      if (archived) {
        setChannelsTab('archived')
        setSelectedChannelId((current) => (current === channelId ? null : current))
      } else {
        setChannelsTab('disabled')
        setSelectedChannelId(channelId)
      }
      await loadChannels()
      return true
    } finally {
      setUpdatingChannelId(null)
    }
  }

  function openChannelRemoval(channel: ChannelConnection) {
    setDeleteCandidate(channel)
    setRemovalError(null)
    setRemovalAcceptDataLoss(false)
    if (!channelHasActivity(channel._count)) {
      setRemovalStep('confirm')
    } else if (channel.status === 'TESTING') {
      setRemovalStep('testing')
    } else {
      setRemovalStep('blocked')
    }
  }

  function closeChannelRemoval() {
    if (deletingChannelId || updatingChannelId) return
    setDeleteCandidate(null)
    setRemovalError(null)
    setRemovalStep('confirm')
  }

  async function deleteChannel(channelId: string, options?: { confirmCascade?: boolean }) {
    setDeletingChannelId(channelId)
    try {
      const json = await requestJson(`/api/crm/channels/${channelId}`, {
        method: 'DELETE',
        ...(options?.confirmCascade
          ? {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ confirmCascade: true }),
            }
          : {}),
      })
      if (!json.success) {
        setRemovalError(json.error || 'No se pudo eliminar el canal.')
        setRemovalStep(json.code === 'TESTING_CASCADE_REQUIRED' ? 'testing' : 'blocked')
        return
      }
      setDeleteCandidate(null)
      setRemovalError(null)
      setRemovalStep('confirm')
      setRemovalAcceptDataLoss(false)
      await loadChannels()
    } finally {
      setDeletingChannelId(null)
    }
  }

  async function deactivateRemovalCandidate() {
    if (!deleteCandidate) return
    const updated = await updateChannelStatus(deleteCandidate.id, 'DISABLED')
    if (!updated) return
    setRemovalError(null)
    setRemovalStep('deactivated')
  }

  async function archiveRemovalCandidate() {
    if (!deleteCandidate) return
    const archived = await setChannelArchived(deleteCandidate.id, true)
    if (!archived) return
    setDeleteCandidate(null)
    setRemovalError(null)
    setRemovalStep('confirm')
  }

  function updateChatbotStage(stageId: ChatbotFlowStageId, patch: Partial<ChatbotFlowStage>) {
    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: current.flowStages.map((stage) => stage.id === stageId ? { ...stage, ...patch } : stage),
    }))
  }

  function addChatbotStage() {
    const nextStageId = createChatbotStageId(chatbotBuilderDraft.flowStages)
    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: [
        ...current.flowStages,
        {
          id: nextStageId,
          title: 'Nueva etapa',
          description: 'Define qué objetivo cumple esta etapa dentro del flujo.',
          prompt: 'Escribe aquí la pregunta o mensaje que activará esta etapa.',
          templateKey: null,
          nextField: 'none',
          endChatbotSession: false,
          quickActionIds: [],
          responseOptions: [],
          inactivityRule: getDefaultChatbotFlowStages()[0]?.inactivityRule ?? { enabled: false, timeoutValue: 12, timeoutUnit: 'hours', timeoutMinutes: 720, action: 'restart' },
        },
      ],
    }))
    setSelectedChatbotStageId(nextStageId)
    setSelectedChatbotConnectionId(null)
  }

  function addConnectedChatbotStage(sourceStageId: ChatbotFlowStageId, optionId: string) {
    const nextStageId = createChatbotStageId(chatbotBuilderDraft.flowStages)
    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: [
        ...current.flowStages.map((stage) => {
          if (stage.id !== sourceStageId) return stage
          return {
            ...stage,
            responseOptions: stage.responseOptions.map((option) => option.id === optionId ? { ...option, targetStageId: nextStageId } : option),
          }
        }),
        {
          id: nextStageId,
          title: 'Nueva etapa conectada',
          description: 'Etapa creada desde una rama visual del flujo.',
          prompt: 'Escribe aquí el mensaje que continuará esta ruta del chatbot.',
          templateKey: null,
          nextField: 'none',
          endChatbotSession: false,
          quickActionIds: [],
          responseOptions: [],
          inactivityRule: getDefaultChatbotFlowStages()[0]?.inactivityRule ?? { enabled: false, timeoutValue: 12, timeoutUnit: 'hours', timeoutMinutes: 720, action: 'restart' },
        },
      ],
    }))
    setSelectedChatbotStageId(nextStageId)
    setSelectedChatbotConnectionId(null)
  }

  function deleteChatbotStage(stageId: ChatbotFlowStageId) {
    if (PROTECTED_CHATBOT_STAGE_IDS.has(stageId)) return

    const fallbackStageId = chatbotBuilderDraft.flowStages.find((stage) => stage.id !== stageId)?.id ?? 'welcome'
    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: current.flowStages
        .filter((stage) => stage.id !== stageId)
        .map((stage) => ({
          ...stage,
          responseOptions: stage.responseOptions.map((option) => option.targetStageId === stageId ? { ...option, targetStageId: fallbackStageId } : option),
        })),
    }))
    setSelectedChatbotStageId(fallbackStageId)
    setSelectedChatbotConnectionId(null)
  }

  function moveChatbotStage(stageId: ChatbotFlowStageId, direction: -1 | 1) {
    setChatbotBuilderDraft((current) => {
      const index = current.flowStages.findIndex((stage) => stage.id === stageId)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= current.flowStages.length) return current
      const stages = [...current.flowStages]
      const [stage] = stages.splice(index, 1)
      stages.splice(nextIndex, 0, stage)
      return { ...current, flowStages: stages }
    })
  }

  function toggleChatbotStageQuickAction(stageId: ChatbotFlowStageId, actionId: string, enabled: boolean) {
    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: current.flowStages.map((stage) => {
        if (stage.id !== stageId) return stage
        return {
          ...stage,
          quickActionIds: enabled
            ? Array.from(new Set([...stage.quickActionIds, actionId]))
            : stage.quickActionIds.filter((item) => item !== actionId),
        }
      }),
    }))
    setSelectedChatbotConnectionId(null)
  }

  function addChatbotResponseOption(stageId: ChatbotFlowStageId) {
    const selectedStage = chatbotBuilderDraft.flowStages.find((stage) => stage.id === stageId)
    if (!selectedStage) return

    let nextOptionIndex = selectedStage.responseOptions.length + 1
    let nextOptionId = `${stageId}-option-${nextOptionIndex}`
    while (selectedStage.responseOptions.some((option) => option.id === nextOptionId)) {
      nextOptionIndex += 1
      nextOptionId = `${stageId}-option-${nextOptionIndex}`
    }

    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: current.flowStages.map((stage) => {
        if (stage.id !== stageId) return stage
        return {
          ...stage,
          responseOptions: [
            ...stage.responseOptions,
            {
              id: nextOptionId,
              label: 'Nueva respuesta',
              userMessage: 'Quiero continuar por esta ruta.',
              assistantReply: 'Perfecto. Continúo por esta ruta del flujo.',
              matchMode: 'contains',
              matchValue: 'continuar, seguir, siguiente',
              targetStageId: stage.id,
              targetActionId: '',
              targetTriggerId: '',
            },
          ],
        }
      }),
    }))
  }

  function updateChatbotResponseOption(stageId: ChatbotFlowStageId, optionId: string, patch: Partial<ChatbotFlowResponseOption>) {
    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: current.flowStages.map((stage) => {
        if (stage.id !== stageId) return stage
        return {
          ...stage,
          responseOptions: stage.responseOptions.map((option) => option.id === optionId ? { ...option, ...patch } : option),
        }
      }),
    }))
  }

  function removeChatbotResponseOption(stageId: ChatbotFlowStageId, optionId: string) {
    setChatbotBuilderDraft((current) => ({
      ...current,
      flowStages: current.flowStages.map((stage) => {
        if (stage.id !== stageId) return stage
        return {
          ...stage,
          responseOptions: stage.responseOptions.filter((option) => option.id !== optionId),
        }
      }),
    }))
    setSelectedChatbotConnectionId((current) => current === `${stageId}-${optionId}` ? null : current)
  }

  function updateChatbotQuickAction(actionId: string, patch: Partial<ChatbotQuickAction>) {
    setChatbotBuilderDraft((current) => ({
      ...current,
      quickActions: current.quickActions.map((action) => action.id === actionId ? { ...action, ...patch } : action),
    }))
  }

  function createEmptyWebFormCustomField(type: WebFormCustomFieldType = 'input'): WebFormCustomField {
    return {
      id: createWebFormEntityId('field'),
      key: `campo_${Date.now()}`,
      label: 'Campo personalizado',
      type,
      placeholder: '',
      helpText: '',
      required: false,
      options: type === 'select' || type === 'radio' ? ['Opción 1', 'Opción 2'] : [],
      defaultValue: '',
      fullWidth: type === 'textarea' || type === 'file',
    }
  }

  function createEmptyWebFormVariable(): WebFormVariable {
    return {
      id: createWebFormEntityId('variable'),
      key: `variable_${Date.now()}`,
      label: 'Variable oculta',
      source: 'query',
      value: '',
      queryParam: 'utm_source',
    }
  }

  function updateWizardWebFormField(fieldId: string, patch: Partial<WebFormCustomField>) {
    setCreateForm((current) => ({
      ...current,
      webFormCustomFields: current.webFormCustomFields.map((field) => field.id === fieldId ? { ...field, ...patch } : field),
    }))
  }

  function updateBuilderWebFormField(fieldId: string, patch: Partial<WebFormCustomField>) {
    setWebFormBuilderDraft((current) => ({
      ...current,
      webFormCustomFields: current.webFormCustomFields.map((field) => field.id === fieldId ? { ...field, ...patch } : field),
    }))
  }

  function updateWizardWebFormVariable(variableId: string, patch: Partial<WebFormVariable>) {
    setCreateForm((current) => ({
      ...current,
      webFormVariables: current.webFormVariables.map((variable) => variable.id === variableId ? { ...variable, ...patch } : variable),
    }))
  }

  function updateBuilderWebFormVariable(variableId: string, patch: Partial<WebFormVariable>) {
    setWebFormBuilderDraft((current) => ({
      ...current,
      webFormVariables: current.webFormVariables.map((variable) => variable.id === variableId ? { ...variable, ...patch } : variable),
    }))
  }

  function patchWizardWebForm(patch: Partial<WebFormBuilderState>) {
    setCreateForm((current) => ({ ...current, ...patch }))
  }

  function patchBuilderWebForm(patch: Partial<WebFormBuilderState>) {
    setWebFormBuilderDraft((current) => ({ ...current, ...patch }))
  }

  function addWizardWebFormField(type: WebFormCustomFieldType) {
    setCreateForm((current) => ({
      ...current,
      webFormCustomFields: [...current.webFormCustomFields, createEmptyWebFormCustomField(type)],
    }))
  }

  function addBuilderWebFormField(type: WebFormCustomFieldType) {
    setWebFormBuilderDraft((current) => ({
      ...current,
      webFormCustomFields: [...current.webFormCustomFields, createEmptyWebFormCustomField(type)],
    }))
  }

  function removeWizardWebFormField(fieldId: string) {
    setCreateForm((current) => ({
      ...current,
      webFormCustomFields: current.webFormCustomFields.filter((field) => field.id !== fieldId),
    }))
  }

  function removeBuilderWebFormField(fieldId: string) {
    setWebFormBuilderDraft((current) => ({
      ...current,
      webFormCustomFields: current.webFormCustomFields.filter((field) => field.id !== fieldId),
    }))
  }

  function addWizardWebFormVariable() {
    setCreateForm((current) => ({
      ...current,
      webFormVariables: [...current.webFormVariables, createEmptyWebFormVariable()],
    }))
  }

  function addBuilderWebFormVariable() {
    setWebFormBuilderDraft((current) => ({
      ...current,
      webFormVariables: [...current.webFormVariables, createEmptyWebFormVariable()],
    }))
  }

  function removeWizardWebFormVariable(variableId: string) {
    setCreateForm((current) => ({
      ...current,
      webFormVariables: current.webFormVariables.filter((variable) => variable.id !== variableId),
    }))
  }

  function removeBuilderWebFormVariable(variableId: string) {
    setWebFormBuilderDraft((current) => ({
      ...current,
      webFormVariables: current.webFormVariables.filter((variable) => variable.id !== variableId),
    }))
  }

  function openWebFormEditor(section?: WebFormConfigSection) {
    setWebFormBuilderSection(section ?? (selectedIsBookingBridge ? 'booking' : 'fields'))
    setWebFormBuilderModalOpen(true)
  }

  function renderWebFormConfigurationSections(kind: 'wizard' | 'builder') {
    const isWizard = kind === 'wizard'
    const form = isWizard ? createForm : webFormBuilderDraft
    const section = isWizard ? wizardWebFormSection : webFormBuilderSection
    const setSection = isWizard ? setWizardWebFormSection : setWebFormBuilderSection
    const patchForm = isWizard ? patchWizardWebForm : patchBuilderWebForm
    const addField = isWizard ? addWizardWebFormField : addBuilderWebFormField
    const updateField = isWizard ? updateWizardWebFormField : updateBuilderWebFormField
    const removeField = isWizard ? removeWizardWebFormField : removeBuilderWebFormField
    const addVariable = isWizard ? addWizardWebFormVariable : addBuilderWebFormVariable
    const updateVariable = isWizard ? updateWizardWebFormVariable : updateBuilderWebFormVariable
    const removeVariable = isWizard ? removeWizardWebFormVariable : removeBuilderWebFormVariable

    const isBookingChannel = isWizard
      ? createForm.provider === 'WEB_FORM' && createForm.bridgeKind === 'BOOKING'
      : selectedChannel?.provider === 'WEB_FORM' && selectedBridgeKind === 'BOOKING'
    const supportsPurpose = !isBookingChannel && (isWizard
      ? createForm.provider === 'WEB_FORM' && createForm.bridgeKind === 'GENERIC'
      : selectedChannel?.provider === 'WEB_FORM' && selectedBridgeKind === 'GENERIC')
    const baseSectionOptions = isBookingChannel
      ? BOOKING_SECTION_OPTIONS
      : supportsPurpose
        ? WEB_FORM_SECTION_OPTIONS
        : WEB_FORM_SECTION_OPTIONS.filter((item) => item.id !== 'purpose')
    const sectionOptions = isWizard
      ? baseSectionOptions
      : baseSectionOptions.filter((item) => item.id !== 'base')

    return (
      <CrmIntegrationsWebFormSections
        kind={kind}
        mode={isBookingChannel ? 'booking' : 'form'}
        section={section}
        setSection={(value) => setSection(value as WebFormConfigSection)}
        form={form}
        patchForm={(patch) => patchForm(patch as never)}
        addField={addField}
        updateField={updateField}
        removeField={removeField}
        addVariable={addVariable}
        updateVariable={updateVariable}
        removeVariable={removeVariable}
        normalizePixelValue={normalizePixelValue}
        getWebFormFieldTypeLabel={getWebFormFieldTypeLabel}
        customFieldTypeOptions={WEB_FORM_CUSTOM_FIELD_TYPE_OPTIONS}
        sectionOptions={sectionOptions}
        wizardForm={isWizard ? createForm : undefined}
        setWizardForm={isWizard ? setCreateForm : undefined}
        makeDemoToken={makeDemoToken}
        channelStatusOptions={CHANNEL_STATUS_OPTIONS}
        isOutgoingWebhookBridge={isOutgoingWebhookBridge}
      />
    )
  }

  function renderChatbotWizardConfigurationSections() {
    return (
      <CrmIntegrationsChatbotWizardSections
        section={wizardChatbotSection}
        setSection={(value) => setWizardChatbotSection(value as ChatbotWizardSection)}
        form={createForm}
        setForm={setCreateForm}
        sectionOptions={CHATBOT_WIZARD_SECTION_OPTIONS}
        normalizePixelValue={normalizePixelValue}
        normalizeZIndexValue={normalizeZIndexValue}
      />
    )
  }

  async function saveSelectedChatbotBuilder() {
    if (!selectedChannel || !selectedIsChatbot) return

    setSavingChatbotBuilder(true)
    try {
      const mergedSettingsBase = {
        ...(selectedSettings ?? {}),
        ...chatbotBuilderDraft,
        chatResetConversationAfterHours: undefined,
        chatResetConversationAfterAction: chatbotBuilderDraft.chatResetConversationAfterAction,
        preChatFormInactivityRule: {
          enabled: chatbotBuilderDraft.preChatFormInactivityEnabled,
          timeoutValue: Math.max(1, Number(chatbotBuilderDraft.preChatFormInactivityValue) || 1),
          timeoutUnit: chatbotBuilderDraft.preChatFormInactivityUnit,
          action: chatbotBuilderDraft.preChatFormInactivityAction,
        },
        iframeHeight: normalizePixelValue(chatbotBuilderDraft.iframeHeight, '720'),
        chatShellRadius: normalizePixelValue(chatbotBuilderDraft.chatShellRadius, '30'),
        messageBubbleRadius: normalizePixelValue(chatbotBuilderDraft.messageBubbleRadius, '22'),
        launcherOffsetX: normalizePixelValue(chatbotBuilderDraft.launcherOffsetX, '60'),
        launcherOffsetY: normalizePixelValue(chatbotBuilderDraft.launcherOffsetY, '60'),
        launcherZIndex: normalizeZIndexValue(chatbotBuilderDraft.launcherZIndex, '2147483647'),
        panelZIndex: normalizeZIndexValue(chatbotBuilderDraft.panelZIndex, '2147483646'),
        backdropZIndex: normalizeZIndexValue(chatbotBuilderDraft.backdropZIndex, '2147483645'),
        chatbotCustomCss: buildFriendlyChatbotCustomCss({
          chatShellRadius: chatbotBuilderDraft.chatShellRadius,
          messageBubbleRadius: chatbotBuilderDraft.messageBubbleRadius,
          panelShadowPreset: chatbotBuilderDraft.panelShadowPreset,
        }),
      }
      const mergedSettings = mergeChatbotDefaultFlowSettings({
        settingsJson: mergedSettingsBase,
        quickActions: chatbotBuilderDraft.quickActions,
        flowStages: chatbotBuilderDraft.flowStages,
      })

      const json = await requestJson<ChannelConnection>(`/api/crm/channels/${selectedChannel.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settingsJson: mergedSettings }),
      })

      if (!json.success || !json.data) {
        alert(json.error || 'No se pudo guardar el constructor del chatbot.')
        return
      }

      await loadChannels()
      setSelectedChannelId(json.data.id)
    } finally {
      setSavingChatbotBuilder(false)
    }
  }

  async function saveSelectedWebFormBuilder() {
    if (!selectedChannel || !selectedIsPublicWebForm) return

    setSavingWebFormBuilder(true)
    try {
      const mergedSettings = {
        ...(selectedSettings ?? {}),
        ...webFormBuilderDraft,
        iframeHeight: normalizePixelValue(webFormBuilderDraft.iframeHeight, '840'),
        formCardRadius: normalizePixelValue(webFormBuilderDraft.formCardRadius, '28'),
        formInputRadius: normalizePixelValue(webFormBuilderDraft.formInputRadius, '16'),
        formFieldSpacing: normalizePixelValue(webFormBuilderDraft.formFieldSpacing, '14'),
        formPadding: normalizePixelValue(webFormBuilderDraft.formPadding, '24'),
        formFontSize: normalizePixelValue(webFormBuilderDraft.formFontSize, '14'),
        webFormCustomFields: webFormBuilderDraft.webFormCustomFields,
        webFormVariables: webFormBuilderDraft.webFormVariables,
        ...serializeBookingSettingsFormState(webFormBuilderDraft),
        ...serializeCrmResponseEmailFormState(webFormBuilderDraft),
      }

      const json = await requestJson<ChannelConnection>(`/api/crm/channels/${selectedChannel.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settingsJson: mergedSettings }),
      })

      if (!json.success || !json.data) {
        alert(json.error || 'No se pudo guardar el constructor del formulario.')
        return
      }

      await loadChannels()
      setSelectedChannelId(json.data.id)
    } finally {
      setSavingWebFormBuilder(false)
    }
  }

  const wizardPreview = useMemo(() => {
    const endpointPreview = createForm.provider === 'WEB_CHATBOT'
      ? `${baseUrl || 'https://tu-dominio.com'}/chatbot/<canal>`
      : createForm.provider === 'WEB_FORM'
          ? `${baseUrl || 'https://tu-dominio.com'}${createForm.bridgeKind === 'BOOKING' ? '/api/crm/captures/booking' : createIsBridge ? '/api/crm/captures/bridge' : '/api/crm/captures/web-form'}`
        : usesMetaProvider(createForm.provider)
          ? `${baseUrl || 'https://tu-dominio.com'}/api/webhooks/meta`
        : `${baseUrl || 'https://tu-dominio.com'}/api/crm/channels/<canal>/webhook`

    const configured = [
      { label: 'Plantilla elegida', done: Boolean(createForm.templateKey), hint: 'Base visual y técnica definida.' },
      { label: 'Nombre y token', done: Boolean(createForm.name.trim() && createForm.testingToken.trim()), hint: 'Datos mínimos para operar.' },
      { label: 'Canal listo', done: createForm.status === 'TESTING' || createForm.status === 'ACTIVE', hint: 'Recomendado para demo.' },
    ]

    const demo = [
      { label: 'Demo navegable', done: (createForm.provider !== 'WEB_CHATBOT' && !createIsPublicWebForm) || createForm.publicEmbedEnabled, hint: 'El canal embebible debe poder abrirse en iframe.' },
      { label: 'Fuente visible', done: createForm.provider !== 'WEB_FORM' || Boolean(createForm.formSelector || createForm.bridgeKind), hint: 'Origen del lead definido.' },
      { label: 'Mensaje comercial', done: createForm.provider === 'WEB_CHATBOT' ? Boolean(createForm.chatbotPrompt.trim()) : createIsPublicWebForm ? Boolean(createForm.formTitle.trim() && createForm.submitCtaLabel.trim()) : true, hint: 'Texto presentable para el usuario final.' },
    ]

    const production = [
      { label: 'Estado ACTIVE', done: createForm.status === 'ACTIVE', hint: 'Solo necesario para producción.' },
      { label: 'Restricciones', done: (!createIsPublicWebForm && createForm.provider !== 'WEB_CHATBOT') || !createForm.publicEmbedEnabled || Boolean(createForm.allowedDomains.trim()), hint: 'Dominios permitidos sugeridos.' },
      { label: 'IDs externos', done: !createUsesWebhook || Boolean(createForm.externalAccountId.trim() || createForm.externalPageId.trim()), hint: 'Meta o proveedor identificado.' },
    ]

    return {
      endpointPreview,
      configured,
      demo,
      production,
      iframeUrl: createForm.provider === 'WEB_CHATBOT'
        ? `${baseUrl || 'https://tu-dominio.com'}/chatbot/<canal-generado>`
        : createIsPublicWebForm
          ? `${baseUrl || 'https://tu-dominio.com'}${createForm.bridgeKind === 'BOOKING' ? '/booking/<canal-generado>' : '/form/<canal-generado>'}`
          : '',
    }
  }, [baseUrl, createForm, createIsBridge, createIsPublicWebForm, createUsesWebhook])

  const selectedAssetTabs = useMemo(() => {
    if (!selectedChannel) return ['overview']
    const bridgeKind = selectedBridgeKind
    if (selectedChannel.provider === 'WEB_CHATBOT') return ['overview', 'guide']
    if (selectedChannel.provider === 'WEB_FORM' && bridgeKind === 'GOOGLE_SHEETS') {
      return ['overview', 'guide', 'bridge']
    }
    if (selectedChannel.provider === 'WEB_FORM' && isOutgoingWebhookBridge(bridgeKind)) {
      return ['overview', 'guide']
    }
    if (selectedChannel.provider === 'WEB_FORM' && (bridgeKind === 'GMAIL' || bridgeKind === 'OUTLOOK' || bridgeKind === 'META_LEAD_ADS' || bridgeKind === 'EXTERNAL_FORM' || bridgeKind === 'TIKTOK' || bridgeKind === 'YOUTUBE')) {
      return ['overview', 'guide', 'bridge', 'form']
    }
    if (selectedChannel.provider === 'WEB_FORM') return ['overview', 'guide', 'form', 'bridge']
    return ['overview', 'guide', 'webhook', 'bridge']
  }, [selectedBridgeKind, selectedChannel])

  const chatbotCapableChannels = useMemo(() => channels.filter((channel) => (
    channel.provider === 'WEB_CHATBOT'
    || channel.provider === 'WHATSAPP_CLOUD'
    || channel.provider === 'WHATSAPP_SANDBOX'
    || channel.provider === 'INSTAGRAM_DM'
    || channel.provider === 'FACEBOOK_PAGE'
    || channel.provider === 'MESSENGER'
  )), [channels])

  const chatbotChannelSummaries = useMemo(() => chatbotCapableChannels.map((channel) => {
    const settings = (channel.settingsJson as Record<string, unknown> | null | undefined) ?? null
    const studioSettings = getChatbotStudioSettings(settings)
    const providerKey: ChatbotAutomationProvider = channel.provider === 'WHATSAPP_SANDBOX' ? 'WHATSAPP_CLOUD' : channel.provider as ChatbotAutomationProvider
    const enabledFlows = studioSettings.automationFlows.filter((flow) => flow.enabled && flow.providers.includes(providerKey))
    const runtimeReady = channel.provider === 'WEB_CHATBOT'

    return {
      channel,
      enabledFlowsCount: enabledFlows.length,
      runtimeReady,
      supportLabel: runtimeReady ? 'Operativo hoy' : 'Preparación parcial',
      supportDescription: runtimeReady
        ? 'Este canal ya puede ejecutar el chatbot embebido y enviar conversaciones al inbox CRM.'
        : 'El canal sí puede capturar y enrutar conversaciones al inbox, pero el bot automático aún no responde en inbound social desde producción.',
    }
  }), [chatbotCapableChannels])

  const webChatbotStudioChannel = useMemo(() => {
    if (selectedChannel?.provider === 'WEB_CHATBOT') return selectedChannel
    return chatbotCapableChannels.find((channel) => channel.provider === 'WEB_CHATBOT') ?? null
  }, [chatbotCapableChannels, selectedChannel])

  const selectedChatbotSummary = useMemo(
    () => selectedChannel ? chatbotChannelSummaries.find((item) => item.channel.id === selectedChannel.id) ?? null : null,
    [chatbotChannelSummaries, selectedChannel],
  )

  const selectedChatbotSettings = (selectedChannel?.settingsJson as Record<string, unknown> | null | undefined) ?? null
  const selectedChatbotBridge = getBridgeKind(selectedChatbotSettings)
  const selectedIsWebChatbot = selectedChannel?.provider === 'WEB_CHATBOT'
  const selectedIsChatbotCapable = Boolean(selectedChatbotSummary)

  useEffect(() => {
    if (!selectedAssetTabs.includes(activeAssetTab)) {
      setActiveAssetTab(selectedAssetTabs[0] || 'overview')
    }
  }, [activeAssetTab, selectedAssetTabs])

  const activeListChannels = useMemo(() => channels.filter((item) => item.status !== 'DISABLED'), [channels])
  const disabledListChannels = useMemo(() => channels.filter((item) => item.status === 'DISABLED'), [channels])
  const selectedChannelStatusMeta = selectedChannel ? getChannelStatusMeta(selectedChannel, language) : null
  const selectedChannelArchivedAt = selectedChannel ? selectedChannel.archivedAt ?? getChannelArchiveState(selectedChannel.settingsJson).archivedAt : null
  const deleteCandidateArchived = deleteCandidate ? channelIsArchived(deleteCandidate) : false
  const removalBusy = Boolean(deletingChannelId || updatingChannelId)

  function renderChannelCard(channel: ChannelConnection) {
    const isActive = channel.id === selectedChannelId
    const settings = (channel.settingsJson as Record<string, unknown> | null | undefined) ?? null
    const bridgeKind = getBridgeKind(settings)
    const ChannelLogo = getChannelLogo(channel.provider, bridgeKind as CrmBridgeKind)
    const logoWrapClass = getChannelLogoWrapClass(channel.provider, bridgeKind as CrmBridgeKind)
    const statusMeta = getChannelStatusMeta(channel, language)
    const archived = channelIsArchived(channel)
    const archivedAt = channel.archivedAt ?? getChannelArchiveState(settings).archivedAt
    const subtitle = [
      getChannelProviderLabel(channel.provider, bridgeKind as CrmBridgeKind),
      archived ? `${language === 'en' ? 'Archived' : 'Archivado'} ${formatChannelArchiveDate(archivedAt, language)}`.trim() : '',
    ].filter(Boolean).join(' · ')

    return (
      <div
        key={channel.id}
        role="button"
        tabIndex={0}
        onClick={() => setSelectedChannelId(channel.id)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setSelectedChannelId(channel.id)
          }
        }}
        className={isActive ? `w-full cursor-pointer rounded-[26px] border p-4 text-left shadow-sm ring-2 ring-sky-300 ${channelTone(channel.provider, bridgeKind)}` : `w-full cursor-pointer rounded-[26px] border p-4 text-left shadow-sm transition-transform hover:-translate-y-0.5 hover:shadow-md ${channelTone(channel.provider, bridgeKind)}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${logoWrapClass}`}>
              <ChannelLogo className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-slate-950">{channel.name}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>
          <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusMeta.className}`}>{statusMeta.label}</span>
        </div>
      </div>
    )
  }


  return (
    <div className="space-y-4.5 pb-4">
      <ErpPageHero
        breadcrumbs={[
          { label: 'Inicio', href: '/dashboard' },
          { label: 'CRM', href: '/dashboard/crm' },
          { label: language === 'en' ? 'Automation' : 'Automatización' },
        ]}
        title={language === 'en' ? 'Automation and lead capture center' : 'Centro de automatización y captura de leads'}
        description={language === 'en' ? 'Activate channels, generate scripts for forms and chatbot, and set up operational bridges for email and social networks without duplicating ERP modules. Everything lands in leads, conversations, and opportunities in the existing CRM.' : 'Activa canales, genera scripts para formularios y chatbot, y monta bridges operativos para correo y redes sin duplicar módulos del ERP. Todo termina en leads, conversaciones y oportunidades del CRM existente.'}
        toolbar={
          <Button className="rounded-2xl bg-slate-950 text-white hover:bg-slate-800" onClick={openCreateWizard}>
            {language === 'en' ? 'New channel' : 'Nuevo canal'}
          </Button>
        }
        stats={[
          { label: language === 'en' ? 'Active channels' : 'Canales activos', value: stats.active, hint: language === 'en' ? 'Production ready to receive leads' : 'Producción lista para recibir leads', tone: 'teal' },
          { label: language === 'en' ? 'Channels in testing' : 'Canales en pruebas', value: stats.testing, hint: language === 'en' ? 'Sandbox, testing, and controlled demo' : 'Sandbox, testing y demo controlada', tone: 'amber' },
          { label: language === 'en' ? 'Registered captures' : 'Capturas registradas', value: stats.captures, hint: language === 'en' ? 'Leads created from integrations' : 'Leads creados desde integraciones', tone: 'sky' },
          { label: language === 'en' ? 'Linked conversations' : 'Conversaciones vinculadas', value: stats.conversations, hint: language === 'en' ? 'Threads created in the CRM inbox' : 'Hilos generados en el inbox CRM', tone: 'neutral' },
        ]}
      />

      {tiktokConnectionFeedback ? (
        <div className={tiktokConnectionFeedback.status === 'error' ? 'flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-3 text-sm text-rose-900' : 'flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-900'}>
          <p>{tiktokConnectionFeedback.message}</p>
          <Button type="button" variant="ghost" className={tiktokConnectionFeedback.status === 'error' ? 'h-auto shrink-0 rounded-lg px-2 py-1 text-xs text-rose-800 hover:bg-rose-100' : 'h-auto shrink-0 rounded-lg px-2 py-1 text-xs text-emerald-800 hover:bg-emerald-100'} onClick={() => setTikTokConnectionFeedback(null)}>
            {language === 'en' ? 'Dismiss' : 'Ocultar'}
          </Button>
        </div>
      ) : null}

      <Tabs value={workspaceView} onValueChange={(value) => setWorkspaceView(value as CrmWorkspaceView)} className="space-y-4">
        <div className="flex flex-col gap-2.5 rounded-[24px] border border-slate-200 bg-white/90 p-2.5 shadow-[0_18px_40px_-32px_rgba(15,23,42,0.28)] md:flex-row md:items-center md:justify-between">
          <TabsList className="grid h-auto grid-cols-2 rounded-[18px] border border-slate-200 bg-slate-50 p-1 sm:grid-cols-3 lg:grid-cols-7">
            <TabsTrigger value="operations" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">{language === 'en' ? 'Operations' : 'Operación'}</TabsTrigger>
            <TabsTrigger value="chatbots" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">Chatbots</TabsTrigger>
            <TabsTrigger value="google" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">Google</TabsTrigger>
            <TabsTrigger value="marketing" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">Marketing y SEO</TabsTrigger>
            <TabsTrigger value="addons" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">{language === 'en' ? 'Addons' : 'Addons'}</TabsTrigger>
            <TabsTrigger value="metrics" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">KPIs</TabsTrigger>
            <TabsTrigger value="messaging" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">Consumo de mensajería</TabsTrigger>
          </TabsList>
          {workspaceView === 'metrics' ? (
            <p className="px-2 text-[13px] text-slate-500">
              {language === 'en' ? 'Executive panel to review KPIs and define goals by company, branch, or channel.' : 'Panel ejecutivo para revisar KPIs y definir metas por empresa, sede o canal.'}
            </p>
          ) : null}
          {workspaceView === 'addons' ? (
            <p className="px-2 text-[13px] text-slate-500">
              {language === 'en' ? 'Activate extra CRM capabilities as cards and continue with the guided installation only when the company decides to use them.' : 'Activa capacidades extra del CRM como tarjetas y continúa con la instalación guiada solo cuando la empresa decida usarlas.'}
            </p>
          ) : null}
          {workspaceView === 'chatbots' ? (
            <p className="px-2 text-[13px] text-slate-500">
              {language === 'en' ? 'Review which channels can run chatbot automation today and where the advanced studio is configured.' : 'Revisa qué canales pueden ejecutar automatización con chatbot hoy y dónde se configura el studio avanzado.'}
            </p>
          ) : null}
          {workspaceView === 'marketing' ? (
            <p className="px-2 text-[13px] text-slate-500">Conecta inversión, tráfico, posicionamiento y contenido con resultados comerciales reales.</p>
          ) : null}
          {workspaceView === 'google' ? (
            <p className="px-2 text-[13px] text-slate-500">Autoriza y administra Google Ads, Analytics y Search Console de forma independiente.</p>
          ) : null}
          {workspaceView === 'messaging' ? (
            <p className="px-2 text-[13px] text-slate-500">Cuotas comerciales internas de Joinclap por canal y empresa.</p>
          ) : null}
        </div>

        <ChatbotTabPanel
          chatbotsPanelView={chatbotsPanelView}
          setChatbotsPanelView={setChatbotsPanelView}
          selectedChannelId={selectedChannelId}
          setSelectedChannelId={setSelectedChannelId}
          selectedChannel={selectedChannel}
          chatbotChannelSummaries={chatbotChannelSummaries}
          webChatbotStudioChannel={webChatbotStudioChannel}
          selectedChatbotSummary={selectedChatbotSummary}
          selectedIsWebChatbot={selectedIsWebChatbot}
          selectedIsChatbotCapable={selectedIsChatbotCapable}
          selectedChatbotBridge={selectedChatbotBridge}
        />

        <TabsContent value="marketing" className="space-y-4">
          <CrmMarketingSeoTab />
        </TabsContent>

        <TabsContent value="google" className="space-y-4">
          <CrmGoogleChannelConnectors />
        </TabsContent>

        <TabsContent value="addons" className="space-y-4">
          <CrmAddonsMarketplaceCard />
        </TabsContent>

        <TabsContent value="messaging" className="space-y-4">
          <CrmMessagingConsumption />
        </TabsContent>

        <CrmIntegrationsMetricsTab
          language={language}
          metricsExpanded={metricsExpanded}
          setMetricsExpanded={setMetricsExpanded}
          goalTargets={goalTargets}
          setGoalTargets={setGoalTargets}
          goalScopeType={kpiScopeType}
          setGoalScopeType={setKpiScopeType}
          goalScopeCompanyLabel={kpiCompanyName}
          goalScopeSedeLabel={kpiCurrentSede?.nombre || ''}
          goalScopeChannelLabel={selectedChannel?.name || ''}
          goalScopeCampaignLabel={selectedCampaignOption?.label || ''}
          campaignOptions={campaignOptionsForSelectedChannel}
          selectedCampaignScopeId={selectedCampaignScopeId}
          setSelectedCampaignScopeId={setSelectedCampaignScopeId}
          onResetGoalTargets={resetKpiGoals}
          onSaveGoalTargets={saveKpiGoals}
          savingGoalTargets={savingKpiGoals}
          goalTargetsFeedback={kpiGoalsFeedback}
          stats={kpiStats}
          channelAnalytics={channelAnalytics}
          formatCompactNumber={formatCompactNumber}
        />
        <OperationsPanel
          loading={loading}
          language={language}
          deletingChannelId={deletingChannelId}
          updatingChannelId={updatingChannelId}
          channelsTab={channelsTab}
          setChannelsTab={setChannelsTab}
          channels={channels}
          archivedChannels={archivedChannels}
          operationsPanelView={operationsPanelView}
          copiedKey={copiedKey}
          activeAssetTab={activeAssetTab}
          setActiveAssetTab={setActiveAssetTab}
          metaConnectionFeedback={metaConnectionFeedback}
          setMetaConnectionFeedback={setMetaConnectionFeedback}
          metaSelectionFocusTarget={metaSelectionFocusTarget}
          chatbotBuilderDraft={chatbotBuilderDraft}
          webFormBuilderDraft={webFormBuilderDraft}
          metaSelectionDraft={metaSelectionDraft}
          setMetaSelectionDraft={setMetaSelectionDraft}
          floatingPreviewOpen={floatingPreviewOpen}
          setFloatingPreviewOpen={setFloatingPreviewOpen}
          googleSheetsActions={googleSheetsActions}
          selectedChannelUsageStats={selectedChannelUsageStats}
          metaPhoneSelectionRef={metaPhoneSelectionRef}
          metaPageSelectionRef={metaPageSelectionRef}
          metaInstagramSelectionRef={metaInstagramSelectionRef}
          openEditWizard={openEditWizard}
          selectedChannel={selectedChannel}
          endpoint={endpoint}
          selectedSettings={selectedSettings}
          selectedToken={selectedToken}
          selectedBridgeKind={selectedBridgeKind}
          selectedIsBookingBridge={selectedIsBookingBridge}
          selectedGoogleSheetsCsvUrl={selectedGoogleSheetsCsvUrl}
          selectedChatbotEmbedUrl={selectedChatbotEmbedUrl}
          selectedWebFormEmbedUrl={selectedWebFormEmbedUrl}
          selectedChatbotTitle={selectedChatbotTitle}
          selectedChatbotAssistant={selectedChatbotAssistant}
          selectedReadiness={selectedReadiness}
          selectedMeta={selectedMeta}
          selectedMetaGuide={selectedMetaGuide}
          selectedMetaOnboardingChecklist={selectedMetaOnboardingChecklist}
          operationsPanelSwitcher={operationsPanelSwitcher}
          selectedIsPublicWebForm={selectedIsPublicWebForm}
          selectedIsGoogleSheetsBridge={selectedIsGoogleSheetsBridge}
          operationsPanelTitle={operationsPanelTitle}
          operationsPanelTooltip={operationsPanelTooltip}
          assetsPanelTooltip={assetsPanelTooltip}
          snippets={snippets}
          selectedIntegrationGuide={selectedIntegrationGuide}
          copyText={copyText}
          runGoogleSheetsPreview={runGoogleSheetsPreview}
          runGoogleSheetsImport={runGoogleSheetsImport}
          openMetaOnboarding={openMetaOnboarding}
          syncMeta={syncMeta}
          applyMetaSelection={applyMetaSelection}
          tiktokLeadsPanel={tiktokLeadsPanel}
          loadTikTokLeads={loadTikTokLeads}
          syncTikTokLeads={syncTikTokLeads}
          updateChannelStatus={updateChannelStatus}
          setChannelArchived={setChannelArchived}
          openChannelRemoval={openChannelRemoval}
          openWebFormEditor={openWebFormEditor}
          selectedAssetTabs={selectedAssetTabs}
          activeListChannels={activeListChannels}
          disabledListChannels={disabledListChannels}
          selectedChannelStatusMeta={selectedChannelStatusMeta}
          selectedChannelArchivedAt={selectedChannelArchivedAt}
          renderChannelCard={renderChannelCard}
        />
      </Tabs>

      <CrmIntegrationsModals
        saving={saving}
        language={language}
        deletingChannelId={deletingChannelId}
        updatingChannelId={updatingChannelId}
        editingChannelId={editingChannelId}
        deleteCandidate={deleteCandidate}
        setDeleteCandidate={setDeleteCandidate}
        removalStep={removalStep}
        setRemovalStep={setRemovalStep}
        removalError={removalError}
        removalAcceptDataLoss={removalAcceptDataLoss}
        setRemovalAcceptDataLoss={setRemovalAcceptDataLoss}
        createOpen={createOpen}
        setCreateOpen={setCreateOpen}
        wizardStep={wizardStep}
        setWizardStep={setWizardStep}
        copiedKey={copiedKey}
        createForm={createForm}
        setCreateForm={setCreateForm}
        wizardMetaAdvancedOpen={wizardMetaAdvancedOpen}
        setWizardMetaAdvancedOpen={setWizardMetaAdvancedOpen}
        metaOnboardingOpen={metaOnboardingOpen}
        setMetaOnboardingOpen={setMetaOnboardingOpen}
        metaOnboardingState={metaOnboardingState}
        setMetaOnboardingState={setMetaOnboardingState}
        metaOnboardingMessage={metaOnboardingMessage}
        setMetaOnboardingMessage={setMetaOnboardingMessage}
        chatbotBuilderDraft={chatbotBuilderDraft}
        setChatbotBuilderDraft={setChatbotBuilderDraft}
        chatbotBuilderModalOpen={chatbotBuilderModalOpen}
        setChatbotBuilderModalOpen={setChatbotBuilderModalOpen}
        savingChatbotBuilder={savingChatbotBuilder}
        chatbotBuilderPreviewMode={chatbotBuilderPreviewMode}
        setChatbotBuilderPreviewMode={setChatbotBuilderPreviewMode}
        chatbotBuilderPreviewViewport={chatbotBuilderPreviewViewport}
        setChatbotBuilderPreviewViewport={setChatbotBuilderPreviewViewport}
        chatbotBuilderSection={chatbotBuilderSection}
        setChatbotBuilderSection={setChatbotBuilderSection}
        selectedChatbotStageId={selectedChatbotStageId}
        setSelectedChatbotStageId={setSelectedChatbotStageId}
        selectedChatbotConnectionId={selectedChatbotConnectionId}
        setSelectedChatbotConnectionId={setSelectedChatbotConnectionId}
        webFormBuilderDraft={webFormBuilderDraft}
        setWebFormBuilderDraft={setWebFormBuilderDraft}
        webFormBuilderModalOpen={webFormBuilderModalOpen}
        setWebFormBuilderModalOpen={setWebFormBuilderModalOpen}
        savingWebFormBuilder={savingWebFormBuilder}
        setWizardWebFormSection={setWizardWebFormSection}
        wizardChatPreviewMode={wizardChatPreviewMode}
        setWizardChatPreviewMode={setWizardChatPreviewMode}
        wizardChatPreviewViewport={wizardChatPreviewViewport}
        setWizardChatPreviewViewport={setWizardChatPreviewViewport}
        selectedChannel={selectedChannel}
        createPreset={createPreset}
        createIsChatbot={createIsChatbot}
        createIsPublicWebForm={createIsPublicWebForm}
        wizardSupportsPurpose={wizardSupportsPurpose}
        createIsBridge={createIsBridge}
        createUsesWebhook={createUsesWebhook}
        wizardImplementationGuide={wizardImplementationGuide}
        wizardImplementationCards={wizardImplementationCards}
        endpoint={endpoint}
        selectedSettings={selectedSettings}
        selectedBridgeKind={selectedBridgeKind}
        selectedIsBookingBridge={selectedIsBookingBridge}
        selectedChatbotEmbedUrl={selectedChatbotEmbedUrl}
        selectedMeta={selectedMeta}
        wizardMetaChecklist={wizardMetaChecklist}
        selectedMetaOnboardingChecklist={selectedMetaOnboardingChecklist}
        selectedChatbotFlowStage={selectedChatbotFlowStage}
        chatbotCanvasModel={chatbotCanvasModel}
        selectedChatbotConnection={selectedChatbotConnection}
        selectedChatbotConnectionSourceStage={selectedChatbotConnectionSourceStage}
        selectedChatbotConnectionOption={selectedChatbotConnectionOption}
        applyTemplate={applyTemplate}
        quickConnectChannel={quickConnectChannel}
        copyText={copyText}
        launchMetaPopup={launchMetaPopup}
        saveChannel={saveChannel}
        updateChannelStatus={updateChannelStatus}
        setChannelArchived={setChannelArchived}
        openChannelRemoval={openChannelRemoval}
        closeChannelRemoval={closeChannelRemoval}
        deleteChannel={deleteChannel}
        deactivateRemovalCandidate={deactivateRemovalCandidate}
        archiveRemovalCandidate={archiveRemovalCandidate}
        updateChatbotStage={updateChatbotStage}
        addChatbotStage={addChatbotStage}
        addConnectedChatbotStage={addConnectedChatbotStage}
        deleteChatbotStage={deleteChatbotStage}
        moveChatbotStage={moveChatbotStage}
        toggleChatbotStageQuickAction={toggleChatbotStageQuickAction}
        addChatbotResponseOption={addChatbotResponseOption}
        updateChatbotResponseOption={updateChatbotResponseOption}
        removeChatbotResponseOption={removeChatbotResponseOption}
        updateChatbotQuickAction={updateChatbotQuickAction}
        renderWebFormConfigurationSections={renderWebFormConfigurationSections}
        renderChatbotWizardConfigurationSections={renderChatbotWizardConfigurationSections}
        saveSelectedChatbotBuilder={saveSelectedChatbotBuilder}
        saveSelectedWebFormBuilder={saveSelectedWebFormBuilder}
        wizardPreview={wizardPreview}
        deleteCandidateArchived={deleteCandidateArchived}
        removalBusy={removalBusy}
      />
    </div>
  )
}



