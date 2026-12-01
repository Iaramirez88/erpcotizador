import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { resolveUserIdFromSession } from '@/lib/session-user'
import { ensurePlanOwnerUserIdForEmpresa } from '@/lib/plan-owner'
import { isSuperAdminEmail } from '@/lib/super-admin'

export const runtime = 'nodejs'

const ALLOWED_BRANDS = new Set(['VISA', 'MASTERCARD', 'AMEX', 'OTRA'])

function sanitizeBrand(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const brand = value.trim().toUpperCase()
  return ALLOWED_BRANDS.has(brand) ? brand : null
}

function sanitizeLast4(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const last4 = value.replace(/\D/g, '').trim()
  return /^\d{4}$/.test(last4) ? last4 : null
}

function sanitizeExpMonth(value: unknown): number | null {
  const month = typeof value === 'number' ? value : Number(value)
  return Number.isInteger(month) && month >= 1 && month <= 12 ? month : null
}

function sanitizeExpYear(value: unknown): number | null {
  const year = typeof value === 'number' ? value : Number(value)
  const currentYear = new Date().getFullYear()
  return Number.isInteger(year) && year >= currentYear && year <= currentYear + 30 ? year : null
}

function sanitizeHolderName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const name = value.trim().replace(/\s+/g, ' ')
  return name.length >= 2 && name.length <= 120 ? name : null
}

async function resolveEmpresaId(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, empresaId: true },
  })
  return user
}

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const userId = await resolveUserIdFromSession(session)
    if (!userId) return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 })

    const user = await resolveEmpresaId(userId)
    const empresaId = user?.empresaId
    if (!empresaId) return NextResponse.json({ error: 'Empresa no encontrada' }, { status: 400 })

    const methods = await prisma.savedPaymentMethod.findMany({
      where: { empresaId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        brand: true,
        last4: true,
        expMonth: true,
        expYear: true,
        holderName: true,
        isDefault: true,
        createdAt: true,
      },
    })

    return NextResponse.json({
      ok: true,
      data: methods.map((method) => ({
        ...method,
        createdAt: method.createdAt.toISOString(),
      })),
    })
  } catch (error) {
    console.error('GET /api/billing/payment-methods error:', error)
    return NextResponse.json({ error: 'Error inesperado' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const userId = await resolveUserIdFromSession(session)
    if (!userId) return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 })

    const user = await resolveEmpresaId(userId)
    const empresaId = user?.empresaId
    if (!empresaId) return NextResponse.json({ error: 'Empresa no encontrada' }, { status: 400 })

    const isSystemSuperAdmin = isSuperAdminEmail(user?.email)
    if (!isSystemSuperAdmin) {
      const ownerUserId = await ensurePlanOwnerUserIdForEmpresa(empresaId)
      if (!ownerUserId || ownerUserId !== userId) {
        return NextResponse.json({ error: 'Prohibido' }, { status: 403 })
      }
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) return NextResponse.json({ error: 'Body inválido' }, { status: 400 })

    const brand = sanitizeBrand(body.brand)
    const last4 = sanitizeLast4(body.last4)
    const expMonth = sanitizeExpMonth(body.expMonth)
    const expYear = sanitizeExpYear(body.expYear)
    const holderName = sanitizeHolderName(body.holderName)

    if (!brand || !last4 || !expMonth || !expYear || !holderName) {
      return NextResponse.json(
        { error: 'Datos del método de pago inválidos. Solo guardamos marca, últimos 4 dígitos, vigencia y titular.' },
        { status: 400 },
      )
    }

    const isDefault = body.isDefault === true

    const created = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.savedPaymentMethod.updateMany({
          where: { empresaId },
          data: { isDefault: false },
        })
      }

      return tx.savedPaymentMethod.create({
        data: {
          empresaId,
          brand,
          last4,
          expMonth,
          expYear,
          holderName,
          isDefault,
        },
        select: {
          id: true,
          brand: true,
          last4: true,
          expMonth: true,
          expYear: true,
          holderName: true,
          isDefault: true,
          createdAt: true,
        },
      })
    })

    return NextResponse.json({
      ok: true,
      data: { ...created, createdAt: created.createdAt.toISOString() },
    })
  } catch (error) {
    console.error('POST /api/billing/payment-methods error:', error)
    return NextResponse.json({ error: 'Error inesperado' }, { status: 500 })
  }
}
