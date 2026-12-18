import { Prisma } from '@prisma/client'
import type { CrmDbClient } from '@/lib/crm-contact-identity'
import { createInboundArtifacts } from '@/lib/crm-omnichannel'
import { normalizeString } from '@/lib/crm'
import { extractTikTokLeadContact, getTikTokLeadId, type TikTokLead } from '@/lib/crm-tiktok'

export type TikTokLeadIngestChannel = {
  id: string
  empresaId: string
  sedeId: string | null
  createdById: string
}

/**
 * Ingresa un lead de TikTok Lead Ads al CRM (contacto + lead + captura + actividad).
 * No abre conversación de inbox: los leads de Lead Ads se registran como captura,
 * igual que los formularios web. La marca de origen es `LEAD_TIKTOK`.
 */
export async function ingestTikTokLead(args: {
  client: CrmDbClient
  channel: TikTokLeadIngestChannel
  lead: TikTokLead
}) {
  const contact = extractTikTokLeadContact(args.lead)
  const leadId = getTikTokLeadId(args.lead)
  const formId = normalizeString(args.lead.form_id) || null
  const campaignId = normalizeString(args.lead.campaign_id) || null
  const campaignName = normalizeString(args.lead.campaign_name) || null
  const eventAt = typeof args.lead.created_time === 'number' && args.lead.created_time > 0
    ? new Date(args.lead.created_time * 1000)
    : undefined

  return createInboundArtifacts({
    client: args.client,
    empresaId: args.channel.empresaId,
    sedeId: args.channel.sedeId,
    createdById: args.channel.createdById,
    ownerUserId: args.channel.createdById,
    channelConnectionId: args.channel.id,
    source: 'WEB',
    captureType: 'TIKTOK_LEAD_AD',
    activityType: 'NOTE',
    eventAt,
    nombre: contact.name || contact.email || contact.phone || 'Lead TikTok',
    email: contact.email || null,
    phone: contact.phone || null,
    empresaNombre: contact.company || null,
    ciudad: contact.city || null,
    messageText: contact.message || null,
    providerLeadId: leadId || null,
    providerMessageId: leadId || null,
    sourceKey: 'LEAD_TIKTOK',
    sourceLabel: 'TikTok Ads Leads',
    sourceMedium: 'tiktok-lead-ads',
    sourceCampaign: campaignName || null,
    formId,
    formName: normalizeString(args.lead.form_name) || null,
    campaignId,
    campaignName,
    rawPayloadJson: args.lead as Prisma.InputJsonValue,
    normalizedDataJson: {
      tiktokLeadId: leadId || null,
      formId,
      campaignId,
      campaignName,
      advertiserId: normalizeString(args.lead.advertiser_id) || null,
      adId: normalizeString(args.lead.ad_id) || null,
      adName: normalizeString(args.lead.ad_name) || null,
      name: contact.name || null,
      email: contact.email || null,
      phone: contact.phone || null,
      company: contact.company || null,
      city: contact.city || null,
      jobTitle: contact.jobTitle || null,
      message: contact.message || null,
    } as Prisma.InputJsonValue,
    createConversation: false,
  })
}
