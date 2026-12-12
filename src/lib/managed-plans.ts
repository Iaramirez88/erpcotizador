import type { BillingCycle, PlanTier, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { COMMERCIAL_PLAN_TIERS } from '@/lib/plan-catalog'
import { ANNUAL_DISCOUNT_PCT, type PlanInfo, PLANES } from '@/lib/plans'

export type PlanIncludeGroup = {
  title: string
  items: string[]
}

export type ManagedPlanInfo = PlanInfo & {
  tagline: string
  forWho: string
  incluye: PlanIncludeGroup[]
  alcance: string[]
  storageLimitGb: number | null
  active: boolean
  displayOrder: number
}

type DefaultManagedPlan = ManagedPlanInfo

const DEFAULT_STORAGE_LIMIT_GB: Record<PlanTier, number> = {
  CRM: 10,
  BASIC: 25,
  MEDIO: 60,
  INTERMEDIO: 120,
  FULL: 300,
}

export const DEFAULT_MANAGED_PLANS: DefaultManagedPlan[] = [
  {
    tier: 'CRM',
    nombre: 'CRM',
    descripcion: 'Plan especializado solo para CRM omnicanal, agenda comercial, leads, oportunidades, tareas y conversaciones del equipo.',
    precioMensualCOP: 150000,
    tagline: 'CRM comercial dedicado',
    forWho: 'Para equipos que solo necesitan CRM y chat omnicanal.',
    incluye: [
      { title: 'CRM comercial', items: ['Leads', 'Oportunidades', 'Agenda', 'Tareas', 'Inbox omnicanal', 'Conversaciones internas'] },
      { title: 'Operación mínima', items: ['Dashboard', 'Configuración básica', 'Notificaciones'] },
    ],
    alcance: ['CRM y conversaciones', 'Sin ERP operativo', 'Mensual fijo'],
    storageLimitGb: DEFAULT_STORAGE_LIMIT_GB.CRM,
    // Plan legado: se mantiene la definición para precios históricos, pero no se ofrece.
    active: false,
    displayOrder: 0,
  },
  {
    tier: 'BASIC',
    nombre: 'Esencial',
    descripcion: 'Organiza y controla tu empresa desde un solo lugar.',
    precioMensualCOP: 245000,
    tagline: 'PARA COMENZAR',
    forWho: 'Ideal para pequeñas empresas',
    incluye: [
      { title: 'Incluye', items: ['2 usuarios · 1 sede.', 'Hasta 500 clientes y 200 productos.', 'Gestión comercial y operativa con ERP + CRM.', 'IA y acceso a la red empresarial Joinclap.'] },
    ],
    alcance: ['2 usuarios', '1 sede', '500 clientes', '200 productos'],
    storageLimitGb: DEFAULT_STORAGE_LIMIT_GB.BASIC,
    active: true,
    displayOrder: 1,
  },
  {
    tier: 'MEDIO',
    nombre: 'Crecimiento',
    descripcion: 'Conecta tus equipos, automatiza procesos y multiplica tus oportunidades comerciales.',
    precioMensualCOP: 549000,
    tagline: 'PARA CRECER',
    forWho: 'Ideal para empresas en expansión',
    incluye: [
      { title: 'Incluye', items: ['5 usuarios · 2 sedes.', 'Hasta 2.500 clientes y 1.000 productos.', 'CRM omnicanal y automatizaciones comerciales.', 'Gestión de equipos, aliados y oportunidades empresariales.'] },
    ],
    alcance: ['5 usuarios', '2 sedes', '2.500 clientes', '1.000 productos'],
    storageLimitGb: DEFAULT_STORAGE_LIMIT_GB.MEDIO,
    active: true,
    displayOrder: 2,
  },
  {
    tier: 'INTERMEDIO',
    nombre: 'Empresarial',
    descripcion: 'Integra toda tu operación y gestiona tu empresa a gran escala.',
    precioMensualCOP: 1090000,
    tagline: 'PARA ESCALAR',
    forWho: 'Ideal para empresas consolidadas',
    incluye: [
      { title: 'Incluye', items: ['12 usuarios · hasta 5 sedes.', 'Capacidad ampliada de operación y almacenamiento.', 'Agentes autónomos, IA avanzada y analítica gerencial.', 'Integraciones, API y gestión avanzada de la red empresarial.'] },
    ],
    alcance: ['12 usuarios', 'Hasta 5 sedes', 'Capacidad ampliada'],
    storageLimitGb: DEFAULT_STORAGE_LIMIT_GB.INTERMEDIO,
    active: true,
    displayOrder: 3,
  },
  {
    tier: 'FULL',
    nombre: 'Full',
    descripcion: 'Sin límites. Todas las funcionalidades y módulos habilitados.',
    precioMensualCOP: 2400000,
    tagline: 'Escala sin límites',
    forWho: 'Para empresas con operación completa.',
    incluye: [
      { title: 'Incluye todo +', items: [] },
      { title: 'Gestión', items: ['Permisos', 'Empresa', 'Plan', 'Usuarios ilimitados', 'Sedes ilimitadas'] },
      { title: 'CRM', items: ['CRM omnicanal completo', 'Agenda', 'Tareas', 'Integraciones', 'Conversaciones'] },
      { title: 'Preferencias', items: ['Personalizar menú', 'Configuración', 'Ayuda'] },
      { title: 'Centro de control', items: ['KPIs por sede', 'Reportes avanzados'] },
      { title: 'Comercial', items: ['Todo ilimitado'] },
      { title: 'Operaciones', items: ['Todo ilimitado'] },
      { title: 'Logística', items: ['Todo ilimitado'] },
    ],
    alcance: ['Sedes ilimitadas', 'Usuarios ilimitados', 'Clientes ilimitados', 'Cotizaciones ilimitadas'],
    storageLimitGb: DEFAULT_STORAGE_LIMIT_GB.FULL,
    active: false,
    displayOrder: 4,
  },
]

function normalizeIncludeGroups(value: unknown): PlanIncludeGroup[] {
  if (!Array.isArray(value)) return []
  return value
    .map((group) => {
      if (!group || typeof group !== 'object' || Array.isArray(group)) return null
      const title = typeof group.title === 'string' ? group.title.trim() : ''
      const items = Array.isArray(group.items)
        ? group.items.map((item: unknown) => String(item || '').trim()).filter(Boolean)
        : []
      if (!title) return null
      return { title, items }
    })
    .filter((group): group is PlanIncludeGroup => Boolean(group))
}

function normalizeStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.map((item) => String(item || '').trim()).filter(Boolean)
}

