import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import {
  getJoinclapAgent,
  joinclapChatMessageSchema,
  type JoinclapAgentId,
  type JoinclapChatMessage,
  type JoinclapUsage,
} from '@/lib/joinclap-ai'

function getAiConfig() {
  const baseUrl = String(process.env.LITOGRAFIA_AI_BASE_URL || process.env.LLM_BASE_URL || '').trim().replace(/\/+$/, '')
  const apiKey = String(process.env.LITOGRAFIA_AI_API_KEY || process.env.LLM_API_KEY || '').trim()
  const model = String(process.env.LITOGRAFIA_AI_MODEL || process.env.LLM_MODEL || '').trim()
  return { baseUrl: baseUrl || (apiKey ? 'https://api.openai.com/v1' : ''), apiKey, model }
}

export function getJoinclapAiStatus() {
  const config = getAiConfig()
  return { enabled: Boolean(config.baseUrl && config.model), model: config.model || null }
}

function countBy<T>(items: T[], key: keyof T): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const item of items) {
    const value = String(item[key] ?? 'SIN_DATO')
    counts[value] = (counts[value] ?? 0) + 1
  }
  return counts
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4))
}

async function gatherAgentContext(agentId: JoinclapAgentId, empresaId: string): Promise<Record<string, unknown>> {
  const [leads, opportunities, tasks, posInvoices, billingInvoices, materiales, terminados] = await Promise.all([
    prisma.crmLead.findMany({ where: { empresaId }, select: { status: true } }),
    prisma.crmOpportunity.findMany({ where: { empresaId }, select: { stage: true } }),
    prisma.crmTask.findMany({ where: { empresaId }, select: { status: true } }),
    prisma.posInvoice.findMany({ where: { empresaId }, select: { status: true } }),
    prisma.billingInvoice.findMany({ where: { empresaId }, select: { status: true } }),
    prisma.material.count(),
    prisma.terminado.count({ where: { activo: true } }),
  ])

  return {
    leads: { total: leads.length, byStatus: countBy(leads, 'status') },
    oportunidades: { total: opportunities.length, byStage: countBy(opportunities, 'stage') },
    tareas: { total: tasks.length, byStatus: countBy(tasks, 'status') },
    facturasPos: { total: posInvoices.length, byStatus: countBy(posInvoices, 'status') },
    facturasPlan: { total: billingInvoices.length, byStatus: countBy(billingInvoices, 'status') },
    catalogo: { materiales, terminadosActivos: terminados },
  }
}

export async function chatWithJoinclapAgent(args: {
  agentId: string
  empresaId: string
  messages: JoinclapChatMessage[]
}): Promise<{ content: string; agentId: JoinclapAgentId; usage: JoinclapUsage }> {
  const agent = getJoinclapAgent(args.agentId)
  if (!agent) throw new Error('Agente no reconocido.')

  const config = getAiConfig()
  if (!config.baseUrl || !config.model) throw new Error('La conexión de IA no está configurada.')

  const history = z.array(joinclapChatMessageSchema).max(40).safeParse(args.messages)
  if (!history.success) throw new Error('Historial de conversación inválido.')

  let contextText = ''
  try {
    const context = await gatherAgentContext(agent.id, args.empresaId)
    contextText = JSON.stringify(context, null, 2)
  } catch {
    contextText = ''
  }

  const systemMessages = [
    { role: 'system' as const, content: agent.systemPrompt },
    ...(contextText ? [{ role: 'system' as const, content: `Datos actuales de la empresa (solo lectura, para tu análisis):\n${contextText}` }] : []),
  ]

  const promptText = [agent.systemPrompt, contextText, ...history.data.map((message) => message.content)].join('\n')

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.4,
      messages: [
        ...systemMessages,
        ...history.data.map((message) => ({ role: message.role, content: message.content })),
      ],
    }),
  })

  if (!response.ok) throw new Error('La IA no pudo responder en este momento.')

  const payload = (await response.json().catch(() => null)) as { choices?: Array<{ message?: { content?: string } }>; usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number } } | null
  const content = payload?.choices?.[0]?.message?.content?.trim()
  if (!content) throw new Error('La IA devolvió una respuesta vacía.')

  const promptTokens = payload?.usage?.prompt_tokens ?? estimateTokens(promptText)
  const completionTokens = payload?.usage?.completion_tokens ?? estimateTokens(content)
  const totalTokens = payload?.usage?.total_tokens ?? promptTokens + completionTokens

  return { content, agentId: agent.id, usage: { promptTokens, completionTokens, totalTokens } }
}
