import { NextResponse } from 'next/server'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { confirmCampaign } from '@/lib/marketing/campaigns'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

/** Confirma y ejecuta/programa la campaña (congela la audiencia). */
export async function POST(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'EXECUTE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const schedule = body?.schedule === 'scheduled' ? 'scheduled' : 'now'

    const result = await confirmCampaign({
      empresaId: access.empresaId,
      userId: access.userId,
      id,
      filters: body?.filters,
      schedule,
      scheduledAt: body?.scheduledAt ? String(body.scheduledAt) : null,
    })

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error confirmando campaña'
    console.error('Error confirmando campaña:', error)
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
