import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireApiAccess } from '@/lib/api-rbac'
import type { ModuleKey, Prisma } from '@prisma/client'
import { saveDianConnection, serializeConnectionForClient } from '@/lib/dian/connection-service'
import { getDianProviderMetadata } from '@/lib/dian/provider-registry'

export const runtime = 'nodejs'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function GET() {
  const access = await requireApiAccess('POS' as ModuleKey, 'READ')
  if (!access.ok) return access.response

  const empresa = await prisma.empresa.findUnique({
    where: { id: access.empresaId },
    select: { id: true, dianSettings: true },
  })

  return NextResponse.json({ ok: true, data: empresa?.dianSettings ?? {} })
}

export async function PUT(req: NextRequest) {
  const access = await requireApiAccess('POS' as ModuleKey, 'WRITE')
  if (!access.ok) return access.response

  const body = (await req.json().catch(() => ({}))) as unknown
  if (!isRecord(body) || Array.isArray(body)) {
    return NextResponse.json({ ok: false, error: 'Body inválido' }, { status: 400 })
  }

  // Bloque opcional de conexión: se persiste CIFRADO en `dian_provider_connections`
  // (separado de los datos tributarios, que siguen en `dianSettings`).
  const connectionInput = isRecord(body.connection) ? body.connection : null
  const settings: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(body)) {
    if (key === 'connection') continue
    settings[key] = value
  }

  let savedConnection = null
  if (connectionInput && typeof connectionInput.provider === 'string') {
    const meta = getDianProviderMetadata(connectionInput.provider)
    if (meta?.available) {
      savedConnection = await saveDianConnection({
        empresaId: access.empresaId,
        userId: access.userId,
        provider: connectionInput.provider,
        environment: connectionInput.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
        config: isRecord(connectionInput.config) ? connectionInput.config : {},
        credentials: isRecord(connectionInput.credentials) ? connectionInput.credentials : {},
        label: typeof connectionInput.label === 'string' ? connectionInput.label : undefined,
        activate: connectionInput.activate !== false,
      })
    }
  }

  const updated = await prisma.empresa.update({
    where: { id: access.empresaId },
    data: { dianSettings: settings as Prisma.InputJsonObject },
    select: { dianSettings: true },
  })

  return NextResponse.json({
    ok: true,
    data: updated.dianSettings,
    connection: savedConnection ? serializeConnectionForClient(savedConnection) : null,
  })
}

