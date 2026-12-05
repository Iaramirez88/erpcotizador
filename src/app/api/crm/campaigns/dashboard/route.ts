import { NextResponse } from 'next/server'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { getDashboardStats } from '@/lib/marketing/analytics'

export const runtime = 'nodejs'

export async function GET() {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'CAMPAIGNS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const stats = await getDashboardStats(access.empresaId)
    return NextResponse.json({ success: true, data: stats })
  } catch (error) {
    console.error('Error consultando dashboard de campañas:', error)
    return NextResponse.json({ error: 'Error consultando dashboard de campañas' }, { status: 500 })
  }
}
