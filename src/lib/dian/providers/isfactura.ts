import { assertSafeOutboundUrl } from '../../workflows/ssrf'
import {
  DianAuthenticationError,
  DianCommunicationError,
  DianProviderError,
} from '../provider-errors'
import type {
  ConnectionTestResult,
  DianConnection,
  DianProviderCapability,
  DianProviderEnvironment,
  DianResolution,
  ElectronicInvoicingProvider,
  ProviderDocumentResult,
  ProviderEvent,
  ProviderSendResult,
  TaxpayerInfo,
} from '../types'

// ============================================================================
// Adaptador ISFactura (InSoft) — Provider Adapter Pattern.
// Fundamentado exclusivamente en https://www.isfactura.com/docs y en la
// colección Postman del sandbox. No se inventan endpoints ni estructuras.
//
// Auth: Bearer JWT. En producción el JWT se obtiene con POST /autorizacion
// (integracion.tercero/usuario/password). El sandbox no expone /autorizacion
// y usa el token de sesión del portal (se configura como `credentials.token`).
// ============================================================================

// Códigos `tddocumentoelectronico` confirmados en la colección Postman.
const DOC_TYPE = {
  INVOICE: '01', // → CUFE
  CREDIT_NOTE: '91', // → CUDE
  DEBIT_NOTE: '92', // → CUDE
  SUPPORT_DOCUMENT: '05', // → CUDS
  ADJUSTMENT_NOTE: '95', // nota de ajuste (reservado para Fase 3)
} as const

const CAPABILITIES: DianProviderCapability[] = [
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
]

type ServiceKey = 'consultas' | 'facturacion' | 'nomina' | 'eventos'

const SERVICE_CONFIG_KEY: Record<ServiceKey, string> = {
  consultas: 'baseUrlConsultas',
  facturacion: 'baseUrlFacturacion',
  nomina: 'baseUrlNomina',
  eventos: 'baseUrlEventos',
}

const DEFAULT_SANDBOX = 'https://sandbox.isfactura.com/v1'
const REQUEST_TIMEOUT_MS = 30_000

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function baseUrl(connection: DianConnection, service: ServiceKey): string {
  if (connection.environment === 'SANDBOX') {
    return str(connection.config.baseUrlSandbox) || DEFAULT_SANDBOX
  }
  return str(connection.config[SERVICE_CONFIG_KEY[service]]) || DEFAULT_SANDBOX
}

/** Busca recursivamente la primera ocurrencia de cualquiera de las claves dadas. */
function findFirstValue(value: unknown, keys: string[]): unknown {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findFirstValue(item, keys)
      if (found !== undefined && found !== null && found !== '') return found
    }
    return undefined
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    for (const key of keys) {
      const candidate = record[key]
      if (candidate !== undefined && candidate !== null && candidate !== '') return candidate
    }
    for (const nested of Object.values(record)) {
      const found = findFirstValue(nested, keys)
      if (found !== undefined && found !== null && found !== '') return found
    }
  }
  return undefined
}

async function rawRequest(
  url: string,
  init: RequestInit,
): Promise<{ status: number; text: string; contentType: string }> {
  await assertSafeOutboundUrl(url)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' })
    const text = await response.text()
    return { status: response.status, text, contentType: response.headers.get('content-type') ?? '' }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new DianCommunicationError('La petición a ISFactura superó el tiempo de espera.', error)
    }
    throw new DianCommunicationError('No se pudo conectar con ISFactura.', error)
  } finally {
    clearTimeout(timer)
  }
}

function origenPayload(config: Record<string, unknown>): Record<string, unknown> {
  const origen: Record<string, unknown> = {}
  const nitemisor = str(config.nitemisor)
  if (nitemisor) origen.nitemisor = nitemisor
  return origen
}

