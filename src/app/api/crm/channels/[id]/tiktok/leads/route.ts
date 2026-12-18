import { NextResponse } from 'next/server'
import { AccessLevel } from '@prisma/client'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { assertCrmSedeAccess, normalizeString } from '@/lib/crm'
import { parseJsonObject } from '@/lib/crm-omnichannel'
import { prisma } from '@/lib/prisma'
import {
  fetchTikTokLeads,
  getTikTokAccessToken,
  getTikTokLeadId,
  listTikTokAdvertiserAccounts,
  listTikTokLeadForms,
} from '@/lib/crm-tiktok'
import { ingestTikTokLead } from '@/lib/crm-tiktok-lead-ingest'

export const runtime = 'nodejs'

type RouteContext = {
  params: Promise<{ id: string }>
}

function resolveAdvertiserId(settings: Record<string, unknown>): string {
  const selected = normalizeString(settings.tiktokSelectedAdvertiserId)
  if (selected) return selected

  const accounts = Array.isArray(settings.tiktokAdvertiserAccounts) ? settings.tiktokAdvertiserAccounts : []
  const first = parseJsonObject(accounts[0])
  const fallback = accounts[0] && typeof accounts[0] === 'object' ? (accounts[0] as Record<string, unknown>).id : null
  return normalizeString(first.id) || normalizeString(fallback)
}

async function loadTikTokChannel(id: string, empresaId: string) {
  const channel = await prisma.crmChannelConnection.findFirst({
    where: { id, empresaId, provider: 'TIKTOK_LEADS' },
    select: {
      id: true,
      empresaId: true,
      sedeId: true,
      createdById: true,
      status: true,
      settingsJson: true,
    },
  })
  if (!channel) return null

  const settings = parseJsonObject(channel.settingsJson)
  const accessToken = getTikTokAccessToken(channel.settingsJson)
  return { channel, settings, accessToken }
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'CONFIGURE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const loaded = await loadTikTokChannel(id, access.empresaId)
    if (!loaded) return NextResponse.json({ error: 'Canal TikTok no encontrado' }, { status: 404 })

    if (loaded.channel.sedeId) {
      const denied = await assertCrmSedeAccess({ sedeId: loaded.channel.sedeId, empresaId: access.empresaId, userId: access.userId, minLevel: AccessLevel.READ })
      if (denied) return denied
    }

    if (!loaded.accessToken) {
      return NextResponse.json({ error: 'El canal no tiene una conexión TikTok activa.' }, { status: 409 })
    }

    const url = new URL(request.url)
    const formId = normalizeString(url.searchParams.get('formId'))
    const advertiserId = normalizeString(url.searchParams.get('advertiserId')) || resolveAdvertiserId(loaded.settings)

    if (!advertiserId) {
      return NextResponse.json({ error: 'No se encontró un advertiser de TikTok asociado al canal.' }, { status: 409 })
    }

    const [advertisers, forms] = await Promise.all([
      listTikTokAdvertiserAccounts(loaded.accessToken).catch(() => []),
      listTikTokLeadForms(loaded.accessToken, advertiserId).catch(() => []),
    ])

    const leads = await fetchTikTokLeads({
      accessToken: loaded.accessToken,
      advertiserId,
      formId: formId || undefined,
      page: 1,
      pageSize: 50,
    }).catch(() => [])

    return NextResponse.json({ success: true, data: { advertiserId, advertisers, forms, leads } })
  } catch (error) {
    console.error('Error listando leads de TikTok:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo consultar TikTok.' }, { status: 500 })
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'CONFIGURE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const loaded = await loadTikTokChannel(id, access.empresaId)
    if (!loaded) return NextResponse.json({ error: 'Canal TikTok no encontrado' }, { status: 404 })

    if (loaded.channel.sedeId) {
      const denied = await assertCrmSedeAccess({ sedeId: loaded.channel.sedeId, empresaId: access.empresaId, userId: access.userId, minLevel: AccessLevel.WRITE })
      if (denied) return denied
    }

    if (!loaded.accessToken) {
      return NextResponse.json({ error: 'El canal no tiene una conexión TikTok activa.' }, { status: 409 })
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const advertiserId = normalizeString(body?.advertiserId) || resolveAdvertiserId(loaded.settings)
    const formId = normalizeString(body?.formId)

    if (!advertiserId) {
      return NextResponse.json({ error: 'No se encontró un advertiser de TikTok asociado al canal.' }, { status: 409 })
    }

    const leads = await fetchTikTokLeads({
      accessToken: loaded.accessToken,
      advertiserId,
      formId: formId || undefined,
      page: 1,
      pageSize: 100,
    })

    let ingested = 0
    let skipped = 0

    for (const lead of leads) {
      const leadId = getTikTokLeadId(lead)
      if (!leadId) {
        skipped += 1
        continue
      }

      const existing = await prisma.crmLeadCapture.findFirst({
        where: { channelConnectionId: loaded.channel.id, providerLeadId: leadId },
        select: { id: true },
      })
      if (existing) {
        skipped += 1
        continue
      }

      await prisma.$transaction(async (tx) => {
        await ingestTikTokLead({ client: tx, channel: loaded.channel, lead })
        await tx.crmChannelConnection.update({
          where: { id: loaded.channel.id },
          data: { lastSyncAt: new Date(), lastErrorAt: null, lastErrorMessage: null },
        })
      })
      ingested += 1
    }

    return NextResponse.json({ success: true, data: { ingested, skipped, total: leads.length } })
  } catch (error) {
    console.error('Error sincronizando leads de TikTok:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'No se pudo sincronizar TikTok.' }, { status: 500 })
  }
}
