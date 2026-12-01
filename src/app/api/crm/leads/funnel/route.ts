import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { buildCrmScopeWhere, resolveCrmRequestScope } from '@/lib/crm-scope'
import {
  DEFAULT_LEAD_PIPELINE_STAGES,
  inferLeadStageKeyFromLifecycle,
  normalizeString,
  readPipelineStages,
} from '@/lib/crm'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'LEADS',
      action: 'READ',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { searchParams } = new URL(request.url)
    const pipelineId = normalizeString(searchParams.get('pipelineId'))
    const scope = await resolveCrmRequestScope(access, { subdomain: 'LEADS', action: 'READ' })

    const pipeline = pipelineId
      ? await prisma.crmPipeline.findFirst({ where: { id: pipelineId, empresaId: access.empresaId }, select: { id: true, name: true, stagesJson: true } })
      : ((await prisma.crmPipeline.findFirst({ where: { empresaId: access.empresaId, isDefault: true }, select: { id: true, name: true, stagesJson: true } }))
          ?? (await prisma.crmPipeline.findFirst({ where: { empresaId: access.empresaId }, orderBy: { createdAt: 'asc' }, select: { id: true, name: true, stagesJson: true } })))

    const scopedWhere: Prisma.CrmLeadWhereInput = {
      empresaId: access.empresaId,
      ...(buildCrmScopeWhere(scope, 'lead') as Prisma.CrmLeadWhereInput),
    }

    const [explicitGroups, implicitGroups] = await Promise.all([
      prisma.crmLead.groupBy({
        by: ['pipelineStageId'],
        where: { ...scopedWhere, pipelineStageId: { not: null }, ...(pipeline?.id ? { pipelineId: pipeline.id } : {}) },
        _count: { _all: true },
      }),
      prisma.crmLead.groupBy({
        by: ['lifecycleStatus'],
        where: { ...scopedWhere, pipelineStageId: null, ...(pipeline?.id ? { pipelineId: pipeline.id } : {}) },
        _count: { _all: true },
      }),
    ])

    const countByKey = new Map<string, number>()
    for (const group of explicitGroups) {
      const key = group.pipelineStageId || 'new_leads'
      countByKey.set(key, (countByKey.get(key) ?? 0) + (group._count?._all ?? 0))
    }
    for (const group of implicitGroups) {
      const key = inferLeadStageKeyFromLifecycle(group.lifecycleStatus)
      countByKey.set(key, (countByKey.get(key) ?? 0) + (group._count?._all ?? 0))
    }

    const rawStages = pipeline ? readPipelineStages(pipeline.stagesJson) : []
    const stages = (rawStages.length ? rawStages : DEFAULT_LEAD_PIPELINE_STAGES).map((stage) => ({
      key: stage.key,
      label: stage.label,
      color: stage.color,
      kind: stage.kind,
      count: countByKey.get(stage.key) ?? 0,
    }))
    const total = Array.from(countByKey.values()).reduce((sum, value) => sum + value, 0)

    return NextResponse.json({
      success: true,
      data: {
        pipeline: pipeline ? { id: pipeline.id, name: pipeline.name } : null,
        stages,
        total,
      },
    })
  } catch (error) {
    console.error('Error cargando embudo de leads:', error)
    return NextResponse.json({ error: 'Error cargando embudo de leads' }, { status: 500 })
  }
}
