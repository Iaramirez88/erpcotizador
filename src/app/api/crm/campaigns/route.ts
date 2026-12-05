import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import { MARKETING_CHANNELS, MARKETING_COMMUNICATION_TYPES, type MarketingChannel } from '@/lib/marketing/types'
import { createCampaign, listCampaigns } from '@/lib/marketing/campaigns'
import { publishCampaignEvent } from '@/lib/marketing/events'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const campaigns = await listCampaigns(access.empresaId)
    return NextResponse.json({ success: true, data: campaigns })
  } catch (error) {
    console.error('Error listando campañas:', error)
    return NextResponse.json({ error: 'Error listando campañas' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'CREATE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const name = normalizeString(body?.name)
    const channel = normalizeString(body?.channel).toUpperCase() as MarketingChannel

    if (!name) return NextResponse.json({ error: 'name es requerido' }, { status: 400 })
    if (!MARKETING_CHANNELS.includes(channel)) return NextResponse.json({ error: 'channel inválido' }, { status: 400 })

    const accountId = normalizeString(body?.accountId) || null
    if (accountId) {
      const account = await prisma.crmChannelConnection.findFirst({
        where: { id: accountId, empresaId: access.empresaId },
        select: { id: true },
      })
      if (!account) return NextResponse.json({ error: 'La cuenta Meta seleccionada no pertenece a tu empresa.' }, { status: 400 })
    }

    const communicationType = normalizeString(body?.communicationType).toUpperCase()
    if (communicationType && !MARKETING_COMMUNICATION_TYPES.includes(communicationType as never)) {
      return NextResponse.json({ error: 'communicationType inválido' }, { status: 400 })
    }

    const campaign = await createCampaign({
      empresaId: access.empresaId,
      sedeId: access.sedeId,
      userId: access.userId,
      name,
      description: normalizeString(body?.description) || null,
      objective: normalizeString(body?.objective) || null,
      communicationType,
      channel,
      accountId,
      message: body?.message,
      filters: body?.filters,
      timezone: normalizeString(body?.timezone) || null,
    })

    await publishCampaignEvent({ empresaId: access.empresaId, campaignId: campaign.id, eventType: 'CREATED', dedupeKey: `campaign:${campaign.id}:created` })

    return NextResponse.json({ success: true, data: campaign }, { status: 201 })
  } catch (error) {
    console.error('Error creando campaña:', error)
    return NextResponse.json({ error: 'Error creando campaña' }, { status: 500 })
  }
}
