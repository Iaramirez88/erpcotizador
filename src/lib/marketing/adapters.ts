import type { CrmChannelProvider, Prisma } from '@prisma/client'
import { normalizeString } from '@/lib/crm'
import { parseJsonObject } from '@/lib/crm-omnichannel'
import {
  getWhatsAppDispatchConfig,
  sendWhatsAppMediaMessage,
  sendWhatsAppTextMessage,
} from '@/lib/crm-whatsapp'
import {
  getMetaMessagingDispatchConfig,
  sendMetaMediaMessage,
  sendMetaTextMessage,
} from '@/lib/crm-meta'
import type { CampaignMessageDesign } from '@/lib/marketing/types'

/**
 * Adaptadores de envío por canal. Cada canal tiene su propia validación y
 * usa la integración Meta ya existente (WhatsApp Cloud API y Send API).
 */

export type CampaignChannelRow = {
  id: string
  empresaId: string
  provider: CrmChannelProvider
  externalAccountId: string | null
  externalPageId: string | null
  externalPhoneNumberId: string | null
  settingsJson: Prisma.JsonValue | null
}

export type CampaignSendResult = {
  providerMessageId: string | null
  payloadJson: Prisma.InputJsonValue
}

async function sendWhatsAppTemplate(args: {
  channel: CampaignChannelRow
  to: string
  design: CampaignMessageDesign
}): Promise<CampaignSendResult> {
  const config = getWhatsAppDispatchConfig({
    provider: args.channel.provider,
    externalPhoneNumberId: args.channel.externalPhoneNumberId,
    settingsJson: args.channel.settingsJson,
  })

  if (!config.phoneNumberId || !config.accessToken) {
    throw new Error('El canal de WhatsApp no tiene credenciales productivas completas.')
  }

  const templateName = normalizeString(args.design.templateName)
  const languageCode = normalizeString(args.design.templateLanguage) || 'es'
  if (!templateName) {
    throw new Error('La campaña no tiene plantilla de WhatsApp seleccionada.')
  }

  const components = Array.isArray(args.design.templateComponents) ? args.design.templateComponents : []

  const response = await fetch(`https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.accessToken}`,
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: args.to,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        ...(components.length ? { components } : {}),
      },
    }),
  })

  const responseJson = await response.json().catch(() => ({})) as Record<string, unknown>
  const messages = Array.isArray(responseJson.messages) ? responseJson.messages.map((item) => parseJsonObject(item)) : []
  const providerMessageId = normalizeString(messages[0]?.id) || null

  if (!response.ok) {
    const errorPayload = parseJsonObject(responseJson.error)
    throw new Error(normalizeString(errorPayload.message) || `WhatsApp Cloud API respondió ${response.status}`)
  }

  return {
    providerMessageId,
    payloadJson: {
      provider: 'WHATSAPP_CLOUD',
      response: responseJson,
      request: { to: args.to, type: 'template', template: templateName },
    } as Prisma.InputJsonValue,
  }
}

export async function sendCampaignMessage(args: {
  channel: CampaignChannelRow
  recipient: string
  bodyText: string
  design: CampaignMessageDesign
}): Promise<CampaignSendResult> {
  const provider = args.channel.provider

  if (provider === 'WHATSAPP_CLOUD' || provider === 'WHATSAPP_SANDBOX') {
    const config = getWhatsAppDispatchConfig({
      provider,
      externalPhoneNumberId: args.channel.externalPhoneNumberId,
      settingsJson: args.channel.settingsJson,
    })

    if (args.design.kind === 'TEMPLATE') {
      return sendWhatsAppTemplate({ channel: args.channel, to: args.recipient, design: args.design })
    }

    if (args.design.media) {
      return sendWhatsAppMediaMessage({
        config,
        to: args.recipient,
        attachment: {
          type: args.design.media.type,
          url: args.design.media.url,
          caption: args.design.media.caption ?? null,
        },
      })
    }

    return sendWhatsAppTextMessage({ config, to: args.recipient, bodyText: args.bodyText })
  }

  // Instagram DM y Messenger usan la Send API con el page access token.
  const metaConfig = getMetaMessagingDispatchConfig(args.channel.settingsJson)

  if (args.design.media) {
    return sendMetaMediaMessage({
      config: metaConfig,
      recipientId: args.recipient,
      provider,
      attachment: {
        type: args.design.media.type,
        url: args.design.media.url,
        caption: args.design.media.caption ?? null,
      },
    })
  }

  return sendMetaTextMessage({
    config: metaConfig,
    recipientId: args.recipient,
    bodyText: args.bodyText,
    provider,
  })
}
