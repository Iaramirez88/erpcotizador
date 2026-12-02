import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import { LEAD_STAGE_LIFECYCLES, normalizeString, slugifyStageKey, type CrmPipelineStageDef } from '@/lib/crm'

export const runtime = 'nodejs'

interface RouteContext {
  params: Promise<{ id: string }>
}

function parseStages(value: unknown): { stages: CrmPipelineStageDef[]; error: string | null } {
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

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'PIPELINES',
      action: 'UPDATE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const pipeline = await prisma.crmPipeline.findUnique({ where: { id } })
    if (!pipeline || pipeline.empresaId !== access.empresaId) {
      return NextResponse.json({ error: 'Pipeline no encontrado' }, { status: 404 })
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const name = normalizeString(body?.name)
    const description = normalizeString(body?.description)
    const isDefault = Object.prototype.hasOwnProperty.call(body ?? {}, 'isDefault')
      ? Boolean(body?.isDefault)
      : undefined
    const hasStages = Object.prototype.hasOwnProperty.call(body ?? {}, 'stages')
    const parsed = hasStages ? parseStages(body?.stages) : { stages: [], error: null }

    if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 })

    if (hasStages) {
      const deactivated = parsed.stages.filter((stage) => stage.enabled === false)
      for (const stage of deactivated) {
        const lifecycles = LEAD_STAGE_LIFECYCLES[stage.key] ?? []
        const [explicitLeads, explicitOpportunities, implicitLeads] = await Promise.all([
          prisma.crmLead.count({
            where: { empresaId: access.empresaId, pipelineId: pipeline.id, pipelineStageId: stage.key },
          }),
          prisma.crmOpportunity.count({
            where: { empresaId: access.empresaId, pipelineId: pipeline.id, pipelineStageId: stage.key },
          }),
          lifecycles.length
            ? prisma.crmLead.count({
                where: {
                  empresaId: access.empresaId,
                  pipelineId: pipeline.id,
                  pipelineStageId: null,
                  lifecycleStatus: { in: lifecycles },
                },
              })
            : Promise.resolve(0),
        ])

        if (explicitLeads + explicitOpportunities + implicitLeads > 0) {
          return NextResponse.json(
            { error: `La etapa “${stage.label}” ya tiene información asociada y no se puede desactivar.` },
            { status: 409 },
          )
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.crmPipeline.updateMany({
          where: { empresaId: access.empresaId, isDefault: true, id: { not: pipeline.id } },
          data: { isDefault: false },
        })
      }

      return tx.crmPipeline.update({
        where: { id: pipeline.id },
        data: {
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'name') && name ? { name } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'description')
            ? { description: description || null }
            : {}),
          ...(isDefault !== undefined ? { isDefault } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'active')
            ? { active: Boolean(body?.active) }
            : {}),
          ...(hasStages ? { stagesJson: { stages: parsed.stages } as Prisma.InputJsonValue } : {}),
        },
      })
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error('Error actualizando pipeline:', error)
    return NextResponse.json({ error: 'Error actualizando pipeline' }, { status: 500 })
  }
}

export async function DELETE(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'PIPELINES',
      action: 'DELETE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const pipeline = await prisma.crmPipeline.findUnique({
      where: { id },
      include: { _count: { select: { opportunities: true } } },
    })
    if (!pipeline || pipeline.empresaId !== access.empresaId) {
      return NextResponse.json({ error: 'Pipeline no encontrado' }, { status: 404 })
    }
    if (pipeline.isDefault) {
      return NextResponse.json({ error: 'No se puede eliminar el pipeline por defecto' }, { status: 409 })
    }

    await prisma.$transaction(async (tx) => {
      await tx.crmOpportunity.updateMany({
        where: { empresaId: access.empresaId, pipelineId: pipeline.id },
        data: { pipelineId: null },
      })
      await tx.crmPipeline.delete({ where: { id: pipeline.id } })
    })

    return NextResponse.json({ success: true, reassignedOpportunities: pipeline._count.opportunities })
  } catch (error) {
    console.error('Error eliminando pipeline:', error)
    return NextResponse.json({ error: 'Error eliminando pipeline' }, { status: 500 })
  }
}
