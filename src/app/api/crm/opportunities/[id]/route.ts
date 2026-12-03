import { NextResponse } from 'next/server'
import { AccessLevel } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess } from '@/lib/api-rbac'
import {
  assertCrmSedeAccess,
  assertCrmCapabilitySedeAccess,
  normalizeString,
  parseOptionalDate,
  parseOptionalFloat,
  parseOptionalInt,
  parseOpportunityStage,
} from '@/lib/crm'
import { syncCrmOpportunityFollowUpTaskById } from '@/lib/crm-follow-up'
import { deleteCrmOpportunityCascade } from '@/lib/crm-opportunity-delete'
import { getBridgeKindFromSettings, getCrmOriginMeta } from '@/lib/crm-origin'

export const runtime = 'nodejs'

const STAGE_PROBABILITY_MAP = {
  NEW: 10,
  QUALIFIED: 30,
  PROPOSAL: 60,
  NEGOTIATION: 80,
  WON: 100,
  LOST: 0,
} as const

function getStageProbabilityPct(stage: keyof typeof STAGE_PROBABILITY_MAP) {
  return STAGE_PROBABILITY_MAP[stage] ?? 0
}

interface RouteContext {
  params: Promise<{ id: string }>
}

async function getOpportunity(id: string, empresaId: string) {
  return prisma.crmOpportunity.findUnique({
    where: { id },
    include: {
      sede: { select: { id: true, nombre: true, codigo: true } },
      lead: {
        select: {
          id: true,
          nombre: true,
          status: true,
          source: true,
          conversations: {
            orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
            take: 1,
            select: {
              channelConnection: {
                select: { provider: true, settingsJson: true },
              },
            },
          },
        },
      },
      cliente: { select: { id: true, nombre: true, documento: true } },
      assignedTo: { select: { id: true, name: true, email: true } },
      createdBy: { select: { id: true, name: true, email: true } },
      cotizacion: { select: { id: true, numero: true, estado: true, total: true } },
      _count: { select: { activities: true, tasks: true } },
    },
  }).then((row) => (row && row.empresaId === empresaId ? row : null))
}

