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
import type { Dispatch, SetStateAction } from 'react'

type CrmIntegrationsModalsProps = {
  saving: boolean
  language: 'es' | 'en'
  deletingChannelId: string | null
  updatingChannelId: string | null
  editingChannelId: string | null
  deleteCandidate: ChannelConnection | null
  setDeleteCandidate: Dispatch<SetStateAction<ChannelConnection | null>>
  removalStep: ChannelRemovalStep
  setRemovalStep: Dispatch<SetStateAction<ChannelRemovalStep>>
  removalError: string | null
  removalAcceptDataLoss: boolean
  setRemovalAcceptDataLoss: Dispatch<SetStateAction<boolean>>
  createOpen: boolean
  setCreateOpen: Dispatch<SetStateAction<boolean>>
  wizardStep: WizardStep
  setWizardStep: Dispatch<SetStateAction<WizardStep>>
  copiedKey: string
  createForm: ChannelFormState
  setCreateForm: Dispatch<SetStateAction<ChannelFormState>>
  wizardMetaAdvancedOpen: boolean
  setWizardMetaAdvancedOpen: Dispatch<SetStateAction<boolean>>
  metaOnboardingOpen: boolean
  setMetaOnboardingOpen: Dispatch<SetStateAction<boolean>>
  metaOnboardingState: MetaOnboardingState
  setMetaOnboardingState: Dispatch<SetStateAction<MetaOnboardingState>>
  metaOnboardingMessage: string
  setMetaOnboardingMessage: Dispatch<SetStateAction<string>>
  chatbotBuilderDraft: ChatbotBuilderState
  setChatbotBuilderDraft: Dispatch<SetStateAction<ChatbotBuilderState>>
  chatbotBuilderModalOpen: boolean
  setChatbotBuilderModalOpen: Dispatch<SetStateAction<boolean>>
  savingChatbotBuilder: boolean
  chatbotBuilderPreviewMode: ChatbotPreviewMode
  setChatbotBuilderPreviewMode: Dispatch<SetStateAction<ChatbotPreviewMode>>
  chatbotBuilderPreviewViewport: ChatbotPreviewViewport
  setChatbotBuilderPreviewViewport: Dispatch<SetStateAction<ChatbotPreviewViewport>>
  chatbotBuilderSection: ChatbotBuilderSection
  setChatbotBuilderSection: Dispatch<SetStateAction<ChatbotBuilderSection>>
  selectedChatbotStageId: ChatbotFlowStageId
  setSelectedChatbotStageId: Dispatch<SetStateAction<ChatbotFlowStageId>>
  selectedChatbotConnectionId: string | null
  setSelectedChatbotConnectionId: Dispatch<SetStateAction<string | null>>
  webFormBuilderDraft: WebFormBuilderState
  setWebFormBuilderDraft: Dispatch<SetStateAction<WebFormBuilderState>>
  webFormBuilderModalOpen: boolean
  setWebFormBuilderModalOpen: Dispatch<SetStateAction<boolean>>
  savingWebFormBuilder: boolean
  setWizardWebFormSection: Dispatch<SetStateAction<WebFormConfigSection>>
  wizardChatPreviewMode: ChatbotPreviewMode
  setWizardChatPreviewMode: Dispatch<SetStateAction<ChatbotPreviewMode>>
  wizardChatPreviewViewport: ChatbotPreviewViewport
  setWizardChatPreviewViewport: Dispatch<SetStateAction<ChatbotPreviewViewport>>
  selectedChannel: ChannelConnection | null
  createPreset: TemplatePreset
  createIsChatbot: boolean
  createIsPublicWebForm: boolean
  wizardSupportsPurpose: boolean
  createIsBridge: boolean
  createUsesWebhook: boolean
  wizardImplementationGuide: IntegrationGuide
  wizardImplementationCards: ImplementationAssetCard[]
  endpoint: string
  selectedSettings: Record<string, unknown> | null
  selectedBridgeKind: string
  selectedIsBookingBridge: boolean
  selectedChatbotEmbedUrl: string
  selectedMeta: ReturnType<typeof getMetaConnectionState>
  wizardMetaChecklist: ReturnType<typeof getMetaWizardChecklist>
  selectedMetaOnboardingChecklist: ReturnType<typeof getMetaOnboardingChecklist>
  selectedChatbotFlowStage: ChatbotFlowStage | null
  chatbotCanvasModel: ReturnType<typeof buildChatbotCanvasModel>
  selectedChatbotConnection: ChatbotCanvasConnection | null
  selectedChatbotConnectionSourceStage: ChatbotFlowStage | null
  selectedChatbotConnectionOption: ChatbotFlowResponseOption | null
  applyTemplate: (templateKey: string) => void
  quickConnectChannel: (templateKey: string) => void
  copyText: (key: string, value: string) => Promise<void>
  launchMetaPopup: (channel: ChannelConnection) => Promise<void>
  saveChannel: () => Promise<unknown>
  updateChannelStatus: (channelId: string, status: ChannelStatus) => Promise<unknown>
  setChannelArchived: (channelId: string, archived: boolean) => Promise<unknown>
  openChannelRemoval: (channel: ChannelConnection) => void
  closeChannelRemoval: () => void
  deleteChannel: (channelId: string, options?: { confirmCascade?: boolean }) => Promise<unknown>
  deactivateRemovalCandidate: () => Promise<unknown>
  archiveRemovalCandidate: () => Promise<unknown>
  updateChatbotStage: (stageId: ChatbotFlowStageId, patch: Partial<ChatbotFlowStage>) => void
  addChatbotStage: () => void
  addConnectedChatbotStage: (sourceStageId: ChatbotFlowStageId, optionId: string) => void
  deleteChatbotStage: (stageId: ChatbotFlowStageId) => void
  moveChatbotStage: (stageId: ChatbotFlowStageId, direction: -1 | 1) => void
  toggleChatbotStageQuickAction: (stageId: ChatbotFlowStageId, actionId: string, enabled: boolean) => void
  addChatbotResponseOption: (stageId: ChatbotFlowStageId) => void
  updateChatbotResponseOption: (stageId: ChatbotFlowStageId, optionId: string, patch: Partial<ChatbotFlowResponseOption>) => void
  removeChatbotResponseOption: (stageId: ChatbotFlowStageId, optionId: string) => void
  updateChatbotQuickAction: (actionId: string, patch: Partial<ChatbotQuickAction>) => void
  renderWebFormConfigurationSections: (kind: 'wizard' | 'builder') => ReactNode
  renderChatbotWizardConfigurationSections: () => ReactNode
  saveSelectedChatbotBuilder: () => Promise<unknown>
  saveSelectedWebFormBuilder: () => Promise<unknown>
  wizardPreview: { endpointPreview: string; configured: ReadinessItem[]; demo: ReadinessItem[]; production: ReadinessItem[]; iframeUrl: string }
  deleteCandidateArchived: boolean
  removalBusy: boolean
}

