import {
  DianDocumentStatus,
  DianDocumentType,
  DianEventType,
  DianTransmissionStatus,
} from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { readActiveDianConnection, toDianConnection } from './connection-service'
import { DianProviderError } from './provider-errors'
import { buildProviderDocument } from './document-builder'
import { getDianProvider } from './providers'
import type { DianConnection, DianContractDocumentType, DianProviderCode } from './types'

// ============================================================================
// Servicio de transmisión: resuelve el proveedor activo, llama al adaptador y
// persiste el resultado con estado NORMALIZADO + idempotencia + eventos.
// Si no hay conexión configurada, se usa MOCK (preserva el comportamiento
// actual del módulo).
// ============================================================================

const MOCK_CONNECTION: DianConnection = {
  id: '',
  empresaId: '',
  provider: 'MOCK',
  environment: 'SANDBOX',
  config: {},
  credentials: {},
  isActive: false,
}

type SendMethod = 'sendInvoice' | 'sendCreditNote' | 'sendDebitNote' | 'sendSupportDocument' | 'sendAdjustmentNote'

function sendMethodForType(type: DianDocumentType): SendMethod | null {
  switch (type) {
    case DianDocumentType.INVOICE:
      return 'sendInvoice'
    case DianDocumentType.CREDIT_NOTE:
      return 'sendCreditNote'
    case DianDocumentType.DEBIT_NOTE:
      return 'sendDebitNote'
    case DianDocumentType.SUPPORT_DOCUMENT:
      return 'sendSupportDocument'
    case DianDocumentType.ADJUSTMENT_NOTE:
      return 'sendAdjustmentNote'
    default:
      return null
  }
}

export type TransmitResult =
  | { ok: true; data: Record<string, unknown>; reused?: boolean }
  | { ok: false; code: string; message: string }

export async function resolveActiveProvider(empresaId: string) {
  const row = await readActiveDianConnection(empresaId)
  if (!row) {
    return { providerCode: 'MOCK', connection: MOCK_CONNECTION, connectionRow: null, isFallback: true }
  }
  return {
    providerCode: row.provider,
    connection: toDianConnection(row),
    connectionRow: row,
    isFallback: false,
  }
}

function mapSendError(error: unknown): { code: string; message: string } {
  if (error instanceof DianProviderError) return { code: error.code, message: error.message }
  return { code: 'PROVIDER_ERROR', message: error instanceof Error ? error.message : 'Error al transmitir el documento.' }
}

async function persistFailure(args: {
  documentId: string
  providerCode: string
  connectionId: string | null
  code: string
  message: string
}) {
  const transmissionStatus: DianTransmissionStatus =
    args.code === 'DOCUMENT_REJECTED' ? DianTransmissionStatus.REJECTED : DianTransmissionStatus.ERROR_COMMUNICATION

  await prisma.$transaction(async (tx) => {
    await tx.dianElectronicDocument.update({
      where: { id: args.documentId },
      data: {
        status: DianDocumentStatus.ERROR,
        transmissionStatus,
        provider: args.providerCode,
        providerConnectionId: args.connectionId,
        lastError: args.message,
      },
    })
    await tx.dianElectronicEvent.create({
      data: {
        documentId: args.documentId,
        type: DianEventType.ERROR,
        message: args.message,
        meta: { provider: args.providerCode, code: args.code },
      },
    })
  })
}

