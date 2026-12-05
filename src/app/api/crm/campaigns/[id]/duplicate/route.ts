import { NextResponse } from 'next/server'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { duplicateCampaign } from '@/lib/marketing/campaigns'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function POST(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'CREATE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const copy = await duplicateCampaign(access.empresaId, id, access.userId)
    if (!copy) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })

    return NextResponse.json({ success: true, data: copy }, { status: 201 })
  } catch (error) {
    console.error('Error duplicando campaña:', error)
    return NextResponse.json({ error: 'Error duplicando campaña' }, { status: 500 })
  }
}
