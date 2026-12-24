import { lookup as dnsLookup } from 'node:dns/promises'
import net from 'node:net'

/**
 * Protección SSRF para `HTTP_REQUEST` (F0).
 *
 * Bloquea: esquemas no http/https, credenciales en la URL, IP literales y
 * resoluciones DNS en loopback, rangos privados, CGNAT, link-local (incluida
 * la metadata de nube 169.254.169.254 / fd00:ec2::254), multicast, reservados,
 * documentación y direcciones IPv4 mapeadas en IPv6. Las redirecciones se
 * manejan en el motor con `redirect: 'manual'` (no se siguen).
 */

export class SsrfBlockedError extends Error {
  readonly code = 'SSRF_BLOCKED'
  readonly reason: string

  constructor(reason: string, message?: string) {
    super(message ?? `URL bloqueada por política SSRF (${reason})`)
    this.name = 'SsrfBlockedError'
    this.reason = reason
  }
}

export type SsrfLookupResult = { address: string; family?: number }
export type SsrfLookup = (hostname: string) => Promise<SsrfLookupResult[]>

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata',
  'metadata.google.internal',
  'instance-data',
])
const BLOCKED_HOSTNAME_SUFFIXES = ['.localhost', '.local', '.internal', '.lan', '.home.arpa']

const BLOCKED_IPV4_RANGES: Array<[string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]

function ipv4ToInt(address: string): number | null {
  const parts = address.split('.')
  if (parts.length !== 4) return null
  let result = 0
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const value = Number(part)
    if (value < 0 || value > 255) return null
    result = (result << 8) | value
  }
  return result >>> 0
}

function isBlockedIpv4(address: string): string | null {
  const value = ipv4ToInt(address)
  if (value === null) return null
  for (const [base, prefix] of BLOCKED_IPV4_RANGES) {
    const baseValue = ipv4ToInt(base)
    if (baseValue === null) continue
    const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
    if ((value & mask) === (baseValue & mask)) return `IPV4_${base}/${prefix}`
  }
  return null
}

function ipv6ToBigInt(rawAddress: string): bigint | null {
  let address = rawAddress.trim().toLowerCase()
  if (address.startsWith('[') && address.endsWith(']')) address = address.slice(1, -1)
  const zoneIndex = address.indexOf('%')
  if (zoneIndex >= 0) address = address.slice(0, zoneIndex)
  if (!address.includes(':')) return null

  // IPv4 embebido al final (p. ej. ::ffff:127.0.0.1)
  const lastColon = address.lastIndexOf(':')
  const tail = address.slice(lastColon + 1)
  if (tail.includes('.')) {
    const ipv4 = ipv4ToInt(tail)
    if (ipv4 === null) return null
    const high = Math.floor(ipv4 / 0x10000).toString(16)
    const low = (ipv4 % 0x10000).toString(16)
    address = `${address.slice(0, lastColon + 1)}${high}:${low}`
  }

  const halves = address.split('::')
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(':') : []
  const tailGroups = halves.length === 2 && halves[1] ? halves[1].split(':') : []
  const missing = 8 - (head.length + tailGroups.length)
  if (halves.length === 1 && head.length !== 8) return null
  if (halves.length === 2 && missing < 0) return null
  const groups = [
    ...head,
    ...Array.from({ length: halves.length === 2 ? missing : 0 }, () => '0'),
    ...tailGroups,
  ]
  if (groups.length !== 8) return null

  let result = BigInt(0)
  for (const group of groups) {
    if (!/^[0-9a-f]{1,4}$/.test(group)) return null
    result = (result << BigInt(16)) | BigInt(Number.parseInt(group, 16))
  }
  return result
}

function inIpv6Prefix(value: bigint, base: string, prefix: number): boolean {
  const baseValue = ipv6ToBigInt(base)
  if (baseValue === null) return false
  const shift = BigInt(128 - prefix)
  return (value >> shift) === (baseValue >> shift)
}

