import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import { enqueuePendingRecipients } from '@/lib/marketing/processor'
import { publishCampaignEvent } from '@/lib/marketing/events'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

const ACTIONS = ['pause', 'resume', 'cancel'] as const
type StatusAction = (typeof ACTIONS)[number]

export async function POST(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'EXECUTE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const action = normalizeString(body?.action).toLowerCase() as StatusAction
    if (!ACTIONS.includes(action)) return NextResponse.json({ error: 'action inválido (pause|resume|cancel)' }, { status: 400 })

    const campaign = await prisma.marketingCampaign.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!campaign) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })

    let resultStatus: 'PAUSED' | 'SENDING' | 'CANCELLED' = 'CANCELLED'

    if (action === 'pause') {
      if (!['SENDING', 'SCHEDULED'].includes(campaign.status)) {
        return NextResponse.json({ error: 'Solo se pueden pausar campañas en envío o programadas.' }, { status: 400 })
      }
      await prisma.marketingCampaign.update({ where: { id }, data: { status: 'PAUSED' } })
      await publishCampaignEvent({ empresaId: access.empresaId, campaignId: id, eventType: 'PAUSED', dedupeKey: `campaign:${id}:paused` })
      resultStatus = 'PAUSED'
    } else if (action === 'resume') {
      if (campaign.status !== 'PAUSED') {
        return NextResponse.json({ error: 'Solo se pueden reanudar campañas pausadas.' }, { status: 400 })
      }
      await prisma.marketingCampaign.update({ where: { id }, data: { status: 'SENDING', startedAt: campaign.startedAt ?? new Date() } })
      await publishCampaignEvent({ empresaId: access.empresaId, campaignId: id, eventType: 'RESUMED', dedupeKey: `campaign:${id}:resumed` })
      const queued = await enqueuePendingRecipients(id, access.empresaId)
      return NextResponse.json({ success: true, data: { status: 'SENDING', queued } })
    } else {
      if (['COMPLETED', 'CANCELLED', 'FAILED'].includes(campaign.status)) {
        return NextResponse.json({ error: 'La campaña ya finalizó.' }, { status: 400 })
      }
      await prisma.marketingCampaign.update({ where: { id }, data: { status: 'CANCELLED', completedAt: new Date() } })
      await prisma.marketingCampaignRecipient.updateMany({
        where: { campaignId: id, status: { in: ['PENDING', 'QUEUED', 'SENDING'] } },
        data: { status: 'CANCELLED' },
      })
      await publishCampaignEvent({ empresaId: access.empresaId, campaignId: id, eventType: 'CANCELLED', dedupeKey: `campaign:${id}:cancelled` })
      resultStatus = 'CANCELLED'
    }

    return NextResponse.json({ success: true, data: { status: resultStatus } })
  } catch (error) {
    console.error('Error actualizando estado de campaña:', error)
    return NextResponse.json({ error: 'Error actualizando estado de campaña' }, { status: 500 })
  }
}