export async function transmitDianDocument(args: {
  empresaId: string
  sedeId: string
  documentId: string
  userId: string
}): Promise<TransmitResult> {
  const doc = await prisma.dianElectronicDocument.findUnique({
    where: { id: args.documentId },
    select: {
      id: true,
      empresaId: true,
      sedeId: true,
      direction: true,
      type: true,
      numero: true,
      payload: true,
      xml: true,
      cufe: true,
      uuid: true,
      providerRef: true,
      transmissionStatus: true,
      idempotencyKey: true,
      transmittedAt: true,
    },
  })

  if (!doc || doc.empresaId !== args.empresaId || doc.sedeId !== args.sedeId) {
    return { ok: false, code: 'NOT_FOUND', message: 'Documento no encontrado.' }
  }
  if (doc.direction !== 'OUTBOUND') {
    return { ok: false, code: 'INVALID_DIRECTION', message: 'Solo aplica a documentos OUTBOUND.' }
  }

  // Idempotencia: si ya fue aceptado por la DIAN, no se retransmite.
  if (doc.transmissionStatus === DianTransmissionStatus.ACCEPTED && doc.cufe) {
    return { ok: true, data: { id: doc.id, transmissionStatus: doc.transmissionStatus, cufe: doc.cufe }, reused: true }
  }

  const method = sendMethodForType(doc.type)
  if (!method) {
    return { ok: false, code: 'UNSUPPORTED_TYPE', message: `El tipo de documento ${doc.type} aún no se puede transmitir.` }
  }

  const { providerCode, connection, connectionRow, isFallback } = await resolveActiveProvider(args.empresaId)
  const adapter = getDianProvider(providerCode)
  if (!adapter) {
    return { ok: false, code: 'PROVIDER_NOT_FOUND', message: `Proveedor "${providerCode}" no disponible.` }
  }

  // Lee los datos fiscales (emisor/numeración/comprador) para construir el
  // documento en el formato del proveedor activo.
  const empresa = await prisma.empresa.findUnique({
    where: { id: args.empresaId },
    select: { dianSettings: true },
  })
  const settings = (empresa?.dianSettings ?? {}) as Record<string, unknown>
  const providerDocument = buildProviderDocument({
    provider: providerCode as DianProviderCode,
    type: doc.type as DianContractDocumentType,
    payload: doc.payload,
    settings,
    numero: doc.numero,
  })

  let result
  try {
    result = await adapter[method](connection, providerDocument)
  } catch (error) {
    const mapped = mapSendError(error)
    await persistFailure({
      documentId: doc.id,
      providerCode,
      connectionId: connectionRow?.id ?? null,
      code: mapped.code,
      message: mapped.message,
    })
    return { ok: false, code: mapped.code, message: mapped.message }
  }

  const accepted = result.accepted
  const transmissionStatus: DianTransmissionStatus = accepted
    ? DianTransmissionStatus.ACCEPTED
    : DianTransmissionStatus.REJECTED

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.dianElectronicDocument.update({
      where: { id: doc.id },
      data: {
        status: accepted ? DianDocumentStatus.TRANSMITTED : DianDocumentStatus.ERROR,
        transmissionStatus,
        provider: providerCode,
        providerConnectionId: connectionRow?.id ?? null,
        providerRef: result.providerRef ?? doc.providerRef,
        uuid: result.uuid ?? doc.uuid,
        cufe: result.cufe ?? doc.cufe,
        xml: result.xml ?? doc.xml,
        lastError: accepted ? null : result.statusMessage || 'Documento rechazado por la DIAN.',
        transmittedAt: accepted ? new Date() : doc.transmittedAt,
        idempotencyKey: doc.idempotencyKey ?? `tx-${doc.id}`,
      },
      select: {
        id: true,
        status: true,
        transmissionStatus: true,
        provider: true,
        providerRef: true,
        uuid: true,
        cufe: true,
        transmittedAt: true,
        lastError: true,
      },
    })

    await tx.dianElectronicEvent.create({
      data: {
        documentId: doc.id,
        type: accepted ? DianEventType.TRANSMISSION : DianEventType.ERROR,
        message: accepted ? 'Transmisión aceptada por la DIAN.' : result.statusMessage || 'Documento rechazado.',
        meta: {
          provider: providerCode,
          providerRef: result.providerRef ?? null,
          observations: result.observations ?? [],
          fallback: isFallback,
        },
      },
    })

    return next
  })

  return { ok: true, data: updated }
}

