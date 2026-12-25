import { NextResponse } from 'next/server'
import { ModuleKey } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireApiAccess } from '@/lib/api-rbac'
import { getDianProvider } from '@/lib/dian/providers'
import { resolveActiveProvider } from '@/lib/dian/transmit-service'

export const runtime = 'nodejs'

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const access = await requireApiAccess('POS' as ModuleKey, 'READ')
  if (!access.ok) return access.response

  const { id } = await ctx.params
  const doc = await prisma.dianElectronicDocument.findUnique({
    where: { id },
    select: { id: true, empresaId: true, sedeId: true, uuid: true },
  })

  if (!doc || doc.empresaId !== access.empresaId || doc.sedeId !== access.sedeId) {
    return NextResponse.json({ ok: false, error: 'Documento no encontrado' }, { status: 404 })
  }
  if (!doc.uuid) {
    return NextResponse.json({ ok: true, data: [] })
  }

  const { providerCode, connection, isFallback } = await resolveActiveProvider(access.empresaId)
  const adapter = getDianProvider(providerCode)
  if (!adapter || isFallback) {
    return NextResponse.json({ ok: true, data: [] })
  }

  try {
    const data = await adapter.getEvents(connection, doc.uuid)
    return NextResponse.json({ ok: true, data })
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Error consultando eventos DIAN' },
      { status: 502 },
    )
  }
}
