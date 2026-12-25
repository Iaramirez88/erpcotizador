import { describe, it, expect } from 'vitest'
import { MockDianProvider } from '@/lib/dian/providers/mock'
import { UnsupportedCapabilityError } from '@/lib/dian/provider-errors'

describe('MockDianProvider', () => {
  const provider = new MockDianProvider()

  it('declara las capacidades de facturación', () => {
    expect(provider.capabilities).toContain('SEND_INVOICE')
    expect(provider.capabilities).toContain('SEND_CREDIT_NOTE')
    expect(provider.capabilities).toContain('SEND_SUPPORT_DOCUMENT')
  })

  it('testConnection devuelve ok', async () => {
    expect((await provider.testConnection()).ok).toBe(true)
  })

  it('sendInvoice devuelve aceptado con referencias simuladas', async () => {
    const r = await provider.sendInvoice({} as never, {})
    expect(r.accepted).toBe(true)
    expect(r.providerRef).toMatch(/^MOCK-/)
    expect(r.uuid).toMatch(/^UUID-/)
    expect(r.cufe).toMatch(/^CUFE-/)
  })

  it('generateXml devuelve un XML de prueba', async () => {
    const { xml } = await provider.generateXml()
    expect(xml).toContain('<?xml')
  })

  it('getTaxpayer no está soportado', async () => {
    await expect(provider.getTaxpayer({} as never, { nit: '1' })).rejects.toBeInstanceOf(UnsupportedCapabilityError)
  })

  it('getResolutions devuelve lista vacía', async () => {
    await expect(provider.getResolutions({} as never, { nit: '1' })).resolves.toEqual([])
  })
})
