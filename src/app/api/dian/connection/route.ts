import { NextResponse } from 'next/server'
import { ModuleKey } from '@prisma/client'
import { requireApiAccess } from '@/lib/api-rbac'
import { readDianConnection, saveDianConnection, serializeConnectionForClient } from '@/lib/dian/connection-service'
import { getDianProviderMetadata } from '@/lib/dian/provider-registry'

export const runtime = 'nodejs'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export async function GET(request: Request) {
  const access = await requireApiAccess('POS' as ModuleKey, 'READ')
  if (!access.ok) return access.response

  const url = new URL(request.url)
  const provider = url.searchParams.get('provider') ?? undefined
  const row = await readDianConnection(access.empresaId, provider)
  const meta = row ? getDianProviderMetadata(row.provider) : null

  return NextResponse.json({
    ok: true,
    data: serializeConnectionForClient(row),
    connectionFields: meta?.connectionFields ?? [],
  })
}

export async function PUT(request: Request) {
  const access = await requireApiAccess('POS' as ModuleKey, 'WRITE')
  if (!access.ok) return access.response

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const provider = typeof body.provider === 'string' ? body.provider : ''
  const meta = getDianProviderMetadata(provider)
  if (!meta?.available) {
    return NextResponse.json({ ok: false, error: 'Proveedor no disponible' }, { status: 400 })
  }

  const row = await saveDianConnection({
    empresaId: access.empresaId,
    userId: access.userId,
    provider,
    environment: body.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
    config: asRecord(body.config),
    credentials: asRecord(body.credentials),
    label: typeof body.label === 'string' ? body.label : undefined,
    activate: body.activate !== false,
  })

  return NextResponse.json({ ok: true, data: serializeConnectionForClient(row) })
}