function isBlockedIpv6(address: string): string | null {
  const value = ipv6ToBigInt(address)
  if (value === null) return null

  if (value === BigInt(0)) return 'IPV6_UNSPECIFIED'
  if (value === BigInt(1)) return 'IPV6_LOOPBACK'
  if (inIpv6Prefix(value, '::ffff:0:0', 96)) {
    const mapped = Number(value & BigInt(0xffffffff))
    const mappedAddress = [24, 16, 8, 0].map((shift) => (mapped >>> shift) & 0xff).join('.')
    const blocked = isBlockedIpv4(mappedAddress)
    if (blocked) return `IPV6_MAPPED_${blocked}`
  }
  if (inIpv6Prefix(value, '64:ff9b::', 96)) return 'IPV6_NAT64'
  if (inIpv6Prefix(value, 'fc00::', 7)) return 'IPV6_UNIQUE_LOCAL'
  if (inIpv6Prefix(value, 'fe80::', 10)) return 'IPV6_LINK_LOCAL'
  if (inIpv6Prefix(value, 'fec0::', 10)) return 'IPV6_SITE_LOCAL'
  if (inIpv6Prefix(value, 'ff00::', 8)) return 'IPV6_MULTICAST'
  if (inIpv6Prefix(value, '2001:db8::', 32)) return 'IPV6_DOCUMENTATION'
  if (inIpv6Prefix(value, '2002::', 16)) return 'IPV6_6TO4'
  return null
}

/** Devuelve el motivo de bloqueo o `null` si la IP es pública. */
export function getBlockedIpReason(address: string): string | null {
  const clean = address.trim()
  const version = net.isIP(clean)
  if (version === 4) return isBlockedIpv4(clean)
  if (version === 6) return isBlockedIpv6(clean)
  return null
}

export function isBlockedIpAddress(address: string): boolean {
  return getBlockedIpReason(address) !== null
}

const defaultLookup: SsrfLookup = (hostname) => dnsLookup(hostname, { all: true, verbatim: true })

export type SafeUrlResult = { url: URL; addresses: string[] }

export async function assertSafeOutboundUrl(
  rawUrl: string,
  options?: { lookup?: SsrfLookup },
): Promise<SafeUrlResult> {
  const trimmed = (rawUrl ?? '').trim()
  if (!trimmed) throw new SsrfBlockedError('EMPTY_URL', 'Falta la URL del nodo HTTP')

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new SsrfBlockedError('INVALID_URL', 'La URL del nodo HTTP no es válida')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SsrfBlockedError('PROTOCOL_NOT_ALLOWED', 'Solo se permiten URLs http/https')
  }
  if (url.username || url.password) {
    throw new SsrfBlockedError('CREDENTIALS_IN_URL', 'La URL no puede incluir usuario o contraseña')
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (!hostname) throw new SsrfBlockedError('MISSING_HOST')

  if (BLOCKED_HOSTNAMES.has(hostname) || BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
    throw new SsrfBlockedError('INTERNAL_HOSTNAME', 'El destino es un hostname interno')
  }

  if (net.isIP(hostname)) {
    const reason = getBlockedIpReason(hostname)
    if (reason) throw new SsrfBlockedError(reason, 'El destino apunta a una dirección IP no permitida')
    return { url, addresses: [hostname] }
  }

  const lookup = options?.lookup ?? defaultLookup
  let resolved: SsrfLookupResult[]
  try {
    resolved = await lookup(hostname)
  } catch {
    throw new SsrfBlockedError('DNS_LOOKUP_FAILED', 'No se pudo resolver el hostname del destino')
  }
  if (!resolved?.length) throw new SsrfBlockedError('DNS_NO_RECORDS', 'El hostname no tiene direcciones')

  const addresses: string[] = []
  for (const entry of resolved) {
    const address = entry.address
    const reason = getBlockedIpReason(address)
    if (reason) {
      throw new SsrfBlockedError(reason, 'El hostname resuelve a una dirección IP no permitida')
    }
    addresses.push(address)
  }
  return { url, addresses }
}