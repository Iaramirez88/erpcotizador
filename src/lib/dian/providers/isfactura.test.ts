import { describe, it, expect, vi, afterEach } from 'vitest'

vi.mock('../../workflows/ssrf', () => ({
  assertSafeOutboundUrl: async () => undefined,
}))

import { IsfacturaProvider } from '@/lib/dian/providers/isfactura'
import { DianAuthenticationError } from '@/lib/dian/provider-errors'
import type { DianConnection } from '@/lib/dian/types'

function mockResponse(body: unknown, status = 200) {
  return {
    status,
    text: vi.fn(async () => (typeof body === 'string' ? body : JSON.stringify(body))),
    headers: { get: vi.fn(() => 'application/json') },
  }
}

describe('IsfacturaProvider', () => {
  const provider = new IsfacturaProvider()

  const prodConnection: DianConnection = {
    id: 'c1',
    empresaId: 'e1',
    provider: 'ISFACTURA',
    environment: 'PRODUCTION',
    isActive: true,
    config: {
      baseUrlConsultas: 'https://consulta.isfactura.com/v1',
      baseUrlFacturacion: 'https://factura.isfactura.com/v1',
      tercero: '810000630',
    },
    credentials: { usuario: 'u', password: 'p' },
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('sendInvoice obtiene token y reporta a /DocumentoFE con tddocumentoelectronico 01', async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      const u = String(url)
      if (u.endsWith('/autorizacion')) return mockResponse({ respuesta: { token: 'jwt-1' } })
      if (u.endsWith('/DocumentoFE')) return mockResponse({ cufe: 'CUFE-1', uuid: 'uuid-1' })
      throw new Error('unexpected url ' + u)
    })
    vi.stubGlobal('fetch', fetchMock)

    const result = await provider.sendInvoice(prodConnection, { emisor: {}, receptor: {}, items: [] })
    expect(result.accepted).toBe(true)
    expect(result.cufe).toBe('CUFE-1')
    expect(result.providerRef).toBe('CUFE-1')

    const docCall = fetchMock.mock.calls.find(([url, init]) => init?.method === 'POST' && String(url).includes('/DocumentoFE'))
    expect(docCall).toBeTruthy()
    expect(String(docCall![1]!.body)).toContain('"tddocumentoelectronico":"01"')
    expect(docCall![0]).toContain('/DocumentoFE')
  })

  it('sin token en sandbox lanza error de autenticación', async () => {
    vi.stubGlobal('fetch', vi.fn())
    const sandbox: DianConnection = { ...prodConnection, environment: 'SANDBOX', credentials: {} }
    await expect(provider.sendInvoice(sandbox, {})).rejects.toBeInstanceOf(DianAuthenticationError)
  })

  it('getTaxpayer consulta /nit/:nit y normaliza la respuesta', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const u = String(url)
      if (u.endsWith('/autorizacion')) return mockResponse({ respuesta: { token: 'jwt-1' } })
      if (u.includes('/nit/')) return mockResponse({ tddocumento: 31, razonsocial: 'Cliente SA', email: 'x@y.co' })
      throw new Error('unexpected ' + u)
    })
    vi.stubGlobal('fetch', fetchMock)

    const info = await provider.getTaxpayer(prodConnection, { nit: '900123456' })
    expect(info.nit).toBe('900123456')
    expect(info.razonSocial).toBe('Cliente SA')
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/nit/900123456'))).toBe(true)
  })

  it('getResolutions consulta /resoluciones/:nit/:amb y mapea rangos', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      const u = String(url)
      if (u.endsWith('/autorizacion')) return mockResponse({ respuesta: { token: 'jwt-1' } })
      if (u.includes('/resoluciones/')) return mockResponse([{ numeroresolucion: 'R1', prefijo: 'FV', numeroinicial: 1, numerofinal: 100 }])
      throw new Error('unexpected ' + u)
    })
    vi.stubGlobal('fetch', fetchMock)

    const res = await provider.getResolutions(prodConnection, { nit: '900123456' })
    expect(res).toHaveLength(1)
    expect(res[0].prefijo).toBe('FV')
    expect(res[0].numeroFinal).toBe(100)
  })

  it('generateXml hace PATCH a /xmlFE y devuelve el XML', async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
      const u = String(url)
      if (u.endsWith('/autorizacion')) return mockResponse({ respuesta: { token: 'jwt-1' } })
      if (u.endsWith('/xmlFE')) return mockResponse('<xml/>')
      throw new Error('unexpected ' + u)
    })
    vi.stubGlobal('fetch', fetchMock)

    const r = await provider.generateXml(prodConnection, {})
    expect(r.xml).toBe('<xml/>')
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true)
  })

  it('usa el token configurado sin llamar a /autorizacion', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).endsWith('/DocumentoFE')) return mockResponse({ cude: 'CUDE-1' })
      throw new Error('unexpected ' + url)
    })
    vi.stubGlobal('fetch', fetchMock)

    const conn: DianConnection = { ...prodConnection, credentials: { token: 'jwt-precargado' } }
    const result = await provider.sendCreditNote(conn, {})
    expect(result.accepted).toBe(true)
    expect(result.providerRef).toBe('CUDE-1')
    expect(result.cufe).toBe('CUDE-1')
    expect(fetchMock.mock.calls.every(([u]) => !String(u).endsWith('/autorizacion'))).toBe(true)
  })
})
