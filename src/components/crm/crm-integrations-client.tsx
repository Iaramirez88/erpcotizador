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
    }
  }, [])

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

        <TabsContent value="chatbots" className="space-y-4">
          <Tabs value={chatbotsPanelView} onValueChange={(value) => setChatbotsPanelView(value as ChatbotsPanelView)} className="space-y-4">
            <div className="rounded-[24px] border border-slate-200 bg-white/95 p-2 shadow-[0_18px_42px_-34px_rgba(15,23,42,0.3)]">
              <TabsList className="grid h-auto grid-cols-2 rounded-[18px] border border-slate-200 bg-slate-50 p-1">
                <TabsTrigger value="channels" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">Canales y asociación</TabsTrigger>
                <TabsTrigger value="studio" className="rounded-[14px] px-4 py-2 data-[state=active]:bg-white">Chatbot Studio</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="channels" className="space-y-4">
              <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
                <Card className="rounded-[24px] border-slate-200 bg-white/95 shadow-[0_18px_42px_-34px_rgba(15,23,42,0.3)]">
                  <CardHeader className="border-b border-slate-100 pb-4">
                    <CardTitle>Chatbots por canal</CardTitle>
                    <CardDescription>Selecciona un canal y revisa cómo se relaciona hoy con el chatbot y el inbox CRM.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 p-4">
                    {chatbotChannelSummaries.length === 0 ? <p className="text-sm text-slate-500">Aún no hay canales compatibles para chatbot.</p> : null}
                    {chatbotChannelSummaries.map(({ channel, enabledFlowsCount, runtimeReady, supportLabel, supportDescription }) => {
                      const isSelected = channel.id === selectedChannelId
                      const channelSettings = (channel.settingsJson as Record<string, unknown> | null | undefined) ?? null
                      const bridgeKind = getBridgeKind(channelSettings)

                      return (
                        <button
                          key={channel.id}
                          type="button"
                          onClick={() => setSelectedChannelId(channel.id)}
                          className={isSelected ? 'w-full rounded-[24px] border-2 border-sky-300 bg-sky-50/70 p-4 text-left shadow-sm' : 'w-full rounded-[24px] border border-slate-200 bg-[linear-gradient(180deg,#ffffff,#fbfdff)] p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md'}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{getChannelProviderLabel(channel.provider, bridgeKind)}</p>
                              <p className="mt-1 text-base font-semibold text-slate-950">{channel.name}</p>
                              <p className="mt-1 text-sm leading-6 text-slate-600">{supportDescription}</p>
                            </div>
                            <span className={runtimeReady ? 'rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700' : 'rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700'}>{supportLabel}</span>
                          </div>
                          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">Estado {channel.status}</span>
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">Flujos activos: {enabledFlowsCount}</span>
                            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1">Conversaciones: {channel._count?.conversations ?? 0}</span>
                          </div>
                        </button>
                      )
                    })}
                  </CardContent>
                </Card>

                <Card className="rounded-[24px] border-slate-200 bg-white/95 shadow-[0_18px_42px_-34px_rgba(15,23,42,0.3)]">
                  <CardHeader className="border-b border-slate-100 pb-4">
                    <CardTitle>Asociación del canal</CardTitle>
                    <CardDescription>Diagnóstico operativo del canal seleccionado y su cruce real con el chatbot.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 p-4">
                    {!selectedChannel ? <p className="text-sm text-slate-500">Selecciona un canal para revisar su estado de chatbot.</p> : null}
                    {selectedChannel ? (
                      <>
                        <div className={selectedIsWebChatbot ? 'rounded-[24px] border border-emerald-200 bg-emerald-50/70 p-4' : selectedIsChatbotCapable ? 'rounded-[24px] border border-amber-200 bg-amber-50/70 p-4' : 'rounded-[24px] border border-slate-200 bg-slate-50 p-4'}>
                          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{getChannelProviderLabel(selectedChannel.provider, selectedChatbotBridge)}</p>
                          <p className="mt-1 text-xl font-semibold text-slate-950">{selectedChannel.name}</p>
                          <p className="mt-2 text-sm leading-6 text-slate-600">{selectedChatbotSummary?.supportDescription || 'Este canal no participa en el modelo actual de chatbot; úsalo desde Operación para webhooks, formularios o bridges.'}</p>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-2xl border border-slate-200 bg-white p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Asociación actual</p>
                            <p className="mt-2 text-sm text-slate-700">{selectedIsWebChatbot ? 'El canal usa su propia configuración de Chatbot Studio y ya puede operar como embed web con inbox CRM.' : selectedIsChatbotCapable ? `Este canal se cruza operativamente con el chatbot, pero la edición del flujo se hace desde ${webChatbotStudioChannel?.name ?? 'un canal WEB_CHATBOT'} y la ejecución automática inbound social en producción todavía no está completa.` : 'Este canal no depende de Chatbot Studio para operar.'}</p>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-white p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Siguiente paso</p>
                            <p className="mt-2 text-sm text-slate-700">{selectedIsWebChatbot ? 'Puedes abrir Chatbot Studio para editar branding, flujo y handoff del canal web.' : selectedIsChatbotCapable ? 'Puedes mantener este canal capturando y enroutando conversaciones, pero la automatización social productiva aún depende del runtime omnicanal.' : 'Gestiona este canal desde la pestaña Operación.'}</p>
                          </div>
                        </div>
                      </>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="studio" className="space-y-4">
              <Card className="rounded-[24px] border-slate-200 bg-white/95 shadow-[0_18px_42px_-34px_rgba(15,23,42,0.3)]">
                <CardHeader className="border-b border-slate-100 pb-4">
                  <CardTitle>Chatbot Studio</CardTitle>
                  <CardDescription>Acceso central al flujo maestro del chatbot web y claridad de qué canal lo publica hoy.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 p-4">
                  {webChatbotStudioChannel ? (
                    <>
                      <div className="rounded-[24px] border border-emerald-200 bg-emerald-50/70 p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Canal que publica el studio</p>
                        <p className="mt-1 text-xl font-semibold text-slate-950">{webChatbotStudioChannel.name}</p>
                        <p className="mt-2 text-sm leading-6 text-slate-600">Este es el canal WEB_CHATBOT desde donde hoy se diseña y ejecuta el flujo maestro del chatbot en producción.</p>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200 bg-white p-4">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Qué controlas aquí</p>
                          <p className="mt-2 text-sm text-slate-700">Flujo, branding, handoff, disparadores, pausas, launcher y comportamiento del chatbot web embebido.</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white p-4">
                          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Relación con redes sociales</p>
                          <p className="mt-2 text-sm text-slate-700">Instagram, Facebook, Messenger y WhatsApp pueden cruzarse con el modelo conversacional, pero hoy no ejecutan ese flujo con la misma paridad productiva del canal web.</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild className="rounded-xl">
                          <Link href={`/dashboard/crm/chatbot?channelId=${webChatbotStudioChannel.id}`}>Abrir Chatbot Studio</Link>
                        </Button>
                        <Button asChild variant="outline" className="rounded-xl">
                          <Link href={`/dashboard/crm/integraciones?channelId=${webChatbotStudioChannel.id}`}>Ver canal del Studio</Link>
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="rounded-[24px] border border-dashed border-amber-300 bg-white p-5 text-sm leading-6 text-slate-600">
                      Todavía no existe un canal WEB_CHATBOT creado para esta empresa. Por eso no aparece un Studio funcional aquí. Primero crea el canal web y luego vuelve a esta subpestaña.
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </TabsContent>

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
      <TabsContent value="operations" className="space-y-4">
        <TooltipProvider delayDuration={150}>
        <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="rounded-[24px] border-slate-200 bg-white/95 shadow-[0_18px_42px_-34px_rgba(15,23,42,0.3)]">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle>{language === 'en' ? 'Configured channels' : 'Canales configurados'}</CardTitle>
            <CardDescription>{language === 'en' ? 'Select a channel to view assets, webhooks, and bridges ready to copy.' : 'Selecciona un canal para ver assets, webhooks y bridges listos para copiar.'}</CardDescription>
          </CardHeader>
          <CardContent className="max-h-[72vh] overflow-y-auto p-3 md:p-4 xl:max-h-[calc(100vh-19rem)]">
            {loading ? <p className="text-sm text-muted-foreground">{language === 'en' ? 'Loading channels...' : 'Cargando canales...'}</p> : null}
            <Tabs value={channelsTab} onValueChange={(value) => setChannelsTab(value as ChannelListTab)} className="space-y-3">
              <TabsList className="grid h-auto w-full grid-cols-3 rounded-[16px] border border-slate-200 bg-slate-50 p-1">
                <TabsTrigger value="active" className="rounded-[12px] px-2 py-1.5 text-xs data-[state=active]:bg-white">
                  {language === 'en' ? 'Channels' : 'Canales'}
                  <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{activeListChannels.length}</span>
                </TabsTrigger>
                <TabsTrigger value="disabled" className="rounded-[12px] px-2 py-1.5 text-xs data-[state=active]:bg-white">
                  {language === 'en' ? 'Disabled' : 'Desactivados'}
                  <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{disabledListChannels.length}</span>
                </TabsTrigger>
                <TabsTrigger value="archived" className="rounded-[12px] px-2 py-1.5 text-xs data-[state=active]:bg-white">
                  {language === 'en' ? 'Archived' : 'Archivados'}
                  <span className="ml-1.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">{archivedChannels.length}</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="active" className="mt-0 space-y-2.5">
                {!loading && activeListChannels.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/80 p-5 text-sm text-slate-500">
                    {language === 'en' ? 'There are no operating channels yet. Create one from a template and the CRM will be ready for an immediate demo.' : 'Aún no hay canales operativos. Crea uno desde plantilla y el CRM quedará listo para demo inmediata.'}
                  </div>
                ) : null}
                {activeListChannels.map(renderChannelCard)}
              </TabsContent>

              <TabsContent value="disabled" className="mt-0 space-y-2.5">
                {!loading && disabledListChannels.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/80 p-5 text-sm text-slate-500">
                    {language === 'en' ? 'No channels are disabled right now.' : 'No hay canales desactivados por ahora.'}
                  </div>
                ) : null}
                {disabledListChannels.map(renderChannelCard)}
              </TabsContent>

              <TabsContent value="archived" className="mt-0 space-y-2.5">
                {!loading && archivedChannels.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/80 p-5 text-sm text-slate-500">
                    {language === 'en' ? 'No archived channels. Archived channels keep their history but stay out of the operating list.' : 'No hay canales archivados. Un canal archivado conserva su histórico y sale del panel operativo.'}
                  </div>
                ) : null}
                {archivedChannels.map(renderChannelCard)}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <div className="space-y-5">
          {selectedChannel && operationsPanelView !== 'assets' ? (
            <Card className="rounded-[24px] border-slate-200 bg-white/95 shadow-[0_18px_42px_-34px_rgba(15,23,42,0.3)]">
              <CardHeader className="border-b border-slate-100 pb-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <SectionTitleWithTooltip title={operationsPanelTitle} tooltip={operationsPanelTooltip} />
                  </div>
                  {operationsPanelSwitcher}
                </div>
              </CardHeader>
              <CardContent className="space-y-4 p-4 md:p-5">
                {operationsPanelView === 'preview' ? (
                  <div className={`rounded-[26px] border p-5 ${channelTone(selectedChannel.provider, selectedBridgeKind)}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{getChannelProviderLabel(selectedChannel.provider, selectedBridgeKind)}</p>
                        <h3 className="mt-2 text-2xl font-semibold text-slate-950">{selectedChannel.name}</h3>
                        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{providerSummary(selectedChannel.provider, selectedBridgeKind as CrmBridgeKind)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${selectedChannelStatusMeta?.className ?? 'border-slate-200 bg-white/85 text-slate-700'}`}>{selectedChannelStatusMeta?.label ?? selectedChannel.status}</span>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full bg-white/85 text-slate-600 hover:bg-white hover:text-slate-900">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-60 rounded-2xl">
                            <DropdownMenuItem onSelect={() => selectedChannel.provider === 'WEB_CHATBOT' ? openEditWizard(selectedChannel, { forceWizard: true }) : openEditWizard(selectedChannel)}>
                              {selectedChannel.provider === 'WEB_CHATBOT'
                                ? (language === 'en' ? 'Edit channel setup' : 'Editar configuración')
                                : (language === 'en' ? 'Edit channel' : 'Editar canal')}
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => void copyText('selected-endpoint-top', endpoint)}>
                              {copiedKey === 'selected-endpoint-top' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy endpoint' : 'Copiar endpoint')}
                            </DropdownMenuItem>
                            {selectedChannel.provider === 'WEB_CHATBOT' ? (
                              <DropdownMenuItem asChild>
                                <Link href={`/dashboard/crm/chatbot?channelId=${selectedChannel.id}`}>
                                  {language === 'en' ? 'Open Chatbot Studio' : 'Abrir Chatbot Studio'}
                                </Link>
                              </DropdownMenuItem>
                            ) : null}
                            {selectedChannel.provider === 'WEB_CHATBOT' && selectedChatbotEmbedUrl ? (
                              <DropdownMenuItem asChild>
                                <Link href={selectedChatbotEmbedUrl}>
                                  {language === 'en' ? 'View iframe' : 'Ver iframe'}
                                </Link>
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuSeparator />
                            {!channelIsArchived(selectedChannel) && selectedChannel.status === 'TESTING' ? (
                              <DropdownMenuItem onSelect={() => void updateChannelStatus(selectedChannel.id, 'ACTIVE')} disabled={updatingChannelId === selectedChannel.id}>
                                {language === 'en' ? 'Activate channel' : 'Activar canal'}
                              </DropdownMenuItem>
                            ) : null}
                            {!channelIsArchived(selectedChannel) && selectedChannel.status !== 'DISABLED' ? (
                              <DropdownMenuItem onSelect={() => void updateChannelStatus(selectedChannel.id, 'DISABLED')} disabled={updatingChannelId === selectedChannel.id}>
                                {language === 'en' ? 'Deactivate channel' : 'Desactivar canal'}
                              </DropdownMenuItem>
                            ) : null}
                            {!channelIsArchived(selectedChannel) && selectedChannel.status === 'DISABLED' ? (
                              <>
                                <DropdownMenuItem onSelect={() => void updateChannelStatus(selectedChannel.id, 'TESTING')} disabled={updatingChannelId === selectedChannel.id}>
                                  {language === 'en' ? 'Reactivate in testing' : 'Reactivar en pruebas'}
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => void setChannelArchived(selectedChannel.id, true)} disabled={updatingChannelId === selectedChannel.id}>
                                  {language === 'en' ? 'Archive channel' : 'Archivar canal'}
                                </DropdownMenuItem>
                              </>
                            ) : null}
                            {channelIsArchived(selectedChannel) ? (
                              <DropdownMenuItem onSelect={() => void setChannelArchived(selectedChannel.id, false)} disabled={updatingChannelId === selectedChannel.id}>
                                {language === 'en' ? 'Restore channel' : 'Restaurar canal'}
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-rose-700 focus:text-rose-700" onSelect={() => openChannelRemoval(selectedChannel)} disabled={deletingChannelId === selectedChannel.id || updatingChannelId === selectedChannel.id}>
                              {deletingChannelId === selectedChannel.id ? (language === 'en' ? 'Deleting...' : 'Eliminando...') : (language === 'en' ? 'Delete channel' : 'Eliminar canal')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border border-white/70 bg-white/85 p-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Captures' : 'Capturas'}</p>
                        <p className="mt-2 text-2xl font-semibold text-slate-950">{selectedChannel._count?.captures ?? 0}</p>
                      </div>
                      <div className="rounded-2xl border border-white/70 bg-white/85 p-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Conversations' : 'Conversaciones'}</p>
                        <p className="mt-2 text-2xl font-semibold text-slate-950">{selectedChannel._count?.conversations ?? 0}</p>
                      </div>
                      <div className="rounded-2xl border border-white/70 bg-white/85 p-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Last webhook' : 'Último webhook'}</p>
                        <p className="mt-2 text-sm font-semibold text-slate-950">{formatDate(selectedChannel.lastWebhookAt, language)}</p>
                      </div>
                    </div>

                    <CrmBridgeDiagnostics channelId={selectedChannel.id} />

                    {channelIsArchived(selectedChannel) ? (
                      <div className="mt-5 rounded-2xl border border-slate-300 bg-white/90 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">{language === 'en' ? 'Archived channel' : 'Canal archivado'}</p>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                          {language === 'en'
                            ? `This channel was archived${selectedChannelArchivedAt ? ` on ${formatChannelArchiveDate(selectedChannelArchivedAt, language)}` : ''} and stays out of daily operation. Its history is preserved and you can restore it whenever you want.`
                            : `Este canal se archivó${selectedChannelArchivedAt ? ` el ${formatChannelArchiveDate(selectedChannelArchivedAt, language)}` : ''} y queda fuera de la operación diaria. Su historial se conserva y puedes restaurarlo cuando quieras.`}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button className="rounded-xl" onClick={() => void setChannelArchived(selectedChannel.id, false)} disabled={updatingChannelId === selectedChannel.id}>
                            {language === 'en' ? 'Restore channel' : 'Restaurar canal'}
                          </Button>
                          <Button className="rounded-xl" variant="outline" onClick={() => openChannelRemoval(selectedChannel)} disabled={deletingChannelId === selectedChannel.id || updatingChannelId === selectedChannel.id}>
                            {language === 'en' ? 'Delete permanently' : 'Eliminar definitivamente'}
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {selectedChannel.provider === 'WEB_CHATBOT' && selectedChatbotEmbedUrl ? (
                      <div className="mt-5 rounded-2xl border border-emerald-200 bg-white/85 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">{language === 'en' ? 'Real chatbot preview' : 'Preview del chatbot real'}</p>
                            <p className="mt-2 text-sm leading-6 text-slate-600">{language === 'en' ? 'This preview shows the real iframe and, separately, the launcher settings used by the floating widget. In pure iframe mode the launcher does not render.' : 'Este preview muestra el iframe real y, por separado, la configuración del launcher usada por el widget flotante. En modo iframe puro el launcher no se renderiza.'}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button asChild className="rounded-xl">
                              <Link href={`/dashboard/crm/chatbot?channelId=${selectedChannel.id}`}>{language === 'en' ? 'Open Chatbot Studio' : 'Abrir Chatbot Studio'}</Link>
                            </Button>
                            <Button className="rounded-xl" variant="outline" onClick={() => void copyText('preview-chatbot-url', selectedChatbotEmbedUrl)}>
                              {copiedKey === 'preview-chatbot-url' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy URL' : 'Copiar URL')}
                            </Button>
                            <Button asChild className="rounded-xl" variant="outline"><Link href={selectedChatbotEmbedUrl}>{language === 'en' ? 'Open demo' : 'Abrir demo'}</Link></Button>
                          </div>
                        </div>
                        <div className="mt-4 overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.12)]">
                          <iframe
                            src={selectedChatbotEmbedUrl}
                            title={language === 'en' ? 'Real chatbot preview' : 'Preview real del chatbot'}
                            className="block w-full"
                            style={{ minHeight: '360px', height: `${normalizePixelValue(getIframeHeight(selectedSettings), '720')}px`, border: 0, background: getBackgroundColor(selectedSettings) }}
                            loading="lazy"
                            referrerPolicy="strict-origin-when-cross-origin"
                          />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button className="rounded-xl" variant="outline" onClick={() => void copyText('preview-chatbot-iframe', snippets?.chatbotIframe || '')}>
                            {copiedKey === 'preview-chatbot-iframe' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy iframe' : 'Copiar iframe')}
                          </Button>
                          <Button asChild className="rounded-xl" variant="outline"><Link href="/dashboard/crm/chatbot">{language === 'en' ? 'View chatbot panel' : 'Ver panel chatbot'}</Link></Button>
                        </div>
                      </div>
                    ) : null}

                    {selectedIsPublicWebForm && selectedWebFormEmbedUrl ? (
                      <div className="mt-5 rounded-2xl border border-sky-200 bg-white/85 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">{selectedIsBookingBridge ? (language === 'en' ? 'Real booking preview' : 'Preview de la agenda real') : (language === 'en' ? 'Real web form preview' : 'Preview del formulario web real')}</p>
                            <p className="mt-2 text-sm leading-6 text-slate-600">{selectedIsBookingBridge ? (language === 'en' ? 'This view loads the real channel iframe to validate day and time selection exactly as the end user will see it.' : 'Esta vista carga el iframe real del canal para validar la selección de día y hora tal como la verá el usuario final.') : (language === 'en' ? 'This preview is built from the current channel configuration and reflects how the embedded iframe will look.' : 'Este preview se construye con la configuración actual del canal y refleja cómo se verá el iframe embebido.')}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button className="rounded-xl" onClick={() => openWebFormEditor()}>
                              {selectedIsBookingBridge ? (language === 'en' ? 'Edit booking flow' : 'Editar agenda') : (language === 'en' ? 'Edit builder' : 'Editar constructor')}
                            </Button>
                            <Button className="rounded-xl" variant="outline" onClick={() => void copyText('preview-web-form-url', selectedWebFormEmbedUrl)}>
                              {copiedKey === 'preview-web-form-url' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy URL' : 'Copiar URL')}
                            </Button>
                            <Button asChild className="rounded-xl" variant="outline"><Link href={selectedWebFormEmbedUrl}>{language === 'en' ? 'Open demo' : 'Abrir demo'}</Link></Button>
                          </div>
                        </div>
                        <div className="mt-4">
                          {selectedIsBookingBridge ? (
                            <div className="space-y-4">
                              {renderBookingPreviewLegend()}
                              <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-slate-50 shadow-sm">
                                <div className="border-b border-slate-200 bg-white px-4 py-3 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                                  {language === 'en' ? 'Real embedded channel demo' : 'Demo embebida real del canal'}
                                </div>
                                <iframe
                                  src={selectedWebFormEmbedUrl}
                                  title={`Preview agenda ${selectedChannel.name}`}
                                  className="h-[720px] w-full bg-white xl:h-[760px]"
                                  loading="lazy"
                                />
                              </div>
                            </div>
                          ) : renderWebFormPreview(webFormBuilderDraft)}
                        </div>
                      </div>
                    ) : null}

                    {selectedIsGoogleSheetsBridge && snippets ? (
                      <div className="mt-5 rounded-2xl border border-emerald-200 bg-white/90 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">{language === 'en' ? 'Operational Google Sheets' : 'Google Sheets operativo'}</p>
                            <p className="mt-2 text-sm leading-6 text-slate-600">{language === 'en' ? 'Here you can validate the sheet, import rows into the CRM, and download the exported CSV without leaving the technical studio.' : 'Aquí mismo puedes validar la hoja, importar filas al CRM y descargar el CSV exportado del canal sin irte al studio técnico.'}</p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button className="rounded-xl border-emerald-200 bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => void runGoogleSheetsPreview()} disabled={googleSheetsActions.loadingPreview || googleSheetsActions.loadingImport}>
                              <Eye className="mr-2 h-4 w-4" />
                              {googleSheetsActions.loadingPreview ? (language === 'en' ? 'Testing sheet...' : 'Probando hoja...') : (language === 'en' ? 'Run preview' : 'Probar preview')}
                            </Button>
                            <Button variant="outline" className="rounded-xl border-emerald-200 text-emerald-800 hover:bg-emerald-50" onClick={() => void runGoogleSheetsImport()} disabled={googleSheetsActions.loadingImport || googleSheetsActions.loadingPreview}>
                              <Upload className="mr-2 h-4 w-4" />
                              {googleSheetsActions.loadingImport ? (language === 'en' ? 'Importing...' : 'Importando...') : (language === 'en' ? 'Import now' : 'Importar ahora')}
                            </Button>
                            <Button asChild variant="outline" className="rounded-xl border-slate-200 bg-white">
                              <Link href={snippets.googleSheetsExport}>
                                <Download className="mr-2 h-4 w-4" />
                                {language === 'en' ? 'Export CSV' : 'Exportar CSV'}
                              </Link>
                            </Button>
                          </div>
                        </div>

                        <div className="mt-4 grid gap-3 md:grid-cols-3">
                          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-emerald-700">{language === 'en' ? 'Connected source' : 'Origen conectado'}</p>
                            <p className="mt-2 break-all text-sm font-semibold text-slate-950">{selectedGoogleSheetsCsvUrl || (language === 'en' ? 'Set CSV URL or spreadsheet ID' : 'Configura URL CSV o spreadsheet ID')}</p>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-white p-3">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Last preview' : 'Último preview'}</p>
                            <p className="mt-2 text-2xl font-semibold text-slate-950">{googleSheetsActions.previewResult?.totalRows ?? '—'}</p>
                            <p className="mt-1 text-xs text-slate-500">{language === 'en' ? 'rows detected in the sheet' : 'filas detectadas en la hoja'}</p>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-white p-3">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Last import' : 'Última importación'}</p>
                            <p className="mt-2 text-2xl font-semibold text-slate-950">{googleSheetsActions.importResult?.importedRows ?? '—'}</p>
                            <p className="mt-1 text-xs text-slate-500">{language === 'en' ? 'rows imported into the CRM' : 'filas importadas al CRM'}</p>
                          </div>
                        </div>

                        {googleSheetsActions.error ? (
                          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-sm text-rose-700">
                            {googleSheetsActions.error}
                          </div>
                        ) : null}

                        {googleSheetsActions.previewResult ? (
                          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">{language === 'en' ? 'Preview loaded' : 'Preview cargado'}</p>
                                <p className="text-xs leading-5 text-slate-500">Headers: {googleSheetsActions.previewResult.headers.join(' · ') || (language === 'en' ? 'no headers detected' : 'sin headers detectados')}</p>
                              </div>
                              <Button variant="outline" className="rounded-xl" onClick={() => void copyText('google-sheets-preview-url', snippets.googleSheetsPreview)}>
                                {copiedKey === 'google-sheets-preview-url' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy preview endpoint' : 'Copiar endpoint preview')}
                              </Button>
                            </div>
                            <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                              <table className="min-w-full text-left text-xs text-slate-600">
                                <thead className="bg-slate-50 text-slate-500">
                                  <tr>
                                    <th className="px-3 py-2 font-semibold">{language === 'en' ? 'Row' : 'Fila'}</th>
                                    <th className="px-3 py-2 font-semibold">{language === 'en' ? 'Name' : 'Nombre'}</th>
                                    <th className="px-3 py-2 font-semibold">Email</th>
                                    <th className="px-3 py-2 font-semibold">{language === 'en' ? 'Phone' : 'Teléfono'}</th>
                                    <th className="px-3 py-2 font-semibold">{language === 'en' ? 'Product' : 'Producto'}</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {googleSheetsActions.previewResult.preview.slice(0, 5).map((row, index) => (
                                    <tr key={`${String(row.rowNumber ?? index)}-${index}`} className="border-t border-slate-100">
                                      <td className="px-3 py-2 font-medium text-slate-900">{String(row.rowNumber ?? '—')}</td>
                                      <td className="px-3 py-2">{String(row.nombre ?? '—')}</td>
                                      <td className="px-3 py-2">{String(row.email ?? '—')}</td>
                                      <td className="px-3 py-2">{String(row.telefono ?? '—')}</td>
                                      <td className="px-3 py-2">{String(row.producto ?? '—')}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ) : null}

                        {googleSheetsActions.importResult ? (
                          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                            <p className="text-sm font-semibold text-emerald-900">{language === 'en' ? 'Import executed' : 'Importación ejecutada'}</p>
                            <div className="mt-3 grid gap-3 sm:grid-cols-4">
                              <div className="rounded-2xl border border-white/80 bg-white/85 p-3"><p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Processed' : 'Procesadas'}</p><p className="mt-2 text-xl font-semibold text-slate-950">{googleSheetsActions.importResult.processedRows}</p></div>
                              <div className="rounded-2xl border border-white/80 bg-white/85 p-3"><p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Imported' : 'Importadas'}</p><p className="mt-2 text-xl font-semibold text-slate-950">{googleSheetsActions.importResult.importedRows}</p></div>
                              <div className="rounded-2xl border border-white/80 bg-white/85 p-3"><p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Skipped' : 'Omitidas'}</p><p className="mt-2 text-xl font-semibold text-slate-950">{googleSheetsActions.importResult.skippedRows}</p></div>
                              <div className="rounded-2xl border border-white/80 bg-white/85 p-3"><p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Opportunities' : 'Oportunidades'}</p><p className="mt-2 text-xl font-semibold text-slate-950">{googleSheetsActions.importResult.opportunitiesCreated}</p></div>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                  <div className="space-y-4">
                    {operationsPanelView === 'readiness' ? (
                      <div className="rounded-[26px] border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{language === 'en' ? 'Readiness checklist' : 'Checklist de readiness'}</p>
                        {selectedReadiness ? (
                          <div className="mt-4 space-y-4">
                            {[
                              { title: language === 'en' ? 'Configured' : 'Configurado', items: selectedReadiness.configured },
                              { title: language === 'en' ? 'Ready for demo' : 'Listo para demo', items: selectedReadiness.demo },
                              { title: language === 'en' ? 'Ready for production' : 'Listo para producción', items: selectedReadiness.production },
                            ].map((group) => (
                              <div key={group.title} className="space-y-2">
                                <p className="text-sm font-semibold text-slate-900">{group.title}</p>
                                {group.items.map((item) => (
                                  <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2">
                                    <span className={item.done ? 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700' : 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700'}>{item.done ? 'OK' : '!'}</span>
                                    <div>
                                      <p className="text-sm font-medium text-slate-900">{item.label}</p>
                                      <p className="text-xs leading-5 text-slate-500">{item.hint}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {usesMetaProvider(selectedChannel.provider) ? (
                      <div className="rounded-[26px] border border-sky-200 bg-sky-50/60 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">{language === 'en' ? 'Real Meta connection' : 'Conexión real con Meta'}</p>
                        <div className="mt-4 rounded-2xl border border-sky-200 bg-white/80 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{language === 'en' ? 'Guided onboarding' : 'Onboarding guiado'}</p>
                              <p className="mt-1 text-sm leading-6 text-slate-600">{language === 'en' ? 'Launch the flow in a controlled window, return automatically to the panel, and finish the asset selection right here.' : 'Lanza el flujo en una ventana controlada, vuelve al panel automáticamente y termina aquí mismo la selección del activo.'}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {selectedMeta.hasConnection ? (
                                <Button type="button" variant="outline" className="rounded-xl" onClick={() => void syncMeta(selectedChannel.id)} disabled={updatingChannelId === selectedChannel.id}>
                                  {language === 'en' ? 'Sync Meta' : 'Sincronizar Meta'}
                                </Button>
                              ) : null}
                              <Button type="button" className="rounded-xl bg-[#1877f2] text-white hover:bg-[#166fe0]" onClick={() => openMetaOnboarding(selectedChannel)}>
                                {(() => {
                                  const MetaConnectIcon = getMetaConnectBrandIcon(selectedChannel.provider)
                                  return <MetaConnectIcon className="mr-2 h-4 w-4" />
                                })()}
                                {getMetaConnectActionCopy(selectedChannel.provider, selectedMeta.hasConnection, language)}
                              </Button>
                            </div>
                          </div>
                          <div className="mt-4 grid gap-2">
                            {selectedMetaOnboardingChecklist.map((item) => (
                              <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 px-3 py-2">
                                <span className={item.done ? 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-700' : 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-700'}>{item.done ? 'OK' : '!'}</span>
                                <div>
                                  <p className="text-sm font-medium text-slate-900">{item.label}</p>
                                  <p className="text-xs leading-5 text-slate-500">{item.hint}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                        {metaConnectionFeedback ? (
                          <div className={metaConnectionFeedback.status === 'error' ? 'mt-4 flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-3 text-sm text-rose-900' : 'mt-4 flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-900'}>
                            <p>{metaConnectionFeedback.message}</p>
                            <Button type="button" variant="ghost" className={metaConnectionFeedback.status === 'error' ? 'h-auto rounded-lg px-2 py-1 text-xs text-rose-800 hover:bg-rose-100' : 'h-auto rounded-lg px-2 py-1 text-xs text-emerald-800 hover:bg-emerald-100'} onClick={() => setMetaConnectionFeedback(null)}>
                              {language === 'en' ? 'Hide' : 'Ocultar'}
                            </Button>
                          </div>
                        ) : null}
                        {selectedMeta.hasConnection ? (
                          <div className="mt-4 space-y-3 text-sm text-slate-700">
                            <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Connected account:' : 'Cuenta conectada:'}</span> {selectedMeta.connectedUserName || (language === 'en' ? 'Meta connected' : 'Meta conectada')}</p>
                            <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Connected:' : 'Conectado:'}</span> {formatDate(selectedMeta.connectedAt, language)}</p>
                            <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Last sync:' : 'Última sincronización:'}</span> {formatDate(selectedMeta.lastSyncAt, language)}</p>
                            <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Token expires:' : 'Expira token:'}</span> {formatDate(selectedMeta.tokenExpiresAt, language)}</p>
                            {selectedMetaGuide ? (
                              <div className={selectedMetaGuide.tone === 'amber' ? 'rounded-2xl border border-amber-200 bg-amber-50/90 p-3 text-amber-900' : 'rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3 text-emerald-900'}>
                                <p className="font-semibold">{selectedMetaGuide.title}</p>
                                <p className="mt-1 text-sm leading-6">{selectedMetaGuide.description}</p>
                              </div>
                            ) : null}
                            {selectedChannel.provider === 'WHATSAPP_CLOUD' || selectedChannel.provider === 'WHATSAPP_SANDBOX' ? (
                              <div ref={metaPhoneSelectionRef} className={metaSelectionFocusTarget === 'phone' ? 'grid gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50/90 p-3 shadow-[0_0_0_4px_rgba(16,185,129,0.12)] transition' : 'grid gap-2 rounded-2xl border border-sky-200 bg-white/70 p-3 transition'}>
                                <Label>{language === 'en' ? 'Synced number' : 'Número sincronizado'}</Label>
                                <Select value={metaSelectionDraft.selectedPhoneNumberId || '__none__'} onValueChange={(value) => setMetaSelectionDraft((current) => ({ ...current, selectedPhoneNumberId: value === '__none__' ? '' : value }))}>
                                  <SelectTrigger className="h-10 rounded-xl bg-white"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="__none__">{language === 'en' ? 'Select a number' : 'Selecciona un número'}</SelectItem>
                                    {selectedMeta.whatsappAssets.map((item) => (
                                      <SelectItem key={item.phoneNumberId} value={item.phoneNumberId}>
                                        {item.displayPhoneNumber || item.phoneNumberId} · {item.wabaName}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Button className="rounded-xl" variant="outline" onClick={() => void applyMetaSelection(selectedChannel)} disabled={updatingChannelId === selectedChannel.id || !metaSelectionDraft.selectedPhoneNumberId}>
                                  {language === 'en' ? 'Apply active number' : 'Aplicar número activo'}
                                </Button>
                              </div>
                            ) : null}
                            {selectedChannel.provider === 'FACEBOOK_PAGE' || selectedChannel.provider === 'MESSENGER' ? (
                              <div ref={metaPageSelectionRef} className={metaSelectionFocusTarget === 'page' ? 'grid gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50/90 p-3 shadow-[0_0_0_4px_rgba(16,185,129,0.12)] transition' : 'grid gap-2 rounded-2xl border border-sky-200 bg-white/70 p-3 transition'}>
                                <Label>{language === 'en' ? 'Synced page' : 'Página sincronizada'}</Label>
                                <Select value={metaSelectionDraft.selectedPageId || '__none__'} onValueChange={(value) => setMetaSelectionDraft((current) => ({ ...current, selectedPageId: value === '__none__' ? '' : value }))}>
                                  <SelectTrigger className="h-10 rounded-xl bg-white"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="__none__">{language === 'en' ? 'Select a page' : 'Selecciona una página'}</SelectItem>
                                    {selectedMeta.pages.map((item) => (
                                      <SelectItem key={item.pageId} value={item.pageId}>{item.pageName}</SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Button className="rounded-xl" variant="outline" onClick={() => void applyMetaSelection(selectedChannel)} disabled={updatingChannelId === selectedChannel.id || !metaSelectionDraft.selectedPageId}>
                                  {language === 'en' ? 'Apply active page' : 'Aplicar página activa'}
                                </Button>
                              </div>
                            ) : null}
                            {selectedChannel.provider === 'INSTAGRAM_DM' ? (
                              <div ref={metaInstagramSelectionRef} className={metaSelectionFocusTarget === 'instagram' ? 'grid gap-2 rounded-2xl border-2 border-emerald-300 bg-emerald-50/90 p-3 shadow-[0_0_0_4px_rgba(16,185,129,0.12)] transition' : 'grid gap-2 rounded-2xl border border-sky-200 bg-white/70 p-3 transition'}>
                                <Label>{language === 'en' ? 'Synced Instagram account' : 'Cuenta de Instagram sincronizada'}</Label>
                                <Select value={metaSelectionDraft.selectedInstagramAccountId || '__none__'} onValueChange={(value) => {
                                  const nextValue = value === '__none__' ? '' : value
                                  const relatedPage = selectedMeta.pages.find((item) => item.instagramAccountId === nextValue)
                                  setMetaSelectionDraft((current) => ({
                                    ...current,
                                    selectedInstagramAccountId: nextValue,
                                    selectedPageId: relatedPage?.pageId || current.selectedPageId,
                                  }))
                                }}>
                                  <SelectTrigger className="h-10 rounded-xl bg-white"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="__none__">{language === 'en' ? 'Select an account' : 'Selecciona una cuenta'}</SelectItem>
                                    {selectedMeta.pages.filter((item) => item.instagramAccountId).map((item) => (
                                      <SelectItem key={item.instagramAccountId} value={item.instagramAccountId || item.pageId}>
                                        @{item.instagramUsername || item.instagramName || item.instagramAccountId}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Button className="rounded-xl" variant="outline" onClick={() => void applyMetaSelection(selectedChannel)} disabled={updatingChannelId === selectedChannel.id || !metaSelectionDraft.selectedInstagramAccountId}>
                                  {language === 'en' ? 'Apply active account' : 'Aplicar cuenta activa'}
                                </Button>
                              </div>
                            ) : null}
                            {selectedChannel.provider === 'WHATSAPP_CLOUD' || selectedChannel.provider === 'WHATSAPP_SANDBOX' ? (
                              <>
                                {(() => {
                                  const mode = getWhatsAppConnectionMode(selectedSettings)
                                  const modeSummary = getWhatsAppConnectionModeSummary(mode, language)
                                  const pricingRows = getWhatsAppApproxPricingRows(language)
                                  return (
                                    <div className="mb-4 space-y-3 rounded-3xl border border-slate-200 bg-slate-50/80 p-4">
                                      <div>
                                        <p className="text-sm font-semibold text-slate-900">{language === 'en' ? 'WhatsApp operating model' : 'Modelo operativo de WhatsApp'}</p>
                                        <p className="mt-1 text-xs leading-5 text-slate-600">{modeSummary.summary}</p>
                                      </div>
                                      <div className="grid gap-3 md:grid-cols-2">
                                        <div className={mode === 'CRM_ONLY' ? 'rounded-2xl border border-emerald-200 bg-emerald-50 p-3' : 'rounded-2xl border border-slate-200 bg-white p-3'}>
                                          <p className="text-sm font-semibold text-slate-900">{language === 'en' ? 'CRM only' : 'Solo CRM'}</p>
                                          <p className="mt-1 text-xs leading-5 text-slate-600">{language === 'en' ? 'Recommended when the team will answer from the CRM inbox and wants the cleanest control.' : 'Recomendado cuando el equipo va a responder desde el inbox del CRM y quiere el control más limpio.'}</p>
                                        </div>
                                        <div className={mode === 'HYBRID_CRM_PHONE' ? 'rounded-2xl border border-amber-200 bg-amber-50 p-3' : 'rounded-2xl border border-slate-200 bg-white p-3'}>
                                          <p className="text-sm font-semibold text-slate-900">{language === 'en' ? 'Hybrid CRM + phone' : 'Híbrido CRM + celular'}</p>
                                          <p className="mt-1 text-xs leading-5 text-slate-600">{language === 'en' ? 'Use it when the client still needs WhatsApp Business App besides the CRM.' : 'Úsalo cuando el cliente todavía necesita WhatsApp Business App además del CRM.'}</p>
                                        </div>
                                      </div>
                                      <div className="rounded-2xl border border-slate-200 bg-white p-3">
                                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{language === 'en' ? 'What changes in practice' : 'Qué cambia en la práctica'}</p>
                                        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                                          {modeSummary.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                        </ul>
                                      </div>
                                      <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3">
                                        <p className="text-sm font-semibold text-slate-900">{language === 'en' ? 'Approximate Meta pricing reference' : 'Referencia aproximada de precios Meta'}</p>
                                        <p className="mt-1 text-xs leading-5 text-slate-600">{language === 'en' ? 'These values are only a commercial reference. Meta charges vary by country, category, and current pricing table.' : 'Estos valores son solo una referencia comercial. Los cobros de Meta cambian por país, categoría y tabla vigente.'}</p>
                                        <div className="mt-3 overflow-x-auto">
                                          <table className="min-w-full text-left text-xs text-slate-700">
                                            <thead>
                                              <tr className="border-b border-sky-100 text-slate-500">
                                                <th className="px-2 py-2 font-semibold">{language === 'en' ? 'Use case / range' : 'Uso / rango'}</th>
                                                <th className="px-2 py-2 font-semibold">{language === 'en' ? 'Approx. price' : 'Precio aprox.'}</th>
                                                <th className="px-2 py-2 font-semibold">{language === 'en' ? 'Notes' : 'Notas'}</th>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {pricingRows.map((row) => (
                                                <tr key={row.range} className="border-b border-sky-50 align-top last:border-b-0">
                                                  <td className="px-2 py-2 font-medium text-slate-900">{row.range}</td>
                                                  <td className="px-2 py-2">{row.approximate}</td>
                                                  <td className="px-2 py-2 text-slate-600">{row.note}</td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    </div>
                                  )
                                })()}
                                <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Active number:' : 'Número activo:'}</span> {selectedMeta.whatsappAssets.find((item) => item.phoneNumberId === selectedChannel.externalPhoneNumberId)?.displayPhoneNumber || getWhatsAppDisplayPhoneNumber(selectedSettings) || selectedChannel.externalPhoneNumberId || (language === 'en' ? 'No linked number' : 'Sin número asociado')}</p>
                                <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Connection mode:' : 'Modo de conexión:'}</span> {getWhatsAppConnectionModeLabel(getWhatsAppConnectionMode(selectedSettings), language)}</p>
                                {getWhatsAppConnectionMode(selectedSettings) === 'HYBRID_CRM_PHONE' ? (
                                  <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-xs leading-5 text-amber-900">
                                    <p className="font-semibold">{language === 'en' ? 'Hybrid mode planned architecture' : 'Arquitectura prevista para modo híbrido'}</p>
                                    <p>{language === 'en' ? 'This mode requires official Meta coexistence, inbound and outbound event reconciliation, and rules to avoid duplicate replies between the phone and the CRM.' : 'Este modo requiere coexistencia oficial de Meta, conciliación de eventos inbound y outbound, y reglas para evitar respuestas duplicadas entre el celular y el CRM.'}</p>
                                  </div>
                                ) : null}
                              </>
                            ) : null}
                            {(() => {
                              const socialSummary = getMetaSocialOperationalSummary(selectedChannel.provider, language)
                              if (!socialSummary) return null

                              return (
                                <div className="mb-4 space-y-3 rounded-3xl border border-slate-200 bg-slate-50/80 p-4">
                                  <div>
                                    <p className="text-sm font-semibold text-slate-900">{socialSummary.title}</p>
                                    <p className="mt-1 text-xs leading-5 text-slate-600">{socialSummary.summary}</p>
                                  </div>
                                  <div className="grid gap-3 md:grid-cols-3">
                                    <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-3">
                                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">{socialSummary.connectTitle}</p>
                                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                                        {socialSummary.connectBullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                      </ul>
                                    </div>
                                    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3">
                                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">{socialSummary.verifyTitle}</p>
                                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                                        {socialSummary.verifyBullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                      </ul>
                                    </div>
                                    <div className={selectedChannel.provider === 'INSTAGRAM_DM' ? 'rounded-2xl border border-fuchsia-200 bg-fuchsia-50/80 p-3' : 'rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3'}>
                                      <p className={selectedChannel.provider === 'INSTAGRAM_DM' ? 'text-xs font-semibold uppercase tracking-[0.16em] text-fuchsia-700' : 'text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700'}>{socialSummary.respondTitle}</p>
                                      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                                        {socialSummary.respondBullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                      </ul>
                                    </div>
                                  </div>
                                </div>
                              )
                            })()}
                            {selectedChannel.provider === 'FACEBOOK_PAGE' || selectedChannel.provider === 'MESSENGER' ? (
                              <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Active page:' : 'Página activa:'}</span> {selectedMeta.pages.find((item) => item.pageId === selectedChannel.externalPageId)?.pageName || selectedChannel.externalPageId || (language === 'en' ? 'No linked page' : 'Sin página asociada')}</p>
                            ) : null}
                            {selectedChannel.provider === 'INSTAGRAM_DM' ? (
                              <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Active Instagram:' : 'Instagram activo:'}</span> {selectedMeta.pages.find((item) => item.instagramAccountId === selectedChannel.externalAccountId)?.instagramUsername || selectedChannel.externalAccountId || (language === 'en' ? 'No linked account' : 'Sin cuenta asociada')}</p>
                            ) : null}
                          </div>
                        ) : (
                          <p className="mt-3 text-sm leading-6 text-slate-700">{language === 'en' ? 'This channel can already be linked to Meta using real OAuth from the CRM. When connected, the system syncs pages, Instagram accounts, and WhatsApp assets so the channel becomes operational with real IDs.' : 'Este canal ya puede enlazarse con Meta usando OAuth real desde el CRM. Al conectar, el sistema sincroniza páginas, cuentas de Instagram y assets de WhatsApp para dejar el canal operativo con IDs reales.'}</p>
                        )}
                      </div>
                    ) : null}
                  </div>
              </CardContent>
            </Card>
          ) : null}

          {operationsPanelView === 'assets' ? (
          <Card className="rounded-[26px] border-slate-200 bg-white/95 shadow-[0_20px_50px_-36px_rgba(15,23,42,0.34)]">
            <CardHeader className="border-b border-slate-100 pb-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <SectionTitleWithTooltip title={language === 'en' ? 'Assets studio' : 'Studio de assets'} tooltip={assetsPanelTooltip} />
                </div>
                {operationsPanelSwitcher}
              </div>
            </CardHeader>
            <CardContent className="p-4 md:p-5">
              {!selectedChannel || !snippets ? (
                <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/80 p-6 text-sm text-slate-500">
                  {language === 'en' ? 'Choose a channel on the left. The system will automatically show the correct endpoint, the testing token, and the scripts ready to paste.' : 'Elige un canal a la izquierda. El sistema te mostrará automáticamente el endpoint correcto, el token de pruebas y los scripts listos para pegar.'}
                </div>
              ) : (
                <Tabs value={activeAssetTab} onValueChange={setActiveAssetTab} className="space-y-4">
                  <div className="overflow-x-auto pb-1">
                    <TabsList className="inline-flex h-auto min-w-max flex-nowrap rounded-2xl border border-slate-200 bg-slate-50 p-1 md:flex-wrap">
                    {selectedAssetTabs.includes('overview') ? <TabsTrigger value="overview" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white">{language === 'en' ? 'Overview' : 'Resumen'}</TabsTrigger> : null}
                    {selectedAssetTabs.includes('guide') ? <TabsTrigger value="guide" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white">{language === 'en' ? 'Detailed integration walkthrough' : 'Integración paso a paso detallado'}</TabsTrigger> : null}
                    {selectedAssetTabs.includes('form') ? <TabsTrigger value="form" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white">{language === 'en' ? 'Form' : 'Formulario'}</TabsTrigger> : null}
                    {selectedAssetTabs.includes('chatbot') ? <TabsTrigger value="chatbot" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white">Chatbot</TabsTrigger> : null}
                    {selectedAssetTabs.includes('webhook') ? <TabsTrigger value="webhook" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white">{language === 'en' ? 'Social webhook' : 'Webhook social'}</TabsTrigger> : null}
                    {selectedAssetTabs.includes('bridge') ? <TabsTrigger value="bridge" className="rounded-xl px-4 py-2.5 data-[state=active]:bg-white">Bridges</TabsTrigger> : null}
                    </TabsList>
                  </div>

                  <TabsContent value="overview" className="space-y-4">
                    <div className="grid gap-4 lg:grid-cols-3">
                      <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Endpoint</p>
                        <p className="mt-2 break-all text-sm font-medium text-slate-900">{endpoint}</p>
                        <Button variant="outline" className="mt-3 rounded-xl" onClick={() => void copyText('endpoint-main', endpoint)}>
                          {copiedKey === 'endpoint-main' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy endpoint' : 'Copiar endpoint')}
                        </Button>
                      </div>
                      <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{language === 'en' ? 'Demo token' : 'Token demo'}</p>
                        <p className="mt-2 break-all text-sm font-medium text-slate-900">{selectedToken || selectedChannel.verifyTokenPreview || (language === 'en' ? 'Set testingToken on the channel' : 'Configura testingToken en el canal')}</p>
                        <Button variant="outline" className="mt-3 rounded-xl" onClick={() => void copyText('token-main', selectedToken)} disabled={!selectedToken}>
                          {copiedKey === 'token-main' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy token' : 'Copiar token')}
                        </Button>
                      </div>
                      <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{language === 'en' ? 'Operational destination' : 'Destino operativo'}</p>
                        <p className="mt-2 text-sm font-medium text-slate-900">{language === 'en' ? 'Leads, conversations, and opportunities in the existing CRM' : 'Leads, conversaciones y oportunidades del CRM existente'}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button asChild variant="outline" className="rounded-xl"><Link href="/dashboard/crm">{language === 'en' ? 'View pipeline' : 'Ver pipeline'}</Link></Button>
                          <Button asChild variant="outline" className="rounded-xl"><Link href="/dashboard/chat">{language === 'en' ? 'Open inbox' : 'Abrir inbox'}</Link></Button>
                          {selectedChannel.provider === 'WEB_CHATBOT' && selectedChatbotEmbedUrl ? <Button asChild variant="outline" className="rounded-xl"><Link href={selectedChatbotEmbedUrl}>{language === 'en' ? 'Open iframe demo' : 'Abrir demo iframe'}</Link></Button> : null}
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900">
                        <p className="font-semibold">Google / Outlook / Sheets</p>
                        <p className="mt-2 leading-6">{language === 'en' ? 'Email and spreadsheets are set up as bridges on the same CRM. This lets you import, export, or automate capture without opening another parallel sales module.' : 'Correo y hojas quedaron montados como bridges del mismo CRM. Así puedes importar, exportar o automatizar captación sin abrir otro módulo comercial paralelo.'}</p>
                      </div>
                      <div className="rounded-3xl border border-sky-200 bg-sky-50/80 p-4 text-sm text-sky-900">
                        <p className="font-semibold">Meta / WhatsApp / Instagram</p>
                        <p className="mt-2 leading-6">{language === 'en' ? 'You can now connect Meta directly from the CRM with real OAuth, choose the exact channel asset, and operate WhatsApp, Messenger, and Instagram on the same sales inbox.' : 'Ahora puedes conectar Meta directamente desde el CRM por OAuth real, elegir el activo exacto del canal y operar WhatsApp, Messenger e Instagram sobre el mismo inbox comercial.'}</p>
                      </div>
                    </div>

                    {selectedChannelUsageStats?.meters?.length ? (
                      <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-5">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">Consumo operativo</p>
                            <p className="mt-2 text-lg font-semibold text-amber-950">Mensajes salientes con costo frente a límites configurados</p>
                          </div>
                          <p className="text-xs leading-5 text-amber-800">El porcentaje se calcula solo sobre envíos con providerMessageId real.</p>
                        </div>
                        {selectedChannelUsageStats.meters.some((meter) => meter.percentage >= 100) ? (
                          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 text-sm text-rose-900">
                            <p className="font-semibold">Límite agotado</p>
                            <p className="mt-1 leading-6">Al menos uno de los topes operativos ya llegó al 100%. El inbox bloqueará nuevos envíos con costo hasta que ajustes el límite o cambie la ventana diaria o mensual.</p>
                          </div>
                        ) : selectedChannelUsageStats.meters.some((meter) => meter.percentage >= 80) ? (
                          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-100/90 p-3 text-sm text-amber-950">
                            <p className="font-semibold">Consumo alto</p>
                            <p className="mt-1 leading-6">Al menos uno de los límites operativos ya superó el 80%. Conviene revisar el volumen antes de que el canal quede bloqueado.</p>
                          </div>
                        ) : null}
                        <div className="mt-4 grid gap-3 lg:grid-cols-2">
                          {selectedChannelUsageStats.meters.map((meter) => (
                            <div key={meter.key} className="rounded-2xl border border-white/70 bg-white/85 p-4">
                              <div className="flex items-center justify-between gap-3">
                                <p className="text-sm font-semibold text-slate-900">{meter.label}</p>
                                <div className="flex items-center gap-2">
                                  {meter.percentage >= 100 ? <span className="rounded-full bg-rose-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-rose-700">Bloqueado</span> : meter.percentage >= 80 ? <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-700">Alerta</span> : null}
                                  <p className="text-sm font-semibold text-slate-900">{meter.percentage}%</p>
                                </div>
                              </div>
                              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-200">
                                <div className={`h-full rounded-full ${getUsageMeterTone(meter.percentage)}`} style={{ width: `${Math.max(4, meter.percentage)}%` }} />
                              </div>
                              <p className="mt-3 text-xs leading-5 text-slate-600">{meter.used} de {meter.limit} mensajes consumidos.</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {selectedChannel.provider === 'WEB_CHATBOT' ? (
                      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
                        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-5 text-sm text-emerald-950">
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700">Chatbot Studio centralizado</p>
                          <p className="mt-3 text-lg font-semibold">Automatización ya no edita el chatbot.</p>
                          <p className="mt-2 leading-6">Este módulo solo crea el canal y entrega accesos rápidos. La configuración del flujo, apariencia, launcher, dominios, inbox y guardado del chatbot continúa únicamente en Chatbot Studio.</p>
                          <div className="mt-4 flex flex-wrap gap-2">
                            <Button asChild className="rounded-xl">
                              <Link href={`/dashboard/crm/chatbot?channelId=${selectedChannel.id}`}>{language === 'en' ? 'Open Chatbot Studio' : 'Abrir Chatbot Studio'}</Link>
                            </Button>
                            {selectedChatbotEmbedUrl ? <Button asChild variant="outline" className="rounded-xl"><Link href={selectedChatbotEmbedUrl}>{language === 'en' ? 'Open iframe demo' : 'Abrir demo iframe'}</Link></Button> : null}
                          </div>
                        </div>
                        <div className="grid gap-4">
                          <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4 text-sm text-slate-700">
                            <p className="font-semibold text-slate-900">Estado del embed</p>
                            <p className="mt-2 leading-6">{getPublicEmbedEnabled(selectedSettings) ? 'Publico habilitado para iframe.' : 'Publico deshabilitado. Ajustalo desde Chatbot Studio.'}</p>
                          </div>
                          <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4 text-sm text-slate-700">
                            <p className="font-semibold text-slate-900">Dominios</p>
                            <p className="mt-2 leading-6">{getAllowedDomains(selectedSettings) || 'Sin restricción declarada todavía.'}</p>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </TabsContent>

                  <TabsContent value="guide" className="space-y-4">
                    {!selectedIntegrationGuide ? (
                      <Card className="rounded-3xl border-slate-200">
                        <CardContent className="p-6 text-sm text-slate-500">{language === 'en' ? 'Select a channel to view the detailed integration guide.' : 'Selecciona un canal para ver la guía detallada de integración.'}</CardContent>
                      </Card>
                    ) : (
                      <>
                        <ErpSectionHeading title={selectedIntegrationGuide.title} description={selectedIntegrationGuide.summary} />
                        <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
                          <Card className="rounded-3xl border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)]">
                            <CardHeader>
                              <CardTitle className="text-base">{language === 'en' ? 'Integration context' : 'Contexto de la integración'}</CardTitle>
                              <CardDescription>{language === 'en' ? 'Executive summary to align business, implementation, and validation.' : 'Resumen ejecutivo para alinear negocio, implementación y validación.'}</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm text-slate-700">
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Recommended profile' : 'Perfil recomendado'}</p>
                                  <p className="mt-2 font-medium text-slate-900">{selectedIntegrationGuide.audience}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Estimated time' : 'Tiempo estimado'}</p>
                                  <p className="mt-2 font-medium text-slate-900">{selectedIntegrationGuide.estimatedTime}</p>
                                </div>
                              </div>
                              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Prerequisites' : 'Prerequisitos'}</p>
                                <div className="mt-3 space-y-2">
                                  {selectedIntegrationGuide.prerequisites.map((item) => (
                                    <div key={item} className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2">
                                      <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">OK</span>
                                      <p className="text-sm leading-6 text-slate-700">{item}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </CardContent>
                          </Card>

                          {renderIntegrationGuideVisual(selectedIntegrationGuide)}
                        </div>

                        <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
                          <Card className="rounded-3xl border-slate-200">
                            <CardHeader>
                              <CardTitle className="text-base">{language === 'en' ? 'Operational step by step' : 'Paso a paso operativo'}</CardTitle>
                              <CardDescription>{language === 'en' ? 'Recommended sequence to leave the channel working end to end.' : 'Secuencia recomendada para dejar el canal funcionando de punta a punta.'}</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                              {selectedIntegrationGuide.steps.map((step, index) => (
                                <div key={step.title} className="rounded-[24px] border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4">
                                  <div className="flex items-start gap-3">
                                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-950 text-xs font-semibold text-white">{index + 1}</span>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                                      <p className="mt-1 text-sm leading-6 text-slate-600">{step.detail}</p>
                                      <div className="mt-3 space-y-2">
                                        {step.bullets.map((bullet) => (
                                          <div key={bullet} className="rounded-2xl border border-slate-100 bg-white px-3 py-2 text-sm leading-6 text-slate-700">
                                            {bullet}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </CardContent>
                          </Card>

                          <div className="space-y-4">
                            <Card className="rounded-3xl border-slate-200">
                              <CardHeader>
                                <CardTitle className="text-base">{language === 'en' ? 'Assets and references' : 'Assets y referencias'}</CardTitle>
                                <CardDescription>{language === 'en' ? 'Values the implementer usually needs during integration.' : 'Valores que el implementador suele necesitar durante la integración.'}</CardDescription>
                              </CardHeader>
                              <CardContent className="space-y-3">
                                {selectedIntegrationGuide.assets.map((asset) => (
                                  <div key={asset.label} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{asset.label}</p>
                                    <Textarea value={asset.value} readOnly rows={Math.min(Math.max(Math.ceil(asset.value.length / 72), 2), 8)} className="mt-2 font-mono text-xs" />
                                  </div>
                                ))}
                              </CardContent>
                            </Card>

                            <Card className="rounded-3xl border-slate-200">
                              <CardHeader>
                                <CardTitle className="text-base">{language === 'en' ? 'Final validation' : 'Validación final'}</CardTitle>
                                <CardDescription>{language === 'en' ? 'Short checklist to close QA and move the channel to demo or production.' : 'Checklist corto para cerrar QA y pasar el canal a demo o producción.'}</CardDescription>
                              </CardHeader>
                              <CardContent className="space-y-2">
                                {selectedIntegrationGuide.validations.map((item) => (
                                  <div key={item} className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-sm text-emerald-900">
                                    <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">OK</span>
                                    <span>{item}</span>
                                  </div>
                                ))}
                              </CardContent>
                            </Card>

                            <Card className="rounded-3xl border-slate-200">
                              <CardHeader>
                                <CardTitle className="text-base">{language === 'en' ? 'Common problems' : 'Problemas comunes'}</CardTitle>
                                <CardDescription>{language === 'en' ? 'What to check first if the integration is not ready on the first pass.' : 'Qué revisar primero si la integración no queda lista a la primera.'}</CardDescription>
                              </CardHeader>
                              <CardContent className="space-y-2">
                                {selectedIntegrationGuide.troubleshooting.map((item) => (
                                  <div key={item} className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-sm text-amber-900">
                                    <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">!</span>
                                    <span>{item}</span>
                                  </div>
                                ))}
                              </CardContent>
                            </Card>
                          </div>
                        </div>
                      </>
                    )}
                  </TabsContent>

                  <TabsContent value="form" className="space-y-4">
                    <ErpSectionHeading title={language === 'en' ? 'Embeddable web form' : 'Formulario web embebible'} description={language === 'en' ? 'Recommended mode: public URL and iframe ready to paste, with legacy selector fallback.' : 'Modo recomendado: URL pública e iframe listo para pegar, con fallback legacy por selector.'} />
                    {selectedIsPublicWebForm ? (
                      <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
                        <Card className="rounded-3xl border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fbff)]">
                          <CardHeader>
                            <CardTitle className="text-base">{language === 'en' ? 'Visual builder in modal' : 'Constructor visual en modal'}</CardTitle>
                            <CardDescription>{language === 'en' ? 'Open a dedicated space to edit the form without getting lost on the main screen. Every change is reflected in real time.' : 'Abre un espacio dedicado para editar el formulario sin perderte en la pantalla principal. Cada cambio se refleja en tiempo real.'}</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                              <p className="text-sm font-semibold text-slate-900">{language === 'en' ? 'What you will edit' : 'Qué vas a editar'}</p>
                              <p className="mt-1 text-sm leading-6 text-slate-600">{selectedIsBookingBridge ? (language === 'en' ? 'Commercial copy, colors, radii, spacing, visible fields, labels, placeholders, and the public experience of the embedded booking flow.' : 'Texto comercial, colores, radios, espaciados, campos visibles, labels, placeholders y la experiencia pública de la agenda embebida.') : (language === 'en' ? 'Commercial copy, colors, radii, spacing, visible fields, labels, placeholders, and iframe domains.' : 'Texto comercial, colores, radios, espaciados, campos visibles, labels, placeholders y dominios del iframe.')}</p>
                            </div>
                            <div className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Active fields' : 'Campos activos'}</p>
                                <p className="mt-2 font-medium text-slate-900">{[
                                  webFormBuilderDraft.showNameField && (language === 'en' ? 'Name' : 'Nombre'),
                                  webFormBuilderDraft.showEmailField && (language === 'en' ? 'Email' : 'Correo'),
                                  webFormBuilderDraft.showPhoneField && (language === 'en' ? 'Phone' : 'Teléfono'),
                                  webFormBuilderDraft.showCompanyField && (language === 'en' ? 'Company' : 'Empresa'),
                                  webFormBuilderDraft.showCityField && (language === 'en' ? 'City' : 'Ciudad'),
                                  webFormBuilderDraft.showProductField && (language === 'en' ? 'Product' : 'Producto'),
                                  webFormBuilderDraft.showMessageField && (language === 'en' ? 'Message' : 'Mensaje'),
                                  ...(webFormBuilderDraft.webFormCustomFields.length ? [`${webFormBuilderDraft.webFormCustomFields.length} ${language === 'en' ? 'custom' : 'personalizados'}`] : []),
                                ].filter(Boolean).join(' · ') || (language === 'en' ? 'No visible fields' : 'Sin campos visibles')}</p>
                              </div>
                              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{language === 'en' ? 'Presentation' : 'Presentación'}</p>
                                <p className="mt-2 font-medium text-slate-900">{normalizePixelValue(webFormBuilderDraft.formFontSize, '14')}px · {language === 'en' ? 'radius' : 'radio'} {normalizePixelValue(webFormBuilderDraft.formInputRadius, '16')}px · gap {normalizePixelValue(webFormBuilderDraft.formFieldSpacing, '14')}px</p>
                              </div>
                              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:col-span-2">
                                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-sky-700">{language === 'en' ? 'Purpose' : 'Finalidad del formulario'}</p>
                                <p className="mt-2 font-medium text-slate-900">{getWebFormPurposeLabel(webFormBuilderDraft.webFormPurpose)}</p>
                                <p className="mt-1 text-xs leading-5 text-slate-600">
                                  {webFormBuilderDraft.webFormPurpose === 'INCENTIVE'
                                    ? `Entrega ${webFormBuilderDraft.incentiveRewardType === 'PDF' ? 'un PDF' : 'un link'} por ${webFormBuilderDraft.incentiveDeliveryMode === 'BOTH' ? 'correo o WhatsApp' : webFormBuilderDraft.incentiveDeliveryMode === 'WHATSAPP' ? 'WhatsApp' : 'correo'}.`
                                    : webFormBuilderDraft.webFormPurpose === 'THANK_YOU_REDIRECT'
                                      ? (webFormBuilderDraft.thankYouRedirectUrl || (language === 'en' ? 'Missing redirect URL.' : 'Falta la URL de redirección.'))
                                      : webFormBuilderDraft.webFormPurpose === 'COUPON'
                                        ? (webFormBuilderDraft.couponCode || (language === 'en' ? 'Missing coupon code.' : 'Falta el código del cupón.'))
                                        : (language === 'en' ? 'Lead capture and commercial follow-up.' : 'Captura del lead y contacto comercial.')}
                                </p>
                                <p className="mt-1 text-xs leading-5 text-slate-600">
                                  {(webFormBuilderDraft.couponEnabled || webFormBuilderDraft.webFormPurpose === 'COUPON')
                                    ? `${language === 'en' ? 'Coupon' : 'Cupón'}: ${webFormBuilderDraft.couponCode || (language === 'en' ? 'not defined' : 'sin definir')}`
                                    : (language === 'en' ? 'Coupon disabled.' : 'Cupón desactivado.')}
                                </p>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button className="rounded-xl" onClick={() => openWebFormEditor()}>
                                {selectedIsBookingBridge ? (language === 'en' ? 'Open booking editor' : 'Abrir editor de la agenda') : (language === 'en' ? 'Open form editor' : 'Abrir editor del formulario')}
                              </Button>
                              {selectedIsBookingBridge ? (
                                <Button variant="outline" className="rounded-xl border-sky-200 bg-white text-sky-800 hover:bg-sky-50" onClick={() => openWebFormEditor('email')}>
                                  {language === 'en' ? 'Response email' : 'Correo de respuesta'}
                                </Button>
                              ) : (
                                <Button variant="outline" className="rounded-xl border-sky-200 bg-white text-sky-800 hover:bg-sky-50" onClick={() => openWebFormEditor('fields')}>
                                  {language === 'en' ? `Custom fields (${webFormBuilderDraft.webFormCustomFields.length})` : `Campos personalizados (${webFormBuilderDraft.webFormCustomFields.length})`}
                                </Button>
                              )}
                              <Button variant="outline" className="rounded-xl" onClick={() => void copyText('form-builder-url', selectedWebFormEmbedUrl || snippets.webFormEmbedUrl)}>
                                {copiedKey === 'form-builder-url' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy public URL' : 'Copiar URL pública')}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>

                        <Card className="rounded-3xl border-sky-200 bg-sky-50/40">
                          <CardHeader>
                            <CardTitle className="text-base">{language === 'en' ? 'Channel preview' : 'Preview del canal'}</CardTitle>
                            <CardDescription>{selectedIsBookingBridge ? (language === 'en' ? 'Real view of the embedded booking flow with date and time selection. To edit it, use the dedicated modal.' : 'Vista real de la agenda embebida con selección de fecha y hora. Para editar, usa el modal dedicado.') : (language === 'en' ? 'Quick view of the current iframe. To edit it, use the dedicated modal.' : 'Vista rápida del iframe actual. Para editar, usa el modal dedicado.')}</CardDescription>
                          </CardHeader>
                          <CardContent>
                            {selectedIsBookingBridge ? (
                              <div className="space-y-4">
                                {renderBookingPreviewLegend()}
                                <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
                                  <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                                    {language === 'en' ? 'Published booking-style flow' : 'Agenda tipo booking publicada'}
                                  </div>
                                  <iframe
                                    src={selectedWebFormEmbedUrl || snippets.webFormEmbedUrl}
                                    title={`Preview agenda ${selectedChannel?.name || 'canal'}`}
                                    className="h-[760px] w-full bg-white xl:h-[820px]"
                                    loading="lazy"
                                  />
                                </div>
                              </div>
                            ) : renderWebFormPreview(webFormBuilderDraft, { maxWidthClassName: 'max-w-xl', outerPaddingClassName: 'p-4', titleClassName: 'text-lg', messageMinHeight: 112 })}
                          </CardContent>
                        </Card>
                      </div>
                    ) : null}
                    {selectedIsPublicWebForm ? (
                      <div className="grid gap-4 lg:grid-cols-2">
                        <Card className="rounded-3xl border-slate-200">
                          <CardHeader>
                            <CardTitle className="text-base">{selectedIsBookingBridge ? (language === 'en' ? 'Public booking URL' : 'URL pública de la agenda') : (language === 'en' ? 'Public form URL' : 'URL pública del formulario')}</CardTitle>
                            <CardDescription>{selectedIsBookingBridge ? (language === 'en' ? 'Open it directly or use it as the source for the booking iframe.' : 'Ábrela directamente o úsala como fuente del iframe de agendamiento.') : (language === 'en' ? 'Open it directly or use it as the source for the iframe.' : 'Ábrela directamente o úsala como fuente del iframe.')}</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <Textarea value={selectedWebFormEmbedUrl || snippets.webFormEmbedUrl} readOnly rows={3} className="font-mono text-xs" />
                            <div className="flex flex-wrap gap-2">
                              <Button className="rounded-xl" onClick={() => void copyText('form-url', selectedWebFormEmbedUrl || snippets.webFormEmbedUrl)}>
                                {copiedKey === 'form-url' ? (language === 'en' ? 'Copied' : 'Copiado') : (language === 'en' ? 'Copy URL' : 'Copiar URL')}
                              </Button>
                              <Button asChild variant="outline" className="rounded-xl">
                                <Link href={selectedWebFormEmbedUrl || snippets.webFormEmbedUrl}>{language === 'en' ? 'Open demo' : 'Abrir demo'}</Link>
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                        <Card className="rounded-3xl border-slate-200">
                          <CardHeader>
                            <CardTitle className="text-base">{selectedIsBookingBridge ? (language === 'en' ? 'Booking iframe ready to paste' : 'Iframe de agenda listo para pegar') : (language === 'en' ? 'Iframe ready to paste' : 'Iframe listo para pegar')}</CardTitle>
                            <CardDescription>{selectedIsBookingBridge ? (language === 'en' ? 'Recommended embed to publish the booking-style flow on any website.' : 'Embed recomendado para publicar el flujo tipo booking en cualquier sitio web.') : (language === 'en' ? 'Recommended embed to integrate it on any website.' : 'Embed recomendado para integrarlo en cualquier sitio web.')}</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <Textarea value={snippets.webFormIframe} readOnly rows={9} className="font-mono text-xs" />
                            <Button className="rounded-xl" onClick={() => void copyText('snippet-web-form-iframe', snippets.webFormIframe)}>
                              {copiedKey === 'snippet-web-form-iframe' ? (language === 'en' ? 'Iframe copied' : 'Iframe copiado') : (language === 'en' ? 'Copy iframe' : 'Copiar iframe')}
                            </Button>
                          </CardContent>
                        </Card>
                        <Card className="rounded-3xl border-slate-200 lg:col-span-2">
                          <CardHeader>
                            <CardTitle className="text-base">{language === 'en' ? 'Legacy selector snippet' : 'Snippet legacy por selector'}</CardTitle>
                            <CardDescription>{language === 'en' ? 'Use it if the client already has their own form in the DOM.' : 'Úsalo si el cliente ya tiene su propio formulario en el DOM.'}</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <Textarea value={snippets.webForm} readOnly rows={16} className="font-mono text-xs" />
                            <div className="flex flex-wrap gap-2">
                              <Button className="rounded-xl" onClick={() => void copyText('snippet-web-form', snippets.webForm)}>
                                {copiedKey === 'snippet-web-form' ? (language === 'en' ? 'Snippet copied' : 'Snippet copiado') : (language === 'en' ? 'Copy snippet' : 'Copiar snippet')}
                              </Button>
                              <Button variant="outline" className="rounded-xl" onClick={() => void copyText('token-form', selectedToken)} disabled={!selectedToken}>
                                {language === 'en' ? 'Copy token' : 'Copiar token'}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    ) : (
                      <Card className="rounded-3xl border-slate-200">
                        <CardHeader>
                          <CardTitle className="text-base">{language === 'en' ? 'Manual integration snippet' : 'Snippet para integración manual'}</CardTitle>
                          <CardDescription>{language === 'en' ? 'This channel uses an external bridge and does not expose a public iframe form.' : 'Este canal usa bridge externo y no expone formulario público por iframe.'}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea value={snippets.webForm} readOnly rows={18} className="font-mono text-xs" />
                          <div className="flex flex-wrap gap-2">
                            <Button className="rounded-xl" onClick={() => void copyText('snippet-web-form', snippets.webForm)}>
                              {copiedKey === 'snippet-web-form' ? (language === 'en' ? 'Snippet copied' : 'Snippet copiado') : (language === 'en' ? 'Copy snippet' : 'Copiar snippet')}
                            </Button>
                            <Button variant="outline" className="rounded-xl" onClick={() => void copyText('token-form', selectedToken)} disabled={!selectedToken}>
                              {language === 'en' ? 'Copy token' : 'Copiar token'}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </TabsContent>

                  <TabsContent value="chatbot" className="space-y-4">
                    <ErpSectionHeading title="Chatbot embebible por iframe" description="Demo funcional para insertar en un sitio web y ver mensajes entrar al inbox del CRM casi en tiempo real." />
                    <div className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
                      <Card className="rounded-3xl border-slate-200 bg-[linear-gradient(180deg,#fff,#f6fffb)]">
                        <CardHeader>
                          <CardTitle className="text-base">Edicion centralizada en Chatbot Studio</CardTitle>
                          <CardDescription>Automatización crea y publica el canal. La configuracion completa del chatbot vive en Chatbot Studio.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="rounded-2xl border border-slate-200 bg-white p-4">
                            <p className="text-sm font-semibold text-slate-900">Qué vas a editar</p>
                            <p className="mt-1 text-sm leading-6 text-slate-600">Título, nombre del asistente, prompt, colores, launcher, dominios, radios, sombra y campos iniciales del composer.</p>
                          </div>
                          <div className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Asistente</p>
                              <p className="mt-2 font-medium text-slate-900">{chatbotBuilderDraft.assistantName} · {chatbotBuilderDraft.statusBadgeLabel}</p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4">
                              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Launcher</p>
                              <p className="mt-2 font-medium text-slate-900">{chatbotBuilderDraft.floatingLauncherEnabled ? `${chatbotBuilderDraft.launcherPosition} · ${chatbotBuilderDraft.launcherSize}` : 'Desactivado'}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button asChild className="rounded-xl">
                              <Link href={`/dashboard/crm/chatbot?channelId=${selectedChannel.id}`}>Abrir Chatbot Studio</Link>
                            </Button>
                            <Button variant="outline" className="rounded-xl" onClick={() => void copyText('chatbot-builder-url', snippets.chatbotEmbedUrl)}>
                              {copiedKey === 'chatbot-builder-url' ? 'Copiado' : 'Copiar URL pública'}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      <Card className="rounded-3xl border-emerald-200 bg-emerald-50/40">
                        <CardHeader>
                          <CardTitle className="text-base">Preview del canal</CardTitle>
                          <CardDescription>Vista real del iframe actual. Para editar el canal, abre Chatbot Studio.</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_24px_60px_rgba(15,23,42,0.12)]">
                            <iframe
                              src={snippets.chatbotEmbedUrl}
                              title="Preview real del canal"
                              className="block h-[720px] w-full"
                              style={{ minHeight: '360px', border: 0, background: '#ffffff' }}
                              loading="lazy"
                              referrerPolicy="strict-origin-when-cross-origin"
                            />
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                      <Card className="rounded-3xl border-slate-200">
                        <CardHeader>
                          <CardTitle className="text-base">URL publica del chatbot</CardTitle>
                          <CardDescription>Usa esta ruta en un iframe o abrela directa para demo guiada.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea value={snippets.chatbotEmbedUrl} readOnly rows={3} className="font-mono text-xs" />
                          <div className="flex flex-wrap gap-2">
                            <Button className="rounded-xl" onClick={() => void copyText('chatbot-url', snippets.chatbotEmbedUrl)}>
                              {copiedKey === 'chatbot-url' ? 'Copiado' : 'Copiar URL'}
                            </Button>
                            <Button asChild variant="outline" className="rounded-xl">
                              <Link href={snippets.chatbotEmbedUrl}>Abrir demo</Link>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                      <Card className="rounded-3xl border-slate-200">
                        <CardHeader>
                          <CardTitle className="text-base">Iframe listo para pegar</CardTitle>
                          <CardDescription>Snippet recomendado para la página web del cliente.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea value={snippets.chatbotIframe} readOnly rows={10} className="font-mono text-xs" />
                          <Button className="rounded-xl" onClick={() => void copyText('snippet-chatbot-iframe', snippets.chatbotIframe)}>
                            {copiedKey === 'snippet-chatbot-iframe' ? 'Snippet copiado' : 'Copiar iframe'}
                          </Button>
                        </CardContent>
                      </Card>
                    </div>

                    <Card className="rounded-3xl border-slate-200">
                      <CardHeader>
                        <CardTitle className="text-base">Widget flotante alternativo</CardTitle>
                        <CardDescription>Opción secundaria si el cliente prefiere botón flotante en lugar de iframe.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="rounded-[26px] border border-slate-200 bg-[linear-gradient(180deg,#f8fbff,#ffffff)] p-4">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">Preview del launcher</p>
                              <p className="text-xs leading-5 text-slate-500">Simula la entrada del icono y el despliegue del panel flotante.</p>
                            </div>
                            <Button variant="outline" className="rounded-xl" onClick={() => setFloatingPreviewOpen((current) => !current)} disabled={!getFloatingLauncherEnabled(selectedSettings)}>
                              {floatingPreviewOpen ? 'Cerrar preview' : 'Abrir preview'}
                            </Button>
                          </div>
                          <div className="relative mt-4 min-h-[260px] overflow-hidden rounded-[24px] border border-slate-200 p-4" style={{ backgroundColor: getPageBackgroundColor(selectedSettings) }}>
                            <div className={floatingPreviewOpen ? 'absolute inset-0 bg-slate-950/10 backdrop-blur-[2px] transition-opacity duration-300 opacity-100' : 'absolute inset-0 bg-slate-950/10 backdrop-blur-[2px] transition-opacity duration-300 opacity-0 pointer-events-none'} />
                            <div className={floatingPreviewOpen ? 'absolute bottom-24 right-4 w-[280px] overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_24px_80px_-30px_rgba(15,23,42,.45)] transition-all duration-300 ease-out opacity-100 translate-y-0 scale-100' : 'absolute bottom-24 right-4 w-[280px] overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_24px_80px_-30px_rgba(15,23,42,.45)] transition-all duration-300 ease-out opacity-0 translate-y-4 scale-95 pointer-events-none'}>
                              <div className="flex items-center justify-between px-4 py-3 text-white" style={{ background: `linear-gradient(135deg, #0f172a, ${getAccentColor(selectedSettings)})` }}>
                                <div>
                                  <p className="text-sm font-semibold">{selectedChatbotTitle}</p>
                                  <p className="text-[11px] text-white/80">{selectedChatbotAssistant}</p>
                                </div>
                                <button type="button" className="rounded-full bg-white/15 px-2 py-1 text-xs">×</button>
                              </div>
                              <div className="space-y-3 p-4" style={{ backgroundColor: getBackgroundColor(selectedSettings) }}>
                                <div className="max-w-[82%] rounded-2xl rounded-tl-md bg-white px-3 py-2 text-xs text-slate-700 shadow-sm">
                                  Hola. Soy {selectedChatbotAssistant}. Te puedo ayudar con tu cotización.
                                </div>
                                <div className="ml-auto max-w-[74%] rounded-2xl rounded-tr-md px-3 py-2 text-xs text-white shadow-sm" style={{ backgroundColor: getAccentColor(selectedSettings) }}>
                                  Quiero información de un producto.
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              className={floatingPreviewOpen ? 'absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(15,23,42,.22)] transition-all duration-300 ease-out translate-y-0 scale-100' : 'absolute bottom-4 right-4 inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(15,23,42,.22)] transition-all duration-500 ease-out translate-y-0 scale-100'}
                              style={{ backgroundColor: getAccentColor(selectedSettings) }}
                              onClick={() => setFloatingPreviewOpen((current) => !current)}
                              disabled={!getFloatingLauncherEnabled(selectedSettings)}
                            >
                              {getLauncherIcon(selectedSettings) === 'custom' && getLauncherIconImageUrl(selectedSettings) ? <img src={getLauncherIconImageUrl(selectedSettings)} alt="" style={{ width: 40, height: 40, objectFit: 'contain', borderRadius: 6, display: 'block' }} /> : <span>{getLauncherPreviewIcon(getLauncherIcon(selectedSettings))}</span>}
                              <span>{getLauncherLabel(selectedSettings)}</span>
                            </button>
                          </div>
                        </div>
                        <Textarea value={getFloatingLauncherEnabled(selectedSettings) ? snippets.chatbot : 'Launcher flotante desactivado en la configuración del canal.'} readOnly rows={18} className="font-mono text-xs" />
                        <Button className="rounded-xl" onClick={() => void copyText('snippet-chatbot', snippets.chatbot)} disabled={!getFloatingLauncherEnabled(selectedSettings)}>
                          {copiedKey === 'snippet-chatbot' ? 'Snippet copiado' : 'Copiar widget'}
                        </Button>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="webhook" className="space-y-4">
                    <ErpSectionHeading title="Webhook para social y mensajería" description="Usa esta URL en Meta, WhatsApp o Instagram y envía el payload con el token del canal." />
                    <div className="grid gap-4 lg:grid-cols-2">
                      <Card className="rounded-3xl border-slate-200">
                        <CardHeader>
                          <CardTitle className="text-base">URL de webhook</CardTitle>
                          <CardDescription>GET para verificación y POST para inbound.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea value={endpoint} readOnly rows={3} className="font-mono text-xs" />
                          <Button className="rounded-xl" onClick={() => void copyText('webhook-endpoint', endpoint)}>
                            {copiedKey === 'webhook-endpoint' ? 'Copiado' : 'Copiar webhook'}
                          </Button>
                        </CardContent>
                      </Card>
                      <Card className="rounded-3xl border-slate-200">
                        <CardHeader>
                          <CardTitle className="text-base">Payload ejemplo</CardTitle>
                          <CardDescription>Formato soportado por el webhook omnicanal actual.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea value={snippets.webhook} readOnly rows={12} className="font-mono text-xs" />
                          <Button className="rounded-xl" onClick={() => void copyText('webhook-payload', snippets.webhook)}>
                            {copiedKey === 'webhook-payload' ? 'Copiado' : 'Copiar payload'}
                          </Button>
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>

                  <TabsContent value="bridge" className="space-y-4">
                    <ErpSectionHeading title="Bridges de correo y adquisición" description="Snippets y payloads listos para Gmail, Outlook y otras fuentes sin integración nativa." />
                    <div className="grid gap-4 xl:grid-cols-2">
                      <Card className="rounded-3xl border-amber-200 bg-amber-50/60">
                        <CardHeader>
                          <CardTitle className="text-base">Google Apps Script para Gmail</CardTitle>
                          <CardDescription>Etiqueta correos de prospectos en Gmail y envíalos directo al inbox omnicanal.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea value={snippets.gmail} readOnly rows={16} className="font-mono text-xs" />
                          <Button className="rounded-xl" onClick={() => void copyText('bridge-gmail', snippets.gmail)}>
                            {copiedKey === 'bridge-gmail' ? 'Copiado' : 'Copiar Apps Script'}
                          </Button>
                        </CardContent>
                      </Card>
                      <Card className="rounded-3xl border-sky-200 bg-sky-50/60">
                        <CardHeader>
                          <CardTitle className="text-base">Payload para Outlook / Power Automate</CardTitle>
                          <CardDescription>Úsalo en una acción HTTP hacia el bridge CRM después de detectar correos de prospectos.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <Textarea value={snippets.outlook} readOnly rows={16} className="font-mono text-xs" />
                          <Button className="rounded-xl" onClick={() => void copyText('bridge-outlook', snippets.outlook)}>
                            {copiedKey === 'bridge-outlook' ? 'Copiado' : 'Copiar body'}
                          </Button>
                        </CardContent>
                      </Card>
                      <Card className="rounded-3xl border-emerald-200 bg-emerald-50/60">
                        <CardHeader>
                          <CardTitle className="text-base">Google Sheets Bridge</CardTitle>
                          <CardDescription>Endpoints para preview, import y export sobre la hoja configurada en este canal.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm text-slate-700">
                          <div className="rounded-2xl border border-white/70 bg-white/85 p-3">
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">CSV origen</p>
                            <p className="mt-2 break-all font-medium text-slate-900">{selectedGoogleSheetsCsvUrl || 'Configura URL CSV o Spreadsheet ID + pestaña en el canal'}</p>
                          </div>
                          <div className="grid gap-2">
                            <Label className="text-xs uppercase tracking-[0.14em] text-slate-500">Preview</Label>
                            <Textarea value={snippets.googleSheetsPreview} readOnly rows={2} className="font-mono text-xs" />
                          </div>
                          <div className="grid gap-2">
                            <Label className="text-xs uppercase tracking-[0.14em] text-slate-500">Import</Label>
                            <Textarea value={snippets.googleSheetsImport} readOnly rows={2} className="font-mono text-xs" />
                          </div>
                          <div className="grid gap-2">
                            <Label className="text-xs uppercase tracking-[0.14em] text-slate-500">Export</Label>
                            <Textarea value={snippets.googleSheetsExport} readOnly rows={2} className="font-mono text-xs" />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Button className="rounded-xl" onClick={() => void copyText('bridge-google-sheets-import', snippets.googleSheetsImport)}>
                              {copiedKey === 'bridge-google-sheets-import' ? 'Copiado' : 'Copiar import'}
                            </Button>
                            <Button variant="outline" className="rounded-xl" onClick={() => void copyText('bridge-google-sheets-export', snippets.googleSheetsExport)}>
                              {copiedKey === 'bridge-google-sheets-export' ? 'Copiado' : 'Copiar export'}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900">
                        <p className="font-semibold">Google Sheets operativo</p>
                        <p className="mt-2 leading-6">La hoja entra por preview/import CSV y la salida vuelve a CSV del canal. Con eso ya puedes usar Google Sheets como backoffice comercial, checklist de ferias o consolidado manual de campañas.</p>
                      </div>
                      <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4 text-sm text-slate-600">
                        <p className="font-semibold text-slate-900">TikTok y YouTube</p>
                        <p className="mt-2 leading-6">Para TikTok Lead Ads, formularios de creators o capturas desde YouTube, usa el mismo endpoint de bridge vía Make, Zapier, n8n o una función serverless. Así los leads entran a la misma estructura CRM sin crear otro módulo.</p>
                      </div>
                      <div className="rounded-3xl border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-4 text-sm text-slate-600">
                        <p className="font-semibold text-slate-900">Siguiente fase enterprise</p>
                        <p className="mt-2 leading-6">Cuando tengamos credenciales productivas, esta base queda lista para OAuth con Google/Microsoft Graph, Meta webhooks oficiales, automatización de assignment, SLAs y handoff bot-humano.</p>
                      </div>
                    </div>
                  </TabsContent>
                </Tabs>
              )}
            </CardContent>
          </Card>
          ) : null}
        </div>
        </div>
        </TooltipProvider>
      </TabsContent>
      </Tabs>

      <CrmIntegrationsChatbotBuilderModal
        open={chatbotBuilderModalOpen}
        onOpenChange={setChatbotBuilderModalOpen}
        chatbotBuilderSection={chatbotBuilderSection}
        setChatbotBuilderSection={setChatbotBuilderSection}
        chatbotBuilderPreviewMode={chatbotBuilderPreviewMode}
        setChatbotBuilderPreviewMode={setChatbotBuilderPreviewMode}
        chatbotBuilderPreviewViewport={chatbotBuilderPreviewViewport}
        setChatbotBuilderPreviewViewport={setChatbotBuilderPreviewViewport}
        savingChatbotBuilder={savingChatbotBuilder}
        onRevert={() => {
          const nextBuilderState = getChatbotBuilderState(selectedSettings)
          setChatbotBuilderDraft(nextBuilderState)
          setChatbotBuilderPreviewMode(getInitialChatbotPreviewMode(nextBuilderState))
        }}
        onClose={() => setChatbotBuilderModalOpen(false)}
        onSave={() => void saveSelectedChatbotBuilder()}
        previewContent={renderChatbotPreview(chatbotBuilderDraft, { mode: chatbotBuilderPreviewMode, viewport: chatbotBuilderPreviewViewport })}
      >
        {chatbotBuilderSection === 'flow' ? (
                  <CrmIntegrationsChatbotFlowSection
                    flowStages={chatbotBuilderDraft.flowStages}
                    quickActions={chatbotBuilderDraft.quickActions}
                    chatbotCanvasModel={chatbotCanvasModel}
                    selectedChatbotConnectionId={selectedChatbotConnectionId}
                    selectedChatbotStageId={selectedChatbotStageId}
                    selectedChatbotFlowStage={selectedChatbotFlowStage}
                    selectedChatbotConnection={selectedChatbotConnection}
                    selectedChatbotConnectionSourceStage={selectedChatbotConnectionSourceStage}
                    selectedChatbotConnectionOption={selectedChatbotConnectionOption}
                    protectedStageIds={PROTECTED_CHATBOT_STAGE_IDS}
                    getFlowStageAccent={getFlowStageAccent}
                    getFlowStageNextFieldLabel={getFlowStageNextFieldLabel}
                    getResponseMatchModeLabel={getResponseMatchModeLabel}
                    onAddResponseToActiveStage={() => selectedChatbotFlowStage ? addChatbotResponseOption(selectedChatbotFlowStage.id as ChatbotFlowStageId) : null}
                    onSelectConnection={(connectionId, fromStageId) => {
                      setSelectedChatbotConnectionId(connectionId)
                      setSelectedChatbotStageId(fromStageId as ChatbotFlowStageId)
                    }}
                    onSelectStage={(stageId) => {
                      setSelectedChatbotStageId(stageId as ChatbotFlowStageId)
                      setSelectedChatbotConnectionId(null)
                    }}
                    onGoToConnectionTarget={(stageId) => setSelectedChatbotStageId(stageId as ChatbotFlowStageId)}
                    onAddConnectedStage={(fromStageId, optionId) => addConnectedChatbotStage(fromStageId as ChatbotFlowStageId, optionId)}
                    onRemoveConnection={(fromStageId, optionId) => removeChatbotResponseOption(fromStageId as ChatbotFlowStageId, optionId)}
                    onUpdateConnectionTarget={(fromStageId, optionId, targetStageId) => updateChatbotResponseOption(fromStageId as ChatbotFlowStageId, optionId, { targetStageId })}
                    onUpdateConnectionMatchMode={(fromStageId, optionId, matchMode) => updateChatbotResponseOption(fromStageId as ChatbotFlowStageId, optionId, { matchMode })}
                    onUpdateConnectionMatchValue={(fromStageId, optionId, matchValue) => updateChatbotResponseOption(fromStageId as ChatbotFlowStageId, optionId, { matchValue })}
                    onAddStage={addChatbotStage}
                    onMoveStage={(stageId, delta) => moveChatbotStage(stageId as ChatbotFlowStageId, delta)}
                    onDeleteStage={(stageId) => deleteChatbotStage(stageId as ChatbotFlowStageId)}
                    onUpdateStage={(stageId, patch) => updateChatbotStage(stageId as ChatbotFlowStageId, patch)}
                    onAddResponseOption={(stageId) => addChatbotResponseOption(stageId as ChatbotFlowStageId)}
                    onRemoveResponseOption={(stageId, optionId) => removeChatbotResponseOption(stageId as ChatbotFlowStageId, optionId)}
                    onUpdateResponseOption={(stageId, optionId, patch) => updateChatbotResponseOption(stageId as ChatbotFlowStageId, optionId, patch)}
                    onToggleStageQuickAction={(stageId, actionId, checked) => toggleChatbotStageQuickAction(stageId as ChatbotFlowStageId, actionId, checked)}
                    onUpdateQuickAction={updateChatbotQuickAction}
                  />
                ) : null}

                {chatbotBuilderSection !== 'flow' ? (
                  <CrmIntegrationsChatbotBuilderSections
                    section={chatbotBuilderSection as 'brand' | 'launcher' | 'copy'}
                    draft={chatbotBuilderDraft}
                    setDraft={setChatbotBuilderDraft}
                    normalizePixelValue={normalizePixelValue}
                    normalizeZIndexValue={normalizeZIndexValue}
                    getPreChatFormPreset={getPublicChatbotPreChatFormPreset}
                    getPreChatFormPresets={getPublicChatbotPreChatFormPresets}
                  />
                ) : null}
      </CrmIntegrationsChatbotBuilderModal>

      <CrmIntegrationsWebFormBuilderModal
        open={webFormBuilderModalOpen}
        onOpenChange={setWebFormBuilderModalOpen}
        savingWebFormBuilder={savingWebFormBuilder}
        onRevert={() => setWebFormBuilderDraft(getWebFormBuilderState(selectedSettings))}
        onClose={() => setWebFormBuilderModalOpen(false)}
        onSave={() => void saveSelectedWebFormBuilder()}
        previewContent={selectedIsBookingBridge ? renderBookingPreviewLegend() : renderWebFormPreview(webFormBuilderDraft, { maxWidthClassName: 'max-w-2xl', outerPaddingClassName: 'p-4', titleClassName: 'text-lg', messageMinHeight: 112 })}
      >
        {renderWebFormConfigurationSections('builder')}
      </CrmIntegrationsWebFormBuilderModal>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="h-[92vh] max-h-[92vh] w-[97vw] max-w-[1560px] overflow-hidden rounded-[30px] border-slate-200 bg-white/98 p-0 shadow-[0_28px_80px_-42px_rgba(15,23,42,0.45)]">
          <div className={wizardStep === 'template' ? 'h-full min-h-0' : 'grid h-full min-h-0 gap-0 lg:grid-cols-[0.9fr_1.1fr]'}>
            <div className={wizardStep === 'template' ? 'min-h-0 h-full overflow-y-auto bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,.18),transparent_32%),linear-gradient(180deg,#f8fbff,#ffffff)] p-6' : 'min-h-0 overflow-y-auto border-b border-slate-100 bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,.18),transparent_32%),linear-gradient(180deg,#f8fbff,#ffffff)] p-6 lg:border-b-0 lg:border-r'}>
              <DialogHeader>
                <DialogTitle>{editingChannelId ? 'Editar canal' : 'Nuevo canal'}</DialogTitle>
              </DialogHeader>

              <div className="mt-4 overflow-x-auto pb-1">
                <div className="flex min-w-max gap-2 sm:min-w-0 sm:flex-wrap">
                {[
                  { id: 'template', label: '1. Plantilla' },
                  ...(wizardSupportsPurpose ? [{ id: 'purpose', label: '2. Finalidad' }] : []),
                  { id: 'config', label: wizardSupportsPurpose ? '3. Configuración' : '2. Configuración' },
                  { id: 'review', label: wizardSupportsPurpose ? '4. Revisión' : '3. Revisión' },
                  { id: 'implementation', label: wizardSupportsPurpose ? '5. Implementación' : '4. Implementación' },
                ].map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setWizardStep(step.id as WizardStep)}
                    className={wizardStep === step.id ? 'rounded-full border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700' : 'rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600'}
                  >
                    {step.label}
                  </button>
                ))}
                </div>
              </div>

              {wizardStep === 'template' ? (
                <div className="mt-5 space-y-4 pr-1">
                  <div className="rounded-[26px] border border-slate-200 bg-white/85 p-4 shadow-sm">
                    <h3 className="mt-2 text-xl font-semibold text-slate-950">Elige cómo quieres captar tus leads.</h3>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {TEMPLATE_PRESETS.map((preset) => (
                    (() => {
                      const Icon = getTemplatePresetLogo(preset)
                      const surface = getTemplatePresetSurface(preset)
                      const selected = createForm.templateKey === preset.key

                      return (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => applyTemplate(preset.key)}
                          aria-pressed={selected}
                          title={preset.name}
                          className={selected
                            ? `flex h-full items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition-shadow ${surface.card} ${surface.selected}`
                            : `flex h-full items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition-shadow hover:shadow-md ${surface.card}`}
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                            <Icon className="h-6 w-6" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-5 text-slate-950">{preset.name}</span>
                        </button>
                      )
                    })()
                  ))}
                  </div>
                </div>
              ) : (
                <div className="mt-5 rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Vista previa lateral</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">{createForm.name || createPreset.name}</h3>
                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                      <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Endpoint estimado</p>
                      <p className="mt-2 break-all text-sm font-medium text-slate-900">{wizardPreview.endpointPreview}</p>
                    </div>
                    {createForm.provider === 'WEB_CHATBOT' ? (
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-emerald-700">Iframe visible al crear</p>
                        <p className="mt-2 text-sm leading-6 text-emerald-900">{wizardPreview.iframeUrl}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700">
                            <span className="h-3.5 w-3.5 rounded-full border border-slate-200" style={{ backgroundColor: createForm.accentColor }} />
                            <span>Acento {createForm.accentColor}</span>
                          </div>
                          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700">
                            <span className="h-3.5 w-3.5 rounded-full border border-slate-200" style={{ backgroundColor: createForm.pageBackgroundColor }} />
                            <span>Fondo general {createForm.pageBackgroundColor}</span>
                          </div>
                          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700">
                            <span className="h-3.5 w-3.5 rounded-full border border-slate-200" style={{ backgroundColor: createForm.backgroundColor }} />
                            <span>Fondo interno {createForm.backgroundColor}</span>
                          </div>
                        </div>
                        <div className="mt-4 rounded-2xl border border-emerald-200 bg-white/80 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap gap-2">
                              {[
                                { value: 'floating', label: 'Estado inicial' },
                                { value: 'compact', label: 'Solo launcher' },
                                { value: 'expanded', label: 'Panel abierto' },
                              ].map((mode) => (
                                <button
                                  key={mode.value}
                                  type="button"
                                  onClick={() => setWizardChatPreviewMode(mode.value as ChatbotPreviewMode)}
                                  className={wizardChatPreviewMode === mode.value ? 'rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-[11px] font-semibold text-emerald-800' : 'rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600'}
                                >
                                  {mode.label}
                                </button>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              {[
                                { value: 'desktop', label: 'Desktop' },
                                { value: 'mobile', label: 'Mobile' },
                              ].map((viewport) => (
                                <button
                                  key={viewport.value}
                                  type="button"
                                  onClick={() => setWizardChatPreviewViewport(viewport.value as ChatbotPreviewViewport)}
                                  className={wizardChatPreviewViewport === viewport.value ? 'rounded-full border border-sky-300 bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800' : 'rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600'}
                                >
                                  {viewport.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="mt-3">
                            {renderChatbotPreview(createForm, { mode: wizardChatPreviewMode, viewport: wizardChatPreviewViewport, minHeight: wizardChatPreviewViewport === 'mobile' ? 620 : 560 })}
                          </div>

                          <div className="mt-3 grid gap-2 text-[11px] text-slate-600 sm:grid-cols-3">
                            <div className="rounded-2xl border border-white/70 bg-white/75 px-3 py-2">
                              <p className="font-semibold text-slate-900">Launcher</p>
                              <p className="mt-1">{getLauncherPositionLabel(createForm.launcherPosition)} · {createForm.launcherPlacement} · {createForm.launcherSize} · {createForm.launcherStartsCollapsed ? 'inicia cerrado' : 'inicia abierto'}</p>
                            </div>
                            <div className="rounded-2xl border border-white/70 bg-white/75 px-3 py-2">
                              <p className="font-semibold text-slate-900">Anclaje</p>
                              <p className="mt-1">X {normalizePixelValue(createForm.launcherOffsetX, '60')}px · Y {normalizePixelValue(createForm.launcherOffsetY, '60')}px</p>
                            </div>
                            <div className="rounded-2xl border border-white/70 bg-white/75 px-3 py-2">
                              <p className="font-semibold text-slate-900">Capas</p>
                              <p className="mt-1">L {normalizeZIndexValue(createForm.launcherZIndex, '2147483647')} · P {normalizeZIndexValue(createForm.panelZIndex, '2147483646')}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}
                    {createIsPublicWebForm ? (
                      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3">
                        <p className="text-[11px] uppercase tracking-[0.14em] text-sky-700">Iframe visible al crear</p>
                        <p className="mt-2 text-sm leading-6 text-sky-900">{wizardPreview.iframeUrl}</p>
                        <div className="mt-3 flex gap-2">
                          {[
                            { value: 'desktop', label: 'Desktop' },
                            { value: 'mobile', label: 'Mobile' },
                          ].map((viewport) => (
                            <button
                              key={viewport.value}
                              type="button"
                              onClick={() => setWizardChatPreviewViewport(viewport.value as ChatbotPreviewViewport)}
                              className={wizardChatPreviewViewport === viewport.value ? 'rounded-full border border-sky-300 bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-800' : 'rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600'}
                            >
                              {viewport.label}
                            </button>
                          ))}
                        </div>
                        <div className="mt-4">
                          {createForm.bridgeKind === 'BOOKING' ? renderBookingPreviewLegend() : renderWebFormPreview(createForm, { maxWidthClassName: wizardChatPreviewViewport === 'mobile' ? 'max-w-[340px]' : 'max-w-xl', outerPaddingClassName: 'p-4', titleClassName: 'text-lg', messageMinHeight: 112 })}
                        </div>
                        <div className="mt-3 grid gap-2 text-[11px] text-slate-600 sm:grid-cols-2 xl:grid-cols-4">
                          <div className="rounded-2xl border border-white/70 bg-white/75 px-3 py-2"><p className="font-semibold text-slate-900">Campos activos</p><p className="mt-1">{[createForm.showNameField && 'Nombre', createForm.showEmailField && 'Correo', createForm.showPhoneField && 'Teléfono', createForm.showCompanyField && 'Empresa', createForm.showCityField && 'Ciudad', createForm.showProductField && 'Producto', createForm.showMessageField && 'Mensaje', createForm.webFormCustomFields.length ? `${createForm.webFormCustomFields.length} personalizados` : ''].filter(Boolean).join(' · ')}</p></div>
                          <div className="rounded-2xl border border-white/70 bg-white/75 px-3 py-2"><p className="font-semibold text-slate-900">Finalidad</p><p className="mt-1">{getWebFormPurposeLabel(createForm.webFormPurpose)}</p></div>
                          <div className="rounded-2xl border border-white/70 bg-white/75 px-3 py-2"><p className="font-semibold text-slate-900">Tipografía</p><p className="mt-1">{normalizePixelValue(createForm.formFontSize, '14')}px · {createForm.fontFamily}</p></div>
                          <div className="rounded-2xl border border-white/70 bg-white/75 px-3 py-2"><p className="font-semibold text-slate-900">Forma</p><p className="mt-1">Radio {normalizePixelValue(createForm.formInputRadius, '16')}px · Gap {normalizePixelValue(createForm.formFieldSpacing, '14')}px{createForm.termsEnabled ? ' · términos activos' : ''}</p></div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              )}
            </div>

            {wizardStep !== 'template' ? <div className="flex min-h-0 flex-col overflow-hidden p-6">
              <div className="rounded-[28px] border border-slate-200 bg-[linear-gradient(180deg,#fbfdff,#ffffff)] p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-950 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">{createPreset.connectionModel}</span>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">{createPreset.readiness}</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900">{createPreset.name}</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">{createPreset.description}</p>
              </div>

              <div className="mt-5 flex-1 overflow-y-auto pr-1">
                {wizardStep === 'purpose' ? (
                  <div className="space-y-4">
                    {wizardSupportsPurpose ? (
                      <>
                        <div className="rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm">
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Paso 2 · Finalidad</p>
                          <h3 className="mt-2 text-xl font-semibold text-slate-950">Elige qué recibe el visitante al enviar el formulario</h3>
                          <p className="mt-1 text-sm leading-6 text-slate-600">
                            Puedes entregar un PDF o link por correo o WhatsApp, redirigir a una thank you page, entregar un cupón o simplemente capturar el lead. Después podrás crear todos los campos personalizados que necesites.
                          </p>
                        </div>
                        <CrmIntegrationsWebFormPurposeSection
                          form={createForm}
                          patchForm={(patch) => setCreateForm((current) => ({ ...current, ...patch }))}
                          onOpenFields={() => {
                            setWizardStep('config')
                            setWizardWebFormSection('fields')
                          }}
                        />
                      </>
                    ) : (
                      <div className="rounded-[26px] border border-dashed border-slate-200 bg-slate-50/80 p-6 text-sm leading-6 text-slate-500">
                        Esta plantilla no usa el formulario público de captura, así que no requiere finalidad. Continúa a la configuración para ajustar sus credenciales y conexión.
                      </div>
                    )}
                  </div>
                ) : wizardStep === 'config' ? (
                <div className="grid gap-4 md:grid-cols-2">
                {editingChannelId && selectedChannel?.id === editingChannelId ? (
                  <div className="md:col-span-2 rounded-[24px] border border-sky-200 bg-sky-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">Gestión del canal</p>
                        <p className="mt-1 text-sm leading-6 text-slate-700">Mientras editas, aquí también tienes los accesos principales del canal para no bajar a otros bloques.</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button asChild variant="outline" className="rounded-xl border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-50">
                          <Link href={`/dashboard/crm/chatbot?channelId=${selectedChannel.id}`}>Abrir Chatbot Studio</Link>
                        </Button>
                        <Button variant="outline" className="rounded-xl" onClick={() => void copyText('wizard-selected-endpoint', endpoint)}>
                          {copiedKey === 'wizard-selected-endpoint' ? 'Copiado' : 'Copiar endpoint'}
                        </Button>
                        {selectedChatbotEmbedUrl ? <Button asChild variant="outline" className="rounded-xl"><Link href={selectedChatbotEmbedUrl}>Ver iframe</Link></Button> : null}
                        {!channelIsArchived(selectedChannel) && selectedChannel.status === 'TESTING' ? (
                          <Button className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => void updateChannelStatus(selectedChannel.id, 'ACTIVE')} disabled={updatingChannelId === selectedChannel.id}>
                            Activar canal
                          </Button>
                        ) : null}
                        {!channelIsArchived(selectedChannel) && selectedChannel.status !== 'DISABLED' ? (
                          <Button variant="outline" className="rounded-xl" onClick={() => void updateChannelStatus(selectedChannel.id, 'DISABLED')} disabled={updatingChannelId === selectedChannel.id}>
                            Desactivar canal
                          </Button>
                        ) : null}
                        {!channelIsArchived(selectedChannel) && selectedChannel.status === 'DISABLED' ? (
                          <>
                            <Button variant="outline" className="rounded-xl" onClick={() => void updateChannelStatus(selectedChannel.id, 'TESTING')} disabled={updatingChannelId === selectedChannel.id}>
                              Reactivar en pruebas
                            </Button>
                            <Button variant="outline" className="rounded-xl" onClick={() => void setChannelArchived(selectedChannel.id, true)} disabled={updatingChannelId === selectedChannel.id}>
                              Archivar canal
                            </Button>
                          </>
                        ) : null}
                        {channelIsArchived(selectedChannel) ? (
                          <Button variant="outline" className="rounded-xl" onClick={() => void setChannelArchived(selectedChannel.id, false)} disabled={updatingChannelId === selectedChannel.id}>
                            Restaurar canal
                          </Button>
                        ) : null}
                        <Button variant="outline" className="rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50" onClick={() => openChannelRemoval(selectedChannel)} disabled={deletingChannelId === selectedChannel.id || updatingChannelId === selectedChannel.id}>
                          {deletingChannelId === selectedChannel.id ? 'Eliminando...' : 'Eliminar canal'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : null}
                {!createIsPublicWebForm && !createIsChatbot ? (
                  <>
                <div className="grid gap-2 md:col-span-2">
                  <Label>Nombre del canal</Label>
                  <Input value={createForm.name} onChange={(e) => setCreateForm((prev) => ({ ...prev, name: e.target.value }))} className="h-11 rounded-xl" />
                </div>
                <div className="grid gap-2">
                  <Label>Proveedor técnico</Label>
                  <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                    {createForm.provider}
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label>Estado inicial</Label>
                  <Select value={createForm.status} onValueChange={(value) => setCreateForm((prev) => ({ ...prev, status: value as ChannelStatus }))}>
                    <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CHANNEL_STATUS_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2 md:col-span-2">
                  <Label>Token de prueba / verificación</Label>
                  <div className="flex gap-2">
                    <Input value={createForm.testingToken} onChange={(e) => setCreateForm((prev) => ({ ...prev, testingToken: e.target.value }))} className="h-11 rounded-xl" />
                    <Button type="button" variant="outline" className="rounded-xl" onClick={() => setCreateForm((prev) => ({ ...prev, testingToken: makeDemoToken() }))}>Regenerar</Button>
                  </div>
                  <p className="text-xs leading-5 text-slate-500">Se usa para pruebas seguras, verificación y bridges demo.</p>
                </div>
                  </>
                ) : null}
                {createUsesWebhook ? (
                  <>
                    {usesMetaProvider(createForm.provider) ? (
                      <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-4 text-sm text-sky-900 md:col-span-2">
                        <p className="font-semibold">Conexión Meta recomendada para este canal</p>
                        <p className="mt-2 leading-6">
                          Primero crea el canal y usa OAuth con Meta. Después selecciona el número, página o cuenta sincronizada desde el panel del canal. La configuración manual queda solo como respaldo.
                        </p>
                        <div className="mt-4 grid gap-2">
                          {wizardMetaChecklist.map((item) => (
                            <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-white/80 px-3 py-2">
                              <span className={item.done ? 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-700' : 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-700'}>{item.done ? 'OK' : '!'}</span>
                              <div>
                                <p className="font-medium text-slate-900">{item.label}</p>
                                <p className="text-xs leading-5 text-slate-600">{item.hint}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                        {(() => {
                          const socialSummary = getMetaSocialOperationalSummary(createForm.provider, language)
                          if (!socialSummary) return null

                          return (
                            <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-white/80 p-4">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">{socialSummary.title}</p>
                                <p className="mt-1 text-xs leading-5 text-slate-600">{socialSummary.summary}</p>
                              </div>
                              <div className="grid gap-3 md:grid-cols-3">
                                <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-blue-700">{socialSummary.connectTitle}</p>
                                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                                    {socialSummary.connectBullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                  </ul>
                                </div>
                                <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-700">{socialSummary.verifyTitle}</p>
                                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                                    {socialSummary.verifyBullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                  </ul>
                                </div>
                                <div className={createForm.provider === 'INSTAGRAM_DM' ? 'rounded-2xl border border-fuchsia-200 bg-fuchsia-50/80 p-3' : 'rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3'}>
                                  <p className={createForm.provider === 'INSTAGRAM_DM' ? 'text-[11px] font-semibold uppercase tracking-[0.16em] text-fuchsia-700' : 'text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700'}>{socialSummary.respondTitle}</p>
                                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-5 text-slate-700">
                                    {socialSummary.respondBullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                  </ul>
                                </div>
                              </div>
                            </div>
                          )
                        })()}
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                          <Button type="button" variant="outline" className="rounded-xl border-sky-200 bg-white text-sky-800 hover:bg-sky-100" onClick={() => setWizardMetaAdvancedOpen((current) => !current)}>
                            {wizardMetaAdvancedOpen ? 'Ocultar configuración manual avanzada' : 'Mostrar configuración manual avanzada'}
                          </Button>
                          <p className="text-xs leading-5 text-slate-600">Úsala solo si el cliente aún no autoriza OAuth o si necesitas cargar un identificador puntual para una prueba controlada.</p>
                        </div>
                      </div>
                    ) : null}
                    {(!usesMetaProvider(createForm.provider) || wizardMetaAdvancedOpen) ? (
                      <>
                        <div className="grid gap-2">
                          <Label>{getMetaManualFieldCopy(createForm.provider, language).accountLabel}</Label>
                          <Input value={createForm.externalAccountId} onChange={(e) => setCreateForm((prev) => ({ ...prev, externalAccountId: e.target.value }))} className="h-11 rounded-xl" placeholder={getMetaManualFieldCopy(createForm.provider, language).accountPlaceholder} />
                        </div>
                        <div className="grid gap-2">
                          <Label>{getMetaManualFieldCopy(createForm.provider, language).assetLabel}</Label>
                          <Input
                            value={createForm.provider === 'WHATSAPP_CLOUD' || createForm.provider === 'WHATSAPP_SANDBOX' ? createForm.externalPhoneNumberId : createForm.externalPageId}
                            onChange={(e) => setCreateForm((prev) => ({
                              ...prev,
                              ...(createForm.provider === 'WHATSAPP_CLOUD' || createForm.provider === 'WHATSAPP_SANDBOX'
                                ? { externalPhoneNumberId: e.target.value }
                                : { externalPageId: e.target.value }),
                            }))}
                            className="h-11 rounded-xl"
                            placeholder={getMetaManualFieldCopy(createForm.provider, language).assetPlaceholder}
                          />
                        </div>
                        {createForm.provider === 'WHATSAPP_CLOUD' || createForm.provider === 'WHATSAPP_SANDBOX' ? (
                          <>
                            <div className="grid gap-2 md:col-span-2">
                              <Label>Modo de conexión del número</Label>
                              <Select value={createForm.whatsappConnectionMode} onValueChange={(value) => setCreateForm((prev) => ({ ...prev, whatsappConnectionMode: value as WhatsAppConnectionMode }))}>
                                <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="CRM_ONLY">Solo CRM</SelectItem>
                                  <SelectItem value="HYBRID_CRM_PHONE">Híbrido CRM + celular</SelectItem>
                                </SelectContent>
                              </Select>
                              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-700">
                                <p className="font-semibold text-slate-900">{createForm.whatsappConnectionMode === 'CRM_ONLY' ? 'Solo CRM' : 'Híbrido CRM + celular'}</p>
                                <p className="mt-1 leading-5">
                                  {createForm.whatsappConnectionMode === 'CRM_ONLY'
                                    ? 'El número se atiende principalmente desde el inbox del CRM. Es el modo recomendado cuando quieres multiagente, trazabilidad, automatización y menos riesgo de doble respuesta.'
                                    : 'El número debe convivir entre CRM y WhatsApp Business App. El CRM refleja actividad y aplica alertas, pero este modo exige más disciplina operativa y compatibilidad real con Meta.'}
                                </p>
                                <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                                  <table className="min-w-full text-left text-[11px] text-slate-700">
                                    <thead>
                                      <tr className="border-b border-slate-100 text-slate-500">
                                        <th className="px-3 py-2 font-semibold">Modo</th>
                                        <th className="px-3 py-2 font-semibold">Cuándo usarlo</th>
                                        <th className="px-3 py-2 font-semibold">Riesgo</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      <tr className="border-b border-slate-100 align-top">
                                        <td className="px-3 py-2 font-medium text-slate-900">Solo CRM</td>
                                        <td className="px-3 py-2">Cuando el equipo comercial trabajará desde el CRM como canal principal.</td>
                                        <td className="px-3 py-2">Bajo riesgo de colisión y mejor auditoría.</td>
                                      </tr>
                                      <tr className="align-top">
                                        <td className="px-3 py-2 font-medium text-slate-900">Híbrido CRM + celular</td>
                                        <td className="px-3 py-2">Cuando el cliente todavía necesita responder desde el celular además del CRM.</td>
                                        <td className="px-3 py-2">Más riesgo de doble respuesta, exige alertas y disciplina operativa.</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </div>
                                <p className="mt-3 leading-5 text-slate-500">Referencia rápida de cobro Meta: utilitarias suelen moverse aprox. entre USD 0,01 y 0,03; autenticación entre USD 0,01 y 0,04; marketing entre USD 0,03 y 0,12 por plantilla, según país y tabla vigente.</p>
                              </div>
                            </div>
                            <div className="grid gap-2">
                              <Label>Número visible de WhatsApp</Label>
                              <Input value={createForm.whatsappDisplayPhoneNumber} onChange={(e) => setCreateForm((prev) => ({ ...prev, whatsappDisplayPhoneNumber: e.target.value }))} className="h-11 rounded-xl" placeholder="+57 320 2102047" />
                              <p className="text-xs leading-5 text-slate-500">Opcional. Se usa para mostrar el número legible cuando Meta solo devuelve el Phone Number ID.</p>
                            </div>
                            <div className="grid gap-2 md:col-span-2">
                              <Label>Access Token Cloud API</Label>
                              <Input value={createForm.whatsappAccessToken} onChange={(e) => setCreateForm((prev) => ({ ...prev, whatsappAccessToken: e.target.value }))} className="h-11 rounded-xl" placeholder="EAAG..." />
                              <p className="text-xs leading-5 text-slate-500">Si lo dejas vacío, el inbox seguirá operando en modo demo local para mensajes salientes.</p>
                            </div>
                            <div className="grid gap-2">
                              <Label>Versión Graph API</Label>
                              <Input value={createForm.whatsappApiVersion} onChange={(e) => setCreateForm((prev) => ({ ...prev, whatsappApiVersion: e.target.value }))} className="h-11 rounded-xl" placeholder="v23.0" />
                            </div>
                            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 md:col-span-2">
                              <p className="font-semibold">Límites operativos para controlar costo</p>
                              <p className="mt-2 leading-6">Estos topes se aplican antes de despachar mensajes salientes con costo desde el inbox. Déjalos vacíos si no quieres límite en ese nivel.</p>
                              <div className="mt-4 grid gap-3 md:grid-cols-2">
                                <div className="grid gap-2">
                                  <Label>Límite diario por canal</Label>
                                  <Input value={createForm.outboundLimitPerChannelDay} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerChannelDay: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="200" />
                                </div>
                                <div className="grid gap-2">
                                  <Label>Límite mensual por canal</Label>
                                  <Input value={createForm.outboundLimitPerChannelMonth} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerChannelMonth: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="3000" />
                                </div>
                                <div className="grid gap-2">
                                  <Label>Límite diario por empresa</Label>
                                  <Input value={createForm.outboundLimitPerEmpresaDay} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerEmpresaDay: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="500" />
                                </div>
                                <div className="grid gap-2">
                                  <Label>Límite mensual por empresa</Label>
                                  <Input value={createForm.outboundLimitPerEmpresaMonth} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerEmpresaMonth: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="10000" />
                                </div>
                              </div>
                              <p className="mt-3 text-xs leading-5 text-amber-800">El conteo usa mensajes salientes con providerMessageId real. Cuando se supera un tope, el inbox bloquea el envío, registra el intento fallido y deja trazabilidad en la actividad CRM.</p>
                            </div>
                          </>
                        ) : null}
                        {usesMetaProvider(createForm.provider) && createForm.provider !== 'WHATSAPP_CLOUD' && createForm.provider !== 'WHATSAPP_SANDBOX' ? (
                          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900 md:col-span-2">
                            <p className="font-semibold">Límites operativos para controlar costo y volumen</p>
                            <p className="mt-2 leading-6">Estos topes se aplican antes de despachar mensajes salientes por Meta desde el inbox. Déjalos vacíos si no quieres límite en ese nivel.</p>
                            <div className="mt-4 grid gap-3 md:grid-cols-2">
                              <div className="grid gap-2">
                                <Label>Límite diario por canal</Label>
                                <Input value={createForm.outboundLimitPerChannelDay} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerChannelDay: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="200" />
                              </div>
                              <div className="grid gap-2">
                                <Label>Límite mensual por canal</Label>
                                <Input value={createForm.outboundLimitPerChannelMonth} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerChannelMonth: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="3000" />
                              </div>
                              <div className="grid gap-2">
                                <Label>Límite diario por empresa</Label>
                                <Input value={createForm.outboundLimitPerEmpresaDay} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerEmpresaDay: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="500" />
                              </div>
                              <div className="grid gap-2">
                                <Label>Límite mensual por empresa</Label>
                                <Input value={createForm.outboundLimitPerEmpresaMonth} onChange={(e) => setCreateForm((prev) => ({ ...prev, outboundLimitPerEmpresaMonth: e.target.value.replace(/[^0-9]/g, '') }))} className="h-11 rounded-xl" placeholder="10000" />
                              </div>
                            </div>
                            <p className="mt-3 text-xs leading-5 text-amber-800">El porcentaje y el bloqueo usan mensajes salientes con providerMessageId real, igual que en WhatsApp Cloud.</p>
                          </div>
                        ) : null}
                      </>
                    ) : null}
                  </>
                ) : null}

                {!createIsPublicWebForm && !createIsBridge && createForm.provider === 'WEB_FORM' ? (
                  <div className="grid gap-2 md:col-span-2">
                    <Label>Selector del formulario legacy</Label>
                    <Input value={createForm.formSelector} onChange={(e) => setCreateForm((prev) => ({ ...prev, formSelector: e.target.value }))} className="h-11 rounded-xl" placeholder="#lead-form" />
                    <p className="text-xs leading-5 text-slate-500">Se conserva para sitios que ya tienen su propio formulario. El modo recomendado ahora es iframe público hospedado por SGDigital.</p>
                  </div>
                ) : null}

                {!createIsPublicWebForm && createForm.provider === 'WEB_FORM' ? (
                  <div className="grid gap-2 md:col-span-2">
                    <Label>Tipo de bridge</Label>
                    <Select value={createForm.bridgeKind} onValueChange={(value) => setCreateForm((prev) => ({ ...prev, bridgeKind: value as CrmBridgeKind }))}>
                      <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GENERIC">GENERIC</SelectItem>
                        <SelectItem value="BOOKING">BOOKING</SelectItem>
                        <SelectItem value="GMAIL">GMAIL</SelectItem>
                        <SelectItem value="OUTLOOK">OUTLOOK</SelectItem>
                        <SelectItem value="GOOGLE_SHEETS">GOOGLE_SHEETS</SelectItem>
                        <SelectItem value="GOOGLE_CALENDAR">GOOGLE_CALENDAR</SelectItem>
                        <SelectItem value="MICROSOFT_365_CALENDAR">MICROSOFT_365_CALENDAR</SelectItem>
                        <SelectItem value="SLACK">SLACK</SelectItem>
                        <SelectItem value="TEAMS">TEAMS</SelectItem>
                        <SelectItem value="META_LEAD_ADS">META_LEAD_ADS</SelectItem>
                        <SelectItem value="EXTERNAL_FORM">EXTERNAL_FORM</SelectItem>
                        <SelectItem value="TIKTOK">TIKTOK</SelectItem>
                        <SelectItem value="YOUTUBE">YOUTUBE</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}

                {createForm.provider === 'WEB_FORM' && isOutgoingWebhookBridge(createForm.bridgeKind) ? (
                  <div className="grid gap-2 md:col-span-2">
                    <Label>Webhook saliente</Label>
                    <Input value={createForm.outgoingWebhookUrl} onChange={(e) => setCreateForm((prev) => ({ ...prev, outgoingWebhookUrl: e.target.value }))} className="h-11 rounded-xl" placeholder={createForm.bridgeKind === 'SLACK' ? 'https://hooks.slack.com/services/...' : createForm.bridgeKind === 'TEAMS' ? 'https://...webhook.office.com/...' : 'https://tu-automatizacion.com/webhooks/calendar'} />
                    <p className="text-xs leading-5 text-slate-500">Los bridges salientes disparan POST automáticos cuando el CRM crea nuevas tareas con fecha o registra citas web.</p>
                  </div>
                ) : null}

                {createForm.provider === 'WEB_FORM' && createForm.bridgeKind === 'GOOGLE_SHEETS' ? (
                  <>
                    <div className="grid gap-2 md:col-span-2">
                      <Label>URL CSV publicada</Label>
                      <Input value={createForm.googleSheetsPublishedCsvUrl} onChange={(e) => setCreateForm((prev) => ({ ...prev, googleSheetsPublishedCsvUrl: e.target.value }))} className="h-11 rounded-xl" placeholder="https://docs.google.com/spreadsheets/d/.../gviz/tq?tqx=out:csv" />
                      <p className="text-xs leading-5 text-slate-500">Si la hoja está publicada o compartida por link CSV, esta es la vía más directa para preview, import y export operativos.</p>
                    </div>
                    <div className="grid gap-2">
                      <Label>Spreadsheet ID</Label>
                      <Input value={createForm.googleSheetsSpreadsheetId} onChange={(e) => setCreateForm((prev) => ({ ...prev, googleSheetsSpreadsheetId: e.target.value }))} className="h-11 rounded-xl" placeholder="1AbC..." />
                    </div>
                    <div className="grid gap-2">
                      <Label>Nombre de pestaña</Label>
                      <Input value={createForm.googleSheetsSheetName} onChange={(e) => setCreateForm((prev) => ({ ...prev, googleSheetsSheetName: e.target.value }))} className="h-11 rounded-xl" placeholder="Leads" />
                    </div>
                    <div className="grid gap-2">
                      <Label>Límite por importación</Label>
                      <Input value={createForm.googleSheetsRowLimit} onChange={(e) => setCreateForm((prev) => ({ ...prev, googleSheetsRowLimit: e.target.value.replace(/[^0-9]/g, '') || '200' }))} className="h-11 rounded-xl" placeholder="200" />
                    </div>
                    <div className="grid gap-2">
                      <Label>Modo de importación</Label>
                      <Select value={createForm.googleSheetsImportMode} onValueChange={(value) => setCreateForm((prev) => ({ ...prev, googleSheetsImportMode: value as 'LEADS_ONLY' | 'LEADS_AND_OPPORTUNITIES' }))}>
                        <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="LEADS_ONLY">Solo leads</SelectItem>
                          <SelectItem value="LEADS_AND_OPPORTUNITIES">Leads y oportunidades</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {createForm.googleSheetsImportMode === 'LEADS_AND_OPPORTUNITIES' ? (
                      <div className="grid gap-2">
                        <Label>Etapa inicial de oportunidad</Label>
                        <Select value={createForm.googleSheetsOpportunityStage} onValueChange={(value) => setCreateForm((prev) => ({ ...prev, googleSheetsOpportunityStage: value }))}>
                          <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="NEW">NEW</SelectItem>
                            <SelectItem value="QUALIFIED">QUALIFIED</SelectItem>
                            <SelectItem value="PROPOSAL">PROPOSAL</SelectItem>
                            <SelectItem value="NEGOTIATION">NEGOTIATION</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    ) : null}
                    <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 text-sm text-sky-900 md:col-span-2">
                      <p className="font-semibold">Columnas que debe tener la hoja</p>
                      <p className="mt-2 leading-6"><span className="font-semibold">Obligatorias (al menos una):</span> nombre, email/correo o telefono.</p>
                      <p className="mt-1 leading-6"><span className="font-semibold">Recomendadas:</span> empresa, ciudad, producto/servicio, mensaje/comentarios.</p>
                      <p className="mt-1 leading-6"><span className="font-semibold">Opcionales:</span> documento/nit, landing/url, campana, medio, utm_source, utm_campaign, oportunidad, valor esperado, probabilidad, fecha de cierre.</p>
                      <p className="mt-2 text-xs leading-5 text-sky-700">La primera fila debe ser de encabezados. Evita comillas dobles sin escapar y saltos de línea dentro de las celdas. Las columnas no reconocidas se ignoran.</p>
                    </div>
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900 md:col-span-2">
                      <p className="font-semibold">Primer slice operativo</p>
                      <p className="mt-2 leading-6">Este bridge ya deja lista la previsualización de filas, la importación al CRM y la exportación CSV del propio canal. OAuth y service account quedan para la fase enterprise, pero el flujo comercial ya puede operar hoy.</p>
                    </div>
                  </>
                ) : null}

                {createIsPublicWebForm ? <div className="md:col-span-2">{renderWebFormConfigurationSections('wizard')}</div> : null}

                {createIsChatbot ? <div className="md:col-span-2">{renderChatbotWizardConfigurationSections()}</div> : null}
                </div>
                ) : wizardStep === 'review' ? (
                  <div className="space-y-4">
                    <div className="rounded-[26px] border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-5">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Resumen final</p>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200 bg-white p-3">
                          <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Canal</p>
                          <p className="mt-2 text-sm font-semibold text-slate-900">{createForm.name || createPreset.name}</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white p-3">
                          <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Proveedor</p>
                          <p className="mt-2 text-sm font-semibold text-slate-900">{createForm.provider}</p>
                        </div>
                        {usesMetaProvider(createForm.provider) ? (
                          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3 sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-sky-700">Siguiente paso después de crear</p>
                            <p className="mt-2 text-sm font-semibold text-sky-900">{createForm.provider === 'WHATSAPP_CLOUD' || createForm.provider === 'WHATSAPP_SANDBOX' ? 'Conecta Meta y aplica el número sincronizado' : createForm.provider === 'INSTAGRAM_DM' ? 'Conecta Meta y aplica la cuenta de Instagram sincronizada' : 'Conecta Meta y aplica la página sincronizada'}</p>
                            <p className="mt-2 text-xs leading-5 text-sky-800">{createForm.provider === 'WHATSAPP_CLOUD' || createForm.provider === 'WHATSAPP_SANDBOX' ? 'Después de guardar el canal, usa Conectar con Meta. Cuando vuelvas, selecciona el número correcto desde el bloque Conexión real con Meta.' : createForm.provider === 'INSTAGRAM_DM' ? 'Después de guardar el canal, usa Conectar con Meta. Cuando vuelvas, selecciona la cuenta profesional correcta y confirma una prueba real de DM desde el bloque Conexión real con Meta.' : 'Después de guardar el canal, usa Conectar con Meta. Cuando vuelvas, selecciona la página correcta y confirma una prueba real de Messenger desde el bloque Conexión real con Meta.'}</p>
                            {(() => {
                              const socialSummary = getMetaSocialOperationalSummary(createForm.provider, language)
                              if (!socialSummary) return null

                              return (
                                <div className="mt-3 grid gap-2 md:grid-cols-3">
                                  <div className="rounded-2xl border border-blue-200 bg-white/90 px-3 py-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-700">{socialSummary.connectTitle}</p>
                                    <p className="mt-1 text-xs leading-5 text-slate-700">{socialSummary.connectBullets[0]}</p>
                                  </div>
                                  <div className="rounded-2xl border border-amber-200 bg-white/90 px-3 py-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700">{socialSummary.verifyTitle}</p>
                                    <p className="mt-1 text-xs leading-5 text-slate-700">{socialSummary.verifyBullets[0]}</p>
                                  </div>
                                  <div className="rounded-2xl border border-emerald-200 bg-white/90 px-3 py-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700">{socialSummary.respondTitle}</p>
                                    <p className="mt-1 text-xs leading-5 text-slate-700">{socialSummary.respondBullets[0]}</p>
                                  </div>
                                </div>
                              )
                            })()}
                          </div>
                        ) : null}
                        {requiresMetaOAuthBeforeActive(createForm) ? (
                          <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3 sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-rose-700">Bloqueo de salida productiva</p>
                            <p className="mt-2 text-sm font-semibold text-rose-900">WhatsApp Cloud no puede guardarse en ACTIVE antes de conectar Meta</p>
                            <p className="mt-2 text-xs leading-5 text-rose-800">Esto evita dejar números productivos cobrando sobre un activo manual o equivocado. Crea el canal en TESTING y cambia a ACTIVE solo cuando el número del cliente ya quede sincronizado.</p>
                          </div>
                        ) : null}
                        <div className="rounded-2xl border border-slate-200 bg-white p-3 sm:col-span-2">
                          <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Endpoint o ruta</p>
                          <p className="mt-2 break-all text-sm font-semibold text-slate-900">{wizardPreview.endpointPreview}</p>
                        </div>
                        {createForm.provider === 'WEB_CHATBOT' ? (
                          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-emerald-700">Iframe del chatbot</p>
                            <p className="mt-2 break-all text-sm font-semibold text-emerald-900">{wizardPreview.iframeUrl}</p>
                            <p className="mt-2 text-xs text-emerald-800">Se habilita automáticamente al crear el canal y luego también queda visible en la vista previa lateral del canal.</p>
                          </div>
                        ) : null}
                        {createIsPublicWebForm ? (
                          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3 sm:col-span-2">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-sky-700">Iframe del formulario</p>
                            <p className="mt-2 break-all text-sm font-semibold text-sky-900">{wizardPreview.iframeUrl}</p>
                            <p className="mt-2 text-xs text-sky-800">Quedará disponible al crear el canal para copiar la URL pública o el iframe desde la pestaña Formulario.</p>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : wizardStep === 'implementation' ? (
                  createForm.provider === 'WEB_CHATBOT' ? (
                    <div className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm">
                      <h3 className="text-xl font-semibold text-slate-950">Código del Widget</h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">Copia y pega este código en tu sitio web para mostrar el widget de chat.</p>
                      <div className="mt-4 space-y-4">
                        {wizardImplementationCards.map((asset) => (
                          <div key={asset.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">{asset.title}</p>
                              </div>
                              <Button type="button" variant="outline" className="rounded-xl" onClick={() => void copyText(asset.id, asset.value)}>
                                <Copy className="mr-2 h-4 w-4" />
                                {copiedKey === asset.id ? 'Copiado' : asset.copyLabel}
                              </Button>
                            </div>
                            <Textarea value={asset.value} readOnly rows={Math.min(18, Math.max(3, asset.value.split('\n').length + 1))} className="mt-3 font-mono text-xs" />
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="rounded-[26px] border border-slate-200 bg-[linear-gradient(180deg,#fff,#f8fafc)] p-5">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Implementación paso a paso</p>
                        <h3 className="mt-2 text-xl font-semibold text-slate-950">{wizardImplementationGuide.title}</h3>
                        <p className="mt-2 text-sm leading-6 text-slate-600">{wizardImplementationGuide.summary}</p>
                        <div className="mt-4 grid gap-3 md:grid-cols-2">
                          <div className="rounded-2xl border border-slate-200 bg-white p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Implementador</p>
                            <p className="mt-2 text-sm font-medium text-slate-900">{wizardImplementationGuide.audience}</p>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-white p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Tiempo estimado</p>
                            <p className="mt-2 text-sm font-medium text-slate-900">{wizardImplementationGuide.estimatedTime}</p>
                          </div>
                        </div>
                        {wizardImplementationGuide.prerequisites.length ? (
                          <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                            <p className="text-sm font-semibold text-slate-900">Prerrequisitos</p>
                            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-600">
                              {wizardImplementationGuide.prerequisites.map((item) => <li key={item}>{item}</li>)}
                            </ul>
                          </div>
                        ) : null}
                      </div>

                      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
                        <div className="space-y-4">
                          {wizardImplementationGuide.steps.map((step, index) => (
                            <div key={`${step.title}-${index}`} className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                              <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                              <p className="mt-2 text-sm leading-6 text-slate-600">{step.detail}</p>
                              {step.bullets.length ? (
                                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6 text-slate-600">
                                  {step.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                                </ul>
                              ) : null}
                            </div>
                          ))}
                        </div>

                        <div className="space-y-4">
                          <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                            <p className="text-sm font-semibold text-slate-900">Referencias rápidas</p>
                            <div className="mt-3 space-y-3">
                              {wizardImplementationGuide.assets.map((asset) => (
                                <div key={`${asset.label}-${asset.value}`} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{asset.label}</p>
                                  <p className="mt-2 break-all text-sm font-medium text-slate-900">{asset.value}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-[24px] border border-slate-200 bg-white p-4 shadow-sm">
                            <p className="text-sm font-semibold text-slate-900">Código y activos para copiar</p>
                            <div className="mt-3 space-y-4">
                              {wizardImplementationCards.map((asset) => (
                                <div key={asset.id} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="text-sm font-semibold text-slate-900">{asset.title}</p>
                                      <p className="mt-1 text-xs leading-5 text-slate-500">{asset.description}</p>
                                    </div>
                                    <Button type="button" variant="outline" className="rounded-xl" onClick={() => void copyText(asset.id, asset.value)} disabled={asset.disabled}>
                                      <Copy className="mr-2 h-4 w-4" />
                                      {copiedKey === asset.id ? 'Copiado' : asset.copyLabel}
                                    </Button>
                                  </div>
                                  <Textarea value={asset.value} readOnly rows={Math.min(18, Math.max(3, asset.value.split('\n').length + 1))} className="mt-3 font-mono text-xs" />
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="rounded-[24px] border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
                            <p className="text-sm font-semibold text-emerald-900">Validación final</p>
                            <div className="mt-3 space-y-2">
                              {wizardImplementationGuide.validations.map((item) => (
                                <div key={item} className="rounded-2xl border border-emerald-200 bg-white/90 px-3 py-2 text-sm text-emerald-900">
                                  {item}
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="rounded-[26px] border border-dashed border-slate-200 bg-slate-50/80 p-6 text-sm text-slate-500">
                    Elige una plantilla a la izquierda para continuar con la configuración.
                  </div>
                )}
              </div>

              <DialogFooter className="mt-5 border-t border-slate-100 pt-5">
                <Button
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => setWizardStep(
                    wizardStep === 'implementation'
                      ? 'review'
                      : wizardStep === 'review'
                        ? 'config'
                        : wizardStep === 'config' && wizardSupportsPurpose
                          ? 'purpose'
                          : 'template'
                  )}
                  disabled={saving}
                >
                  Atrás
                </Button>
                {wizardStep === 'purpose' ? <Button variant="outline" className="rounded-xl" onClick={() => setWizardStep('config')} disabled={saving}>Continuar a configuración</Button> : null}
                {wizardStep === 'config' ? <Button variant="outline" className="rounded-xl" onClick={() => setWizardStep('review')} disabled={saving}>Revisar canal</Button> : null}
                {wizardStep === 'review' ? <Button variant="outline" className="rounded-xl" onClick={() => setWizardStep('implementation')} disabled={saving}>Ver implementación</Button> : null}
                <Button variant="outline" className="rounded-xl" onClick={() => setCreateOpen(false)} disabled={saving}>Cancelar</Button>
                <Button className="rounded-xl bg-slate-950 text-white hover:bg-slate-800" onClick={() => void saveChannel()} disabled={saving || wizardStep !== 'implementation'}>
                  {saving ? (editingChannelId ? 'Guardando...' : 'Creando...') : (editingChannelId ? 'Guardar cambios' : 'Crear canal')}
                </Button>
              </DialogFooter>
            </div> : null}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={metaOnboardingOpen} onOpenChange={(open) => {
        setMetaOnboardingOpen(open)
        if (!open && metaOnboardingState !== 'waiting') {
          setMetaOnboardingState('idle')
          setMetaOnboardingMessage('')
        }
      }}>
        <DialogContent className="max-w-2xl rounded-[30px] border-sky-200 bg-white p-0 shadow-[0_28px_80px_-42px_rgba(14,165,233,0.32)]">
          <div className="rounded-t-[30px] bg-[radial-gradient(circle_at_top_left,rgba(59,130,246,.18),transparent_40%),linear-gradient(180deg,#eff6ff,#ffffff)] p-6">
            <DialogHeader>
              <DialogTitle>Onboarding guiado de Meta</DialogTitle>
              <DialogDescription>Conecta el canal sin salir del contexto del CRM y vuelve al panel para confirmar el activo sincronizado.</DialogDescription>
            </DialogHeader>
          </div>

          <div className="space-y-5 p-6 pt-4">
            {selectedChannel && usesMetaProvider(selectedChannel.provider) ? (
              <>
                <div className="rounded-[24px] border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Canal</p>
                  <p className="mt-2 text-lg font-semibold text-slate-950">{selectedChannel.name}</p>
                  <p className="mt-1 text-sm text-slate-600">{getChannelProviderLabel(selectedChannel.provider, selectedBridgeKind as CrmBridgeKind)}</p>
                </div>

                <div className="grid gap-2">
                  {selectedMetaOnboardingChecklist.map((item) => (
                    <div key={item.label} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-3">
                      <span className={item.done ? 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-700' : 'mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-700'}>{item.done ? 'OK' : '!'}</span>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{item.label}</p>
                        <p className="text-xs leading-5 text-slate-500">{item.hint}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="rounded-[24px] border border-sky-200 bg-sky-50/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-700">Ruta guiada</p>
                  <div className="mt-3 space-y-2 text-sm text-slate-700">
                    <p>1. Valida las condiciones previas del canal.</p>
                    <p>2. Pulsa {getMetaConnectActionCopy(selectedChannel.provider, selectedMeta.hasConnection, language)}. {getMetaRedirectExpectationCopy(selectedChannel.provider, language)}</p>
                    <p>3. Autoriza el acceso y espera el regreso automático al CRM.</p>
                    <p>4. Si Meta devuelve varios activos, selecciónalos abajo en el bloque Conexión real con Meta.</p>
                  </div>
                </div>

                {metaOnboardingMessage ? (
                  <div className={metaOnboardingState === 'error' ? 'rounded-[24px] border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-900' : metaOnboardingState === 'success' ? 'rounded-[24px] border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900' : 'rounded-[24px] border border-sky-200 bg-sky-50/80 p-4 text-sm text-sky-900'}>
                    {metaOnboardingMessage}
                  </div>
                ) : null}

                <DialogFooter className="border-t border-slate-100 pt-4">
                  <Button variant="outline" className="rounded-xl" onClick={() => setMetaOnboardingOpen(false)} disabled={metaOnboardingState === 'waiting'}>
                    {metaOnboardingState === 'success' ? 'Cerrar' : 'Cancelar'}
                  </Button>
                  <Button type="button" className="rounded-xl bg-[#1877f2] text-white hover:bg-[#166fe0]" onClick={() => void launchMetaPopup(selectedChannel)} disabled={metaOnboardingState === 'waiting'}>
                    {(() => {
                      const MetaConnectIcon = getMetaConnectBrandIcon(selectedChannel.provider)
                      return <MetaConnectIcon className="mr-2 h-4 w-4" />
                    })()}
                    {metaOnboardingState === 'waiting'
                      ? (language === 'en' ? 'Waiting for authorization...' : 'Esperando autorización...')
                      : getMetaConnectActionCopy(selectedChannel.provider, selectedMeta.hasConnection, language)}
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <div className="rounded-[24px] border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-900">
                Selecciona primero un canal Meta para iniciar este onboarding.
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteCandidate)} onOpenChange={(open) => { if (!open) closeChannelRemoval() }}>
        <DialogContent className="max-w-lg rounded-[30px] border-rose-200 bg-white p-0 shadow-[0_28px_80px_-42px_rgba(244,63,94,0.35)]">
          <div className="rounded-t-[30px] bg-[radial-gradient(circle_at_top_left,rgba(251,113,133,.18),transparent_40%),linear-gradient(180deg,#fff1f2,#ffffff)] p-6">
            <DialogHeader>
              <DialogTitle>
                {removalStep === 'blocked'
                  ? 'Este canal no se puede eliminar'
                  : removalStep === 'deactivated'
                    ? 'Canal desactivado'
                    : removalStep === 'testing'
                      ? 'Eliminar canal en modo testing'
                      : 'Eliminar canal configurado'}
              </DialogTitle>
              <DialogDescription>
                {removalStep === 'blocked'
                  ? 'El canal ya tiene actividad registrada. Para conservar el histórico comercial puedes desactivarlo o archivarlo.'
                  : removalStep === 'deactivated'
                    ? 'El canal quedó fuera de operación. Si ya no lo vas a usar, archívalo para que salga del panel de canales configurados.'
                    : removalStep === 'testing'
                      ? 'El canal está en modo testing, así que toda su información es de prueba y se puede eliminar junto al canal.'
                      : 'Esta acción solo funciona si el canal aún no tiene conversaciones ni capturas asociadas.'}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="space-y-4 p-6 pt-4">
            <div className={`rounded-[24px] border p-4 ${removalStep === 'deactivated' ? 'border-emerald-200 bg-emerald-50/70' : removalStep === 'blocked' ? 'border-amber-200 bg-amber-50/70' : 'border-rose-200 bg-rose-50/70'}`}>
              <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${removalStep === 'deactivated' ? 'text-emerald-700' : removalStep === 'blocked' ? 'text-amber-700' : 'text-rose-700'}`}>Canal seleccionado</p>
              <p className="mt-2 text-lg font-semibold text-slate-950">{deleteCandidate?.name}</p>
              <p className="mt-1 text-sm text-slate-600">{deleteCandidate ? getChannelProviderLabel(deleteCandidate.provider, getBridgeKind((deleteCandidate.settingsJson as Record<string, unknown> | null | undefined) ?? null)) : ''}</p>
              {removalStep === 'blocked' ? (
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Actividad detectada: <strong>{deleteCandidate?._count?.conversations ?? 0}</strong> conversaciones y <strong>{deleteCandidate?._count?.captures ?? 0}</strong> capturas. Desactivar detiene la operación sin perder nada; archivar además lo oculta del panel.
                </p>
              ) : null}
              {removalStep === 'testing' ? (
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Canal en <strong>modo testing</strong>: las conversaciones y capturas son solo de prueba. Al eliminar el canal se perderán <strong>{deleteCandidate?._count?.conversations ?? 0}</strong> conversaciones y <strong>{deleteCandidate?._count?.captures ?? 0}</strong> capturas de prueba.
                </p>
              ) : null}
              {removalStep === 'deactivated' ? (
                <p className="mt-3 text-sm leading-6 text-slate-600">
                  Archivar conserva conversaciones, capturas y configuración, pero el canal deja de aparecer entre los canales operativos y desactivados.
                </p>
              ) : null}
            </div>
            {removalStep === 'testing' ? (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-sm leading-5 text-slate-700">
                <input
                  type="checkbox"
                  checked={removalAcceptDataLoss}
                  onChange={(event) => setRemovalAcceptDataLoss(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-rose-600"
                />
                <span>Acepto que al eliminar este canal en modo testing se perderá de forma permanente toda la información de prueba vinculada (conversaciones y capturas).</span>
              </label>
            ) : null}
            {removalError ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{removalError}</div>
            ) : null}
            <DialogFooter className="flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row">
              <Button variant="outline" className="rounded-xl" onClick={closeChannelRemoval} disabled={removalBusy}>
                {removalStep === 'deactivated' ? 'Más tarde' : 'Cancelar'}
              </Button>
              {removalStep === 'confirm' ? (
                <Button
                  className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
                  onClick={() => deleteCandidate ? void deleteChannel(deleteCandidate.id) : undefined}
                  disabled={removalBusy}
                >
                  {deletingChannelId ? 'Eliminando...' : 'Confirmar eliminación'}
                </Button>
              ) : null}
              {removalStep === 'testing' ? (
                <Button
                  className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
                  onClick={() => deleteCandidate ? void deleteChannel(deleteCandidate.id, { confirmCascade: true }) : undefined}
                  disabled={removalBusy || !removalAcceptDataLoss}
                >
                  {deletingChannelId ? 'Eliminando...' : 'Eliminar canal y toda su información'}
                </Button>
              ) : null}
              {removalStep === 'blocked' ? (
                <>
                  {deleteCandidateArchived ? (
                    <Button
                      variant="outline"
                      className="rounded-xl border-slate-300"
                      onClick={() => deleteCandidate ? void setChannelArchived(deleteCandidate.id, false).then((ok) => { if (ok) { setDeleteCandidate(null); setRemovalStep('confirm') } }) : undefined}
                      disabled={removalBusy}
                    >
                      {updatingChannelId ? 'Restaurando...' : 'Restaurar canal'}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      className="rounded-xl border-slate-300"
                      onClick={() => void archiveRemovalCandidate()}
                      disabled={removalBusy}
                    >
                      {updatingChannelId ? 'Archivando...' : 'Archivar canal'}
                    </Button>
                  )}
                  {deleteCandidate?.status !== 'DISABLED' ? (
                    <Button
                      className="rounded-xl bg-amber-500 text-white hover:bg-amber-600"
                      onClick={() => void deactivateRemovalCandidate()}
                      disabled={removalBusy}
                    >
                      {updatingChannelId ? 'Desactivando...' : 'Desactivar canal'}
                    </Button>
                  ) : null}
                </>
              ) : null}
              {removalStep === 'deactivated' ? (
                <Button
                  className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
                  onClick={() => void archiveRemovalCandidate()}
                  disabled={removalBusy}
                >
                  {updatingChannelId ? 'Archivando...' : 'Archivar canal'}
                </Button>
              ) : null}
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