export function CrmIntegrationsModals({
  saving,
  language,
  deletingChannelId,
  updatingChannelId,
  editingChannelId,
  deleteCandidate,
  setDeleteCandidate,
  removalStep,
  setRemovalStep,
  removalError,
  removalAcceptDataLoss,
  setRemovalAcceptDataLoss,
  createOpen,
  setCreateOpen,
  wizardStep,
  setWizardStep,
  copiedKey,
  createForm,
  setCreateForm,
  wizardMetaAdvancedOpen,
  setWizardMetaAdvancedOpen,
  metaOnboardingOpen,
  setMetaOnboardingOpen,
  metaOnboardingState,
  setMetaOnboardingState,
  metaOnboardingMessage,
  setMetaOnboardingMessage,
  chatbotBuilderDraft,
  setChatbotBuilderDraft,
  chatbotBuilderModalOpen,
  setChatbotBuilderModalOpen,
  savingChatbotBuilder,
  chatbotBuilderPreviewMode,
  setChatbotBuilderPreviewMode,
  chatbotBuilderPreviewViewport,
  setChatbotBuilderPreviewViewport,
  chatbotBuilderSection,
  setChatbotBuilderSection,
  selectedChatbotStageId,
  setSelectedChatbotStageId,
  selectedChatbotConnectionId,
  setSelectedChatbotConnectionId,
  webFormBuilderDraft,
  setWebFormBuilderDraft,
  webFormBuilderModalOpen,
  setWebFormBuilderModalOpen,
  savingWebFormBuilder,
  setWizardWebFormSection,
  wizardChatPreviewMode,
  setWizardChatPreviewMode,
  wizardChatPreviewViewport,
  setWizardChatPreviewViewport,
  selectedChannel,
  createPreset,
  createIsChatbot,
  createIsPublicWebForm,
  wizardSupportsPurpose,
  createIsBridge,
  createUsesWebhook,
  wizardImplementationGuide,
  wizardImplementationCards,
  endpoint,
  selectedSettings,
  selectedBridgeKind,
  selectedIsBookingBridge,
  selectedChatbotEmbedUrl,
  selectedMeta,
  wizardMetaChecklist,
  selectedMetaOnboardingChecklist,
  selectedChatbotFlowStage,
  chatbotCanvasModel,
  selectedChatbotConnection,
  selectedChatbotConnectionSourceStage,
  selectedChatbotConnectionOption,
  applyTemplate,
  quickConnectChannel,
  copyText,
  launchMetaPopup,
  saveChannel,
  updateChannelStatus,
  setChannelArchived,
  openChannelRemoval,
  closeChannelRemoval,
  deleteChannel,
  deactivateRemovalCandidate,
  archiveRemovalCandidate,
  updateChatbotStage,
  addChatbotStage,
  addConnectedChatbotStage,
  deleteChatbotStage,
  moveChatbotStage,
  toggleChatbotStageQuickAction,
  addChatbotResponseOption,
  updateChatbotResponseOption,
  removeChatbotResponseOption,
  updateChatbotQuickAction,
  renderWebFormConfigurationSections,
  renderChatbotWizardConfigurationSections,
  saveSelectedChatbotBuilder,
  saveSelectedWebFormBuilder,
  wizardPreview,
  deleteCandidateArchived,
  removalBusy,
}: CrmIntegrationsModalsProps) {
  return (
    <>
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
                      const quickConnect = isQuickConnectProvider(preset.provider)

                      return (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => (quickConnect ? quickConnectChannel(preset.key) : applyTemplate(preset.key))}
                          aria-pressed={selected}
                          title={preset.name}
                          className={selected
                            ? `flex h-full items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition-shadow ${surface.card} ${surface.selected}`
                            : `flex h-full items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition-shadow hover:shadow-md ${surface.card}`}
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                            <Icon className="h-6 w-6" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold leading-5 text-slate-950">{preset.name}</span>
                            <span className={`mt-1 block text-[11px] font-semibold uppercase tracking-[0.14em] ${quickConnect ? 'text-sky-600' : 'text-slate-400'}`}>{quickConnect ? 'Conectar' : 'Configurar'}</span>
                          </span>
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
              {!isQuickConnectProvider(createForm.provider) ? (
                <div className="rounded-[28px] border border-slate-200 bg-[linear-gradient(180deg,#fbfdff,#ffffff)] p-4 shadow-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-950 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white">{createPreset.connectionModel}</span>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">{createPreset.readiness}</span>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-900">{createPreset.name}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{createPreset.description}</p>
                </div>
              ) : null}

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
                {!isQuickConnectProvider(createForm.provider) ? (
                  <div className="grid gap-2">
                    <Label>Proveedor técnico</Label>
                    <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700">
                      {createForm.provider}
                    </div>
                  </div>
                ) : null}
                <div className="grid gap-2">
                  <Label>Estado inicial</Label>
                  <Select value={createForm.status} onValueChange={(value) => setCreateForm((prev) => ({ ...prev, status: value as ChannelStatus }))}>
                    <SelectTrigger className="h-11 rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CHANNEL_STATUS_OPTIONS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {!isQuickConnectProvider(createForm.provider) ? (
                  <div className="grid gap-2 md:col-span-2">
                    <Label>Token de prueba / verificación</Label>
                    <div className="flex gap-2">
                      <Input value={createForm.testingToken} onChange={(e) => setCreateForm((prev) => ({ ...prev, testingToken: e.target.value }))} className="h-11 rounded-xl" />
                      <Button type="button" variant="outline" className="rounded-xl" onClick={() => setCreateForm((prev) => ({ ...prev, testingToken: makeDemoToken() }))}>Regenerar</Button>
                    </div>
                    <p className="text-xs leading-5 text-slate-500">Se usa para pruebas seguras, verificación y bridges demo.</p>
                  </div>
                ) : null}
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
                        {!isQuickConnectProvider(createForm.provider) ? (
                          <div className="rounded-2xl border border-slate-200 bg-white p-3">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Canal</p>
                            <p className="mt-2 text-sm font-semibold text-slate-900">{createForm.name || createPreset.name}</p>
                          </div>
                        ) : null}
                        {!isQuickConnectProvider(createForm.provider) ? (
                          <div className="rounded-2xl border border-slate-200 bg-white p-3">
                            <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500">Proveedor</p>
                            <p className="mt-2 text-sm font-semibold text-slate-900">{createForm.provider}</p>
                          </div>
                        ) : null}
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
    </>
  )
}
