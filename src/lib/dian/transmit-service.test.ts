import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  prisma: {
    dianElectronicDocument: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    dianElectronicEvent: {
      create: vi.fn(),
    },
    empresa: {
      findUnique: vi.fn(),
    },
    dianProviderConnection: {
      findFirst: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}))

vi.mock('@/lib/prisma', () => ({ prisma: mocks.prisma }))

import { transmitDianDocument } from '@/lib/dian/transmit-service'

const outboundDoc = {
  id: 'd1',
  empresaId: 'e1',
  sedeId: 's1',
  direction: 'OUTBOUND',
  type: 'INVOICE',
  numero: 'FV-1',
  payload: { ui: { buyer: { nombre: 'C', documento: '900123456-1' } } },
  xml: null,
  cufe: null,
  uuid: null,
  providerRef: null,
  transmissionStatus: 'PENDING',
  idempotencyKey: null,
  transmittedAt: null,
}

describe('transmit-service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb({ ...mocks.prisma }))
  })

  it('sin conexión configurada usa MOCK y persiste aceptado con idempotencia', async () => {
    mocks.prisma.dianElectronicDocument.findUnique.mockResolvedValue(outboundDoc)
    mocks.prisma.empresa.findUnique.mockResolvedValue({ dianSettings: {} })
    mocks.prisma.dianProviderConnection.findFirst.mockResolvedValue(null)
    mocks.prisma.dianElectronicDocument.update.mockResolvedValue({
      id: 'd1', status: 'TRANSMITTED', transmissionStatus: 'ACCEPTED', provider: 'MOCK',
    })
    mocks.prisma.dianElectronicEvent.create.mockResolvedValue({})

    const result = await transmitDianDocument({ empresaId: 'e1', sedeId: 's1', documentId: 'd1', userId: 'u1' })

    expect(result.ok).toBe(true)
    expect(mocks.prisma.dianElectronicDocument.update).toHaveBeenCalled()
    const data = mocks.prisma.dianElectronicDocument.update.mock.calls[0][0].data
    expect(data.provider).toBe('MOCK')
    expect(data.transmissionStatus).toBe('ACCEPTED')
    expect(data.idempotencyKey).toBe('tx-d1')
    expect(mocks.prisma.dianElectronicEvent.create).toHaveBeenCalled()
  })

  it('devuelve NOT_FOUND si el documento no existe', async () => {
    mocks.prisma.dianElectronicDocument.findUnique.mockResolvedValue(null)
    const result = await transmitDianDocument({ empresaId: 'e1', sedeId: 's1', documentId: 'x', userId: 'u1' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('NOT_FOUND')
  })

  it('reutiliza un documento ya aceptado (idempotencia)', async () => {
    mocks.prisma.dianElectronicDocument.findUnique.mockResolvedValue({
      ...outboundDoc, transmissionStatus: 'ACCEPTED', cufe: 'CUFE-1', idempotencyKey: 'tx-d1',
    })
    const result = await transmitDianDocument({ empresaId: 'e1', sedeId: 's1', documentId: 'd1', userId: 'u1' })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.reused).toBe(true)
    expect(mocks.prisma.dianElectronicDocument.update).not.toHaveBeenCalled()
  })

  it('rechaza documentos INBOUND', async () => {
    mocks.prisma.dianElectronicDocument.findUnique.mockResolvedValue({ ...outboundDoc, direction: 'INBOUND' })
    const result = await transmitDianDocument({ empresaId: 'e1', sedeId: 's1', documentId: 'd1', userId: 'u1' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('INVALID_DIRECTION')
  })

  it('rechaza tipos no soportados (ELECTRONIC_INSTRUMENT)', async () => {
    mocks.prisma.dianElectronicDocument.findUnique.mockResolvedValue({ ...outboundDoc, type: 'ELECTRONIC_INSTRUMENT' })
    const result = await transmitDianDocument({ empresaId: 'e1', sedeId: 's1', documentId: 'd1', userId: 'u1' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('UNSUPPORTED_TYPE')
  })

  it('valida pertenencia del documento a la empresa/sede', async () => {
    mocks.prisma.dianElectronicDocument.findUnique.mockResolvedValue({ ...outboundDoc, empresaId: 'OTRA' })
    const result = await transmitDianDocument({ empresaId: 'e1', sedeId: 's1', documentId: 'd1', userId: 'u1' })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.code).toBe('NOT_FOUND')
  })
})
