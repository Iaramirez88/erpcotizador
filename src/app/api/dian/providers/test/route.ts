import { NextResponse } from 'next/server'
import { ModuleKey } from '@prisma/client'
import { requireApiAccess } from '@/lib/api-rbac'
import { getDianProvider } from '@/lib/dian/providers'
import type { DianConnection } from '@/lib/dian/types'

export const runtime = 'nodejs'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export async function POST(request: Request) {
  const access = await requireApiAccess('POS' as ModuleKey, 'WRITE')
  if (!access.ok) return access.response

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const provider = typeof body?.provider === 'string' ? body.provider : ''
  const adapter = getDianProvider(provider)
  if (!adapter) {
    return NextResponse.json({ ok: false, error: 'Proveedor no disponible' }, { status: 400 })
  }

  const connection: DianConnection = {
    id: 'test',
    empresaId: access.empresaId,
    provider: provider as DianConnection['provider'],
    environment: body?.environment === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX',
    config: asRecord(body?.config),
    credentials: asRecord(body?.credentials),
    isActive: false,
  }

  const result = await adapter.testConnection(connection)
  return NextResponse.json({ ok: true, data: result })
}
