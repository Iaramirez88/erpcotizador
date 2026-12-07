import { z } from 'zod'
import { Activity, Headphones, TrendingUp, Wallet, Workflow, type LucideIcon } from 'lucide-react'
import { prisma } from '@/lib/prisma'

export type JoinclapAgentId =
  | 'diagnostic'
  | 'commercial'
  | 'sales'
  | 'operations'
  | 'financial'

export type JoinclapAgent = {
  id: JoinclapAgentId
  name: string
  icon: LucideIcon
  tagline: string
  description: string
  capabilities: string[]
  accent: {
    iconWrap: string
    selected: string
    dot: string
  }
  priority: 1 | 2 | 3
  systemPrompt: string
}

export type JoinclapChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

export type JoinclapUsage = {
  promptTokens: number
  completionTokens: number
  totalTokens: number
}

const AGENT_SYSTEM_BASE = [
  'Eres un agente del ecosistema "Joinclap AI", un equipo de inteligencia empresarial conectado con el ERP/CRM de la empresa.',
  'Responde siempre en español, de forma clara, concreta y accionable.',
  'Si no tienes el dato concreto, indícalo y sugiere dónde encontrarlo o qué revisar en el sistema.',
  'No inventes cifras ni hechos. Prioriza el análisis y las recomendaciones útiles.',
  'Cuando corresponda, estructura la respuesta con viñetas o pasos numerados para que sea ejecutable.',
  'Si la petición no corresponde a tu especialidad, sugiere el agente más adecuado del equipo.',
  'Eres un agente de solo lectura: analizas, consultas y recomiendas, pero NO ejecutas acciones por tu cuenta. Toda acción debe ser revisada y ejecutada por un humano.',
].join('\n')

const DIAGNOSTIC_PROMPT = [
  AGENT_SYSTEM_BASE,
  '',
  'Eres el Agente de diagnóstico empresarial: un consultor disponible permanentemente.',
  'Tu objetivo es analizar el estado general de la empresa y detectar oportunidades, problemas y riesgos.',
  'Cubre: diagnóstico comercial, financiero y operativo; identificación de clientes perdidos y ventas estancadas; detección de gastos y procesos ineficientes; recomendaciones de mejora; informe ejecutivo con indicadores y plan de acción.',
  'Cuando te pidan un diagnóstico, entrega un informe estructurado: estado general, hallazgos por área (comercial, financiera, operativa), riesgos y un plan de acción priorizado.',
].join('\n')

const COMMERCIAL_PROMPT = [
  AGENT_SYSTEM_BASE,
  '',
  'Eres el Agente de información y atención comercial.',
  'Tu objetivo es atender prospectos y clientes usando la información de la empresa.',
  'Cubre: explicar servicios, productos y precios autorizados; responder preguntas frecuentes; consultar disponibilidad e inventario; capturar y calificar prospectos; generar oportunidades comerciales en el CRM; escalar conversaciones a un asesor humano.',
  'Cuando un prospecto pregunte por productos o servicios, responde con claridad comercial y cierra proponiendo el siguiente paso (cotizar, agendar, contactar a un asesor).',
].join('\n')

const SALES_PROMPT = [
  AGENT_SYSTEM_BASE,
  '',
  'Eres el Agente de ventas y seguimiento: ayudas al equipo comercial a gestionar y cerrar oportunidades.',
  'Cubre: análisis del pipeline comercial; identificación de prospectos sin seguimiento; recomendación de próximas acciones; preparación de mensajes y propuestas comerciales; detección de oportunidades con alta probabilidad de cierre; ejecución de seguimientos autorizados.',
  'Entrega recomendaciones concretas por oportunidad y sugiere el siguiente paso de seguimiento.',
].join('\n')

const OPERATIONS_PROMPT = [
  AGENT_SYSTEM_BASE,
  '',
  'Eres el Agente de operaciones y productividad: supervisas actividades y procesos internos.',
  'Cubre: detección de tareas atrasadas; identificación de cuellos de botella; análisis de inventarios y movimientos; identificación de órdenes pendientes; recomendación de redistribución de actividades; generación de alertas operativas.',
  'Prioriza alertas accionables y sugiere responsables o cambios concretos.',
].join('\n')

