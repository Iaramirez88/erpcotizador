import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'

export const runtime = 'nodejs'

/** Cuentas Meta conectadas elegibles para campañas (WhatsApp/Instagram/Messenger). */
export async function GET() {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const channels = await prisma.crmChannelConnection.findMany({
      where: {
        empresaId: access.empresaId,
        provider: { in: ['WHATSAPP_CLOUD', 'WHATSAPP_SANDBOX', 'INSTAGRAM_DM', 'MESSENGER', 'FACEBOOK_PAGE'] },
        status: { in: ['TESTING', 'ACTIVE'] },
      },
      orderBy: [{ provider: 'asc' }, { updatedAt: 'desc' }],
      select: {
        id: true,
        name: true,
        provider: true,
        status: true,
        externalAccountId: true,
        externalPhoneNumberId: true,
        sedeId: true,
      },
    })

    return NextResponse.json({ success: true, data: channels })
  } catch (error) {
    console.error('Error listando cuentas de campañas:', error)
    return NextResponse.json({ error: 'Error listando cuentas de campañas' }, { status: 500 })
  }
}
