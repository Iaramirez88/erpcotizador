import type { RbacV2CapabilityAction, RbacV2Domain } from '@/lib/rbac-v2-catalog'

/**
 * Capacidades RBAC v2 que exige cada operación legacy (v1) del constructor.
 *
 * P1/P12: las capacidades se validan al publicar (quien publica) y al ejecutar
 * en MANUAL (quien ejecuta); en WEBHOOK/CRON/EVENT el actor `SYSTEM` solo puede
 * ejecutar operaciones cuya capacidad esté en `WORKFLOW_SYSTEM_ACTOR_CAPABILITIES`
 * (ver `authz.ts`).
 *
 * Los envíos de email/WhatsApp de un workflow son 1:1 transaccionales, por lo
 * que usan `CAPTACION.CHANNELS.EXECUTE` (P12) y no `CAPTACION.CAMPAIGNS.EXECUTE`
 * (reservado a envíos masivos/de campaña con consentimiento y supresión).
 */

export type WorkflowCapability = {
  domain: RbacV2Domain
  subdomain: string
  action: RbacV2CapabilityAction
}

export function formatCapabilityId(capability: WorkflowCapability): string {
  return `${capability.domain}.${capability.subdomain}.${capability.action}`
}

export const LEGACY_ACTION_CAPABILITIES: Record<string, WorkflowCapability> = {
  create_lead: { domain: 'CAPTACION', subdomain: 'LEADS', action: 'CREATE' },
  create_opportunity: { domain: 'CAPTACION', subdomain: 'OPPORTUNITIES', action: 'CREATE' },
  create_task: { domain: 'CAPTACION', subdomain: 'COMMERCIAL_TASKS', action: 'CREATE' },
  send_email: { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
  send_whatsapp: { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
  send_notification: { domain: 'CORE', subdomain: 'NOTIFICATIONS', action: 'CREATE' },
  set_variable: { domain: 'CAPTACION', subdomain: 'WORKFLOWS', action: 'EXECUTE' },
}

/**
 * Capacidades explícitas del actor de sistema (P1). Es la lista completa de lo
 * que un workflow disparado por WEBHOOK/CRON/EVENT puede ejecutar; cualquier
 * operación cuya capacidad no esté aquí se rechaza en ejecución.
 */
export const WORKFLOW_SYSTEM_ACTOR_CAPABILITIES: readonly string[] = [
  'CAPTACION.WORKFLOWS.EXECUTE',
  'CAPTACION.LEADS.CREATE',
  'CAPTACION.OPPORTUNITIES.CREATE',
  'CAPTACION.COMMERCIAL_TASKS.CREATE',
  'CAPTACION.CHANNELS.EXECUTE',
  'CORE.NOTIFICATIONS.CREATE',
]

export function getCapabilityForActionKey(actionKey: string): WorkflowCapability | null {
  return LEGACY_ACTION_CAPABILITIES[actionKey.trim()] ?? null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

/** Claves de operación (`config.action` / `config.operationKey`) usadas en la definición. */
export function collectDefinitionActionKeys(definition: unknown): string[] {
  const raw = asRecord(definition)
  const nodes = Array.isArray(raw?.nodes) ? raw.nodes : []
  const keys = new Set<string>()

  for (const node of nodes) {
    const item = asRecord(node)
    if (!item || String(item.kind).toUpperCase() !== 'ACTION') continue
    const config = asRecord(item.config)
    if (!config) continue
    const action = typeof config.action === 'string' ? config.action.trim() : ''
    const operationKey = typeof config.operationKey === 'string' ? config.operationKey.trim() : ''
    if (action) keys.add(action)
    if (operationKey) keys.add(operationKey)
  }
  return [...keys]
}

/** Capacidades únicas que exige una definición (según sus operaciones conocidas). */
export function listDefinitionCapabilities(definition: unknown): WorkflowCapability[] {
  const seen = new Map<string, WorkflowCapability>()
  for (const key of collectDefinitionActionKeys(definition)) {
    const capability = getCapabilityForActionKey(key)
    if (!capability) continue
    seen.set(formatCapabilityId(capability), capability)
  }
  return [...seen.values()]
}