function mapRowToManagedPlan(row: {
  planTier: PlanTier
  nombre: string
  descripcion: string
  precioMensualCOP: number
  tagline: string
  forWho: string
  incluyeJson: Prisma.JsonValue
  alcanceJson: Prisma.JsonValue
  storageLimitGb: number | null
  active: boolean
  displayOrder: number
}): ManagedPlanInfo {
  return {
    tier: row.planTier,
    nombre: row.nombre,
    descripcion: row.descripcion,
    precioMensualCOP: row.precioMensualCOP,
    tagline: row.tagline,
    forWho: row.forWho,
    incluye: normalizeIncludeGroups(row.incluyeJson),
    alcance: normalizeStringList(row.alcanceJson),
    storageLimitGb: typeof row.storageLimitGb === 'number' ? row.storageLimitGb : null,
    active: row.active,
    displayOrder: row.displayOrder,
  }
}

function getDefaultManagedPlan(tier: PlanTier): ManagedPlanInfo {
  return DEFAULT_MANAGED_PLANS.find((plan) => plan.tier === tier)
    ?? {
      ...(PLANES.find((plan) => plan.tier === tier) ?? PLANES[0]),
      tagline: '',
      forWho: '',
      incluye: [],
      alcance: [],
      storageLimitGb: DEFAULT_STORAGE_LIMIT_GB[tier] ?? null,
      active: true,
      displayOrder: DEFAULT_MANAGED_PLANS.length,
    }
}

function getPlanCatalogDelegate() {
  const delegate = (prisma as typeof prisma & {
    planCatalogSetting?: {
      findMany: (...args: any[]) => Promise<any>
      findUnique: (...args: any[]) => Promise<any>
      upsert: (...args: any[]) => Promise<any>
    }
  }).planCatalogSetting

  return delegate
}

