import { NextResponse } from 'next/server'
import { ModuleKey } from '@prisma/client'
import { requireApiAccess } from '@/lib/api-rbac'
import { transmitDianDocument } from '@/lib/dian/transmit-service'

import { sanitizeDianError } from '@/lib/dian/logger'

export const runtime = 'nodejs'

function statusForCode(code: string): number {
  switch (code) {
    case 'NOT_FOUND':
      return 404
    case 'INVALID_DIRECTION':
    case 'UNSUPPORTED_TYPE':
      return 400
    case 'DOCUMENT_REJECTED':
      return 422
    case 'AUTHENTICATION':
      return 401
    case 'COMMUNICATION':
      return 502
    default:
      return 500
  }
}

export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireApiAccess('POS' as ModuleKey, 'WRITE')
    if (!access.ok) return access.response

    const { id } = await ctx.params
    const result = await transmitDianDocument({
      empresaId: access.empresaId,
      sedeId: access.sedeId,
      documentId: id,
      userId: access.userId,
    })

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.message, code: result.code },
        { status: statusForCode(result.code) },
      )
    }
    return NextResponse.json({ ok: true, data: result.data })
  } catch (error) {
    console.error('Error al transmitir documento DIAN:', sanitizeDianError(error))
    return NextResponse.json({ ok: false, error: 'Error al transmitir documento DIAN' }, { status: 500 })
  }
}

