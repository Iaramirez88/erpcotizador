import 'dotenv/config'
import { buildAudienceWhere, resolveRecipientIdentifier } from '@/lib/marketing/audiences'
import { buildRecipientContext, extractErrorCode, isTemporaryError, resolveBodyText } from '@/lib/marketing/processor'
import { marketingChannelToConsentChannel, providerToMarketingChannel, type CampaignMessageDesign } from '@/lib/marketing/types'

let passed = 0
let failed = 0

function check(name: string, fn: () => void) {
  try {
    fn()
    passed += 1
    console.log(`✓ ${name}`)
  } catch (error) {
    failed += 1
    console.error(`✗ ${name}:`, error instanceof Error ? error.message : error)
  }
}

function eq(actual: unknown, expected: unknown, label: string) {
  const a = JSON.stringify(actual)
  const b = JSON.stringify(expected)
  if (a !== b) throw new Error(`${label}: esperado ${b}, recibido ${a}`)
}

// 1. buildAudienceWhere
check('buildAudienceWhere ALL', () => eq(buildAudienceWhere({ mode: 'ALL' }), {}, 'ALL debe ser vacío'))
check('buildAudienceWhere CONTACTS', () => {
  const where = buildAudienceWhere({ mode: 'CONTACTS', contactIds: ['a', ' b '] })
  eq((where as { id: { in: string[] } }).id.in, ['a', 'b'], 'contactIds normalizados')
})
check('buildAudienceWhere FILTERS OR', () => {
  const where = buildAudienceWhere({ mode: 'FILTERS', logic: 'OR', conditions: [{ field: 'clients', operator: 'eq', value: true }] })
  eq(Object.keys(where), ['OR'], 'debe generar OR')
})

// 2. resolveBodyText
check('resolveBodyText interpola variables', () => {
  const design: CampaignMessageDesign = { kind: 'SESSION', text: 'Hola {{nombre}} {{apellido}}' }
  const context = buildRecipientContext({ nombre: 'Ana', apellido: 'Pérez', empresaNombre: null, celular: null, telefono: null, email: null, ciudad: null })
  eq(resolveBodyText(design, context), 'Hola Ana Pérez', 'interpolación')
})
check('resolveBodyText vacía variable inexistente', () => {
  const design: CampaignMessageDesign = { kind: 'SESSION', text: '{{noexiste}}' }
  const context = buildRecipientContext({ nombre: 'Ana', apellido: null, empresaNombre: null, celular: null, telefono: null, email: null, ciudad: null })
  eq(resolveBodyText(design, context), '', 'variable desconocida queda vacía')
})

// 3. isTemporaryError / extractErrorCode
check('isTemporaryError rate limit', () => eq(isTemporaryError('(#130429) Rate limit hit'), true, 'temporal'))
check('isTemporaryError permanente', () => eq(isTemporaryError('(#131026) Message undeliverable'), false, 'permanente'))
check('extractErrorCode', () => eq(extractErrorCode('error (#131026)'), '131026', 'código'))

// 4. mapeos
check('providerToMarketingChannel', () => {
  eq(providerToMarketingChannel('WHATSAPP_CLOUD'), 'WHATSAPP', 'WA')
  eq(providerToMarketingChannel('INSTAGRAM_DM'), 'INSTAGRAM', 'IG')
  eq(providerToMarketingChannel('MESSENGER'), 'MESSENGER', 'MSN')
  eq(providerToMarketingChannel('WEB_FORM'), null, 'no mapeable')
})
check('marketingChannelToConsentChannel', () => {
  eq(marketingChannelToConsentChannel('WHATSAPP'), 'WHATSAPP', 'consent WA')
  eq(marketingChannelToConsentChannel('INSTAGRAM'), 'INSTAGRAM', 'consent IG')
})

// 5. resolveRecipientIdentifier
check('resolveRecipientIdentifier WhatsApp normaliza', () => {
  eq(resolveRecipientIdentifier({ celular: '+57 300 111 22 33', telefono: null }, 'WHATSAPP'), '+573001112233', 'normalización')
})
check('resolveRecipientIdentifier IG exige hilo', () => {
  eq(resolveRecipientIdentifier({ celular: '57300', telefono: null }, 'INSTAGRAM', 'IGSID_123'), 'IGSID_123', 'hilo IG')
  eq(resolveRecipientIdentifier({ celular: '57300', telefono: null }, 'INSTAGRAM', null), null, 'sin hilo no hay destinatario')
})

console.log(`\nResultado: ${passed} pasaron, ${failed} fallaron`)
if (failed > 0) process.exit(1)
