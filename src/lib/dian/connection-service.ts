import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { decryptDianCredentials, encryptDianCredentials } from './secrets'
import type { DianConnection, DianProviderCode, DianProviderEnvironment } from './types'

// ============================================================================
// Servicio de conexiones de proveedor DIAN por empresa.
// Las credenciales se cifran (AES-256-GCM) y nunca se devuelven descifradas.
// ============================================================================

type DianProviderConnectionRow = {
  id: string
  empresaId: string
  provider: string
  environment: string
  label: string | null
  config: Prisma.JsonValue
  credentialsEncrypted: string | null
  isActive: boolean
  status: string
  lastTestedAt: Date | null
  lastError: string | null
  createdAt: Date
  updatedAt: Date
}

function normalizeEnvironment(value: unknown): DianProviderEnvironment {
  return value === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX'
}

function asJsonObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export function toDianConnection(row: DianProviderConnectionRow): DianConnection {
  return {
    id: row.id,
    empresaId: row.empresaId,
    provider: row.provider as DianProviderCode,
    environment: normalizeEnvironment(row.environment),
    config: asJsonObject(row.config),
    credentials: decryptDianCredentials(row.credentialsEncrypted),
    isActive: row.isActive,
  }
}

export async function readDianConnection(
  empresaId: string,
  provider?: string,
): Promise<DianProviderConnectionRow | null> {
  return prisma.dianProviderConnection.findFirst({
    where: { empresaId, ...(provider ? { provider } : {}) },
    orderBy: { updatedAt: 'desc' },
  })
}

export async function readActiveDianConnection(empresaId: string): Promise<DianProviderConnectionRow | null> {
  const active = await prisma.dianProviderConnection.findFirst({
    where: { empresaId, isActive: true },
    orderBy: { updatedAt: 'desc' },
  })
  if (active) return active
  return prisma.dianProviderConnection.findFirst({
    where: { empresaId },
    orderBy: { updatedAt: 'desc' },
  })
}

export interface SaveDianConnectionInput {
  empresaId: string
  userId?: string | null
  provider: string
  environment?: DianProviderEnvironment
  config?: Record<string, unknown>
  credentials?: Record<string, unknown>
  label?: string
  activate?: boolean
}

export async function saveDianConnection(input: SaveDianConnectionInput): Promise<DianProviderConnectionRow> {
  const { empresaId, userId, provider, label } = input
  const environment = normalizeEnvironment(input.environment)
  const config = input.config ?? {}
  const credentials = input.credentials ?? {}
  const activate = input.activate !== false
  const credentialsEncrypted = encryptDianCredentials(credentials)

  if (activate) {
    await prisma.dianProviderConnection.updateMany({ where: { empresaId }, data: { isActive: false } })
  }

  const existing = await prisma.dianProviderConnection.findUnique({
    where: { empresaId_provider: { empresaId, provider } },
    select: { id: true },
  })

  let row: DianProviderConnectionRow
  if (existing) {
    row = await prisma.dianProviderConnection.update({
      where: { id: existing.id },
      data: {
        environment,
        config: config as Prisma.InputJsonValue,
        credentialsEncrypted,
        label: label ?? null,
        isActive: activate,
        status: 'CONFIGURED',
        lastError: null,
      },
    })
  } else {
    row = await prisma.dianProviderConnection.create({
      data: {
        empresaId,
        provider,
        environment,
        config: config as Prisma.InputJsonValue,
        credentialsEncrypted,
        label: label ?? null,
        isActive: activate,
        status: 'CONFIGURED',
        createdById: userId ?? null,
      },
    })
  }

  await prisma.dianConfigAuditEvent.create({
    data: {
      empresaId,
      actorId: userId ?? null,
      action: existing ? 'UPDATE' : 'CREATE',
      target: 'CONNECTION',
      targetId: row.id,
      changes: { provider, environment } as Prisma.InputJsonValue,
    },
  })

  return row
}

/** Representación segura para el cliente (sin credenciales descifradas). */
export function serializeConnectionForClient(row: DianProviderConnectionRow | null) {
  if (!row) return null
  return {
    id: row.id,
    provider: row.provider,
    environment: row.environment,
    label: row.label,
    isActive: row.isActive,
    status: row.status,
    config: row.config,
    hasCredentials: Boolean(row.credentialsEncrypted),
    lastTestedAt: row.lastTestedAt,
    lastError: row.lastError,
  }
}
