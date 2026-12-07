/**
 * API Route: Segmentos de clientes (grupos personalizados)
 * GET  /api/clientes/segmentos - Lista los segmentos de la empresa
 * POST /api/clientes/segmentos - Crea un segmento
 */

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireCapabilityAccess } from "@/lib/api-rbac"

// GET - Listar segmentos
export async function GET() {
  try {
    const access = await requireCapabilityAccess({
      domain: 'VENTAS',
      subdomain: 'CUSTOMERS',
      action: 'READ',
      scope: 'EMPRESA',
    })
    if (!access.ok) return access.response

    const segmentos = await prisma.segmento.findMany({
      where: { empresaId: access.empresaId },
      orderBy: { nombre: 'asc' },
      include: {
        _count: { select: { clientes: true } },
      },
    })

    return NextResponse.json({
      success: true,
      data: segmentos.map((s) => ({
        id: s.id,
        nombre: s.nombre,
        descripcion: s.descripcion,
        color: s.color,
        clientesCount: s._count.clientes,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
    })
  } catch (error) {
    console.error("Error al obtener segmentos:", error)
    return NextResponse.json({ error: "Error al obtener segmentos" }, { status: 500 })
  }
}

// POST - Crear segmento
export async function POST(request: Request) {
  try {
    const access = await requireCapabilityAccess({
      domain: 'VENTAS',
      subdomain: 'CUSTOMERS',
      action: 'CREATE',
      scope: 'EMPRESA',
    })
    if (!access.ok) return access.response

    const body = await request.json()
    const nombre = String(body.nombre ?? '').trim()
    const descripcion = body.descripcion ? String(body.descripcion).trim() : null
    const color = body.color ? String(body.color).trim() : null

    if (!nombre) {
      return NextResponse.json({ error: "El nombre del segmento es requerido" }, { status: 400 })
    }

    try {
      const segmento = await prisma.segmento.create({
        data: {
          nombre,
          descripcion,
          color,
          empresaId: access.empresaId,
        },
      })

      return NextResponse.json(
        { success: true, message: "Segmento creado exitosamente", data: segmento },
        { status: 201 }
      )
    } catch (error) {
      // P2002 = unique constraint violation (nombre duplicado en la empresa).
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
    console.error("Error al crear segmento:", error)
    return NextResponse.json({ error: "Error al crear segmento" }, { status: 500 })
  }
}
