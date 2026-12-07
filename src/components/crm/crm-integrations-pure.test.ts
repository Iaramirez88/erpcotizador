import { describe, it, expect } from 'vitest'
import {
  sanitizeNumericInput,
  buildGoalTargetsDraft,
  buildGoalScopeKey,
  buildGoalTargetsByScope,
  serializeGoalTargets,
  getIntegrationGuideKey,
  guideAccentClasses,
  isOutgoingWebhookBridge,
  getWebFormFieldTypeLabel,
  formatDate,
} from './crm-integrations-support'
import type { ChannelConnection, KpiGoalSettings } from './crm-integrations-support'
import type { WebFormCustomFieldType } from '@/lib/crm-web-form-schema'

function mockChannel(provider: ChannelConnection['provider']): ChannelConnection {
  return { provider } as unknown as ChannelConnection
}

function goal(partial: Partial<KpiGoalSettings> = {}): KpiGoalSettings {
  return {
    operationalTarget: null,
    capturesTarget: null,
    conversationsTarget: null,
    conversionTargetPct: null,
    minimumAcceptancePct: null,
    ...partial,
  }
}

describe('sanitizeNumericInput', () => {
  it('deja solo los dígitos', () => {
    expect(sanitizeNumericInput('abc123def')).toBe('123')
    expect(sanitizeNumericInput('1.234,56')).toBe('123456')
    expect(sanitizeNumericInput('')).toBe('')
  })
})

describe('buildGoalTargetsDraft', () => {
  it('convierte números a strings y ausentes a vacío', () => {
    expect(buildGoalTargetsDraft({ operationalTarget: 5, conversionTargetPct: 10 })).toEqual({
      operational: '5',
      captures: '',
      conversations: '',
      conversion: '10',
      acceptance: '',
    })
  })

  it('maneja null y undefined', () => {
    const empty = { operational: '', captures: '', conversations: '', conversion: '', acceptance: '' }
    expect(buildGoalTargetsDraft(null)).toEqual(empty)
    expect(buildGoalTargetsDraft()).toEqual(empty)
  })
})

describe('buildGoalScopeKey', () => {
  it('usa COMPANY sin id y el resto con prefijo:id', () => {
    expect(buildGoalScopeKey('COMPANY')).toBe('COMPANY')
    expect(buildGoalScopeKey('SEDE', 'sede-1')).toBe('SEDE:sede-1')
    expect(buildGoalScopeKey('CHANNEL', null)).toBe('CHANNEL:')
  })
})

describe('buildGoalTargetsByScope', () => {
  it('arma el mapa por alcance', () => {
    const result = buildGoalTargetsByScope({
      company: goal({ operationalTarget: 10 }),
      bySede: { 'sede-1': goal({ capturesTarget: 3 }) },
      byChannel: { 'ch-1': goal({ conversationsTarget: 7 }) },
      byCampaign: { 'camp-1': goal({ conversionTargetPct: 2 }) },
    })

    expect(result).toEqual({
      COMPANY: { operational: '10', captures: '', conversations: '', conversion: '', acceptance: '' },
      'SEDE:sede-1': { operational: '', captures: '3', conversations: '', conversion: '', acceptance: '' },
      'CHANNEL:ch-1': { operational: '', captures: '', conversations: '7', conversion: '', acceptance: '' },
      'CAMPAIGN:camp-1': { operational: '', captures: '', conversations: '', conversion: '2', acceptance: '' },
    })
  })
})

describe('serializeGoalTargets', () => {
  it('convierte strings a números y vacío a null', () => {
    expect(
      serializeGoalTargets({
        operational: '42',
        captures: 'x7',
        conversations: '',
        conversion: '10.5',
        acceptance: '',
      }),
    ).toEqual({
      operationalTarget: 42,
      capturesTarget: 7,
      conversationsTarget: null,
      conversionTargetPct: 105,
      minimumAcceptancePct: null,
    })
  })

  it('es inverso de buildGoalTargetsDraft', () => {
    const draft = buildGoalTargetsDraft({ operationalTarget: 42, conversionTargetPct: 10 })
    expect(serializeGoalTargets(draft)).toEqual({
      operationalTarget: 42,
      capturesTarget: null,
      conversationsTarget: null,
      conversionTargetPct: 10,
      minimumAcceptancePct: null,
    })
  })
})

describe('getIntegrationGuideKey', () => {
  it('mapea proveedores de chat y meta', () => {
    expect(getIntegrationGuideKey(mockChannel('WEB_CHATBOT'), '')).toBe('web-chatbot')
    expect(getIntegrationGuideKey(mockChannel('WHATSAPP_CLOUD'), '')).toBe('whatsapp-cloud')
    expect(getIntegrationGuideKey(mockChannel('WHATSAPP_SANDBOX'), '')).toBe('whatsapp-cloud')
    expect(getIntegrationGuideKey(mockChannel('FACEBOOK_PAGE'), '')).toBe('facebook-page')
    expect(getIntegrationGuideKey(mockChannel('INSTAGRAM_DM'), '')).toBe('instagram-dm')
  })

  it('mapea bridge kinds', () => {
    expect(getIntegrationGuideKey(mockChannel('WEB_FORM'), 'BOOKING')).toBe('web-booking')
    expect(getIntegrationGuideKey(mockChannel('WEB_FORM'), 'GMAIL')).toBe('gmail-bridge')
    expect(getIntegrationGuideKey(mockChannel('WEB_FORM'), 'GOOGLE_SHEETS')).toBe('google-sheets-bridge')
  })

  it('devuelve web-form por defecto', () => {
    expect(getIntegrationGuideKey(mockChannel('WEB_FORM'), '')).toBe('web-form')
  })
})

describe('guideAccentClasses', () => {
  it('devuelve clases por acento', () => {
    expect(guideAccentClasses('emerald').soft).toContain('emerald')
    expect(guideAccentClasses('violet').node).toContain('violet')
  })

  it('usa sky como default', () => {
    expect(guideAccentClasses('sky').soft).toContain('sky')
  })
})

describe('isOutgoingWebhookBridge', () => {
  it('reconoce bridges salientes', () => {
    expect(isOutgoingWebhookBridge('SLACK')).toBe(true)
    expect(isOutgoingWebhookBridge('TEAMS')).toBe(true)
    expect(isOutgoingWebhookBridge('GOOGLE_CALENDAR')).toBe(true)
    expect(isOutgoingWebhookBridge('GMAIL')).toBe(false)
  })
})

describe('getWebFormFieldTypeLabel', () => {
  it('traduce los tipos conocidos', () => {
    expect(getWebFormFieldTypeLabel('input')).toBe('Texto')
    expect(getWebFormFieldTypeLabel('textarea')).toBe('Texto largo')
    expect(getWebFormFieldTypeLabel('select')).toBe('Desplegable')
  })

  it('devuelve el propio tipo si es desconocido', () => {
    const unknownType = 'unknown' as unknown as WebFormCustomFieldType
    expect(getWebFormFieldTypeLabel(unknownType)).toBe('unknown')
  })
})

describe('formatDate', () => {
  it('devuelve guion para valores vacíos', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate('')).toBe('—')
    expect(formatDate(undefined)).toBe('—')
  })
})
