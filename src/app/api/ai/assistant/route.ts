import { NextResponse } from 'next/server'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import { resolveUserIdFromSession } from '@/lib/session-user'
import { getJoinclapAgent } from '@/lib/joinclap-ai'
import { chatWithJoinclapAgent, getJoinclapAiStatus } from '@/lib/joinclap-ai-server'
import { getAiCreditLimit, resolveAiUsage, recordAiUsage } from '@/lib/joinclap-ai-credits'
import { prisma } from '@/lib/prisma'

export const runtime = 'nodejs'
export const maxDuration = 60

const requestSchema = z.object({
  agentId: z.string().min(1).max(40),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(8000),
      }),
    )
    .max(40),
})

export async function GET() {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const userId = await resolveUserIdFromSession(session)
    if (!userId) return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 })

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { empresaId: true } })
    if (!user?.empresaId) return NextResponse.json({ error: 'Usuario sin empresa asociada.' }, { status: 400 })

    const [status, limit, usage] = await Promise.all([
      getJoinclapAiStatus(),
      getAiCreditLimit(user.empresaId),
      resolveAiUsage(user.empresaId),
    ])

    return NextResponse.json({
      success: true,
      data: { ...status, credits: { usedTokens: usage.tokens, limitTokens: limit } },
    })
  } catch (error) {
    console.error('Error consultando estado de IA:', error)
    return NextResponse.json({ error: 'Error consultando estado de IA.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const userId = await resolveUserIdFromSession(session)
    if (!userId) return NextResponse.json({ error: 'Sesión inválida' }, { status: 401 })

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { empresaId: true } })
    if (!user?.empresaId) return NextResponse.json({ error: 'Usuario sin empresa asociada.' }, { status: 400 })

    const body = (await request.json().catch(() => null)) as unknown
    const parsed = requestSchema.safeParse(body)
    if (!parsed.success) return NextResponse.json({ error: 'Solicitud inválida.' }, { status: 400 })

    const agent = getJoinclapAgent(parsed.data.agentId)
    if (!agent) return NextResponse.json({ error: 'Agente no reconocido.' }, { status: 400 })

    const empresaId = user.empresaId
    const [limit, usage] = await Promise.all([getAiCreditLimit(empresaId), resolveAiUsage(empresaId)])
    if (limit > 0 && usage.tokens >= limit) {
      return NextResponse.json(
        { error: 'Límite de créditos de IA alcanzado este mes.', data: { credits: { usedTokens: usage.tokens, limitTokens: limit } } },
        { status: 429 },
      )
    }

    const result = await chatWithJoinclapAgent({
      agentId: parsed.data.agentId,
      empresaId,
      messages: parsed.data.messages,
    })

    await recordAiUsage(empresaId, result.usage.totalTokens)
    const updatedUsage = await resolveAiUsage(empresaId)

    return NextResponse.json({
      success: true,
      data: {
        content: result.content,
        agentId: result.agentId,
        usage: result.usage,
        credits: { usedTokens: updatedUsage.tokens, limitTokens: limit },
      },
    })
  } catch (error) {
    console.error('Error en agente IA:', error)
    const message = error instanceof Error ? error.message : 'Error al procesar la solicitud.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
