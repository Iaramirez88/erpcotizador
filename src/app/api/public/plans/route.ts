import { NextResponse } from 'next/server'
import { getManagedPlans } from '@/lib/managed-plans'
import { getPlanCapacityConfig, PLAN_CAPACITY_RESOURCES } from '@/lib/plan-capacity'
import { ANNUAL_DISCOUNT_PCT } from '@/lib/plans'

export const runtime = 'nodejs'

// Sin caché: los precios/límites editados en el panel deben reflejarse al recargar.
export const dynamic = 'force-dynamic'

/**
 * Catálogo público de planes (sin autenticación).
 *
 * Alimenta la página de precios pública. Lee la misma fuente de verdad que el
 * panel interno (/dashboard/configuracion/plan): `plan_catalog_settings` (nombres,
 * precios e ítems) y `plan_limit_settings` (límites reales de capacidad).
 */
export async function GET() {
  try {
    // Solo planes comerciales activos (Esencial, Crecimiento, Empresarial).
    const plans = await getManagedPlans()
    const config = await getPlanCapacityConfig({ fresh: true })

    const data = plans.map((plan) => {
      const resolved = config[plan.tier]
      const limitOf = (resource: string): number | null => {
        const meta = PLAN_CAPACITY_RESOURCES.find((item) => item.resource === resource)
        if (!meta) return null
        return resolved?.[meta.resource]?.limit ?? null
      }

      return {
        tier: plan.tier,
        nombre: plan.nombre,
        descripcion: plan.descripcion,
        tagline: plan.tagline,
        forWho: plan.forWho,
        precioMensualCOP: plan.precioMensualCOP,
        incluye: plan.incluye,
        alcance: plan.alcance,
        storageLimitGb: plan.storageLimitGb,
        limits: {
          usuarios: limitOf('USUARIOS'),
          sedes: limitOf('SEDES'),
          clientes: limitOf('CLIENTES'),
          productos: limitOf('PRODUCTOS'),
          proveedores: limitOf('PROVEEDORES'),
          cotizacionesMensuales: limitOf('COTIZACIONES'),
          ordenesMensuales: limitOf('ORDENES'),
          remisionesMensuales: limitOf('REMISIONES'),
          almacenamientoGb: plan.storageLimitGb ?? limitOf('ALMACENAMIENTO'),
        },
      }
    })

    return NextResponse.json({
      ok: true,
      annualDiscountPct: ANNUAL_DISCOUNT_PCT,
      plans: data,
    })
  } catch (error: unknown) {
    console.error('GET /api/public/plans error:', error)
    const msg = error instanceof Error ? error.message : 'Error inesperado'
    return NextResponse.json({ ok: false, error: msg }, { status: 500 })
  }
}
