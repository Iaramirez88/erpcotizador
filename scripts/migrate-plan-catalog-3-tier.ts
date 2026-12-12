/**
 * Migración del catálogo comercial a los 3 planes vigentes:
 *   - Esencial (BASIC) · Crecimiento (MEDIO) · Empresarial (INTERMEDIO)
 *   - Full pasa a `active: false` (tier interno ilimitado, no se ofrece).
 *
 * Sincroniza `plan_catalog_settings` y `plan_limit_settings` con los defaults de
 * código (`DEFAULT_MANAGED_PLANS` y `DEFAULT_PLAN_CAPACITY`) para que la página
 * pública de precios y /dashboard/configuracion/plan lean la misma fuente.
 *
 * El almacenamiento se mantiene en el catálogo de planes (`storageLimitGb`) y no
 * se toca en `plan_limit_settings`, para no romper la resolución dual existente.
 *
 * Ejecutar:
 *   npx tsx scripts/migrate-plan-catalog-3-tier.ts
 */

import dotenv from 'dotenv'
dotenv.config()

async function main() {
  const { prisma } = await import('@/lib/prisma')
  const { saveManagedPlan, DEFAULT_MANAGED_PLANS } = await import('@/lib/managed-plans')
  const {
    DEFAULT_PLAN_CAPACITY,
    PLAN_CAPACITY_RESOURCES,
    PLAN_CAPACITY_TIERS,
    invalidatePlanCapacityCache,
  } = await import('@/lib/plan-capacity')

  // 1) Catálogo: fuerza nombres, precios, ítems y estado activo.
  for (const plan of DEFAULT_MANAGED_PLANS) {
    const saved = await saveManagedPlan(plan)
    console.log(
      `Catálogo ${plan.tier}: ${saved.nombre} · $${saved.precioMensualCOP.toLocaleString('es-CO')} · active=${saved.active}`
    )
  }

  // 2) Límites: upsert de `plan_limit_settings` desde `DEFAULT_PLAN_CAPACITY`.
  //    Se omite ALMACENAMIENTO: su fuente de verdad es el catálogo (`storageLimitGb`).
  let limitCount = 0
  for (const tier of PLAN_CAPACITY_TIERS) {
    const defs = DEFAULT_PLAN_CAPACITY[tier]
    if (!defs) continue
    for (const meta of PLAN_CAPACITY_RESOURCES) {
      if (meta.resource === 'ALMACENAMIENTO') continue
      const def = defs[meta.resource]
      await prisma.planLimitSetting.upsert({
        where: { planTier_resource: { planTier: tier, resource: meta.resource } },
        create: {
          planTier: tier,
          resource: meta.resource,
          limitValue: def.limit,
          period: def.period,
          overagePolicy: def.policy,
        },
        update: {
          limitValue: def.limit,
          period: def.period,
          overagePolicy: def.policy,
        },
      })
      limitCount++
    }
  }

  invalidatePlanCapacityCache()

  console.log(
    `\nLímites sincronizados: ${limitCount} filas (${PLAN_CAPACITY_TIERS.length} tiers × ${PLAN_CAPACITY_RESOURCES.length - 1} recursos).`
  )
  await prisma.$disconnect()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
