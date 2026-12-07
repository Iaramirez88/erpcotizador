/**
 * API Route: Segmento individual
 * PUT    /api/clientes/segmentos/[id] - Actualiza un segmento
 * DELETE /api/clientes/segmentos/[id] - Elimina un segmento
 */

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireCapabilityAccess } from "@/lib/api-rbac"

interface RouteContext {
  params: Promise<{ id: string }>
}

// PUT - Actualizar segmento
export async function PUT(request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'VENTAS',
      subdomain: 'CUSTOMERS',
      action: 'UPDATE',
      scope: 'EMPRESA',
    })
    if (!access.ok) return access.response

    const { id } = await context.params
    const body = await request.json()
    const nombre = body.nombre != null ? String(body.nombre).trim() : undefined
    const descripcion = body.descripcion != null ? String(body.descripcion).trim() : undefined
    const color = body.color != null ? String(body.color).trim() : undefined

    if (nombre === '') {
      return NextResponse.json({ error: "El nombre del segmento no puede estar vacío" }, { status: 400 })
    }

    const existente = await prisma.segmento.findFirst({
      where: { id, empresaId: access.empresaId },
    })
    if (!existente) {
      return NextResponse.json({ error: "Segmento no encontrado" }, { status: 404 })
    }

    try {
      const segmento = await prisma.segmento.update({
        where: { id },
        data: {
          ...(nombre !== undefined ? { nombre } : {}),
          ...(descripcion !== undefined ? { descripcion } : {}),
          ...(color !== undefined ? { color } : {}),
        },
      })

      return NextResponse.json({
        success: true,
        message: "Segmento actualizado exitosamente",
        data: segmento,
      })
    } catch (error) {
      const code = (error as { code?: string }).code
      if (code === 'P2002') {
        return NextResponse.json(
          { error: "Ya existe un segmento con este nombre" },
          { status: 400 }
        )
      }
      throw error
    }
  } catch (error) {
    console.error("Error al actualizar segmento:", error)
    return NextResponse.json({ error: "Error al actualizar segmento" }, { status: 500 })
  }
}

// DELETE - Eliminar segmento
export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'VENTAS',
      subdomain: 'CUSTOMERS',
      action: 'DELETE',
      scope: 'EMPRESA',
    })
    if (!access.ok) return access.response

    const { id } = await context.params

    const existente = await prisma.segmento.findFirst({
      where: { id, empresaId: access.empresaId },
    })
    if (!existente) {
      return NextResponse.json({ error: "Segmento no encontrado" }, { status: 404 })
    }

    await prisma.segmento.delete({ where: { id } })

    return NextResponse.json({
      success: true,
      message: "Segmento eliminado exitosamente",
    })
  } catch (error) {
    console.error("Error al eliminar segmento:", error)
    return NextResponse.json({ error: "Error al eliminar segmento" }, { status: 500 })
  }
}