/** Obtiene el JWT: usa el token configurado o lo genera con POST /autorizacion. */
async function getToken(connection: DianConnection): Promise<string> {
  const configured = str(connection.credentials.token)
  if (configured) return configured

  if (connection.environment !== 'PRODUCTION') {
    throw new DianAuthenticationError(
      'El sandbox de ISFactura no expone /autorizacion. Configura el token de sesión del portal.',
    )
  }

  const url = `${baseUrl(connection, 'consultas')}/autorizacion`
  const body = {
    integracion: {
      tercero: str(connection.config.tercero),
      usuario: str(connection.credentials.usuario),
      password: str(connection.credentials.password),
    },
    origen: origenPayload(connection.config),
  }

  const { status, text } = await rawRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })

  if (status === 401 || status === 403) {
    throw new DianAuthenticationError('Credenciales de integración rechazadas por ISFactura.', text)
  }
  if (status >= 500) throw new DianCommunicationError(`ISFactura respondió con error ${status}.`, text)
  if (status >= 400) throw new DianProviderError('PROVIDER_ERROR', `ISFactura respondió con error ${status}.`, { status, cause: text })

  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    json = text
  }
  const token = findFirstValue(json, ['token'])
  if (!token) throw new DianAuthenticationError('No se obtuvo token de ISFactura.', json)
  return String(token)
}

async function getJson(url: string, token: string): Promise<unknown> {
  const { status, text } = await rawRequest(url, {
    method: 'GET',
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
  })
  if (status === 401 || status === 403) throw new DianAuthenticationError('Autenticación rechazada por ISFactura.', text)
  if (status >= 500) throw new DianCommunicationError(`ISFactura respondió con error ${status}.`, text)
  if (status >= 400) throw new DianProviderError('PROVIDER_ERROR', `ISFactura respondió con error ${status}.`, { status, cause: text })
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

async function getText(url: string, token: string, accept: string): Promise<string> {
  const { status, text } = await rawRequest(url, {
    method: 'GET',
    headers: { Accept: accept, Authorization: `Bearer ${token}` },
  })
  if (status === 401 || status === 403) throw new DianAuthenticationError('Autenticación rechazada por ISFactura.', text)
  if (status >= 500) throw new DianCommunicationError(`ISFactura respondió con error ${status}.`, text)
  if (status >= 400) throw new DianProviderError('PROVIDER_ERROR', `ISFactura respondió con error ${status}.`, { status, cause: text })
  return text
}

function extractObservations(json: unknown): string[] | undefined {
  const found = findFirstValue(json, ['observaciones'])
  if (found === undefined || found === null) return undefined
  if (Array.isArray(found)) return found.map((o) => String(o))
  return [String(found)]
}

function extractStatusMessage(json: unknown): string | undefined {
  const found = findFirstValue(json, ['mensaje', 'message', 'descripcion'])
  return found !== undefined && found !== null ? String(found) : undefined
}

function parseSendResult(status: number, text: string): ProviderSendResult {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    json = undefined
  }

  if (status === 401 || status === 403) throw new DianAuthenticationError('Autenticación rechazada por ISFactura.', json ?? text)
  if (status >= 500) throw new DianCommunicationError(`ISFactura respondió con error ${status}.`, json ?? text)

  const cufe = findFirstValue(json, ['cufe'])
  const cude = findFirstValue(json, ['cude'])
  const cuds = findFirstValue(json, ['cuds'])
  const uuid = findFirstValue(json, ['uuid'])
  const id = cufe ?? cude ?? cuds
  const accepted = status >= 200 && status < 300 && id !== undefined

  return {
    accepted,
    communicationError: false,
    providerRef: id !== undefined ? String(id) : undefined,
    uuid: uuid !== undefined ? String(uuid) : undefined,
    // `cufe` actúa como id DIAN del documento: CUFE (factura) / CUDE (notas) / CUDS (soporte).
    cufe: id !== undefined ? String(id) : undefined,
    statusMessage: extractStatusMessage(json),
    observations: extractObservations(json),
    raw: json ?? text,
  }
}

