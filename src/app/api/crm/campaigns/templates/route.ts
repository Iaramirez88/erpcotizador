import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { normalizeString } from '@/lib/crm'
import { syncWhatsAppTemplates } from '@/lib/marketing/templates'

export const runtime = 'nodejs'

/** Plantillas de WhatsApp sincronizadas para una cuenta Meta. */
export async function GET(request: Request) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const { searchParams } = new URL(request.url)
    const accountId = normalizeString(searchParams.get('accountId'))

    const templates = await prisma.marketingMessageTemplate.findMany({
      where: {
        empresaId: access.empresaId,
        ...(accountId ? { accountId } : {}),
      },
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
    })

    return NextResponse.json({ success: true, data: templates })
  } catch (error) {
    console.error('Error listando plantillas:', error)
    return NextResponse.json({ error: 'Error listando plantillas' }, { status: 500 })
  }
}

/** Sincroniza plantillas de WhatsApp desde la Cloud API para una cuenta. */
export async function POST(request: Request) {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const accountId = normalizeString(body?.accountId)

    if (!accountId) return NextResponse.json({ error: 'accountId es requerido' }, { status: 400 })

    const channel = await prisma.crmChannelConnection.findFirst({
      where: { id: accountId, empresaId: access.empresaId, provider: { in: ['WHATSAPP_CLOUD', 'WHATSAPP_SANDBOX'] } },
      select: { id: true, empresaId: true, externalAccountId: true, settingsJson: true },
    })

    if (!channel) return NextResponse.json({ error: 'Cuenta de WhatsApp no encontrada' }, { status: 404 })

    const synced = await syncWhatsAppTemplates(channel)

    const templates = await prisma.marketingMessageTemplate.findMany({
      where: { empresaId: access.empresaId, accountId: channel.id },
      orderBy: [{ status: 'asc' }, { name: 'asc' }],
    })

    return NextResponse.json({ success: true, data: templates, synced })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error sincronizando plantillas'
    console.error('Error sincronizando plantillas:', error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
