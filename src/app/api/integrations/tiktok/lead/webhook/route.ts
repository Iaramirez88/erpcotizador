import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { normalizeString } from '@/lib/crm'
import { parseJsonObject } from '@/lib/crm-omnichannel'
import { getTikTokLeadId, type TikTokLead } from '@/lib/crm-tiktok'
import { ingestTikTokLead } from '@/lib/crm-tiktok-lead-ingest'

export const runtime = 'nodejs'

/**
 * Webhook público de TikTok Lead Ads.
 *
 * TikTok envía los leads por POST a esta URL. La asociación con la empresa/sede
 * se resuelve a partir del `advertiser_id` del payload, que debe coincidir con
 * el advertiser sincronizado/guardado en el canal TIKTOK_LEADS.
 */

function readAdvertiserId(payload: Record<string, unknown>): string {
  const data = parseJsonObject(payload.data)
  return normalizeString(payload.advertiser_id || data.advertiser_id || payload.advertiserId)
}

function readLead(payload: Record<string, unknown>): TikTokLead | null {
  const data = parseJsonObject(payload.data)
  const hasNestedLead = Boolean(data.lead_id || data.id || Array.isArray(data.field_data))
  const candidate = hasNestedLead ? data : payload
  if (!getTikTokLeadId(candidate) && !Array.isArray(candidate.field_data)) return null
  return candidate as TikTokLead
}

async function findTikTokLeadChannel(advertiserId: string) {
  const channels = await prisma.crmChannelConnection.findMany({
    where: { provider: 'TIKTOK_LEADS', status: { in: ['TESTING', 'ACTIVE'] } },
    select: {
      id: true,
      empresaId: true,
      sedeId: true,
      createdById: true,
      settingsJson: true,
    },
  })

  for (const channel of channels) {
    const settings = parseJsonObject(channel.settingsJson)
    const selected = normalizeString(settings.tiktokSelectedAdvertiserId)
    if (selected && selected === advertiserId) return channel

    const accounts = Array.isArray(settings.tiktokAdvertiserAccounts) ? settings.tiktokAdvertiserAccounts : []
    const match = accounts.some((account) => normalizeString(parseJsonObject(account).id) === advertiserId)
    if (match) return channel
  }

  return null
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const challenge = normalizeString(url.searchParams.get('echostr') || url.searchParams.get('challenge') || url.searchParams.get('verify_token'))
  if (challenge) return new NextResponse(challenge, { status: 200 })
  return NextResponse.json({ ok: true })
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return NextResponse.json({ error: 'Payload inválido' }, { status: 400 })

  const advertiserId = readAdvertiserId(body)
  const lead = readLead(body)
  if (!lead) return NextResponse.json({ error: 'No se reconoció el lead' }, { status: 400 })

  const channel = advertiserId ? await findTikTokLeadChannel(advertiserId) : null
  if (!channel) {
    console.error('[TikTok webhook] No se encontró canal TIKTOK_LEADS para el advertiser.', { advertiserId })
    return NextResponse.json({ error: 'Canal no encontrado' }, { status: 404 })
  }

  const leadId = getTikTokLeadId(lead)

  try {
    const existing = leadId
      ? await prisma.crmLeadCapture.findFirst({
          where: { channelConnectionId: channel.id, providerLeadId: leadId },
          select: { id: true },
        })
      : null

    if (existing) {
      return NextResponse.json({ ok: true, deduplicated: true })
    }

    await prisma.$transaction(async (tx) => {
      await ingestTikTokLead({ client: tx, channel, lead })
      await tx.crmChannelConnection.update({
        where: { id: channel.id },
        data: { lastWebhookAt: new Date(), lastErrorAt: null, lastErrorMessage: null },
      })
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error procesando lead de TikTok'
    console.error('[TikTok webhook] Fallo procesando lead.', { leadId, error: message })

    await prisma.crmChannelConnection.update({
      where: { id: channel.id },
      data: { lastErrorAt: new Date(), lastErrorMessage: message },
    }).catch(() => undefined)

    return NextResponse.json({ error: message }, { status: 500 })
  }
}
