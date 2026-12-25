import { DianProviderError } from './provider-errors'

// ============================================================================
// Sanitización de errores para logs.
// NUNCA imprime `cause`/`raw`/`stack`, que podrían contener tokens, credenciales
// o cuerpos de respuesta del proveedor. Solo se registra nombre + código + mensaje.
// ============================================================================

export function sanitizeDianError(error: unknown): string {
  if (error instanceof DianProviderError) {
    return `${error.name}(${error.code}): ${error.message}`
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`
  }
  return typeof error === 'string' ? error : Object.prototype.toString.call(error)
}
