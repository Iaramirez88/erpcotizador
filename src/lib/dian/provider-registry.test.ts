import { describe, it, expect } from 'vitest'
import { DIAN_PROVIDERS, getDianProviderMetadata, isDianProviderAvailable } from '@/lib/dian/provider-registry'
import {
  UnsupportedCapabilityError,
  DianCommunicationError,
  DianAuthenticationError,
  DianDocumentRejectedError,
  DianConnectionMissingError,
  DianProviderError,
} from '@/lib/dian/provider-errors'

describe('provider-registry', () => {
  it('registra 10 proveedores; solo ISFactura y MOCK disponibles', () => {
    expect(Object.keys(DIAN_PROVIDERS)).toHaveLength(10)
    expect(DIAN_PROVIDERS.ISFACTURA.available).toBe(true)
    expect(DIAN_PROVIDERS.MOCK.available).toBe(true)
    expect(DIAN_PROVIDERS.ALEGRA.available).toBe(false)
    expect(DIAN_PROVIDERS.KIAI.available).toBe(false)
  })

  it('ISFactura expone capacidades y campos de conexión esperados', () => {
    const meta = getDianProviderMetadata('ISFACTURA')
    expect(meta?.capabilities).toContain('SEND_INVOICE')
    expect(meta?.capabilities).toContain('GET_RESOLUTIONS')
    expect(meta?.connectionFields.map((f) => f.key)).toEqual(expect.arrayContaining(['tercero', 'usuario', 'password', 'token']))
    expect(meta?.connectionFields.find((f) => f.key === 'password')?.secret).toBe(true)
    expect(meta?.connectionFields.find((f) => f.key === 'usuario')?.secret).toBeFalsy()
  })

  it('resuelve metadatos y disponibilidad', () => {
    expect(isDianProviderAvailable('ISFACTURA')).toBe(true)
    expect(isDianProviderAvailable('KIAI')).toBe(false)
    expect(getDianProviderMetadata('NOPE')).toBeNull()
    expect(getDianProviderMetadata(null)).toBeNull()
  })
})

describe('provider-errors', () => {
  it('expone códigos y estados HTTP normalizados', () => {
    expect(new DianCommunicationError().code).toBe('COMMUNICATION')
    expect(new DianCommunicationError().status).toBe(502)
    expect(new DianAuthenticationError().status).toBe(401)
    expect(new DianDocumentRejectedError().status).toBe(422)
    expect(new UnsupportedCapabilityError('GET_TAXPAYER', 'MOCK').code).toBe('UNSUPPORTED_CAPABILITY')
    expect(new DianConnectionMissingError().code).toBe('CONNECTION_MISSING')
    expect(new DianProviderError('PROVIDER_ERROR', 'x')).toBeInstanceOf(Error)
  })
})
