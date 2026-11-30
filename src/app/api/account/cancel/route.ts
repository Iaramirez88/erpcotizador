import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { previewAccountDeletion, purgeUserAccount } from '@/lib/account-purge'
import { isSuperAdminEmail } from '@/lib/super-admin'

export const runtime = 'nodejs'

type CancelAction = 'preview' | 'suspend' | 'delete'

export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const userId = session.user.id

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  })
  if (!user?.id) {
    return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })
  }

  if (isSuperAdminEmail(user.email)) {
    return NextResponse.json({ error: 'No puedes cancelar una cuenta de super administrador.' }, { status: 403 })
  }

  const body = (await request.json().catch(() => null)) as { action?: unknown } | null
  const action: CancelAction = body?.action === 'preview' || body?.action === 'suspend' || body?.action === 'delete'
    ? body.action
    : 'preview'

  if (action === 'preview') {
    const preview = await previewAccountDeletion({ userId })
    if (!preview) {
      return NextResponse.json({ error: 'No se pudo preparar la cancelación.' }, { status: 404 })
    }
    return NextResponse.json({ success: true, preview })
  }

  if (action === 'suspend') {
    await prisma.$transaction([
      prisma.user.update({ where: { id: userId }, data: { suspendedAt: new Date() } }),
      // Cierra sesiones persistentes por si hubiera alguna activa.
      prisma.session.deleteMany({ where: { userId } }),
    ])
    return NextResponse.json({ success: true, suspended: true })
  }

  // action === 'delete'
  const result = await purgeUserAccount({ userId })
  return NextResponse.json({
    success: true,
    deleted: true,
    companyDeleted: Boolean(result.company?.id),
    reassignedDocuments: result.reassigned,
  })
}
