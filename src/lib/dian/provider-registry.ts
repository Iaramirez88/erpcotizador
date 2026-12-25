import type { DianProviderCode, ProviderFieldSchema, ProviderMetadata } from './types'

// ============================================================================
// Catálogo de proveedores tecnológicos de facturación electrónica.
// Aquí solo se registra METADATA (campos de conexión, capacidades, defaults).
// Los adaptadores concretos se resuelven aparte (ver `getDianProvider`).
// ============================================================================

const ENVIRONMENT_FIELD: ProviderFieldSchema = {
  group: 'connection',
  kind: 'select',
  key: 'environment',
  label: 'Ambiente',
  required: true,
  defaultValue: 'SANDBOX',
  options: [
    { value: 'SANDBOX', label: 'Habilitación (sandbox)' },
    { value: 'PRODUCTION', label: 'Producción' },
  ],
}

/**
 * Campos de conexión de ISFactura, fundamentados en su documentación oficial
 * (https://www.isfactura.com/docs) y en la colección Postman del sandbox.
 *
 * Auth: Bearer JWT. En producción el JWT se obtiene con POST /autorizacion
 * usando `integracion.tercero` + `integracion.usuario` + `integracion.password`.
 * El sandbox usa el token de sesión del portal (no expone /autorizacion).
 */
const ISFACTURA_FIELDS: ProviderFieldSchema[] = [
  ENVIRONMENT_FIELD,
  // Conexión (URLs base por servicio). La ruta no cambia entre ambientes.
  { group: 'connection', kind: 'url', key: 'baseUrlSandbox', label: 'URL sandbox', defaultValue: 'https://sandbox.isfactura.com/v1' },
  { group: 'connection', kind: 'url', key: 'baseUrlConsultas', label: 'URL consultas (producción)', defaultValue: 'https://consulta.isfactura.com/v1' },
  { group: 'connection', kind: 'url', key: 'baseUrlFacturacion', label: 'URL facturación (producción)', defaultValue: 'https://factura.isfactura.com/v1' },
  { group: 'connection', kind: 'url', key: 'baseUrlNomina', label: 'URL nómina (producción)', defaultValue: 'https://nomina.isfactura.com/v1' },
  { group: 'connection', kind: 'url', key: 'baseUrlEventos', label: 'URL eventos (producción)', defaultValue: 'https://evento.isfactura.com/v1' },
  // Software / integrador
  { group: 'software', kind: 'text', key: 'tercero', label: 'NIT del integrador (tercero)', required: true, help: 'Sin dígito de chequeo.' },
  { group: 'software', kind: 'text', key: 'softwareId', label: 'Software ID', help: 'Software habilitado ante la DIAN (factura_softwareid).' },
  { group: 'software', kind: 'text', key: 'nitemisor', label: 'NIT emisor (opcional)', help: 'Si se define, el token solo podrá emitir a nombre de ese NIT.' },
  // Credenciales API
  { group: 'api-credentials', kind: 'text', key: 'usuario', label: 'Usuario de integración', required: true },
  { group: 'api-credentials', kind: 'password', key: 'password', label: 'Contraseña de integración', required: true, secret: true },
  { group: 'api-credentials', kind: 'password', key: 'token', label: 'JWT (opcional)', secret: true, help: 'Si se omite, se genera con POST /autorizacion.' },
  // Habilitación ante la DIAN
  { group: 'tax-data', kind: 'text', key: 'testSetId', label: 'TestSetId', secret: true, help: 'Set de pruebas asignado por la DIAN (habilitación).' },
]

const ISFACTURA_DEFAULTS: Record<string, unknown> = {
  environment: 'SANDBOX',
  baseUrlSandbox: 'https://sandbox.isfactura.com/v1',
  baseUrlConsultas: 'https://consulta.isfactura.com/v1',
  baseUrlFacturacion: 'https://factura.isfactura.com/v1',
  baseUrlNomina: 'https://nomina.isfactura.com/v1',
  baseUrlEventos: 'https://evento.isfactura.com/v1',
}

const FACTURACION_CAPABILITIES = [
  'TEST_CONNECTION',
  'GET_TAXPAYER',
  'GET_RESOLUTIONS',
  'GENERATE_XML',
  'SEND_INVOICE',
  'SEND_CREDIT_NOTE',
  'SEND_DEBIT_NOTE',
  'SEND_SUPPORT_DOCUMENT',
  'SEND_ADJUSTMENT_NOTE',
  'GET_DOCUMENT',
  'GET_EVENTS',
  'GET_XML',
  'GET_ATTACHED_DOCUMENT',
  'ENABLE_DIAN',
] as const

export const DIAN_PROVIDERS: Record<DianProviderCode, ProviderMetadata> = {
  ISFACTURA: {
    id: 'ISFACTURA',
    label: 'ISFactura (InSoft)',
    available: true,
    capabilities: [...FACTURACION_CAPABILITIES],
    connectionFields: ISFACTURA_FIELDS,
    defaultConfig: ISFACTURA_DEFAULTS,
  },
  MOCK: {
    id: 'MOCK',
    label: 'Proveedor de prueba (mock)',
    available: true,
    capabilities: [
      'TEST_CONNECTION',
      'GENERATE_XML',
      'SEND_INVOICE',
      'SEND_CREDIT_NOTE',
      'SEND_DEBIT_NOTE',
      'SEND_SUPPORT_DOCUMENT',
    ],
    connectionFields: [ENVIRONMENT_FIELD],
    defaultConfig: { environment: 'SANDBOX' },
  },
  ALEGRA: plannedProvider('ALEGRA', 'Alegra'),
  SIIGO: plannedProvider('SIIGO', 'Siigo'),
  WORLD_OFFICE: plannedProvider('WORLD_OFFICE', 'World Office'),
  FACTUS: plannedProvider('FACTUS', 'Factus'),
  CARVAJAL: plannedProvider('CARVAJAL', 'Carvajal'),
  KIAI: plannedProvider('KIAI', 'Kiai'),
  BILIDOX: plannedProvider('BILIDOX', 'Bilidox'),
  CUSTOM: plannedProvider('CUSTOM', 'Proveedor personalizado'),
}

function plannedProvider(id: DianProviderCode, label: string): ProviderMetadata {
  return { id, label, available: false, capabilities: [], connectionFields: [] }
}

export function getDianProviderMetadata(id: DianProviderCode | string | null | undefined): ProviderMetadata | null {
  if (!id) return null
  const key = id as DianProviderCode
  return DIAN_PROVIDERS[key] ?? null
}

export function isDianProviderAvailable(id: DianProviderCode | string | null | undefined): boolean {
  return getDianProviderMetadata(id)?.available === true
}

export function getDianProviderFieldSchema(id: DianProviderCode | string | null | undefined): ProviderFieldSchema[] {
  return getDianProviderMetadata(id)?.connectionFields ?? []
}
