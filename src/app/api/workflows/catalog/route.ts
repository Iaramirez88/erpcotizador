import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireCapabilityAccess, canAccessCapability } from '@/lib/api-rbac'
import { listOperations } from '@/lib/workflows/modules'
import { formatCapabilityId } from '@/lib/workflows/capabilities'
import { getEnabledModulesForEmpresa } from '@/lib/plan-modules'

export const runtime = 'nodejs'

/**
 * Catálogo de operaciones de Workflows (F2/F3).
 *
 * Devuelve módulos/categorías y operaciones registradas (key, legacyKeys,
 * label, capacidad RBAC, módulos requeridos, sideEffects, idempotency, campos
 * y outputKeys), **filtrado** por módulos activos de la empresa y capacidades
 * del usuario.
 */
export async function GET() {
  const access = await requireCapabilityAccess({
    domain: 'CAPTACION',
    subdomain: 'WORKFLOWS',
    action: 'READ',
    scope: 'SEDE',
  })
  if (!access.ok) return access.response

  const empresa = await prisma.empresa.findUnique({
    where: { id: access.empresaId },
    select: { planTier: true, moduleOnlyBilling: true },
  })
  const enabledModules = await getEnabledModulesForEmpresa({
    empresaId: access.empresaId,
    planTier: empresa?.planTier ?? 'FULL',
    moduleOnlyBilling: empresa?.moduleOnlyBilling,
  })
  const moduleSet = new Set(enabledModules)

  const operations: Array<Record<string, unknown>> = []
  for (const operation of listOperations()) {
    if (!operation.requiredModules.every((moduleKey) => moduleSet.has(moduleKey))) continue

    const capability = await canAccessCapability({
      domain: operation.capability.domain,
      subdomain: operation.capability.subdomain,
      action: operation.capability.action,
      scope: 'SEDE',
      sedeId: access.sedeId,
    })
    if (!capability.ok) continue

    operations.push({
      key: operation.key,
      legacyKeys: operation.legacyKeys,
      category: operation.category,
      label: operation.label,
      labelKey: operation.labelKey ?? `workflows.op.${operation.key}`,
      capability: formatCapabilityId(operation.capability),
      requiredModules: operation.requiredModules,
      sideEffects: operation.sideEffects,
      idempotency: operation.idempotency,
      fields: operation.fields,
      outputKeys: operation.outputKeys,
    })
  }

  const categories = [...new Set(operations.map((operation) => String(operation.category)))]
    .sort()
    .map((category) => ({
      category,
      operations: operations.filter((operation) => operation.category === category),
    }))

  return NextResponse.json({ success: true, data: { categories, operations } })
}

