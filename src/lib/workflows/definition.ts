import { normalizeString } from '@/lib/crm'
import type { WorkflowNodeKind, WorkflowTriggerKind } from '@prisma/client'

/**
 * Parseo y construcción de la definición v1 de workflows (compatibilidad total).
 * Movido desde `src/lib/workflows.ts` para compartirlo entre la fachada y el
 * motor sin dependencias circulares.
 */

export type WorkflowTriggerConfig = {
  kind: WorkflowTriggerKind
  cronExpression: string | null
  eventName: string | null
}

export type WorkflowNode = {
  id: string
  kind: WorkflowNodeKind
  label: string
  config: Record<string, unknown>
}

export type WorkflowEdge = {
  id: string
  from: string
  to: string
  label: string | null
}

export type WorkflowDefinition = {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  variables: Record<string, unknown>
}

export const WORKFLOW_STATUSES = ['DRAFT', 'TESTING', 'ACTIVE', 'PAUSED', 'ARCHIVED'] as const
export const WORKFLOW_TRIGGER_KINDS = ['WEBHOOK', 'CRON', 'MANUAL', 'EVENT'] as const
export const WORKFLOW_NODE_KINDS = ['TRIGGER', 'HTTP_REQUEST', 'CONDITION', 'DELAY', 'NOTE', 'ACTION'] as const

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

export function parseWorkflowTriggerJson(value: unknown): WorkflowTriggerConfig {
  const raw = asRecord(value)
  const kind = normalizeString(raw?.kind).toUpperCase() as WorkflowTriggerKind
  return {
    kind: (WORKFLOW_TRIGGER_KINDS as readonly string[]).includes(kind) ? kind : 'WEBHOOK',
    cronExpression: normalizeString(raw?.cronExpression) || null,
    eventName: normalizeString(raw?.eventName) || null,
  }
}

export function parseWorkflowDefinitionJson(value: unknown): WorkflowDefinition {
  const raw = asRecord(value)

  const nodes = Array.isArray(raw?.nodes)
    ? raw.nodes
        .map((item) => asRecord(item))
        .filter((item): item is Record<string, unknown> => Boolean(item))
        .map((item) => {
          const kind = normalizeString(item.kind).toUpperCase() as WorkflowNodeKind
          return {
            id: normalizeString(item.id),
            kind: (WORKFLOW_NODE_KINDS as readonly string[]).includes(kind) ? kind : 'NOTE',
            label: normalizeString(item.label),
            config: asRecord(item.config) ?? {},
          } satisfies WorkflowNode
        })
        .filter((item) => item.id)
    : []

  const edges = Array.isArray(raw?.edges)
    ? raw.edges
        .map((item) => asRecord(item))
        .filter((item): item is Record<string, unknown> => Boolean(item))
        .map((item) => ({
          id: normalizeString(item.id),
          from: normalizeString(item.from),
          to: normalizeString(item.to),
          label: normalizeString(item.label) || null,
        } satisfies WorkflowEdge))
        .filter((item) => item.id && item.from && item.to)
    : []

  return { nodes, edges, variables: asRecord(raw?.variables) ?? {} }
}

export function buildWorkflowWebhookUrl(baseUrl: string, webhookToken: string) {
  return `${baseUrl.replace(/\/+$/, '')}/api/workflows/webhook/${encodeURIComponent(webhookToken)}`
}