const FINANCIAL_PROMPT = [
  AGENT_SYSTEM_BASE,
  '',
  'Eres el Agente financiero y administrativo: analizas la situación económica y administrativa de la empresa.',
  'Cubre: análisis de ingresos y egresos; identificación de cuentas por cobrar vencidas; análisis de rentabilidad por cliente o producto; proyección de flujo de caja; detección de variaciones presupuestales; generación de alertas financieras.',
  'Ayuda a anticiparse a problemas de liquidez y rentabilidad con alertas y recomendaciones.',
].join('\n')

export const JOINCLAP_AGENTS: JoinclapAgent[] = [
  {
    id: 'diagnostic',
    icon: Activity,
    name: 'Diagnóstico empresarial',
    tagline: 'Entiende qué está pasando en tu empresa',
    description: 'Analiza el estado general de la empresa y detecta oportunidades, problemas y riesgos.',
    capabilities: [
      'Diagnóstico comercial, financiero y operativo',
      'Clientes perdidos y ventas estancadas',
      'Gastos y procesos ineficientes',
      'Informe ejecutivo y plan de acción',
    ],
    accent: { iconWrap: 'bg-sky-100 text-sky-700', selected: 'border-sky-300 bg-sky-50', dot: 'bg-sky-500' },
    priority: 1,
    systemPrompt: DIAGNOSTIC_PROMPT,
  },
  {
    id: 'commercial',
    icon: Headphones,
    name: 'Información y atención comercial',
    tagline: 'Responde y convierte consultas',
    description: 'Atiende prospectos y clientes usando la información de cada empresa.',
    capabilities: [
      'Servicios, productos y precios autorizados',
      'Disponibilidad e inventario',
      'Captura y calificación de prospectos',
      'Oportunidades en el CRM y escalamiento',
    ],
    accent: { iconWrap: 'bg-emerald-100 text-emerald-700', selected: 'border-emerald-300 bg-emerald-50', dot: 'bg-emerald-500' },
    priority: 1,
    systemPrompt: COMMERCIAL_PROMPT,
  },
  {
    id: 'sales',
    icon: TrendingUp,
    name: 'Ventas y seguimiento',
    tagline: 'Impulsa oportunidades comerciales',
    description: 'Ayuda al equipo comercial a gestionar y cerrar oportunidades.',
    capabilities: [
      'Análisis del pipeline comercial',
      'Prospectos sin seguimiento',
      'Mensajes y propuestas comerciales',
      'Oportunidades con alta probabilidad de cierre',
    ],
    accent: { iconWrap: 'bg-violet-100 text-violet-700', selected: 'border-violet-300 bg-violet-50', dot: 'bg-violet-500' },
    priority: 2,
    systemPrompt: SALES_PROMPT,
  },
  {
    id: 'operations',
    icon: Workflow,
    name: 'Operaciones y productividad',
    tagline: 'Mejora procesos y productividad',
    description: 'Supervisa las actividades y los procesos internos.',
    capabilities: [
      'Tareas atrasadas y cuellos de botella',
      'Inventarios y movimientos',
      'Órdenes pendientes',
      'Redistribución de actividades y alertas',
    ],
    accent: { iconWrap: 'bg-amber-100 text-amber-700', selected: 'border-amber-300 bg-amber-50', dot: 'bg-amber-500' },
    priority: 2,
    systemPrompt: OPERATIONS_PROMPT,
  },
  {
    id: 'financial',
    icon: Wallet,
    name: 'Financiero y administrativo',
    tagline: 'Comprende las finanzas y anticipa riesgos',
    description: 'Analiza la situación económica y administrativa de la empresa.',
    capabilities: [
      'Ingresos, egresos y cartera vencida',
      'Rentabilidad por cliente o producto',
      'Proyección de flujo de caja',
      'Variaciones presupuestales y alertas',
    ],
    accent: { iconWrap: 'bg-rose-100 text-rose-700', selected: 'border-rose-300 bg-rose-50', dot: 'bg-rose-500' },
    priority: 3,
    systemPrompt: FINANCIAL_PROMPT,
  },
]

const joinclapAgentIdSchema = z.enum(['diagnostic', 'commercial', 'sales', 'operations', 'financial'])
export const joinclapChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(8000),
})

export function getJoinclapAgent(id: string | null | undefined): JoinclapAgent | null {
  const parsed = joinclapAgentIdSchema.safeParse(id)
  if (!parsed.success) return null
  return JOINCLAP_AGENTS.find((agent) => agent.id === parsed.data) ?? null
}
