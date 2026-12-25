import type { DianProviderCode, ElectronicInvoicingProvider } from '../types'
import { IsfacturaProvider } from './isfactura'
import { MockDianProvider } from './mock'

// ============================================================================
// Resolvedor de adaptadores por código de proveedor.
// Agregar un nuevo proveedor = registrar aquí su adaptador.
// ============================================================================

const providers: Record<string, ElectronicInvoicingProvider> = {
  MOCK: new MockDianProvider(),
  ISFACTURA: new IsfacturaProvider(),
}

export function getDianProvider(
  code: DianProviderCode | string | null | undefined,
): ElectronicInvoicingProvider | null {
  if (!code) return null
  return providers[code] ?? null
}

export { IsfacturaProvider } from './isfactura'
export { MockDianProvider } from './mock'
