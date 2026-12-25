import { z } from 'zod'

// ============================================================================
// FACTURACIÓN ELECTRÓNICA MULTI-PROVEEDOR — CONTRATO COMÚN
// ----------------------------------------------------------------------------
// Define el vocabulario neutral de Joinclap (independiente de cada proveedor)
// y la interfaz que todo adaptador debe implementar (Provider Adapter Pattern).
// Los adaptadores concretos viven en `src/lib/dian/providers/*`.
// ============================================================================

/**
 * Código de proveedor tecnológico de facturación electrónica.
 * `ISFACTURA` y `MOCK` están implementados; el resto queda reservado
 * (la arquitectura permite agregarlos sin tocar el contrato).
 */
export type DianProviderCode =
  | 'ISFACTURA'
  | 'MOCK'
  | 'ALEGRA'
  | 'SIIGO'
  | 'WORLD_OFFICE'
  | 'FACTUS'
  | 'CARVAJAL'
  | 'KIAI'
  | 'BILIDOX'
  | 'CUSTOM'

/** Operación que un proveedor puede (o no) soportar. */
export type DianProviderCapability =
  | 'TEST_CONNECTION'
  | 'GET_TAXPAYER'
  | 'GET_RESOLUTIONS'
  | 'GENERATE_XML'
  | 'SEND_INVOICE'
  | 'SEND_CREDIT_NOTE'
  | 'SEND_DEBIT_NOTE'
  | 'SEND_SUPPORT_DOCUMENT'
  | 'SEND_ADJUSTMENT_NOTE'
  | 'GET_DOCUMENT'
  | 'GET_EVENTS'
  | 'GET_XML'
  | 'GET_ATTACHED_DOCUMENT'
  | 'ENABLE_DIAN'

/** Ambiente contra el que opera la conexión. */
export type DianProviderEnvironment = 'SANDBOX' | 'PRODUCTION'

/**
 * Estado de transmisión NORMALIZADO (independiente de la respuesta de cada
 * proveedor). Se separa del estado de workflow (`DianDocumentStatus`) que ya
 * existe en el modelo de datos.
 */
export type DianTransmissionStatus =
  | 'PENDING' // creado/enviado, esperando respuesta de la DIAN
  | 'ACCEPTED' // la DIAN aceptó (CUFE/CUDE/CUDS emitido)
  | 'REJECTED' // la DIAN rechazó el documento
  | 'ERROR_COMMUNICATION' // fallo de red/timeout/5xx del proveedor

export const DIAN_TRANSMISSION_STATUS_VALUES: DianTransmissionStatus[] = [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'ERROR_COMMUNICATION',
]

/** Agrupación visual/seguridad de un campo de conexión. */
export type ProviderFieldGroup =
  | 'connection' // URLs base / ambiente
  | 'api-credentials' // credenciales de API del proveedor
  | 'software' // Software ID / PIN / integrador
  | 'digital-certificate' // certificados digitales
  | 'tax-data' // datos tributarios / habilitación (TestSetId)

export type ProviderFieldKind = 'text' | 'password' | 'url' | 'select' | 'number' | 'certificate'

export interface ProviderFieldOption {
  value: string
  label: string
}

/**
 * Esquema declarativo de un campo de conexión. Permite que el frontend
 * muestre SOLO los campos que corresponden al proveedor seleccionado y que el
 * backend sepa qué campos cifrar (`secret: true`).
 */
export interface ProviderFieldSchema {
  group: ProviderFieldGroup
  kind: ProviderFieldKind
  key: string
  label: string
  required?: boolean
  /** Si es true, el valor se guarda cifrado (nunca en `config`, nunca en logs). */
  secret?: boolean
  defaultValue?: string | number | boolean
  placeholder?: string
  help?: string
  options?: ProviderFieldOption[]
}

/** Metadata pública de un proveedor registrado en el catálogo. */
export interface ProviderMetadata {
  id: DianProviderCode
  label: string
  available: boolean // ¿existe un adaptador implementado?
  capabilities: DianProviderCapability[]
  connectionFields: ProviderFieldSchema[]
  /** Campos de conexión no sensibles por defecto (se fusionan con `config`). */
  defaultConfig?: Record<string, unknown>
}

// ---------------------------------------------------------------------------
// Conexión (runtime)
// ---------------------------------------------------------------------------

export interface DianConnection {
  id: string
  empresaId: string
  provider: DianProviderCode
  environment: DianProviderEnvironment
  /** Campos no sensibles (URLs, softwareId, usuario, tercero, ...). */
  config: Record<string, unknown>
  /** Credenciales ya descifradas (password, token, PIN, certificados). */
  credentials: Record<string, unknown>
  isActive: boolean
}

