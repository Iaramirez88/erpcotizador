import { describe, it, expect } from 'vitest'
import {
  SsrfBlockedError,
  assertSafeOutboundUrl,
  getBlockedIpReason,
  isBlockedIpAddress,
} from '@/lib/workflows/ssrf'

const publicLookup = async () => [{ address: '93.184.216.34', family: 4 }]

describe('SSRF — direcciones bloqueadas', () => {
  it('bloquea loopback, privadas, link-local, metadata y CGNAT IPv4', () => {
    const blocked = [
      '127.0.0.1',
      '127.255.255.254',
      '10.0.0.5',
      '172.16.0.1',
      '172.31.255.254',
      '192.168.1.10',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '224.0.0.1',
      '255.255.255.255',
    ]
    for (const address of blocked) {
      expect(isBlockedIpAddress(address), address).toBe(true)
    }
  })

  it('permite IP públicas IPv4', () => {
    expect(getBlockedIpReason('8.8.8.8')).toBeNull()
    expect(getBlockedIpReason('93.184.216.34')).toBeNull()
  })

  it('bloquea IPv6 loopback, unique local, link-local, multicast y mapeadas', () => {
    const blocked = [
      '::1',
      '::',
      'fc00::1',
      'fd00:ec2::254',
      'fe80::1',
      'ff02::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
      '64:ff9b::a9fe:a9fe',
      '2001:db8::1',
    ]
    for (const address of blocked) {
      expect(isBlockedIpAddress(address), address).toBe(true)
    }
  })

  it('permite IPv6 pública', () => {
    expect(getBlockedIpReason('2606:4700:4700::1111')).toBeNull()
  })
})

describe('SSRF — validación de URL y DNS', () => {
  it('rechaza esquemas no http/https', async () => {
    await expect(assertSafeOutboundUrl('file:///etc/passwd')).rejects.toMatchObject({ reason: 'PROTOCOL_NOT_ALLOWED' })
    await expect(assertSafeOutboundUrl('ftp://example.com/x')).rejects.toMatchObject({ reason: 'PROTOCOL_NOT_ALLOWED' })
    await expect(assertSafeOutboundUrl('gopher://example.com')).rejects.toMatchObject({ reason: 'PROTOCOL_NOT_ALLOWED' })
  })

  it('rechaza credenciales en la URL', async () => {
    await expect(assertSafeOutboundUrl('https://user:pass@example.com/x')).rejects.toMatchObject({
      reason: 'CREDENTIALS_IN_URL',
    })
  })

  it('rechaza hostnames internos sin consultar DNS', async () => {
    let called = false
    const lookup = async () => {
      called = true
      return [{ address: '93.184.216.34' }]
    }
    await expect(assertSafeOutboundUrl('http://localhost:3000/api', { lookup })).rejects.toMatchObject({
      reason: 'INTERNAL_HOSTNAME',
    })
    await expect(assertSafeOutboundUrl('http://metadata.google.internal/computeMetadata', { lookup })).rejects.toMatchObject({
      reason: 'INTERNAL_HOSTNAME',
    })
    expect(called).toBe(false)
  })

  it('rechaza IP literales privadas', async () => {
    await expect(assertSafeOutboundUrl('http://169.254.169.254/latest/meta-data', { lookup: publicLookup })).rejects.toBeInstanceOf(
      SsrfBlockedError,
    )
    await expect(assertSafeOutboundUrl('http://[::1]:8080/x', { lookup: publicLookup })).rejects.toMatchObject({
      reason: 'IPV6_LOOPBACK',
    })
  })

  it('rechaza hostnames que resuelven a IP interna (DNS)', async () => {
    const internalLookup = async () => [{ address: '10.20.30.40', family: 4 }]
    await expect(assertSafeOutboundUrl('https://interno.example.com/api', { lookup: internalLookup })).rejects.toMatchObject({
      reason: 'IPV4_10.0.0.0/8',
    })

    const mixedLookup = async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ]
    await expect(assertSafeOutboundUrl('https://rebind.example.com/api', { lookup: mixedLookup })).rejects.toMatchObject({
      reason: 'IPV4_127.0.0.0/8',
    })
  })

  it('rechaza si el DNS falla o no devuelve direcciones', async () => {
    await expect(
      assertSafeOutboundUrl('https://example.com', { lookup: async () => { throw new Error('ENOTFOUND') } }),
    ).rejects.toMatchObject({ reason: 'DNS_LOOKUP_FAILED' })
    await expect(assertSafeOutboundUrl('https://example.com', { lookup: async () => [] })).rejects.toMatchObject({
      reason: 'DNS_NO_RECORDS',
    })
  })

  it('acepta un destino público', async () => {
    const result = await assertSafeOutboundUrl('https://example.com/api?x=1', { lookup: publicLookup })
    expect(result.url.hostname).toBe('example.com')
    expect(result.addresses).toEqual(['93.184.216.34'])
  })
})
