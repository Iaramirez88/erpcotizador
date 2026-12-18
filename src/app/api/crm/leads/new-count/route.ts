import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { buildCrmScopeWhere, resolveCrmRequestScope } from '@/lib/crm-scope'

export const runtime = 'nodejs'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export async function GET() {
  try {
    const access = await requireCapabilityAccess({ domain: 'CAPTACION', subdomain: 'LEADS', action: 'READ', scope: 'SEDE' })
    if (!access.ok) return access.response

    const scope = await resolveCrmRequestScope(access, { subdomain: 'LEADS', action: 'READ' })

    const pref = await prisma.uiPreference.findUnique({
      where: { userId: access.userId },
      select: { report: true },
    })

    const report = isPlainObject(pref?.report) ? pref.report : {}
    const crmLeads = isPlainObject(report.crmLeads) ? report.crmLeads : {}
    const lastSeenAt = typeof crmLeads.lastSeenAt === 'string' && crmLeads.lastSeenAt.trim() ? crmLeads.lastSeenAt.trim() : null

    const baseAnd: Prisma.CrmLeadWhereInput[] = [
      { empresaId: access.empresaId },
      buildCrmScopeWhere(scope, 'lead') as Prisma.CrmLeadWhereInput,
      { convertedClienteId: null },
      { status: { notIn: ['CONVERTED', 'LOST'] } },
    ]

    if (lastSeenAt) {
      const since = new Date(lastSeenAt)
      if (!Number.isNaN(since.getTime())) {
        baseAnd.push({ createdAt: { gt: since } })
      }
    }

    const count = await prisma.crmLead.count({ where: { AND: baseAnd } })

    return NextResponse.json({ count })
  } catch (error) {
    console.error('Error contando leads nuevos:', error)
    return NextResponse.json({ count: 0 })
  }
}
