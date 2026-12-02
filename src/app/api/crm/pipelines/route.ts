import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import {
  DEFAULT_LEAD_PIPELINE_STAGES,
  inferLeadStageKeyFromLifecycle,
  normalizeString,
  readPipelineStages,
  slugifyStageKey,
  type CrmPipelineStageDef,
} from '@/lib/crm'

export const runtime = 'nodejs'

function parseStages(value: unknown): { stages: CrmPipelineStageDef[]; error: string | null } {
  if (value == null) return { stages: [], error: null }
  if (!Array.isArray(value)) return { stages: [], error: 'stages debe ser un arreglo' }

  const stages: CrmPipelineStageDef[] = []
  const seen = new Set<string>()
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const row = item as Record<string, unknown>
    const label = normalizeString(row.label)
    const rawKey = normalizeString(row.key)
    if (!label && !rawKey) continue
    let key = slugifyStageKey(rawKey || label)
    let suffix = 0
    while (seen.has(key)) key = `${slugifyStageKey(label || rawKey)}_${++suffix}`
    seen.add(key)

    const kindRaw = normalizeString(row.kind).toUpperCase()
    stages.push({
      key,
      label: label || key,
      color: normalizeString(row.color) || null,
      sortOrder: Number.isFinite(Number(row.sortOrder)) ? Number(row.sortOrder) : stages.length,
      kind: (['OPEN', 'WON', 'LOST', 'CLOSED'].includes(kindRaw) ? kindRaw : 'OPEN') as CrmPipelineStageDef['kind'],
      enabled: row.enabled !== false,
    })
  }

  return { stages, error: null }
}

export async function GET() {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'PIPELINES',
      action: 'READ',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const pipelines = await prisma.crmPipeline.findMany({
      where: { empresaId: access.empresaId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      include: { _count: { select: { opportunities: true, leads: true } } },
    })

    const defaultStages = DEFAULT_LEAD_PIPELINE_STAGES

    const data = await Promise.all(
      pipelines.map(async (pipeline) => {
        const stages = readPipelineStages(pipeline.stagesJson)
        const [leadGroups, opportunityGroups, implicitGroups] = await Promise.all([
          prisma.crmLead.groupBy({
            by: ['pipelineStageId'],
            where: { empresaId: access.empresaId, pipelineId: pipeline.id, pipelineStageId: { not: null } },
            _count: { _all: true },
          }),
          prisma.crmOpportunity.groupBy({
            by: ['pipelineStageId'],
            where: { empresaId: access.empresaId, pipelineId: pipeline.id, pipelineStageId: { not: null } },
            _count: { _all: true },
          }),
          prisma.crmLead.groupBy({
            by: ['lifecycleStatus'],
            where: { empresaId: access.empresaId, pipelineId: pipeline.id, pipelineStageId: null },
            _count: { _all: true },
          }),
        ])

        const stageCounts: Record<string, number> = {}
        for (const group of leadGroups) {
          if (!group.pipelineStageId) continue
          stageCounts[group.pipelineStageId] = (stageCounts[group.pipelineStageId] ?? 0) + (group._count?._all ?? 0)
        }
        for (const group of opportunityGroups) {
          if (!group.pipelineStageId) continue
          stageCounts[group.pipelineStageId] = (stageCounts[group.pipelineStageId] ?? 0) + (group._count?._all ?? 0)
        }
        for (const group of implicitGroups) {
          const key = inferLeadStageKeyFromLifecycle(group.lifecycleStatus)
          stageCounts[key] = (stageCounts[key] ?? 0) + (group._count?._all ?? 0)
        }

        return {
          ...pipeline,
          stages,
          stageCounts,
          opportunitiesCount: pipeline._count.opportunities,
          leadsCount: pipeline._count.leads,
        }
      })
    )

    return NextResponse.json({
      success: true,
      data,
      defaultStages,
    })
  } catch (error) {
    console.error('Error listando pipelines:', error)
    return NextResponse.json({ error: 'Error listando pipelines' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'PIPELINES',
      action: 'CREATE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const name = normalizeString(body?.name)
    const description = normalizeString(body?.description)
    const isDefault = Boolean(body?.isDefault)
    const active = body?.active !== false
    const parsed = parseStages(body?.stages)

    if (!name) return NextResponse.json({ error: 'name es requerido' }, { status: 400 })
    if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const stages = parsed.stages.length
      ? parsed.stages
      : DEFAULT_LEAD_PIPELINE_STAGES.map((stage) => ({ ...stage }))

    const created = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.crmPipeline.updateMany({
          where: { empresaId: access.empresaId, isDefault: true },
          data: { isDefault: false },
        })
      }

      return tx.crmPipeline.create({
        data: {
          empresaId: access.empresaId,
          name,
          description: description || null,
          isDefault,
          active,
          stagesJson: { stages } as Prisma.InputJsonValue,
          createdById: access.userId,
        },
      })
    })

    return NextResponse.json({ success: true, data: { ...created, stages } }, { status: 201 })
  } catch (error) {
    console.error('Error creando pipeline:', error)
    return NextResponse.json({ error: 'Error creando pipeline' }, { status: 500 })
  }
}
