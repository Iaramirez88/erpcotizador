import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import { MARKETING_CHANNELS, MARKETING_COMMUNICATION_TYPES, type MarketingChannel } from '@/lib/marketing/types'
import { getCampaign, updateCampaign } from '@/lib/marketing/campaigns'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const campaign = await getCampaign(access.empresaId, id)
    if (!campaign) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })

    return NextResponse.json({ success: true, data: campaign })
  } catch (error) {
    console.error('Error consultando campaña:', error)
    return NextResponse.json({ error: 'Error consultando campaña' }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'UPDATE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null

    const channel = normalizeString(body?.channel).toUpperCase() as MarketingChannel
    if (body?.channel !== undefined && !MARKETING_CHANNELS.includes(channel)) {
      return NextResponse.json({ error: 'channel inválido' }, { status: 400 })
    }
    const communicationType = normalizeString(body?.communicationType).toUpperCase()
    if (communicationType && !MARKETING_COMMUNICATION_TYPES.includes(communicationType as never)) {
      return NextResponse.json({ error: 'communicationType inválido' }, { status: 400 })
    }

    const updated = await updateCampaign({
      empresaId: access.empresaId,
      id,
      data: {
        ...(body?.name !== undefined ? { name: normalizeString(body?.name) } : {}),
        ...(body?.description !== undefined ? { description: normalizeString(body?.description) || null } : {}),
        ...(body?.objective !== undefined ? { objective: normalizeString(body?.objective) || null } : {}),
        ...(body?.communicationType !== undefined ? { communicationType: normalizeString(body?.communicationType) || null } : {}),
        ...(body?.channel !== undefined ? { channel } : {}),
        ...(body?.accountId !== undefined ? { accountId: normalizeString(body?.accountId) || null } : {}),
        ...(body?.message !== undefined ? { message: body?.message } : {}),
        ...(body?.filters !== undefined ? { filters: body?.filters } : {}),
        ...(body?.timezone !== undefined ? { timezone: normalizeString(body?.timezone) || null } : {}),
      },
    })

    if (!updated) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error actualizando campaña'
    console.error('Error actualizando campaña:', error)
    return NextResponse.json({ error: message }, { status: 400 })
  }
}

export async function DELETE(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'DELETE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const campaign = await prisma.marketingCampaign.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!campaign) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })
    if (campaign.status !== 'DRAFT') return NextResponse.json({ error: 'Solo se pueden eliminar borradores.' }, { status: 400 })

    await prisma.marketingCampaign.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error eliminando campaña:', error)
    return NextResponse.json({ error: 'Error eliminando campaña' }, { status: 500 })
  }
}
