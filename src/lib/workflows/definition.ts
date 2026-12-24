import { normalizeString } from '@/lib/crm'
import type { WorkflowNodeKind, WorkflowTriggerKind } from '@prisma/client'

/**
 * Parseo y construcción de la definición v1 de workflows (compatibilidad total).
 * Movido desde `src/lib/workflows.ts` para compartirlo entre la fachada y el
 * motor sin dependencias circulares.
 */

export type WorkflowTriggerAuthMode = 'token' | 'hmac' | 'header'

export type WorkflowTriggerAuth = {
  mode: WorkflowTriggerAuthMode
  headerName: string | null
  secret: string | null
  /** Presente solo en respuestas enmascaradas (`••••••`): indica que hay secreto guardado. */
  secretSet?: boolean
  algorithm: string | null
}

export type WorkflowTriggerResponse = {
  status: number | null
  headers: Record<string, string> | null
  bodyTemplate: string | null
}

/** F5: datos externos que se exponen al contexto (`trigger.headers`/`trigger.query`). */
export type WorkflowTriggerCapture = {
  headers: boolean
  query: boolean
}

export type WorkflowTriggerConfig = {
  kind: WorkflowTriggerKind
  cronExpression: string | null
  eventName: string | null
  /** F5: método HTTP esperado del webhook (GET/POST/PUT). */
  method?: string | null
  /** Zona horaria IANA para cron/esperas (default America/Bogota en servidor). */
  timezone?: string | null
  /** F5: autenticación del webhook (token en URL o firma HMAC). */
  auth?: WorkflowTriggerAuth | null
  /** F5: respuesta HTTP configurable del webhook. */
  response?: WorkflowTriggerResponse | null
  /** F5: qué datos externos se exponen al contexto de ejecución. */
  capture?: WorkflowTriggerCapture | null
}

export const WORKFLOW_TRIGGER_METHODS = ['GET', 'POST', 'PUT'] as const
export const WORKFLOW_TRIGGER_AUTH_MODES = ['token', 'hmac', 'header'] as const

/** Etiquetas canónicas de arista (rama Sí/No de condición y rama de error). */
export const WORKFLOW_EDGE_LABELS = ['true', 'false', 'error'] as const

const EDGE_LABEL_ALIASES = new Set([
  'true',
  'false',
  'error',
  'verdadero',
  'falso',
  'si',
  'sí',
  'yes',
  'no',
  'not',
])

/** Acepta las etiquetas canónicas y los alias históricos (compatibilidad v1). */
export function isValidWorkflowEdgeLabel(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value !== 'string') return false
  const clean = value.trim().toLowerCase()
  if (!clean) return true
  return EDGE_LABEL_ALIASES.has(clean)
}

function parseTriggerAuth(value: unknown): WorkflowTriggerAuth | null {
  const raw = asRecord(value)
  if (!raw) return null
  const modeRaw = normalizeString(raw.mode).toLowerCase()
  const secretRaw = typeof raw.secret === 'string' ? raw.secret : ''
  const mode: WorkflowTriggerAuthMode =
    modeRaw === 'hmac' ? 'hmac' : modeRaw === 'header' ? 'header' : 'token'
  return {
    // `hmac` valida firma del cuerpo; `header` compara un secreto en cabecera; el resto usa el token de la URL.
    mode,
    headerName: normalizeString(raw.headerName) || null,
    secret: secretRaw.trim() ? secretRaw : null,
    algorithm: normalizeString(raw.algorithm).toLowerCase() || null,
  }
}

function parseTriggerCapture(value: unknown): WorkflowTriggerCapture | null {
  const raw = asRecord(value)
  if (!raw) return null
  return {
    headers: raw.headers !== false,
    query: raw.query !== false,
  }
}

function parseTriggerResponse(value: unknown): WorkflowTriggerResponse | null {
  const raw = asRecord(value)
  if (!raw) return null
  const statusNum = Number(raw.status)
  const status = Number.isInteger(statusNum) && statusNum >= 200 && statusNum < 600 ? statusNum : null
  const rawHeaders = asRecord(raw.headers)
  let headers: Record<string, string> | null = null
  if (rawHeaders) {
    headers = {}
    for (const [key, item] of Object.entries(rawHeaders)) {
      if (key) headers[key] = String(item ?? '')
    }
  }
  const bodyTemplate =
    typeof raw.bodyTemplate === 'string' && raw.bodyTemplate.trim() ? raw.bodyTemplate : null
  return { status, headers, bodyTemplate }
}

/** Disparador por defecto para nuevos workflows (compatible con v1). */
export function createDefaultTriggerConfig(kind: WorkflowTriggerKind = 'WEBHOOK'): WorkflowTriggerConfig {
  return {
    kind,
    cronExpression: null,
    eventName: null,
    method: kind === 'WEBHOOK' ? 'POST' : null,
    timezone: null,
    auth: null,
    response: null,
    capture: null,
  }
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
  const methodRaw = normalizeString(raw?.method).toUpperCase()
  return {
    kind: (WORKFLOW_TRIGGER_KINDS as readonly string[]).includes(kind) ? kind : 'WEBHOOK',
    cronExpression: normalizeString(raw?.cronExpression) || null,
    eventName: normalizeString(raw?.eventName) || null,
    method: (WORKFLOW_TRIGGER_METHODS as readonly string[]).includes(methodRaw) ? methodRaw : null,
    timezone: normalizeString(raw?.timezone) || null,
    auth: parseTriggerAuth(raw?.auth),
    response: parseTriggerResponse(raw?.response),
    capture: parseTriggerCapture(raw?.capture),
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
