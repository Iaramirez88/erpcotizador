import { describe, it, expect } from 'vitest'
import {
  RUN_STATUS_BADGE,
  STEP_STATUS_BADGE,
  STEP_STATUS_SHORT,
  NODE_KIND_ACCENTS,
  buildOperationTree,
  categoryLabel,
  edgeLabelDisplay,
  nextEdgeLabelValue,
  normalizeEdgeLabelValue,
  resolveOperationLabel,
  type CatalogOperation,
} from '@/lib/workflows/catalog-ui'

function op(key: string, category: string, label: string): CatalogOperation {
  return {
    key,
    legacyKeys: [],
    category,
    label,
    capability: 'CAPTACION.WORKFLOWS.EXECUTE',
    requiredModules: ['CRM'],
    sideEffects: 'none',
    idempotency: { strategy: 'run-node' },
    fields: [],
    outputKeys: [],
  }
}

describe('catalog-ui (F8)', () => {
  it('cubre los estados RUNNING/SUCCEEDED/FAILED/WAITING/CANCELED/SKIPPED', () => {
    for (const status of ['RUNNING', 'SUCCEEDED', 'FAILED', 'WAITING', 'CANCELED', 'SKIPPED']) {
      expect(RUN_STATUS_BADGE[status]).toBeDefined()
    }
    for (const status of ['SUCCEEDED', 'FAILED', 'WAITING', 'SKIPPED']) {
      expect(STEP_STATUS_BADGE[status]).toBeDefined()
    }
  })

  it('tiene acento por tipo de nodo', () => {
    for (const kind of ['TRIGGER', 'HTTP_REQUEST', 'CONDITION', 'DELAY', 'NOTE', 'ACTION']) {
      expect(NODE_KIND_ACCENTS[kind]?.badge).toBeTruthy()
      expect(NODE_KIND_ACCENTS[kind]?.node).toBeTruthy()
    }
  })

  it('agrupa operaciones en árbol de dos niveles ordenado', () => {
    const tree = buildOperationTree([
      op('crm.lead.create', 'crm', 'Crear lead'),
      op('email.send', 'email', 'Enviar correo'),
      op('crm.opportunity.create', 'crm', 'Crear oportunidad'),
    ])

    expect(tree.map((node) => node.category)).toEqual(['crm', 'email'])
    const crm = tree.find((node) => node.category === 'crm')!
    expect(crm.operations.map((operation) => operation.key)).toEqual([
      'crm.lead.create',
      'crm.opportunity.create',
    ])
  })

  it('traduce categorías conocidas al español', () => {
    expect(categoryLabel('crm')).toBe('CRM')
    expect(categoryLabel('whatsapp')).toBe('WhatsApp')
    expect(categoryLabel('inventada')).toBe('inventada')
  })

  it('expone etiqueta corta de estado para badges del lienzo', () => {
    for (const status of ['RUNNING', 'SUCCEEDED', 'FAILED', 'WAITING', 'SKIPPED', 'CANCELED']) {
      expect(STEP_STATUS_SHORT[status]).toBeTruthy()
    }
  })

  it('normaliza y cicla etiquetas de arista Sí/No/Error (F8)', () => {
    expect(normalizeEdgeLabelValue('Sí')).toBe('true')
    expect(normalizeEdgeLabelValue('no')).toBe('false')
    expect(normalizeEdgeLabelValue('ERROR')).toBe('error')
    expect(normalizeEdgeLabelValue(null)).toBeNull()
    expect(normalizeEdgeLabelValue('otra')).toBeNull()

    expect(nextEdgeLabelValue(null, 'CONDITION')).toBe('true')
    expect(nextEdgeLabelValue('true', 'CONDITION')).toBe('false')
    expect(nextEdgeLabelValue('false', 'CONDITION')).toBeNull()
    expect(nextEdgeLabelValue(null, 'ACTION')).toBe('error')
    expect(nextEdgeLabelValue('error', 'ACTION')).toBeNull()

    expect(edgeLabelDisplay('true')).toBe('Sí')
    expect(edgeLabelDisplay('false')).toBe('No')
    expect(edgeLabelDisplay('error')).toBe('Error')
    expect(edgeLabelDisplay(null)).toBe('…')
  })

  it('traduce categorías y operaciones con i18n y cae al español si falta la clave (F8)', () => {
    const translate = (key: string) => {
      const dictionary: Record<string, string> = { 'workflows.category.email': 'Email' }
      return dictionary[key] ?? key
    }
    expect(categoryLabel('email', translate)).toBe('Email')
    expect(categoryLabel('crm', translate)).toBe('CRM')

    expect(
      resolveOperationLabel({ label: 'Crear lead', labelKey: 'workflows.ops.unknown' }, translate),
    ).toBe('Crear lead')
    expect(
      resolveOperationLabel(
        { label: 'Enviar correo', labelKey: 'workflows.category.email' },
        translate,
      ),
    ).toBe('Email')
    expect(resolveOperationLabel({ label: 'Sin clave' })).toBe('Sin clave')
  })
})