async function sendDocument(
  connection: DianConnection,
  document: unknown,
  tddocumentoelectronico: string,
): Promise<ProviderSendResult> {
  const token = await getToken(connection)
  const url = `${baseUrl(connection, 'facturacion')}/DocumentoFE`
  const body = { ...asObject(document), tddocumentoelectronico }
  const { status, text } = await rawRequest(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })
  return parseSendResult(status, text)
}

function normalizeList(json: unknown): unknown[] {
  if (Array.isArray(json)) return json
  const found = findFirstValue(json, ['resoluciones', 'respuesta', 'lista', 'documentos', 'eventos'])
  if (Array.isArray(found)) return found
  return []
}

function normalizeResolution(raw: unknown): DianResolution {
  const r = asObject(raw)
  return {
    numeroResolucion: str(r.numeroresolucion) || undefined,
    prefijo: str(r.prefijo) || undefined,
    numeroInicial: typeof r.numeroinicial === 'number' ? r.numeroinicial : undefined,
    numeroFinal: typeof r.numerofinal === 'number' ? r.numerofinal : undefined,
    fechaInicial: str(r.fechainicial) || undefined,
    fechaFinal: str(r.fechafinal) || undefined,
    claveTecnica: str(r.clavetecnica) || undefined,
    tddocumentoelectronico: str(r.tddocumentoelectronico) || undefined,
    raw,
  }
}

export class IsfacturaProvider implements ElectronicInvoicingProvider {
  readonly id = 'ISFACTURA' as const
  readonly capabilities: DianProviderCapability[] = CAPABILITIES

