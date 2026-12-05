import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { previewAudience } from '@/lib/marketing/audiences'
import { parseAudienceFilters, parseCampaignMessage } from '@/lib/marketing/campaigns'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

/** Vista previa de audiencia: total, elegibles, excluidos y motivos. */
export async function POST(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const campaign = await prisma.marketingCampaign.findFirst({ where: { id, empresaId: access.empresaId } })
    if (!campaign) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const filters = body?.filters !== undefined ? parseAudienceFilters(body.filters) : parseAudienceFilters(campaign.filtersJson)
    const design = body?.message !== undefined ? parseCampaignMessage(body.message) : parseCampaignMessage(campaign.messageJson)

    const preview = await previewAudience({
      client: prisma,
      empresaId: access.empresaId,
      accountId: campaign.accountId,
      channel: campaign.channel,
      design,
      filters,
    })

    return NextResponse.json({ success: true, data: preview })
  } catch (error) {
    console.error('Error previsualizando audiencia:', error)
    return NextResponse.json({ error: 'Error previsualizando audiencia' }, { status: 500 })
  }
}
