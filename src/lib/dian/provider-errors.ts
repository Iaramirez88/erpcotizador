// ============================================================================
// Errores normalizados del módulo DIAN multi-proveedor.
// Permiten diferenciar, de forma agnóstica al proveedor:
//   - comunicación (red/timeout/5xx)
//   - rechazo del documento por la DIAN
//   - operación no soportada por el adaptador
//   - credenciales/autenticación inválidas
// ============================================================================

export type DianErrorCode =
  | 'COMMUNICATION'
  | 'AUTHENTICATION'
  | 'DOCUMENT_REJECTED'
  | 'UNSUPPORTED_CAPABILITY'
  | 'CONNECTION_MISSING'
  | 'PROVIDER_ERROR'

export class DianProviderError extends Error {
  readonly code: DianErrorCode
  readonly status: number
  readonly cause?: unknown

  constructor(code: DianErrorCode, message: string, options?: { status?: number; cause?: unknown }) {
    super(message)
    this.name = 'DianProviderError'
    this.code = code
    this.status = options?.status ?? 502
    this.cause = options?.cause
  }
}

/** Fallo de red, timeout o respuesta 5xx del proveedor. */
export class DianCommunicationError extends DianProviderError {
  constructor(message = 'Error de comunicación con el proveedor de facturación electrónica.', cause?: unknown) {
    super('COMMUNICATION', message, { status: 502, cause })
    this.name = 'DianCommunicationError'
  }
}

/** Credenciales inválidas / token vencido / 401 del proveedor. */
export class DianAuthenticationError extends DianProviderError {
  constructor(message = 'Autenticación rechazada por el proveedor. Revisa las credenciales.', cause?: unknown) {
    super('AUTHENTICATION', message, { status: 401, cause })
    this.name = 'DianAuthenticationError'
  }
}

/** El proveedor respondió, pero la DIAN rechazó el documento. */
export class DianDocumentRejectedError extends DianProviderError {
  constructor(message = 'El documento fue rechazado por la DIAN.', cause?: unknown) {
    super('DOCUMENT_REJECTED', message, { status: 422, cause })
    this.name = 'DianDocumentRejectedError'
  }
}

/** El adaptador no implementa la operación solicitada. */
export class UnsupportedCapabilityError extends DianProviderError {
  constructor(capability: string, provider: string) {
    super('UNSUPPORTED_CAPABILITY', `La operación "${capability}" no está soportada por el proveedor "${provider}".`, {
      status: 501,
    })
    this.name = 'UnsupportedCapabilityError'
  }
}

/** No hay conexión activa configurada para la empresa. */
export class DianConnectionMissingError extends DianProviderError {
  constructor(message = 'No hay una conexión de facturación electrónica activa para esta empresa.') {
    super('CONNECTION_MISSING', message, { status: 409 })
    this.name = 'DianConnectionMissingError'
  }
}