  async testConnection(connection: DianConnection): Promise<ConnectionTestResult> {
    try {
      const token = await getToken(connection)
      const url = `${baseUrl(connection, 'consultas')}/autorizacion/${encodeURIComponent(token)}`
      const { status } = await rawRequest(url, { method: 'GET', headers: { Accept: 'application/json' } })
      if (status >= 200 && status < 300) return { ok: true, message: 'Conexión exitosa con ISFactura.' }
      return { ok: false, message: `ISFactura respondió con estado ${status}.` }
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : 'No se pudo conectar con ISFactura.' }
    }
  }

  async getTaxpayer(
    connection: DianConnection,
    args: { nit: string; tddocumento?: string },
  ): Promise<TaxpayerInfo> {
    const token = await getToken(connection)
    const t = str(args.tddocumento)
    const path = `/nit/${encodeURIComponent(str(args.nit))}${t ? `/${encodeURIComponent(t)}` : ''}`
    const json = await getJson(`${baseUrl(connection, 'consultas')}${path}`, token)
    return {
      nit: str(args.nit),
      tddocumento: str(findFirstValue(json, ['tddocumento'])) || undefined,
      razonSocial: str(findFirstValue(json, ['razonsocial', 'razonSocial', 'nombre'])) || undefined,
      email: str(findFirstValue(json, ['email', 'correo'])) || undefined,
      raw: json,
    }
  }

  async getResolutions(
    connection: DianConnection,
    args: { nit: string; environment?: DianProviderEnvironment },
  ): Promise<DianResolution[]> {
    const token = await getToken(connection)
    const amb = args.environment === 'PRODUCTION' || connection.environment === 'PRODUCTION' ? '1' : '2'
    const path = `/resoluciones/${encodeURIComponent(str(args.nit))}/${amb}/`
    const json = await getJson(`${baseUrl(connection, 'facturacion')}${path}`, token)
    return normalizeList(json).map((raw) => normalizeResolution(raw))
  }

  async generateXml(connection: DianConnection, document: unknown): Promise<{ xml: string }> {
    const token = await getToken(connection)
    const url = `${baseUrl(connection, 'facturacion')}/xmlFE`
    const { status, text } = await rawRequest(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/xml', Authorization: `Bearer ${token}` },
      body: JSON.stringify(asObject(document)),
    })
    if (status === 401 || status === 403) throw new DianAuthenticationError('Autenticación rechazada por ISFactura.', text)
    if (status >= 500) throw new DianCommunicationError(`ISFactura respondió con error ${status}.`, text)
    if (status >= 400) throw new DianProviderError('PROVIDER_ERROR', `ISFactura no pudo generar el XML (${status}).`, { status, cause: text })
    return { xml: text }
  }

  async sendInvoice(connection: DianConnection, document: unknown): Promise<ProviderSendResult> {
    return sendDocument(connection, document, DOC_TYPE.INVOICE)
  }

  async sendCreditNote(connection: DianConnection, document: unknown): Promise<ProviderSendResult> {
    return sendDocument(connection, document, DOC_TYPE.CREDIT_NOTE)
  }

  async sendDebitNote(connection: DianConnection, document: unknown): Promise<ProviderSendResult> {
    return sendDocument(connection, document, DOC_TYPE.DEBIT_NOTE)
  }

  async sendSupportDocument(connection: DianConnection, document: unknown): Promise<ProviderSendResult> {
    return sendDocument(connection, document, DOC_TYPE.SUPPORT_DOCUMENT)
  }

  async sendAdjustmentNote(connection: DianConnection, document: unknown): Promise<ProviderSendResult> {
    return sendDocument(connection, document, DOC_TYPE.ADJUSTMENT_NOTE)
  }

  async getDocument(connection: DianConnection, uuid: string): Promise<ProviderDocumentResult> {
    const xml = await this.getXml(connection, uuid)
    return { uuid: str(uuid), xml }
  }

  async getEvents(connection: DianConnection, uuid: string): Promise<ProviderEvent[]> {
    const token = await getToken(connection)
    const url = `${baseUrl(connection, 'consultas')}/documento/${encodeURIComponent(str(uuid))}/eventos`
    const json = await getJson(url, token)
    return normalizeList(json).map((raw): ProviderEvent => {
      return {
        id: str(findFirstValue(raw, ['id', 'uuid'])) || undefined,
        type: str(findFirstValue(raw, ['tipo', 'type', 'evento'])) || undefined,
        message: str(findFirstValue(raw, ['mensaje', 'message', 'descripcion'])) || undefined,
        createdAt: str(findFirstValue(raw, ['fecha', 'createdAt', 'fechaevento'])) || undefined,
        raw,
      }
    })
  }

  async getXml(connection: DianConnection, uuid: string): Promise<string> {
    const token = await getToken(connection)
    const url = `${baseUrl(connection, 'consultas')}/xml/DIAN/${encodeURIComponent(str(uuid))}`
    return getText(url, token, 'application/xml, text/xml')
  }

  async getAttachedDocument(connection: DianConnection, uuid: string): Promise<Buffer> {
    const token = await getToken(connection)
    const url = `${baseUrl(connection, 'consultas')}/attacheddocument/${encodeURIComponent(str(uuid))}`
    await assertSafeOutboundUrl(url)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
        cache: 'no-store',
      })
      if (response.status === 401 || response.status === 403) throw new DianAuthenticationError('Autenticación rechazada por ISFactura.')
      if (response.status >= 500) throw new DianCommunicationError(`ISFactura respondió con error ${response.status}.`)
      if (!response.ok) throw new DianProviderError('PROVIDER_ERROR', `ISFactura respondió con error ${response.status}.`, { status: response.status })
      return Buffer.from(await response.arrayBuffer())
    } catch (error) {
      if (error instanceof DianProviderError) throw error
      if (error instanceof Error && error.name === 'AbortError') {
        throw new DianCommunicationError('La petición a ISFactura superó el tiempo de espera.', error)
      }
      throw new DianCommunicationError('No se pudo descargar el AttachedDocument de ISFactura.', error)
    } finally {
      clearTimeout(timer)
    }
  }
}



