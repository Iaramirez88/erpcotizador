import { describe, it, expect } from 'vitest'
import {
  LEGACY_ACTION_CAPABILITIES,
  WORKFLOW_SYSTEM_ACTOR_CAPABILITIES,
  collectDefinitionActionKeys,
  formatCapabilityId,
  getCapabilityForActionKey,
  listDefinitionCapabilities,
} from '@/lib/workflows/capabilities'

function definitionWithActions(actions: string[]) {
  return {
    nodes: actions.map((action, index) => ({
      id: `n-${index}`,
      kind: 'ACTION',
      label: action,
      config: { action },
    })),
    edges: [],
    variables: {},
  }
}

describe('capacidades por operación (P1/P12)', () => {
  it('mapea las 7 operaciones legacy a su capacidad real', () => {
    expect(getCapabilityForActionKey('create_lead')).toEqual({ domain: 'CAPTACION', subdomain: 'LEADS', action: 'CREATE' })
    expect(getCapabilityForActionKey('create_task')).toEqual({ domain: 'CAPTACION', subdomain: 'COMMERCIAL_TASKS', action: 'CREATE' })
    expect(getCapabilityForActionKey('send_notification')).toEqual({ domain: 'CORE', subdomain: 'NOTIFICATIONS', action: 'CREATE' })
    // Envíos 1:1 transaccionales: CHANNELS.EXECUTE (no CAMPAIGNS).
    expect(getCapabilityForActionKey('send_email')).toEqual({ domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' })
    expect(getCapabilityForActionKey('send_whatsapp')).toEqual({ domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' })
    expect(getCapabilityForActionKey('inexistente')).toBeNull()
  })

  it('todas las operaciones legacy están autorizadas para el actor de sistema', () => {
    for (const capability of Object.values(LEGACY_ACTION_CAPABILITIES)) {
      expect(WORKFLOW_SYSTEM_ACTOR_CAPABILITIES).toContain(formatCapabilityId(capability))
    }
    expect(WORKFLOW_SYSTEM_ACTOR_CAPABILITIES).toContain('CAPTACION.WORKFLOWS.EXECUTE')
  })

  it('collectDefinitionActionKeys ignora nodos que no son ACTION', () => {
    const keys = collectDefinitionActionKeys({
      nodes: [
        { id: 'n1', kind: 'HTTP_REQUEST', label: 'x', config: { action: 'send_email' } },
        { id: 'n2', kind: 'ACTION', label: 'x', config: { action: 'create_lead' } },
        { id: 'n3', kind: 'ACTION', label: 'x', config: { operationKey: 'crm.lead.create' } },
      ],
      edges: [],
      variables: {},
    })
    expect(keys).toEqual(['create_lead', 'crm.lead.create'])
  })

  it('listDefinitionCapabilities deduplica capacidades', () => {
    const capabilities = listDefinitionCapabilities(definitionWithActions(['send_email', 'send_whatsapp', 'create_lead']))
    expect(capabilities).toEqual([
      { domain: 'CAPTACION', subdomain: 'CHANNELS', action: 'EXECUTE' },
      { domain: 'CAPTACION', subdomain: 'LEADS', action: 'CREATE' },
    ])
  })

  it('tolera definiciones inválidas', () => {
    expect(collectDefinitionActionKeys(null)).toEqual([])
    expect(collectDefinitionActionKeys({ nodes: 'no' })).toEqual([])
    expect(listDefinitionCapabilities({})).toEqual([])
  })
})