function isPlanCatalogInfraMissing(error: unknown) {
  if (!error || typeof error !== 'object') return false
  const candidate = error as { code?: string; message?: string }
  return candidate.code === 'P2021' || candidate.code === 'P2022' || /plan_catalog_settings|planCatalogSetting/i.test(String(candidate.message || ''))
}

function getDefaultManagedPlansList(options?: { includeInactive?: boolean }) {
  const base = options?.includeInactive
    ? DEFAULT_MANAGED_PLANS
    : DEFAULT_MANAGED_PLANS.filter((plan) => plan.active !== false)

  // Solo planes comerciales vigentes: el tier `CRM` es legado y no se lista.
  return base
    .filter((plan) => COMMERCIAL_PLAN_TIERS.includes(plan.tier))
    .sort((a, b) => a.displayOrder - b.displayOrder)
}

export async function ensurePlanCatalogDefaults() {
  const planCatalogSetting = getPlanCatalogDelegate()
  if (!planCatalogSetting) return

  let existingRows: Array<{
    planTier: PlanTier
    nombre: string
    descripcion: string
    precioMensualCOP: number
    tagline: string
    forWho: string
    incluyeJson: Prisma.JsonValue
    alcanceJson: Prisma.JsonValue
    storageLimitGb: number | null
    active: boolean
    displayOrder: number
  }>

  try {
    existingRows = await planCatalogSetting.findMany({
      select: {
        planTier: true,
        nombre: true,
        descripcion: true,
        precioMensualCOP: true,
        tagline: true,
        forWho: true,
        incluyeJson: true,
        alcanceJson: true,
        storageLimitGb: true,
        active: true,
        displayOrder: true,
      },
    })
  } catch (error) {
    if (isPlanCatalogInfraMissing(error)) return
    throw error
  }

  const existingMap = new Map(existingRows.map((row) => [row.planTier, row]))

  await Promise.all(
    DEFAULT_MANAGED_PLANS.map((plan) => {
      const existing = existingMap.get(plan.tier)

      return planCatalogSetting.upsert({
        where: { planTier: plan.tier },
        create: {
          planTier: plan.tier,
          nombre: plan.nombre,
          descripcion: plan.descripcion,
          precioMensualCOP: plan.precioMensualCOP,
          tagline: plan.tagline,
          forWho: plan.forWho,
          incluyeJson: plan.incluye,
          alcanceJson: plan.alcance,
          storageLimitGb: plan.storageLimitGb,
          active: plan.active,
          displayOrder: plan.displayOrder,
        },
        update: {
          nombre: existing && existing.nombre.trim() ? undefined : plan.nombre,
          descripcion: existing && existing.descripcion.trim() ? undefined : plan.descripcion,
          precioMensualCOP:
            existing && Number.isFinite(existing.precioMensualCOP) && existing.precioMensualCOP > 0
              ? undefined
              : plan.precioMensualCOP,
          tagline: existing && existing.tagline.trim() ? undefined : plan.tagline,
          forWho: existing && existing.forWho.trim() ? undefined : plan.forWho,
          incluyeJson: normalizeIncludeGroups(existing?.incluyeJson).length ? undefined : plan.incluye,
          alcanceJson: normalizeStringList(existing?.alcanceJson).length ? undefined : plan.alcance,
          storageLimitGb:
            existing && typeof existing.storageLimitGb === 'number' && existing.storageLimitGb > 0
              ? undefined
              : plan.storageLimitGb,
          displayOrder:
            existing && Number.isFinite(existing.displayOrder) && existing.displayOrder >= 0
              ? undefined
              : plan.displayOrder,
        },
      })
    })
  )
}

