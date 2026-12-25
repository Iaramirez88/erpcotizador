import { NextResponse } from 'next/server'
import { ModuleKey } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireApiAccess } from '@/lib/api-rbac'
import { getDianProvider } from '@/lib/dian/providers'
import { resolveActiveProvider } from '@/lib/dian/transmit-service'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  const access = await requireApiAccess('POS' as ModuleKey, 'READ')
  if (!access.ok) return access.response

  const empresa = await prisma.empresa.findUnique({
    where: { id: access.empresaId },
    select: { nit: true },
  })

  const url = new URL(request.url)
  const nit = (url.searchParams.get('nit') || empresa?.nit || '').trim()
  if (!nit) {
    return NextResponse.json({ ok: false, error: 'Sin NIT de emisor' }, { status: 400 })
  }

  const { providerCode, connection, isFallback } = await resolveActiveProvider(access.empresaId)
  const adapter = getDianProvider(providerCode)
  if (!adapter || isFallback) {
    return NextResponse.json({ ok: true, data: [] })
  }

  try {
    const data = await adapter.getResolutions(connection, { nit })
    return NextResponse.json({ ok: true, data })
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Error consultando resoluciones' },
      { status: 502 },
    )
  }
}
