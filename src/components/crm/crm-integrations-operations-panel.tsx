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
import type { Dispatch, RefObject, SetStateAction } from 'react'

type OperationsPanelProps = {
  loading: boolean
  language: 'es' | 'en'
  deletingChannelId: string | null
  updatingChannelId: string | null
  channelsTab: ChannelListTab
  setChannelsTab: Dispatch<SetStateAction<ChannelListTab>>
  channels: ChannelConnection[]
  archivedChannels: ChannelConnection[]
  operationsPanelView: CrmOperationsPanelView
  copiedKey: string
  activeAssetTab: string
  setActiveAssetTab: Dispatch<SetStateAction<string>>
  metaConnectionFeedback: MetaConnectionFeedback | null
  setMetaConnectionFeedback: Dispatch<SetStateAction<MetaConnectionFeedback | null>>
  metaSelectionFocusTarget: MetaSelectionTarget
  chatbotBuilderDraft: ChatbotBuilderState
  webFormBuilderDraft: WebFormBuilderState
  metaSelectionDraft: { selectedPageId: string; selectedInstagramAccountId: string; selectedPhoneNumberId: string }
  setMetaSelectionDraft: Dispatch<SetStateAction<{ selectedPageId: string; selectedInstagramAccountId: string; selectedPhoneNumberId: string }>>
  floatingPreviewOpen: boolean
  setFloatingPreviewOpen: Dispatch<SetStateAction<boolean>>
  googleSheetsActions: GoogleSheetsActionState
  selectedChannelUsageStats: ChannelConnection['outboundMessagingStats'] | null
  metaPhoneSelectionRef: RefObject<HTMLDivElement | null>
  metaPageSelectionRef: RefObject<HTMLDivElement | null>
  metaInstagramSelectionRef: RefObject<HTMLDivElement | null>
  openEditWizard: (channel: ChannelConnection, options?: { forceWizard?: boolean }) => void
  selectedChannel: ChannelConnection | null
  endpoint: string
  selectedSettings: Record<string, unknown> | null
  selectedToken: string
  selectedBridgeKind: string
  selectedIsBookingBridge: boolean
  selectedGoogleSheetsCsvUrl: string
  selectedChatbotEmbedUrl: string
  selectedWebFormEmbedUrl: string
  selectedChatbotTitle: string
  selectedChatbotAssistant: string
  selectedReadiness: ReturnType<typeof getChannelReadiness> | null
  selectedMeta: ReturnType<typeof getMetaConnectionState>
  selectedMetaGuide: ReturnType<typeof getMetaSelectionGuide> | null
  selectedMetaOnboardingChecklist: ReturnType<typeof getMetaOnboardingChecklist>
  operationsPanelSwitcher: ReactNode
  selectedIsPublicWebForm: boolean
  selectedIsGoogleSheetsBridge: boolean
  operationsPanelTitle: string
  operationsPanelTooltip: string
  assetsPanelTooltip: string
  snippets: IntegrationSnippets | null
  selectedIntegrationGuide: IntegrationGuide | null
  copyText: (key: string, value: string) => Promise<void>
  runGoogleSheetsPreview: () => Promise<void>
  runGoogleSheetsImport: () => Promise<void>
  openMetaOnboarding: (channel: ChannelConnection) => void
  syncMeta: (channelId: string, selection?: { externalAccountId?: string; externalPageId?: string; externalPhoneNumberId?: string }) => Promise<unknown>
  applyMetaSelection: (channel: ChannelConnection) => Promise<unknown>
  tiktokLeadsPanel: {
    loading: boolean
    syncing: boolean
    error: string
    message: string
    advertiserId: string
    formId: string
    advertisers: Array<{ id: string; name: string }>
    forms: Array<{ id: string; name: string }>
    leads: Array<Record<string, unknown>>
  }
  loadTikTokLeads: (channelId: string) => Promise<void>
  syncTikTokLeads: (channelId: string) => Promise<void>
  updateChannelStatus: (channelId: string, status: ChannelStatus) => Promise<unknown>
  setChannelArchived: (channelId: string, archived: boolean) => Promise<unknown>
  openChannelRemoval: (channel: ChannelConnection) => void
  openWebFormEditor: (section?: WebFormConfigSection) => void
  selectedAssetTabs: string[]
  activeListChannels: ChannelConnection[]
  disabledListChannels: ChannelConnection[]
  selectedChannelStatusMeta: ReturnType<typeof getChannelStatusMeta> | null
  selectedChannelArchivedAt: string | null
  renderChannelCard: (channel: ChannelConnection) => ReactNode
}

