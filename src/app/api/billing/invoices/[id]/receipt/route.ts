import { NextResponse } from 'next/server'
import { createElement } from 'react'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { resolveUserIdFromSession } from '@/lib/session-user'
import { isSuperAdminEmail } from '@/lib/super-admin'
import { BillingReceiptPDFCore } from '@/lib/billing-receipt-pdf'
import { getReactPdfRenderer, pdfToBuffer } from '@/lib/react-pdf-node'

export const runtime = 'nodejs'

function bufferToArrayBuffer(buffer: Buffer): ArrayBuffer {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
}

function billingCycleLabel(cycle: string) {
  return cycle === 'YEARLY' ? 'Anual' : 'Mensual'
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    PENDING: 'Pendiente',
    PAID: 'Aprobado',
    REJECTED: 'Rechazado',
    VOID: 'Anulado',
    EXPIRED: 'Expirado',
  }
  return map[status] ?? status
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const userId = await resolveUserIdFromSession(session)
    if (!userId) {
      return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 })
    }

    const { id } = await context.params

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, empresaId: true },
    })

    const invoice = await prisma.billingInvoice.findUnique({
      where: { id },
      include: {
        empresa: { select: { nombre: true, nit: true } },
      },
    })

    if (!invoice) {
      return NextResponse.json({ error: 'Recibo no encontrado' }, { status: 404 })
    }

    const isSystemSuperAdmin = isSuperAdminEmail(user?.email)
    if (!isSystemSuperAdmin && invoice.empresaId !== user?.empresaId) {
      return NextResponse.json({ error: 'Prohibido' }, { status: 403 })
    }

    const renderer = await getReactPdfRenderer()
    const pdfDoc = createElement(BillingReceiptPDFCore, {
      pdf: {
        Document: renderer.Document,
        Page: renderer.Page,
        Text: renderer.Text,
        View: renderer.View,
        Image: renderer.Image,
        StyleSheet: renderer.StyleSheet,
      },
      invoice: {
        statusLabel: statusLabel(invoice.status),
        planTier: invoice.planTier,
        billingCycleLabel: billingCycleLabel(invoice.billingCycle),
        currency: invoice.currency,
        amountCOP: invoice.amountCOP,
        discountPct: invoice.discountPct,
        externalReference: invoice.externalReference,
        boldPaymentId: invoice.boldPaymentId,
        paymentMethod: invoice.paymentMethod,
        paidAt: invoice.paidAt ? invoice.paidAt.toISOString() : null,
        createdAt: invoice.createdAt.toISOString(),
      },
      empresa: {
        nombre: invoice.empresa.nombre,
        nit: invoice.empresa.nit,
      },
    })

    const buffer = await pdfToBuffer(pdfDoc)
    const filename = `recibo-pago-${invoice.externalReference.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'sgdigital'}.pdf`

    return new NextResponse(bufferToArrayBuffer(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('GET /api/billing/invoices/[id]/receipt error:', error)
    const message = error instanceof Error ? error.message : 'Error inesperado'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
