import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { resolveUserIdFromSession } from '@/lib/session-user'

export const runtime = 'nodejs'

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const userId = await resolveUserIdFromSession(session)
    if (!userId) return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 })

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { empresaId: true },
    })
    const empresaId = user?.empresaId
    if (!empresaId) return NextResponse.json({ error: 'Empresa no encontrada' }, { status: 400 })

    const { id } = await context.params

    const existing = await prisma.savedPaymentMethod.findFirst({
      where: { id, empresaId },
      select: { id: true },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Método de pago no encontrado' }, { status: 404 })
    }

    await prisma.savedPaymentMethod.delete({ where: { id: existing.id } })

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('DELETE /api/billing/payment-methods/[id] error:', error)
    return NextResponse.json({ error: 'Error inesperado' }, { status: 500 })
  }
}
