import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  prisma: {
    dianProviderConnection: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
    },
    dianConfigAuditEvent: {
      create: vi.fn(),
    },
  },
}))

vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }))

import { saveDianConnection, toDianConnection, serializeConnectionForClient } from '@/lib/dian/connection-service'
import { encryptDianCredentials } from '@/lib/dian/secrets'

function rowFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: 'c1',
    empresaId: 'e1',
    provider: 'ISFACTURA',
    environment: 'SANDBOX',
    label: null,
    config: { tercero: '810000630' },
    credentialsEncrypted: encryptDianCredentials({ password: 'p' }),
    isActive: true,
    status: 'CONFIGURED',
    lastTestedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

describe('connection-service', () => {
  beforeEach(() => {
    process.env.DIAN_SECRET = 'test-dian-secret'
    vi.clearAllMocks()
  })

  it('saveDianConnection crea cifrando credenciales y registra auditoría', async () => {
    mocks.prisma.dianProviderConnection.updateMany.mockResolvedValue({ count: 0 })
    mocks.prisma.dianProviderConnection.findUnique.mockResolvedValue(null)
    mocks.prisma.dianProviderConnection.create.mockResolvedValue(rowFixture())
    mocks.prisma.dianConfigAuditEvent.create.mockResolvedValue({})

    const row = await saveDianConnection({
      empresaId: 'e1',
      userId: 'u1',
      provider: 'ISFACTURA',
      config: { tercero: '810000630' },
      credentials: { password: 'p4ss' },
    })

    expect(mocks.prisma.dianProviderConnection.create).toHaveBeenCalled()
    const createData = mocks.prisma.dianProviderConnection.create.mock.calls[0][0].data
    expect(createData.credentialsEncrypted).toBeTruthy()
    expect(createData.credentialsEncrypted).not.toContain('p4ss')
    expect(createData.isActive).toBe(true)
    expect(mocks.prisma.dianConfigAuditEvent.create).toHaveBeenCalled()
    expect(row.id).toBe('c1')
  })

  it('saveDianConnection actualiza una conexión existente', async () => {
    mocks.prisma.dianProviderConnection.updateMany.mockResolvedValue({ count: 0 })
    mocks.prisma.dianProviderConnection.findUnique.mockResolvedValue({ id: 'c1' })
    mocks.prisma.dianProviderConnection.update.mockResolvedValue(rowFixture())
    mocks.prisma.dianConfigAuditEvent.create.mockResolvedValue({})

    await saveDianConnection({ empresaId: 'e1', provider: 'ISFACTURA', credentials: { password: 'nueva' } })

    expect(mocks.prisma.dianProviderConnection.update).toHaveBeenCalled()
    expect(mocks.prisma.dianProviderConnection.create).not.toHaveBeenCalled()
    expect(mocks.prisma.dianConfigAuditEvent.create.mock.calls[0][0].data.action).toBe('UPDATE')
  })

  it('toDianConnection descifra credenciales y expone el contrato de conexión', () => {
    const conn = toDianConnection(rowFixture() as never)
    expect(conn.credentials).toEqual({ password: 'p' })
    expect(conn.provider).toBe('ISFACTURA')
    expect(conn.environment).toBe('SANDBOX')
    expect(conn.config).toEqual({ tercero: '810000630' })
  })

  it('serializeConnectionForClient no expone credenciales', () => {
    const serialized = serializeConnectionForClient(rowFixture() as never)
    expect(serialized).not.toHaveProperty('credentialsEncrypted')
    expect(serialized).not.toHaveProperty('credentials')
    expect(serialized?.hasCredentials).toBe(true)
  })

  it('serializeConnectionForClient devuelve null sin fila', () => {
    expect(serializeConnectionForClient(null)).toBeNull()
  })
})
