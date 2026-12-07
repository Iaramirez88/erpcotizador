import { prisma } from '@/lib/prisma'

const DEFAULT_MONTHLY_TOKEN_LIMIT = 1_000_000

function currentPeriodKey(): string {
  return new Date().toISOString().slice(0, 7) // "YYYY-MM"
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function parseAiCreditSettings(dashboardConfig: unknown): { monthlyTokenLimit: number | null } {
  if (!isRecord(dashboardConfig) || !isRecord(dashboardConfig.aiCredits)) {
    return { monthlyTokenLimit: null }
  }
  const raw = dashboardConfig.aiCredits.monthlyTokenLimit
  return { monthlyTokenLimit: typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null }
}

export async function getAiCreditLimit(empresaId: string): Promise<number> {
  const empresa = await prisma.empresa.findUnique({
    where: { id: empresaId },
    select: { dashboardConfig: true },
  })
  const settings = parseAiCreditSettings(empresa?.dashboardConfig)
  if (settings.monthlyTokenLimit !== null) return settings.monthlyTokenLimit

  const envValue = Number(process.env.AI_MONTHLY_TOKEN_LIMIT)
  if (Number.isFinite(envValue) && envValue >= 0) return envValue

  return DEFAULT_MONTHLY_TOKEN_LIMIT
}

export async function resolveAiUsage(empresaId: string): Promise<{ tokens: number; requests: number }> {
  const periodKey = currentPeriodKey()
  const counter = await prisma.aiUsageCounter.findUnique({
    where: { empresaId_window_periodKey: { empresaId, window: 'MONTHLY', periodKey } },
  })
  return { tokens: counter?.tokens ?? 0, requests: counter?.requests ?? 0 }
}

export async function recordAiUsage(empresaId: string, tokens: number): Promise<void> {
  const periodKey = currentPeriodKey()
  const amount = Math.max(0, Math.round(tokens))
  await prisma.aiUsageCounter.upsert({
    where: { empresaId_window_periodKey: { empresaId, window: 'MONTHLY', periodKey } },
    create: { empresaId, window: 'MONTHLY', periodKey, tokens: amount, requests: 1 },
    update: { tokens: { increment: amount }, requests: { increment: 1 } },
  })
}
