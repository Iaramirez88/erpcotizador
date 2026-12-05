import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { getCampaignStats } from '@/lib/marketing/analytics'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const campaign = await prisma.marketingCampaign.findFirst({ where: { id, empresaId: access.empresaId }, select: { id: true } })
    if (!campaign) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })

    const stats = await getCampaignStats(id)
    return NextResponse.json({ success: true, data: stats })
  } catch (error) {
    console.error('Error consultando estadísticas:', error)
    return NextResponse.json({ error: 'Error consultando estadísticas' }, { status: 500 })
  }
}
