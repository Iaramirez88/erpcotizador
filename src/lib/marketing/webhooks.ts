import type { MarketingChannel, Prisma } from '@prisma/client'
import { publishCampaignEvent } from '@/lib/marketing/events'

/**
 * Integración con webhooks de Meta: actualiza el estado de los destinatarios
 * de campaña a partir de `providerMessageId` y detecta respuestas inbound.
 */

export type WebhookStatusUpdate = {
  providerMessageId: string | null
  status: 'SENT' | 'DELIVERED' | 'READ' | 'FAILED'
  errorMessage: string | null
  rawPayloadJson: Prisma.InputJsonValue
}

const RANK: Record<string, number> = { SENT: 1, DELIVERED: 2, READ: 3, FAILED: 0 }

function shouldAdvance(current: string, next: string): boolean {
  if (current === 'READ') return false
  if (current === 'FAILED' && next !== 'READ') return false
  return (RANK[next] ?? 0) > (RANK[current] ?? 0)
}

export async function applyCampaignRecipientStatusUpdate(args: {
  client: Prisma.TransactionClient
  channelId: string
  update: WebhookStatusUpdate
}): Promise<number> {
  if (!args.update.providerMessageId) return 0

  const recipients = await args.client.marketingCampaignRecipient.findMany({
    where: {
      metaMessageId: args.update.providerMessageId,
      campaign: { accountId: args.channelId },
    },
    select: { id: true, status: true, campaignId: true, empresaId: true, metaPayloadJson: true },
  })

  let affected = 0
  for (const recipient of recipients) {
    if (!shouldAdvance(recipient.status, args.update.status)) continue

    const now = new Date()
    const data: Prisma.MarketingCampaignRecipientUpdateInput = {
      status: args.update.status as never,
      metaPayloadJson: {
        ...(recipient.metaPayloadJson && typeof recipient.metaPayloadJson === 'object' && !Array.isArray(recipient.metaPayloadJson)
          ? recipient.metaPayloadJson as Record<string, unknown>
          : {}),
        statusWebhook: args.update.rawPayloadJson,
        errorMessage: args.update.errorMessage,
      },
    }
    if (args.update.status === 'DELIVERED') data.deliveredAt = now
    if (args.update.status === 'READ') data.readAt = now

    await args.client.marketingCampaignRecipient.update({ where: { id: recipient.id }, data })
    affected += 1

    const eventType = args.update.status === 'DELIVERED' ? 'MESSAGE_DELIVERED' : args.update.status === 'READ' ? 'MESSAGE_READ' : 'MESSAGE_FAILED'
    await publishCampaignEvent({
      empresaId: recipient.empresaId,
      campaignId: recipient.campaignId,
      recipientId: recipient.id,
      eventType,
      dedupeKey: `recipient:${recipient.id}:${args.update.status.toLowerCase()}`,
      eventData: { metaMessageId: args.update.providerMessageId },
    })
  }

  return affected
}

/** Marca como respondidos los destinatarios cuya conversación recibió un mensaje inbound. */
export async function applyCampaignRecipientReply(args: {
  client: Prisma.TransactionClient
  channelId: string
  channel: MarketingChannel
  externalThreadId: string | null
  contactId?: string | null
}): Promise<number> {
  if (!args.externalThreadId) return 0

  const recipients = await args.client.marketingCampaignRecipient.findMany({
    where: {
      campaign: { accountId: args.channelId },
      channel: args.channel,
      recipientIdentifier: args.externalThreadId,
      status: { in: ['SENT', 'DELIVERED', 'READ'] },
      repliedAt: null,
      ...(args.contactId ? { contactId: args.contactId } : {}),
    },
    select: { id: true, campaignId: true, empresaId: true },
    orderBy: { updatedAt: 'desc' },
    take: 1,
  })

  if (!recipients.length) return 0
  const recipient = recipients[0]

  await args.client.marketingCampaignRecipient.update({
    where: { id: recipient.id },
    data: { status: 'REPLIED', repliedAt: new Date() },
  })

  await publishCampaignEvent({
    empresaId: recipient.empresaId,
    campaignId: recipient.campaignId,
    recipientId: recipient.id,
    eventType: 'MESSAGE_REPLIED',
    dedupeKey: `recipient:${recipient.id}:replied`,
    eventData: { externalThreadId: args.externalThreadId },
  })

  return 1
}
