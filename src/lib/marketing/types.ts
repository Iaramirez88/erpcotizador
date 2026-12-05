import type {
  CrmChannelProvider,
  CrmContactChannel,
  MarketingCampaignStatus,
  MarketingChannel,
  MarketingCommunicationType,
  MarketingRecipientStatus,
} from '@prisma/client'

export type {
  MarketingCampaignStatus,
  MarketingChannel,
  MarketingCommunicationType,
  MarketingRecipientStatus,
} from '@prisma/client'

/** Constantes del módulo de campañas y difusión. */

export const MARKETING_CHANNELS: MarketingChannel[] = ['WHATSAPP', 'INSTAGRAM', 'MESSENGER']

export const MARKETING_CAMPAIGN_STATUSES: MarketingCampaignStatus[] = [
  'DRAFT',
  'IN_REVIEW',
  'SCHEDULED',
  'PREPARING',
  'SENDING',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
]

export const MARKETING_RECIPIENT_STATUSES: MarketingRecipientStatus[] = [
  'PENDING',
  'QUEUED',
  'SENDING',
  'SENT',
  'DELIVERED',
  'READ',
  'FAILED',
  'REPLIED',
  'EXCLUDED',
  'CANCELLED',
]

export const MARKETING_COMMUNICATION_TYPES: MarketingCommunicationType[] = [
  'GENERAL_INFO',
  'IMPORTANT_NOTICE',
  'PROMOTION',
  'NEWS',
  'REMINDER',
  'COMMERCIAL_FOLLOWUP',
  'CUSTOMER_REACTIVATION',
]

export const MARKETING_COMMUNICATION_LABELS: Record<MarketingCommunicationType, string> = {
  GENERAL_INFO: 'Información general',
  IMPORTANT_NOTICE: 'Avisos importantes',
  PROMOTION: 'Promociones',
  NEWS: 'Novedades',
  REMINDER: 'Recordatorios',
  COMMERCIAL_FOLLOWUP: 'Seguimiento comercial',
  CUSTOMER_REACTIVATION: 'Reactivación de clientes',
}

export const MARKETING_CHANNEL_LABELS: Record<MarketingChannel, string> = {
  WHATSAPP: 'WhatsApp Business',
  INSTAGRAM: 'Instagram Direct',
  MESSENGER: 'Facebook Messenger',
}

export const MARKETING_STATUS_LABELS: Record<MarketingCampaignStatus, string> = {
  DRAFT: 'Borrador',
  IN_REVIEW: 'En revisión',
  SCHEDULED: 'Programada',
  PREPARING: 'Preparando',
  SENDING: 'Enviando',
  PAUSED: 'Pausada',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  FAILED: 'Fallida',
}

/** Canal de campaña → canal de consentimiento reutilizado de CrmContactConsent. */
export function marketingChannelToConsentChannel(channel: MarketingChannel): CrmContactChannel {
  switch (channel) {
    case 'WHATSAPP':
      return 'WHATSAPP'
    case 'INSTAGRAM':
      return 'INSTAGRAM'
    case 'MESSENGER':
      return 'MESSENGER'
  }
}

/** Canal de campaña → proveedor de CrmChannelConnection. */
export function marketingChannelToProvider(channel: MarketingChannel) {
  switch (channel) {
    case 'WHATSAPP':
      return ['WHATSAPP_CLOUD', 'WHATSAPP_SANDBOX'] as const
    case 'INSTAGRAM':
      return ['INSTAGRAM_DM'] as const
    case 'MESSENGER':
      return ['MESSENGER', 'FACEBOOK_PAGE'] as const
  }
}

/** Proveedor de CrmChannelConnection → canal de campaña (para webhooks). */
export function providerToMarketingChannel(provider: CrmChannelProvider): MarketingChannel | null {
  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') return 'WHATSAPP'
  if (provider === 'INSTAGRAM_DM') return 'INSTAGRAM'
  if (provider === 'MESSENGER' || provider === 'FACEBOOK_PAGE') return 'MESSENGER'
  return null
}

export type CampaignMessageDesign = {
  /** WHATSAPP: SESSION (ventana 24h) o TEMPLATE (plantilla aprobada). */
  kind: 'SESSION' | 'TEMPLATE'
  text?: string | null
  /** Variables detectadas en el texto/plantilla: {{nombre}}, {{apellido}}, etc. */
  variables?: string[]
  templateName?: string | null
  templateLanguage?: string | null
  templateComponents?: Array<Record<string, unknown>> | null
  media?: { type: 'IMAGE' | 'DOCUMENT'; url: string; caption?: string | null } | null
  interactive?: { type: 'BUTTON'; buttons: Array<{ id: string; title: string }> } | null
}

export type AudienceConditionField =
  | 'clients'
  | 'prospects'
  | 'leads'
  | 'ciudad'
  | 'departamento'
  | 'tags'
  | 'empresa'
  | 'asesor'
  | 'createdAfter'
  | 'lastInteractionAfter'
  | 'commercialStatus'
  | 'pipelineStage'

export type AudienceCondition = {
  field: AudienceConditionField
  operator: 'eq' | 'in' | 'contains' | 'gte' | 'lte' | 'has' | 'not'
  value: unknown
}

export type AudienceFilters = {
  mode: 'ALL' | 'CONTACTS' | 'FILTERS'
  contactIds?: string[]
  logic?: 'AND' | 'OR'
  conditions?: AudienceCondition[]
}

/** Variables de personalización admitidas (se resuelven desde el contacto/lead real). */
export const MARKETING_TEMPLATE_VARIABLES = [
  'nombre',
  'apellido',
  'empresa',
  'telefono',
  'correo',
  'asesor',
  'ciudad',
] as const
