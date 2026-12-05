import type { MarketingCampaignEventType, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { normalizeString } from '@/lib/crm'
import { checkOutboundQuota, formatViolation, recordOutboundUsageEvent, releaseOutboundQuota } from '@/lib/messaging-quota'
import { sendCampaignMessage } from '@/lib/marketing/adapters'
import { parseJsonObject } from '@/lib/crm-omnichannel'
import { publishCampaignEvent } from '@/lib/marketing/events'
import { MARKETING_TEMPLATE_VARIABLES, type CampaignMessageDesign } from '@/lib/marketing/types'
import { enqueueCampaignRecipient, type MarketingCampaignJob } from '@/lib/marketing/queue'

/** Motor de envío por destinatario: resuelve, envía, registra y reclasifica errores. */

export type RecipientContext = {
  nombre: string
  apellido: string
  empresa: string
  telefono: string
  correo: string
  asesor: string
  ciudad: string
}

export function buildRecipientContext(contact: {
  nombre: string
  apellido: string | null
  empresaNombre: string | null
  celular: string | null
  telefono: string | null
  email: string | null
  ciudad: string | null
  ownerUser?: { name: string | null } | null
}): RecipientContext {
  return {
    nombre: contact.nombre || '',
    apellido: contact.apellido || '',
    empresa: contact.empresaNombre || '',
    telefono: contact.celular || contact.telefono || '',
    correo: contact.email || '',
    asesor: contact.ownerUser?.name || '',
    ciudad: contact.ciudad || '',
  }
}

export function resolveBodyText(design: CampaignMessageDesign, context: RecipientContext): string {
  const template = design.text || ''
  if (!template) return ''

  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    if (!MARKETING_TEMPLATE_VARIABLES.includes(key as (typeof MARKETING_TEMPLATE_VARIABLES)[number])) return ''
    return context[key as keyof RecipientContext] ?? ''
  })
}

