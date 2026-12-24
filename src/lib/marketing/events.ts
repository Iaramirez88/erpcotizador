import { Prisma, type MarketingCampaignEventType, type PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { dispatchWorkflowRun } from '@/lib/workflows/dispatcher'
import { assertEmpresaPuedeEjecutar, resolveRunSede, type WorkflowActor } from '@/lib/workflows/authz'

/**
 * Eventos de campaña con deduplicación y disparo de workflows por evento.
 * Los eventos se nombran `campaign.<evento>` para alinearse con los triggers
 * `EVENT` de `Workflow` (p. ej. `campaign.message.replied`).
 */

export type MarketingEventsClient = Pick<PrismaClient, 'marketingCampaignEvent' | 'workflow'>

export const CAMPAIGN_EVENT_NAMES: Record<MarketingCampaignEventType, string> = {
  CREATED: 'campaign.created',
  SCHEDULED: 'campaign.scheduled',
  STARTED: 'campaign.started',
  PAUSED: 'campaign.paused',
  RESUMED: 'campaign.resumed',
  COMPLETED: 'campaign.completed',
  FAILED: 'campaign.failed',
  CANCELLED: 'campaign.cancelled',
  MESSAGE_SENT: 'campaign.message.sent',
  MESSAGE_DELIVERED: 'campaign.message.delivered',
  MESSAGE_READ: 'campaign.message.read',
  MESSAGE_FAILED: 'campaign.message.failed',
  MESSAGE_REPLIED: 'campaign.message.replied',
  RECIPIENT_EXCLUDED: 'campaign.recipient.excluded',
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

export async function recordCampaignEvent(args: {
  client?: MarketingEventsClient
  empresaId: string
  campaignId?: string | null
  recipientId?: string | null
  eventType: MarketingCampaignEventType
  eventData?: Record<string, unknown>
  dedupeKey?: string | null
}): Promise<void> {
  const db = args.client ?? prisma
  try {
    await db.marketingCampaignEvent.create({
      data: {
        empresaId: args.empresaId,
        campaignId: args.campaignId ?? null,
        recipientId: args.recipientId ?? null,
        eventType: args.eventType,
        eventDataJson: (args.eventData ?? {}) as Prisma.InputJsonValue,
        dedupeKey: args.dedupeKey ?? null,
      },
    })
  } catch (error) {
    if (isUniqueConstraintError(error)) return
    const message = error instanceof Error ? error.message : 'Error inesperado'
    console.warn('[marketing-events] No se pudo registrar el evento.', { eventType: args.eventType, error: message })
  }
}

/**
 * Dispara workflows activos cuyo trigger `EVENT.eventName` coincida con el
 * nombre del evento de campaña. Best-effort: nunca interrumpe el flujo.
 */
export async function dispatchCampaignWorkflowTriggers(args: {
  empresaId: string
  eventType: MarketingCampaignEventType
  payload?: Record<string, unknown>
}): Promise<void> {
  const eventName = CAMPAIGN_EVENT_NAMES[args.eventType]
  try {
    const workflows = await prisma.workflow.findMany({
      where: { empresaId: args.empresaId, status: 'ACTIVE' },
      select: { id: true, empresaId: true, createdById: true, triggerJson: true, definitionJson: true, sedeId: true },
    })

    const matching = workflows.filter((workflow) => {
      const trigger = workflow.triggerJson && typeof workflow.triggerJson === 'object' && !Array.isArray(workflow.triggerJson)
        ? workflow.triggerJson as Record<string, unknown>
        : {}
      return typeof trigger.eventName === 'string' && trigger.eventName === eventName
    })

    if (!matching.length) return

    // F0: gating de módulo/plan por empresa antes de ejecutar (una vez por evento).
    try {
      await assertEmpresaPuedeEjecutar({ empresaId: args.empresaId })
    } catch {
      return
    }

    const actor: WorkflowActor = { kind: 'SYSTEM' }

    for (const workflow of matching) {
      const sede = resolveRunSede({ workflowSedeId: workflow.sedeId ?? null, actor })
      await dispatchWorkflowRun({
        workflow,
        triggerKind: 'EVENT',
        triggerPayload: { eventName, ...(args.payload ?? {}) },
        actor,
        sedeId: sede.sedeId,
        sedeSource: sede.source,
        triggerMethod: 'EVENT',
      }).catch((error) => {
        const message = error instanceof Error ? error.message : 'Error inesperado'
        console.warn('[marketing-events] Fallo disparando workflow por evento.', { eventName, workflowId: workflow.id, error: message })
      })
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error inesperado'
    console.warn('[marketing-events] Fallo resolviendo workflows por evento.', { eventName, error: message })
  }
}

export async function publishCampaignEvent(args: {
  empresaId: string
  campaignId?: string | null
  recipientId?: string | null
  eventType: MarketingCampaignEventType
  eventData?: Record<string, unknown>
  dedupeKey?: string | null
}): Promise<void> {
  await recordCampaignEvent(args)
  await dispatchCampaignWorkflowTriggers({
    empresaId: args.empresaId,
    eventType: args.eventType,
    payload: {
      campaignId: args.campaignId ?? null,
      recipientId: args.recipientId ?? null,
      ...(args.eventData ?? {}),
    },
  })
}