// ---------------------------------------------------------------------------
// Resultados normalizados
// ---------------------------------------------------------------------------

export interface ConnectionTestResult {
  ok: boolean
  message: string
  /** Detalle crudo acotado (sin secretos) para diagnóstico. */
  raw?: unknown
}

export interface ProviderSendResult {
  accepted: boolean
  /** true cuando el proveedor no pudo responder (timeout/red/5xx). */
  communicationError?: boolean
  /** ID externo del proveedor (CUFE/CUDE/CUDS o equivalente). */
  providerRef?: string
  /** UUID DIAN del documento. */
  uuid?: string
  /** CUFE/CUDE/CUDS según el tipo de documento. */
  cufe?: string
  xml?: string
  statusMessage?: string
  observations?: string[]
  raw?: unknown
}

export interface TaxpayerInfo {
  nit: string
  tddocumento?: string
  razonSocial?: string
  email?: string
  raw?: unknown
}

export interface DianResolution {
  numeroResolucion?: string
  prefijo?: string
  numeroInicial?: number
  numeroFinal?: number
  fechaInicial?: string
  fechaFinal?: string
  claveTecnica?: string
  tddocumentoelectronico?: string
  raw?: unknown
}

export interface ProviderDocumentResult {
  uuid?: string
  cufe?: string
  xml?: string
  statusMessage?: string
  raw?: unknown
}

export interface ProviderEvent {
  id?: string
  type?: string
  message?: string
  createdAt?: string
  raw?: unknown
}

// ---------------------------------------------------------------------------
// Interfaz del adaptador (Provider Adapter Pattern)
// ---------------------------------------------------------------------------

/**
 * Contrato que todo proveedor debe cumplir. Cada adaptador implementa
 * SOLO las operaciones que realmente soporta (según sus `capabilities`);
 * las no soportadas lanzan `UnsupportedCapabilityError`.
 */
export interface ElectronicInvoicingProvider {
  readonly id: DianProviderCode
  readonly capabilities: DianProviderCapability[]
  testConnection(connection: DianConnection): Promise<ConnectionTestResult>
  getTaxpayer(connection: DianConnection, args: { nit: string; tddocumento?: string }): Promise<TaxpayerInfo>
  getResolutions(connection: DianConnection, args: { nit: string; environment?: DianProviderEnvironment }): Promise<DianResolution[]>
  generateXml(connection: DianConnection, document: unknown): Promise<{ xml: string }>
  sendInvoice(connection: DianConnection, document: unknown): Promise<ProviderSendResult>
  sendCreditNote(connection: DianConnection, document: unknown): Promise<ProviderSendResult>
  sendDebitNote(connection: DianConnection, document: unknown): Promise<ProviderSendResult>
  sendSupportDocument(connection: DianConnection, document: unknown): Promise<ProviderSendResult>
  sendAdjustmentNote(connection: DianConnection, document: unknown): Promise<ProviderSendResult>
  getDocument(connection: DianConnection, uuid: string): Promise<ProviderDocumentResult>
  getEvents(connection: DianConnection, uuid: string): Promise<ProviderEvent[]>
  getXml(connection: DianConnection, uuid: string): Promise<string>
  getAttachedDocument(connection: DianConnection, uuid: string): Promise<Buffer>
}

// ---------------------------------------------------------------------------
// Esquemas Zod (validación de conexión por proveedor)
// ---------------------------------------------------------------------------

/** Valida que un objeto de configuración de conexión sea un objeto plano. */
export const dianConnectionConfigSchema = z.record(z.string(), z.unknown())

/** Valida el ambiente de una conexión. */
export const dianEnvironmentSchema = z.enum(['SANDBOX', 'PRODUCTION']).default('SANDBOX')

export const dianProviderCodeSchema = z.enum([
  'ISFACTURA',
  'MOCK',
  'ALEGRA',
  'SIIGO',
  'WORLD_OFFICE',
  'FACTUS',
  'CARVAJAL',
  'KIAI',
  'BILIDOX',
  'CUSTOM',
])

export const dianTransmissionStatusSchema = z.enum([
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'ERROR_COMMUNICATION',
])

/** Tipo del documento electrónico desde la perspectiva del contrato común. */
export type DianContractDocumentType =
  | 'INVOICE'
  | 'CREDIT_NOTE'
  | 'DEBIT_NOTE'
  | 'SUPPORT_DOCUMENT'
  | 'ADJUSTMENT_NOTE'
  | 'ELECTRONIC_INSTRUMENT'


