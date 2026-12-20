/**
 * Contenido comercial compartido del catálogo de planes.
 *
 * Se usa tanto en la página pública de precios como en la sección de precios del
 * home (landing) para que ambas superficies muestren exactamente lo mismo.
 */

export type PlanCapacityLimits = {
  usuarios: number | null
  sedes: number | null
  clientes: number | null
  productos: number | null
  proveedores: number | null
  cotizacionesMensuales: number | null
  ordenesMensuales: number | null
  remisionesMensuales: number | null
  almacenamientoGb: number | null
}

/** Lo que comparten todos los planes (se muestra debajo de las tres tarjetas). */
export const SHARED_PLAN_INCLUDES: Array<{ title: string; desc: string }> = [
  { title: 'Inteligencia artificial', desc: 'Herramientas de IA disponibles bajo solicitud, adaptadas a las necesidades de tu empresa.' },
  { title: 'Joinclap Network', desc: 'Conecta con empresas, aliados y proveedores para generar oportunidades de negocio y colaboración.' },
  { title: 'Gestión integral', desc: 'Soluciones de gestión empresarial configuradas según los procesos y requerimientos de tu empresa.' },
]

/** Filas de la tabla comparativa de capacidades (los topes detallados por plan). */
export const CAPACITY_ROWS: Array<{ label: string; key: keyof PlanCapacityLimits; suffix?: string }> = [
  { label: 'Usuarios', key: 'usuarios' },
  { label: 'Sedes', key: 'sedes' },
  { label: 'Clientes', key: 'clientes' },
  { label: 'Productos', key: 'productos' },
  { label: 'Proveedores', key: 'proveedores' },
  { label: 'Cotizaciones / mes', key: 'cotizacionesMensuales' },
  { label: 'Órdenes de trabajo / mes', key: 'ordenesMensuales' },
  { label: 'Remisiones / mes', key: 'remisionesMensuales' },
  { label: 'Almacenamiento', key: 'almacenamientoGb', suffix: ' GB' },
]

export function formatCapacityValue(value: number | null, suffix = ''): string {
  if (value === null || value === undefined) return 'Ilimitado'
  return `${value.toLocaleString('es-CO')}${suffix}`
}