export async function getManagedPlans(options?: { includeInactive?: boolean }) {
  const planCatalogSetting = getPlanCatalogDelegate()
  if (!planCatalogSetting) return getDefaultManagedPlansList(options)

  await ensurePlanCatalogDefaults()

  try {
    const rows = await planCatalogSetting.findMany({
      where: {
        planTier: { in: COMMERCIAL_PLAN_TIERS },
        ...(options?.includeInactive ? {} : { active: true }),
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      select: {
        planTier: true,
        nombre: true,
        descripcion: true,
        precioMensualCOP: true,
        tagline: true,
        forWho: true,
        incluyeJson: true,
        alcanceJson: true,
        storageLimitGb: true,
        active: true,
        displayOrder: true,
      },
    })

    return rows.map(mapRowToManagedPlan)
  } catch (error) {
    if (isPlanCatalogInfraMissing(error)) return getDefaultManagedPlansList(options)
    throw error
  }
}

export async function getManagedPlanByTier(planTier: PlanTier) {
  const planCatalogSetting = getPlanCatalogDelegate()
  if (!planCatalogSetting) return getDefaultManagedPlan(planTier)

  await ensurePlanCatalogDefaults()

  try {
    const row = await planCatalogSetting.findUnique({
      where: { planTier },
      select: {
        planTier: true,
        nombre: true,
        descripcion: true,
        precioMensualCOP: true,
        tagline: true,
        forWho: true,
        incluyeJson: true,
        alcanceJson: true,
        storageLimitGb: true,
        active: true,
        displayOrder: true,
      },
    })

    return row ? mapRowToManagedPlan(row) : getDefaultManagedPlan(planTier)
  } catch (error) {
    if (isPlanCatalogInfraMissing(error)) return getDefaultManagedPlan(planTier)
    throw error
  }
}

export async function saveManagedPlan(plan: ManagedPlanInfo) {
  const planCatalogSetting = getPlanCatalogDelegate()
  if (!planCatalogSetting) {
    throw new Error('El catálogo de planes aún no está disponible en el runtime actual de Prisma. Ejecuta Prisma generate y reinicia el servidor.')
  }

  let row
  try {
    row = await planCatalogSetting.upsert({
    where: { planTier: plan.tier },
    create: {
      planTier: plan.tier,
      nombre: plan.nombre,
      descripcion: plan.descripcion,
      precioMensualCOP: plan.precioMensualCOP,
      tagline: plan.tagline,
      forWho: plan.forWho,
      incluyeJson: plan.incluye,
      alcanceJson: plan.alcance,
      storageLimitGb: plan.storageLimitGb,
      active: plan.active,
      displayOrder: plan.displayOrder,
    },
    update: {
      nombre: plan.nombre,
      descripcion: plan.descripcion,
      precioMensualCOP: plan.precioMensualCOP,
      tagline: plan.tagline,
      forWho: plan.forWho,
      incluyeJson: plan.incluye,
      alcanceJson: plan.alcance,
      storageLimitGb: plan.storageLimitGb,
      active: plan.active,
      displayOrder: plan.displayOrder,
    },
    select: {
      planTier: true,
      nombre: true,
      descripcion: true,
      precioMensualCOP: true,
      tagline: true,
      forWho: true,
      incluyeJson: true,
      alcanceJson: true,
      storageLimitGb: true,
      active: true,
      displayOrder: true,
    },
    })
  } catch (error) {
    if (isPlanCatalogInfraMissing(error)) {
      throw new Error('La tabla del catálogo de planes no existe todavía en la base de datos. Ejecuta la migración pendiente antes de guardar cambios.')
    }
    throw error
  }

  return mapRowToManagedPlan(row)
}

export function getManagedPlanPriceCOPFromList(args: { plans: ManagedPlanInfo[]; tier: PlanTier; cycle: BillingCycle }) {
  const plan = args.plans.find((item) => item.tier === args.tier) ?? getDefaultManagedPlan(args.tier)
  if (args.cycle === 'MONTHLY') return plan.precioMensualCOP
  const annual = plan.precioMensualCOP * 12
  return Math.round(annual * (1 - ANNUAL_DISCOUNT_PCT / 100))
}

export async function getManagedPlanPriceCOP(tier: PlanTier, cycle: BillingCycle) {
  const plan = await getManagedPlanByTier(tier)
  return getManagedPlanPriceCOPFromList({ plans: [plan], tier, cycle })
}

export function convertStorageLimitGbToBytes(storageLimitGb: number | null | undefined) {
  if (!Number.isFinite(storageLimitGb) || Number(storageLimitGb) <= 0) return null
  return Math.round(Number(storageLimitGb) * 1024 * 1024 * 1024)
}