import type { MarketingTemplateStatus, Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getMetaAccessToken } from '@/lib/crm-meta'
import { getWhatsAppDispatchConfig } from '@/lib/crm-whatsapp'
import { normalizeString } from '@/lib/crm'
import { parseJsonObject } from '@/lib/crm-omnichannel'

/**
 * Sincronización de plantillas de mensajes de WhatsApp (Cloud API).
 * Consulta `/{wabaId}/message_templates` y persiste en `MarketingMessageTemplate`.
 */

export type MarketingTemplateClient = Pick<PrismaClient, 'marketingMessageTemplate'>

export type TemplateChannelInput = {
  id: string
  empresaId: string
  externalAccountId: string | null
  settingsJson: Prisma.JsonValue | null
}

export type WhatsAppTemplateRemote = {
  metaTemplateId: string
  name: string
  language: string
  category: string | null
  status: MarketingTemplateStatus
  components: Prisma.InputJsonValue
}

function mapTemplateStatus(value: unknown): MarketingTemplateStatus {
  const raw = normalizeString(value).toUpperCase()
  switch (raw) {
    case 'APPROVED':
      return 'APPROVED'
    case 'REJECTED':
      return 'REJECTED'
    case 'PAUSED':
      return 'PAUSED'
    case 'DISABLED':
      return 'DISABLED'
    default:
      return 'PENDING'
  }
}

export async function fetchWhatsAppTemplates(channel: TemplateChannelInput): Promise<WhatsAppTemplateRemote[]> {
  const accessToken = getMetaAccessToken(channel.settingsJson)
  const wabaId = normalizeString(channel.externalAccountId)
  if (!accessToken || !wabaId) return []

  const config = getWhatsAppDispatchConfig({
    provider: 'WHATSAPP_CLOUD',
    externalPhoneNumberId: null,
    settingsJson: channel.settingsJson,
  })
  const apiVersion = config.apiVersion || 'v23.0'

  const url = new URL(`https://graph.facebook.com/${apiVersion}/${wabaId}/message_templates`)
  url.searchParams.set('limit', '100')
  url.searchParams.set('fields', 'id,name,status,category,language,components')
  url.searchParams.set('access_token', accessToken)

  const response = await fetch(url, { cache: 'no-store' })
  const json = await response.json().catch(() => ({})) as { data?: Array<Record<string, unknown>>; error?: { message?: string } }

  if (!response.ok) {
    throw new Error(json?.error?.message || `Meta Graph respondió ${response.status} consultando plantillas`)
  }

  return (Array.isArray(json.data) ? json.data : []).map((row) => ({
    metaTemplateId: normalizeString(row.id),
    name: normalizeString(row.name),
    language: normalizeString(row.language) || 'es',
    category: normalizeString(row.category) || null,
    status: mapTemplateStatus(row.status),
    components: (row.components ?? []) as Prisma.InputJsonValue,
  })).filter((item) => item.metaTemplateId)
}

export async function syncWhatsAppTemplates(channel: TemplateChannelInput): Promise<number> {
  const templates = await fetchWhatsAppTemplates(channel)
  let synced = 0

  for (const template of templates) {
    await prisma.marketingMessageTemplate.upsert({
      where: {
        empresaId_accountId_metaTemplateId: {
          empresaId: channel.empresaId,
          accountId: channel.id,
          metaTemplateId: template.metaTemplateId,
        },
      },
      create: {
        empresaId: channel.empresaId,
        channel: 'WHATSAPP',
        accountId: channel.id,
        metaTemplateId: template.metaTemplateId,
        name: template.name,
        language: template.language,
        category: template.category,
        status: template.status,
        componentsJson: template.components,
        syncedAt: new Date(),
      },
      update: {
        name: template.name,
        language: template.language,
        category: template.category,
        status: template.status,
        componentsJson: template.components,
        syncedAt: new Date(),
      },
    })
    synced += 1
  }

  return synced
}
