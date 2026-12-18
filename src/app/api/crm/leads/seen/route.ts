import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'

export const runtime = 'nodejs'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export async function POST() {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'LEADS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const now = new Date().toISOString()
    const current = await prisma.uiPreference.findUnique({
      where: { userId: access.userId },
      select: { report: true },
    })

    const currentReport = isPlainObject(current?.report) ? current.report : {}
    const crmLeads = isPlainObject(currentReport.crmLeads) ? currentReport.crmLeads : {}

    await prisma.uiPreference.upsert({
      where: { userId: access.userId },
      create: {
        userId: access.userId,
        report: { crmLeads: { lastSeenAt: now } },
      },
      update: {
        report: {
          ...currentReport,
          crmLeads: { ...crmLeads, lastSeenAt: now },
        },
      },
    })

    return NextResponse.json({ success: true, data: { lastSeenAt: now } })
  } catch (error) {
    console.error('Error marcando leads como vistos:', error)
    return NextResponse.json({ error: 'Error marcando leads como vistos' }, { status: 500 })
  }
}
