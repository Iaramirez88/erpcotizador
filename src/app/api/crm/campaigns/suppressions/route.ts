import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import { MARKETING_CHANNELS, type MarketingChannel } from '@/lib/marketing/types'
import { optOutContact, removeSuppression } from '@/lib/marketing/consent'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { searchParams } = new URL(request.url)
    const channel = normalizeString(searchParams.get('channel')).toUpperCase() as MarketingChannel | ''

    const suppressions = await prisma.marketingSuppression.findMany({
      where: {
        empresaId: access.empresaId,
        ...(channel && MARKETING_CHANNELS.includes(channel) ? { channel } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: { contact: { select: { id: true, nombre: true, apellido: true, celular: true, telefono: true, email: true } } },
    })

    return NextResponse.json({ success: true, data: suppressions })
  } catch (error) {
    console.error('Error listando supresiones:', error)
    return NextResponse.json({ error: 'Error listando supresiones' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'UPDATE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const contactId = normalizeString(body?.contactId)
    const channel = normalizeString(body?.channel).toUpperCase() as MarketingChannel
    const reason = normalizeString(body?.reason) || null

    if (!contactId || !MARKETING_CHANNELS.includes(channel)) {
      return NextResponse.json({ error: 'contactId y channel válido son requeridos' }, { status: 400 })
    }

    const contact = await prisma.crmContact.findFirst({ where: { id: contactId, empresaId: access.empresaId }, select: { id: true } })
    if (!contact) return NextResponse.json({ error: 'Contacto no encontrado' }, { status: 404 })

    await optOutContact({
      client: prisma,
      empresaId: access.empresaId,
      sedeId: access.sedeId,
      contactId,
      channel,
      reason,
      actorUserId: access.userId,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error registrando supresión:', error)
    return NextResponse.json({ error: 'Error registrando supresión' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'UPDATE', scope: 'SEDE' })
    if (!access.ok) return access.response

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const contactId = normalizeString(body?.contactId)
    const channel = normalizeString(body?.channel).toUpperCase() as MarketingChannel

    if (!contactId || !MARKETING_CHANNELS.includes(channel)) {
      return NextResponse.json({ error: 'contactId y channel válido son requeridos' }, { status: 400 })
    }

    await removeSuppression({ client: prisma, empresaId: access.empresaId, contactId, channel })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error eliminando supresión:', error)
    return NextResponse.json({ error: 'Error eliminando supresión' }, { status: 500 })
  }
}