export async function GET(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'OPPORTUNITIES',
      action: 'READ',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const row = await getOpportunity(id, access.empresaId)
    if (!row) return NextResponse.json({ error: 'Oportunidad no encontrada' }, { status: 404 })

    if (row.sedeId) {
      const denied = await assertCrmCapabilitySedeAccess({ sedeId: row.sedeId, empresaId: access.empresaId, domain: 'CAPTACION', subdomain: 'OPPORTUNITIES', action: 'READ' })
      if (denied) return denied
    }

    const latestConversation = row.lead?.conversations[0]
    const origin = getCrmOriginMeta({
      provider: latestConversation?.channelConnection.provider,
      bridgeKind: getBridgeKindFromSettings(latestConversation?.channelConnection.settingsJson),
      source: row.lead?.source,
    })

    return NextResponse.json({
      success: true,
      data: {
        ...row,
        originKey: origin.key,
        originLabel: origin.label,
        lead: row.lead
          ? {
              id: row.lead.id,
              nombre: row.lead.nombre,
              status: row.lead.status,
              source: row.lead.source,
            }
          : null,
      },
    })
  } catch (error) {
    console.error('Error obteniendo oportunidad CRM:', error)
    return NextResponse.json({ error: 'Error obteniendo oportunidad CRM' }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'OPPORTUNITIES',
      action: 'UPDATE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const current = await getOpportunity(id, access.empresaId)
    if (!current) return NextResponse.json({ error: 'Oportunidad no encontrada' }, { status: 404 })

    if (current.sedeId) {
      const denied = await assertCrmCapabilitySedeAccess({ sedeId: current.sedeId, empresaId: access.empresaId, domain: 'CAPTACION', subdomain: 'OPPORTUNITIES', action: 'UPDATE' })
      if (denied) return denied
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    const title = normalizeString(body?.title)
    const description = normalizeString(body?.description)
    const stage = Object.prototype.hasOwnProperty.call(body ?? {}, 'stage') ? parseOpportunityStage(body?.stage) : undefined
    const explicitSedeId = normalizeString(body?.sedeId)
    const assignedToUserId = normalizeString(body?.assignedToUserId)
    const cotizacionId = normalizeString(body?.cotizacionId)
    const pipelineId = normalizeString(body?.pipelineId)
    const pipelineStageId = normalizeString(body?.pipelineStageId)
    const expectedValue = parseOptionalFloat(body?.expectedValue)
    const expectedCloseAt = parseOptionalDate(body?.expectedCloseAt)
    const lostReason = normalizeString(body?.lostReason)

    if (Object.prototype.hasOwnProperty.call(body ?? {}, 'stage') && !stage) {
      return NextResponse.json({ error: 'stage inválido' }, { status: 400 })
    }
    if (Object.prototype.hasOwnProperty.call(body ?? {}, 'expectedValue') && expectedValue === undefined) {
      return NextResponse.json({ error: 'expectedValue inválido' }, { status: 400 })
    }
    if (Object.prototype.hasOwnProperty.call(body ?? {}, 'expectedCloseAt') && expectedCloseAt === undefined) {
      return NextResponse.json({ error: 'expectedCloseAt inválido' }, { status: 400 })
    }

    if (Object.prototype.hasOwnProperty.call(body ?? {}, 'assignedToUserId') && assignedToUserId) {
      const user = await prisma.user.findUnique({ where: { id: assignedToUserId }, select: { id: true, empresaId: true } })
      if (!user || user.empresaId !== access.empresaId) {
        return NextResponse.json({ error: 'assignedToUserId inválido' }, { status: 400 })
      }
    }

    if (Object.prototype.hasOwnProperty.call(body ?? {}, 'cotizacionId') && cotizacionId) {
      const cotizacion = await prisma.cotizacion.findUnique({
        where: { id: cotizacionId },
        select: { id: true, cliente: { select: { empresaId: true } } },
      })
      if (!cotizacion || cotizacion.cliente.empresaId !== access.empresaId) {
        return NextResponse.json({ error: 'cotizacionId inválido' }, { status: 400 })
      }
    }

    if (Object.prototype.hasOwnProperty.call(body ?? {}, 'sedeId') && explicitSedeId) {
      const denied = await assertCrmCapabilitySedeAccess({ sedeId: explicitSedeId, empresaId: access.empresaId, domain: 'CAPTACION', subdomain: 'OPPORTUNITIES', action: 'UPDATE' })
      if (denied) return denied
    }

    if (pipelineId) {
      const pipeline = await prisma.crmPipeline.findFirst({ where: { id: pipelineId, empresaId: access.empresaId }, select: { id: true } })
      if (!pipeline) return NextResponse.json({ error: 'pipelineId inválido' }, { status: 400 })
    }

    const nextStage = stage ?? current.stage
    const nextProbabilityPct = getStageProbabilityPct(nextStage)
    const row = await prisma.$transaction(async (tx) => {
      const updated = await tx.crmOpportunity.update({
        where: { id: current.id },
        data: {
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'title') ? { title: title || current.title } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'description') ? { description: description || null } : {}),
          ...(stage ? { stage } : {}),
          ...(expectedValue !== undefined ? { expectedValue: expectedValue ?? 0 } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'stage') ? { probabilityPct: nextProbabilityPct } : {}),
          ...(expectedCloseAt !== undefined ? { expectedCloseAt: expectedCloseAt ?? null } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'assignedToUserId') ? { assignedToUserId: assignedToUserId || null } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'cotizacionId') ? { cotizacionId: cotizacionId || null } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'sedeId') ? { sedeId: explicitSedeId || null } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'lostReason') ? { lostReason: lostReason || null } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'pipelineId') ? { pipelineId: pipelineId || null } : {}),
          ...(Object.prototype.hasOwnProperty.call(body ?? {}, 'pipelineStageId') ? { pipelineStageId: pipelineStageId || null } : {}),
          ...(stage === 'WON' ? { wonAt: current.wonAt ?? new Date(), lostAt: null } : {}),
          ...(stage === 'LOST' ? { lostAt: current.lostAt ?? new Date(), wonAt: null } : {}),
          ...(stage && stage !== 'WON' && stage !== 'LOST' ? { wonAt: null, lostAt: null } : {}),
        },
        include: {
          sede: { select: { id: true, nombre: true, codigo: true } },
          lead: { select: { id: true, nombre: true, status: true } },
          cliente: { select: { id: true, nombre: true, documento: true } },
          assignedTo: { select: { id: true, name: true, email: true } },
          createdBy: { select: { id: true, name: true, email: true } },
          cotizacion: { select: { id: true, numero: true, estado: true, total: true } },
          _count: { select: { activities: true, tasks: true } },
        },
      })

      if (nextStage !== current.stage) {
        await tx.crmActivity.create({
          data: {
            empresaId: access.empresaId,
            sedeId: updated.sedeId,
            type: 'STAGE_CHANGE',
            summary: `Cambio de etapa: ${current.stage} → ${nextStage}`,
            opportunityId: updated.id,
            leadId: updated.leadId,
            clienteId: updated.clienteId,
            occurredAt: new Date(),
            createdById: access.userId,
          },
        })
      }

      await syncCrmOpportunityFollowUpTaskById({
        client: tx,
        empresaId: access.empresaId,
        actorUserId: access.userId,
        opportunityId: updated.id,
      })

      return updated
    })

    return NextResponse.json({ success: true, data: row })
  } catch (error) {
    console.error('Error actualizando oportunidad CRM:', error)
    return NextResponse.json({ error: 'Error actualizando oportunidad CRM' }, { status: 500 })
  }
}

export async function DELETE(_: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'CAPTACION',
      subdomain: 'OPPORTUNITIES',
      action: 'DELETE',
      scope: 'SEDE',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const current = await getOpportunity(id, access.empresaId)
    if (!current) return NextResponse.json({ error: 'Oportunidad no encontrada' }, { status: 404 })

    if (current.sedeId) {
      const denied = await assertCrmCapabilitySedeAccess({ sedeId: current.sedeId, empresaId: access.empresaId, domain: 'CAPTACION', subdomain: 'OPPORTUNITIES', action: 'DELETE' })
      if (denied) return denied
    }

    const deleted = await prisma.$transaction((tx) =>
      deleteCrmOpportunityCascade(tx, { empresaId: access.empresaId, opportunityId: id })
    )

    if (!deleted) {
      return NextResponse.json({ error: 'Oportunidad no encontrada' }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: { id } })
  } catch (error) {
    console.error('Error al eliminar oportunidad CRM:', error)
    return NextResponse.json({ error: 'Error al eliminar oportunidad CRM' }, { status: 500 })
  }
}