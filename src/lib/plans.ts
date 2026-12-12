import type { BillingCycle, PlanTier } from '@prisma/client'

export type { BillingCycle, PlanTier }

export type PlanInfo = {
  tier: PlanTier
  nombre: string
  descripcion: string
  precioMensualCOP: number
}

export const PLANES: PlanInfo[] = [
  {
    tier: 'CRM',
    nombre: 'CRM',
    descripcion: 'Plan especializado solo para CRM omnicanal, agenda comercial, leads, oportunidades, tareas y conversaciones del equipo.',
    precioMensualCOP: 150000,
  },
  {
    tier: 'BASIC',
    nombre: 'Esencial',
    descripcion: 'Controla tu empresa desde un solo lugar: clientes, ventas, inventario, equipos y procesos conectados.',
    precioMensualCOP: 245000,
  },
  {
    tier: 'MEDIO',
    nombre: 'Crecimiento',
    descripcion: 'Conecta tus equipos, automatiza procesos y haz crecer tus ventas con mayor capacidad operativa.',
    precioMensualCOP: 549000,
  },
  {
    tier: 'INTERMEDIO',
    nombre: 'Empresarial',
    descripcion: 'Integra toda tu empresa y escala una operación conectada con automatización avanzada y soporte prioritario.',
    precioMensualCOP: 1090000,
  },
  {
    tier: 'FULL',
    nombre: 'Full',
    descripcion: 'Sin límites. Todas las funcionalidades y módulos habilitados. Disponible bajo acuerdo directo.',
    precioMensualCOP: 2400000,
  },
]

export const ANNUAL_DISCOUNT_PCT = 10

export function getPlanPriceCOP(tier: PlanTier, cycle: BillingCycle): number {
  const plan = PLANES.find((p) => p.tier === tier)
  if (!plan) throw new Error(`PlanTier inválido: ${tier}`)

  if (cycle === 'MONTHLY') return plan.precioMensualCOP

  // YEARLY: 12 meses con descuento
  const annual = plan.precioMensualCOP * 12
  const discounted = annual * (1 - ANNUAL_DISCOUNT_PCT / 100)
  return Math.round(discounted)
}

export function getDefaultPlanTier(): PlanTier {
  // En dev dejamos FULL por defecto
  if (process.env.NODE_ENV !== 'production') return 'FULL'
  return 'BASIC'
}

export function formatCOP(value: number, locale: string = 'es-CO'): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(value)
  } catch {
    return `$${Math.round(value).toLocaleString(locale)}`
  }
}
