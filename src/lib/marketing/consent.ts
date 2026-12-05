import { Prisma, type CrmContactChannel, type MarketingChannel, type PrismaClient } from '@prisma/client'
import { marketingChannelToConsentChannel } from '@/lib/marketing/types'
import { normalizeString } from '@/lib/crm'

/**
 * Consentimiento y supresiones para campañas de difusión.
 * Reutiliza `CrmContactConsent` (consentimiento por contacto/canal) y añade
 * `MarketingSuppression` como lista de exclusión explícita con motivo.
 */

export type MarketingConsentClient = Pick<
  PrismaClient,
  | 'crmContactConsent'
  | 'marketingSuppression'
  | 'crmActivity'
  | 'crmContact'
>

export async function getContactConsent(args: {
  client: MarketingConsentClient
  contactId: string
  channel: MarketingChannel
}) {
  return args.client.crmContactConsent.findUnique({
    where: {
      contactId_channel: {
        contactId: args.contactId,
        channel: marketingChannelToConsentChannel(args.channel),
      },
    },
    select: { status: true, source: true, grantedAt: true, revokedAt: true },
  })
}

export async function isContactSuppressed(args: {
  client: MarketingConsentClient
  empresaId: string
  contactId: string
  channel: MarketingChannel
}) {
  const suppression = await args.client.marketingSuppression.findUnique({
    where: {
      empresaId_contactId_channel: {
        empresaId: args.empresaId,
        contactId: args.contactId,
        channel: args.channel,
      },
    },
    select: { id: true },
  })
  return Boolean(suppression)
}

export async function setContactConsent(args: {
  client: MarketingConsentClient
  empresaId: string
  contactId: string
  channel: MarketingChannel
  status: 'GRANTED' | 'REVOKED'
  source?: string | null
}) {
  const consentChannel: CrmContactChannel = marketingChannelToConsentChannel(args.channel)
  const now = new Date()
  const where = { contactId_channel: { contactId: args.contactId, channel: consentChannel } }

  const existing = await args.client.crmContactConsent.findUnique({ where })
  if (existing) {
    return args.client.crmContactConsent.update({
      where,
      data: {
        status: args.status,
        source: normalizeString(args.source) || 'CAMPANAS',
        ...(args.status === 'GRANTED' ? { grantedAt: now, revokedAt: null } : { revokedAt: now }),
      },
    })
  }

  return args.client.crmContactConsent.create({
    data: {
      empresaId: args.empresaId,
      contactId: args.contactId,
      channel: consentChannel,
      status: args.status,
      source: normalizeString(args.source) || 'CAMPANAS',
      grantedAt: args.status === 'GRANTED' ? now : null,
      revokedAt: args.status === 'REVOKED' ? now : null,
    } as Prisma.CrmContactConsentUncheckedCreateInput,
  })
}

export async function addSuppression(args: {
  client: MarketingConsentClient
  empresaId: string
  contactId: string
  channel: MarketingChannel
  reason?: string | null
  userId?: string | null
}) {
  return args.client.marketingSuppression.upsert({
    where: {
      empresaId_contactId_channel: {
        empresaId: args.empresaId,
        contactId: args.contactId,
        channel: args.channel,
      },
    },
    create: {
      empresaId: args.empresaId,
      contactId: args.contactId,
      channel: args.channel,
      reason: normalizeString(args.reason) || null,
      createdById: args.userId ?? null,
    },
    update: { reason: normalizeString(args.reason) || null },
  })
}

export async function removeSuppression(args: {
  client: MarketingConsentClient
  empresaId: string
  contactId: string
  channel: MarketingChannel
}) {
  return args.client.marketingSuppression.deleteMany({
    where: { empresaId: args.empresaId, contactId: args.contactId, channel: args.channel },
  })
}

/**
 * Flujo completo de opt-out: revoca el consentimiento, registra la supresión y
 * deja trazabilidad en el historial del CRM (actividad).
 */
export async function optOutContact(args: {
  client: MarketingConsentClient
  empresaId: string
  sedeId?: string | null
  contactId: string
  channel: MarketingChannel
  reason?: string | null
  actorUserId?: string | null
}) {
  const [consent, suppression] = await Promise.all([
    setContactConsent({
      client: args.client,
      empresaId: args.empresaId,
      contactId: args.contactId,
      channel: args.channel,
      status: 'REVOKED',
      source: 'OPT_OUT_CAMPANAS',
    }),
    addSuppression({
      client: args.client,
      empresaId: args.empresaId,
      contactId: args.contactId,
      channel: args.channel,
      reason: args.reason,
      userId: args.actorUserId,
    }),
  ])

  if (args.actorUserId) {
    await args.client.crmActivity.create({
      data: {
        empresaId: args.empresaId,
        sedeId: args.sedeId ?? null,
        contactId: args.contactId,
        type: 'OTHER',
        summary: `Opt-out de difusión en ${args.channel}`,
        details: normalizeString(args.reason) || 'Solicitud de no recibir más mensajes',
        createdById: args.actorUserId,
      },
    })
  }

  return { consent, suppression }
}