export function isTemporaryError(message: string): boolean {
  const raw = message.toLowerCase()
  if (raw.includes('rate limit') || raw.includes('too many requests') || raw.includes('temporarily')) return true
  if (raw.includes('timeout') || raw.includes('econn') || raw.includes('etimedout') || raw.includes('network')) return true
  if (/#\s?(470|130429|131042|131056)\b/.test(raw)) return true
  return false
}

export function extractErrorCode(message: string): string | null {
  const match = message.match(/#\s?(\d+)/)
  return match ? match[1] : null
}

export async function processRecipientJob(job: MarketingCampaignJob): Promise<void> {
  const recipient = await prisma.marketingCampaignRecipient.findUnique({
    where: { id: job.recipientId },
    include: {
      campaign: true,
      contact: {
        select: {
          id: true,
          nombre: true,
          apellido: true,
          email: true,
          celular: true,
          telefono: true,
          ciudad: true,
          empresaNombre: true,
          ownerUser: { select: { name: true } },
        },
      },
    },
  })

  if (!recipient || recipient.campaignId !== job.campaignId) return

  if (recipient.campaign.status !== 'SENDING') return
  if (!['PENDING', 'QUEUED', 'FAILED'].includes(recipient.status)) return

  const channel = await prisma.crmChannelConnection.findUnique({
    where: { id: recipient.campaign.accountId ?? '' },
    select: {
      id: true,
      empresaId: true,
      provider: true,
      externalAccountId: true,
      externalPageId: true,
      externalPhoneNumberId: true,
      settingsJson: true,
    },
  })

  if (!channel) {
    await markRecipientFailed(recipient.id, 'NO_CHANNEL', 'No se encontró la cuenta Meta de origen.')
    return
  }

  const design = parseJsonObject(recipient.campaign.messageJson) as unknown as CampaignMessageDesign
  const bodyText = resolveBodyText(design, buildRecipientContext(
    recipient.contact ?? { nombre: '', apellido: null, empresaNombre: null, celular: null, telefono: null, email: null, ciudad: null }
  ))

  await prisma.marketingCampaignRecipient.update({
    where: { id: recipient.id },
    data: { status: 'SENDING', attempts: { increment: 1 } },
  })

  const quotaCheck = await checkOutboundQuota({
    empresaId: recipient.empresaId,
    channelConnectionId: channel.id,
    provider: channel.provider,
    settingsJson: channel.settingsJson,
  })

  if (!quotaCheck.allowed) {
    const message = quotaCheck.violation ? formatViolation(quotaCheck.violation) : 'Límite de mensajería alcanzado'
    await markRecipientFailed(recipient.id, 'QUOTA', message, true)
    return
  }

  try {
    const result = await sendCampaignMessage({ channel, recipient: recipient.recipientIdentifier, bodyText, design })

    await prisma.marketingCampaignRecipient.update({
      where: { id: recipient.id },
      data: {
        status: 'SENT',
        metaMessageId: result.providerMessageId,
        sentAt: new Date(),
        errorCode: null,
        errorMessage: null,
        metaPayloadJson: result.payloadJson,
      },
    })

    await recordOutboundUsageEvent({
      empresaId: recipient.empresaId,
      channelConnectionId: channel.id,
      provider: channel.provider,
      status: result.providerMessageId ? 'SENT' : 'FAILED',
      providerMessageId: result.providerMessageId,
    })

    await publishCampaignEvent({
      empresaId: recipient.empresaId,
      campaignId: recipient.campaignId,
      recipientId: recipient.id,
      eventType: 'MESSAGE_SENT',
      dedupeKey: `recipient:${recipient.id}:sent`,
      eventData: { metaMessageId: result.providerMessageId },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error de envío'
    await releaseOutboundQuota({ empresaId: recipient.empresaId, channelConnectionId: channel.id, provider: channel.provider })

    if (isTemporaryError(message)) {
      await prisma.marketingCampaignRecipient.update({
        where: { id: recipient.id },
        data: { status: 'QUEUED', errorCode: extractErrorCode(message), errorMessage: message },
      })
      throw error
    }

    await markRecipientFailed(recipient.id, extractErrorCode(message), message)
  }
}

export async function markRecipientFailed(recipientId: string, errorCode: string | null, errorMessage: string, temporary = false): Promise<void> {
  const recipient = await prisma.marketingCampaignRecipient.update({
    where: { id: recipientId },
    data: { status: temporary ? 'QUEUED' : 'FAILED', errorCode, errorMessage },
    select: { empresaId: true, campaignId: true, id: true },
  })

  await publishCampaignEvent({
    empresaId: recipient.empresaId,
    campaignId: recipient.campaignId,
    recipientId: recipient.id,
    eventType: 'MESSAGE_FAILED',
    dedupeKey: `recipient:${recipient.id}:failed:${errorCode ?? 'unknown'}`,
    eventData: { errorCode, errorMessage },
  })
}

/** Encola todos los destinatarios pendientes de una campaña. */
export async function enqueuePendingRecipients(campaignId: string, empresaId: string): Promise<number> {
  const recipients = await prisma.marketingCampaignRecipient.findMany({
    where: { campaignId, empresaId, status: { in: ['PENDING', 'QUEUED'] } },
    select: { id: true },
  })

  for (const recipient of recipients) {
    await enqueueCampaignRecipient({ campaignId, empresaId, recipientId: recipient.id })
  }

  return recipients.length
}

/** Transición de estado + publicación de evento de campaña. */
export async function setCampaignStatus(args: {
  campaignId: string
  empresaId: string
  status: 'SENDING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'FAILED'
  eventType: MarketingCampaignEventType
}): Promise<void> {
  const data: Prisma.MarketingCampaignUpdateInput = { status: args.status }
  if (args.status === 'SENDING') data.startedAt = new Date()
  if (args.status === 'COMPLETED' || args.status === 'CANCELLED' || args.status === 'FAILED') data.completedAt = new Date()

  await prisma.marketingCampaign.update({ where: { id: args.campaignId }, data })

  await publishCampaignEvent({
    empresaId: args.empresaId,
    campaignId: args.campaignId,
    eventType: args.eventType,
    dedupeKey: `campaign:${args.campaignId}:${args.status.toLowerCase()}`,
  })
}

