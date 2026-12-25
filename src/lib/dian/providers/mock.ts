import { UnsupportedCapabilityError } from '../provider-errors'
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
} from '../types'

// ============================================================================
// Proveedor de prueba (mock). Preserva el comportamiento actual del módulo
// DIAN (transmisión simulada) a través de la nueva interfaz multi-proveedor.
// ============================================================================

function makeRef(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
}

const MOCK_XML =
  '<?xml version="1.0" encoding="UTF-8"?><ApplicationResponse xmlns="urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2"><mock/></ApplicationResponse>'

export class MockDianProvider implements ElectronicInvoicingProvider {
  readonly id = 'MOCK' as const
  readonly capabilities: DianProviderCapability[] = [
    'TEST_CONNECTION',
    'GENERATE_XML',
    'SEND_INVOICE',
    'SEND_CREDIT_NOTE',
    'SEND_DEBIT_NOTE',
    'SEND_SUPPORT_DOCUMENT',
    'GET_DOCUMENT',
    'GET_EVENTS',
    'GET_XML',
    'GET_ATTACHED_DOCUMENT',
  ]

  async testConnection(_connection?: DianConnection): Promise<ConnectionTestResult> {
    return { ok: true, message: 'Proveedor de prueba: conexión simulada correctamente.' }
  }

  async getTaxpayer(
    _connection?: DianConnection,
    _args?: { nit: string; tddocumento?: string },
  ): Promise<never> {
    throw new UnsupportedCapabilityError('GET_TAXPAYER', 'MOCK')
  }

  async getResolutions(
    _connection?: DianConnection,
    _args?: { nit: string; environment?: DianProviderEnvironment },
  ): Promise<DianResolution[]> {
    return []
  }

  async generateXml(_connection?: DianConnection, _document?: unknown): Promise<{ xml: string }> {
    return { xml: MOCK_XML }
  }

  private mockSend(): ProviderSendResult {
    return {
      accepted: true,
      providerRef: makeRef('MOCK'),
      uuid: makeRef('UUID'),
      cufe: makeRef('CUFE'),
      statusMessage: 'Transmisión simulada (proveedor de prueba).',
      raw: { provider: 'MOCK' },
    }
  }

  async sendInvoice(_connection?: DianConnection, _document?: unknown): Promise<ProviderSendResult> {
    return this.mockSend()
  }

  async sendCreditNote(_connection?: DianConnection, _document?: unknown): Promise<ProviderSendResult> {
    return this.mockSend()
  }

  async sendDebitNote(_connection?: DianConnection, _document?: unknown): Promise<ProviderSendResult> {
    return this.mockSend()
  }

  async sendSupportDocument(_connection?: DianConnection, _document?: unknown): Promise<ProviderSendResult> {
    return this.mockSend()
  }

  async sendAdjustmentNote(_connection?: DianConnection, _document?: unknown): Promise<ProviderSendResult> {
    return this.mockSend()
  }

  async getDocument(_connection: DianConnection, uuid: string): Promise<ProviderDocumentResult> {
    const { xml } = await this.generateXml()
    return { uuid, xml }
  }

  async getEvents(_connection?: DianConnection, _uuid?: string): Promise<ProviderEvent[]> {
    return []
  }

  async getXml(_connection?: DianConnection, _uuid?: string): Promise<string> {
    return MOCK_XML
  }

  async getAttachedDocument(_connection?: DianConnection, _uuid?: string): Promise<Buffer> {
    return Buffer.alloc(0)
  }
}
