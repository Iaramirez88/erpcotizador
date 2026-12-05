import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { id } = await context.params
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const page = Math.max(1, Number(searchParams.get('page')) || 1)
    const pageSize = Math.min(100, Math.max(1, Number(searchParams.get('pageSize')) || 50))

    const campaign = await prisma.marketingCampaign.findFirst({ where: { id, empresaId: access.empresaId }, select: { id: true } })
    if (!campaign) return NextResponse.json({ error: 'Campaña no encontrada' }, { status: 404 })

    const where = { campaignId: id, ...(status ? { status: status as never } : {}) }
    const [recipients, total] = await Promise.all([
      prisma.marketingCampaignRecipient.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { contact: { select: { id: true, nombre: true, apellido: true, celular: true, telefono: true, email: true } } },
      }),
      prisma.marketingCampaignRecipient.count({ where }),
    ])

    return NextResponse.json({ success: true, data: recipients, total, page, pageSize })
  } catch (error) {
    console.error('Error listando destinatarios:', error)
    return NextResponse.json({ error: 'Error listando destinatarios' }, { status: 500 })
  }
}