export function OperationsPanel({
  loading,
  language,
  deletingChannelId,
  updatingChannelId,
  channelsTab,
  setChannelsTab,
  channels,
  archivedChannels,
  operationsPanelView,
  copiedKey,
  activeAssetTab,
  setActiveAssetTab,
  metaConnectionFeedback,
  setMetaConnectionFeedback,
  metaSelectionFocusTarget,
  chatbotBuilderDraft,
  webFormBuilderDraft,
  metaSelectionDraft,
  setMetaSelectionDraft,
  floatingPreviewOpen,
  setFloatingPreviewOpen,
  googleSheetsActions,
  selectedChannelUsageStats,
  metaPhoneSelectionRef,
  metaPageSelectionRef,
  metaInstagramSelectionRef,
  openEditWizard,
  selectedChannel,
  endpoint,
  selectedSettings,
  selectedToken,
  selectedBridgeKind,
  selectedIsBookingBridge,
  selectedGoogleSheetsCsvUrl,
  selectedChatbotEmbedUrl,
  selectedWebFormEmbedUrl,
  selectedChatbotTitle,
  selectedChatbotAssistant,
  selectedReadiness,
  selectedMeta,
  selectedMetaGuide,
  selectedMetaOnboardingChecklist,
  operationsPanelSwitcher,
  selectedIsPublicWebForm,
  selectedIsGoogleSheetsBridge,
  operationsPanelTitle,
  operationsPanelTooltip,
  assetsPanelTooltip,
  snippets,
  selectedIntegrationGuide,
  copyText,
  runGoogleSheetsPreview,
  runGoogleSheetsImport,
  openMetaOnboarding,
  syncMeta,
  applyMetaSelection,
  tiktokLeadsPanel,
  loadTikTokLeads,
  syncTikTokLeads,
  updateChannelStatus,
  setChannelArchived,
  openChannelRemoval,
  openWebFormEditor,
  selectedAssetTabs,
  activeListChannels,
  disabledListChannels,
  selectedChannelStatusMeta,
  selectedChannelArchivedAt,
  renderChannelCard,
}: OperationsPanelProps) {
  return (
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

                    {selectedChannel.provider === 'TIKTOK_LEADS' ? (
                      <div className="rounded-[26px] border border-slate-200 bg-slate-50/60 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-700">{language === 'en' ? 'TikTok Lead Generation' : 'TikTok Lead Generation'}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{language === 'en' ? 'Query and sync leads from TikTok Lead Ads and bring them into the CRM inbox.' : 'Consulta y sincroniza leads de TikTok Lead Ads y llévalos al CRM.'}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          <Button type="button" variant="outline" className="rounded-xl" onClick={() => void loadTikTokLeads(selectedChannel.id)} disabled={tiktokLeadsPanel.loading || tiktokLeadsPanel.syncing}>
                            {tiktokLeadsPanel.loading ? (language === 'en' ? 'Loading...' : 'Consultando...') : (language === 'en' ? 'Query leads' : 'Consultar leads')}
                          </Button>
                          <Button type="button" className="rounded-xl bg-slate-950 text-white hover:bg-slate-800" onClick={() => void syncTikTokLeads(selectedChannel.id)} disabled={tiktokLeadsPanel.loading || tiktokLeadsPanel.syncing}>
                            {tiktokLeadsPanel.syncing ? (language === 'en' ? 'Syncing...' : 'Sincronizando...') : (language === 'en' ? 'Sync leads' : 'Sincronizar leads')}
                          </Button>
                        </div>

                        {tiktokLeadsPanel.error ? (
                          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-3 text-sm text-rose-900">{tiktokLeadsPanel.error}</div>
                        ) : null}

                        {tiktokLeadsPanel.message ? (
                          <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-sm text-emerald-900">{tiktokLeadsPanel.message}</div>
                        ) : null}

                        <div className="mt-4 grid gap-2 text-sm text-slate-700">
                          <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Advertiser:' : 'Advertiser:'}</span> {tiktokLeadsPanel.advertiserId || (language === 'en' ? 'Not set' : 'Sin definir')}</p>
                          <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Lead forms:' : 'Lead forms:'}</span> {tiktokLeadsPanel.forms.length}</p>
                          <p><span className="font-semibold text-slate-900">{language === 'en' ? 'Leads found:' : 'Leads encontrados:'}</span> {tiktokLeadsPanel.leads.length}</p>
                        </div>

                        {tiktokLeadsPanel.leads.length > 0 ? (
                          <div className="mt-4 grid gap-2">
                            {tiktokLeadsPanel.leads.map((rawLead, index) => {
                              const lead = rawLead as Record<string, unknown>
                              const fields = Array.isArray(lead.field_data) ? lead.field_data as Array<{ name?: string; values?: string[]; value?: string }> : []
                              const pick = (...aliases: string[]) => {
                                for (const alias of aliases) {
                                  const row = fields.find((item) => String(item.name || '').toLowerCase() === alias)
                                  if (!row) continue
                                  const values = Array.isArray(row.values) && row.values.length
                                    ? row.values.map(String).filter(Boolean)
                                    : [String(row.value || '')].filter(Boolean)
                                  if (values.length) return values.join(', ')
                                }
                                return ''
                              }
                              const name = pick('full_name', 'name', 'nombre') || (language === 'en' ? `Lead ${index + 1}` : `Lead ${index + 1}`)
                              const email = pick('email', 'correo', 'correo_electronico')
                              const phone = pick('phone_number', 'phone', 'telefono', 'celular')
                              return (
                                <div key={String(lead.lead_id || index)} className="rounded-2xl border border-slate-200 bg-white px-3 py-2">
                                  <p className="text-sm font-semibold text-slate-900">{name}</p>
                                  <p className="text-xs text-slate-500">{[email, phone].filter(Boolean).join(' · ') || (language === 'en' ? 'No contact data' : 'Sin datos de contacto')}</p>
                                </div>
                              )
                            })}
                          </div>
                        ) : null}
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
  )
}
