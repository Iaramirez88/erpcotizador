import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { auth } from '@/lib/auth'
import { isSuperAdminEmail } from '@/lib/super-admin'
import { matchesCronExpression, parseWorkflowTriggerJson, resumeWorkflowRun } from '@/lib/workflows'
import { dispatchWorkflowRun } from '@/lib/workflows/dispatcher'
import { assertEmpresaPuedeEjecutar, resolveRunSede, type WorkflowActor } from '@/lib/workflows/authz'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Ejecutor programado de workflows con trigger CRON.
 *
 * - `Authorization: Bearer $CRON_SECRET` (cron externo) o Super Admin autenticado.
 * - `dryRun=1` (default) calcula sin ejecutar; `dryRun=0` ejecuta.
 * - `limit` (default 50, máx 100) limita cuántos workflows activos se revisan.
 *
 * F0: gating de módulo/vigencia del plan por empresa (con caché por request) y
 * ejecución con actor `SYSTEM` (P1). La sede efectiva es la del workflow (D1).
 */
function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

async function authorize(request: Request) {
  const secret = process.env.CRON_SECRET
  const header = request.headers.get('authorization') ?? ''
  if (secret && header === `Bearer ${secret}`) {
    return { ok: true as const, via: 'cron' as const }
  }

  const session = await auth()
  if (session?.user?.email && isSuperAdminEmail(session.user.email)) {
    return { ok: true as const, via: 'super-admin' as const }
  }

  return { ok: false as const, via: null }
}

export async function GET(request: Request) {
  const authResult = await authorize(request)
  if (!authResult.ok) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const mode = searchParams.get('mode') ?? 'cron'
  const dryRun = searchParams.get('dryRun') !== '0'
  const limitRaw = Number.parseInt(searchParams.get('limit') ?? '', 10)
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 100) : 50

  // F4: recuperación de runs WAITING vencidos (cron de red de seguridad).
  if (mode === 'resume') {
    const runs = await prisma.workflowRun.findMany({
      where: { status: 'WAITING', resumeAt: { lte: new Date() } },
      orderBy: { resumeAt: 'asc' },
      take: limit,
      select: { id: true },
    })
    const results: Array<{ runId: string; ok: boolean; error?: string }> = []
    for (const run of runs) {
      const result = await resumeWorkflowRun({ runId: run.id })
      results.push({ runId: run.id, ok: result.ok, error: result.ok ? undefined : result.error })
    }
    return NextResponse.json({ success: true, mode: 'resume', resumed: results.length, results })
  }

  // F7: limpieza por retención (runs 30d, logs de webhook 7d).
  if (mode === 'cleanup') {
    const runDays = positiveInt(process.env.WORKFLOW_RUN_RETENTION_DAYS, 30)
    const logDays = positiveInt(process.env.WORKFLOW_WEBHOOK_LOG_RETENTION_DAYS, 7)
    const runCutoff = new Date(Date.now() - runDays * 86_400_000)
    const logCutoff = new Date(Date.now() - logDays * 86_400_000)

    const runsDeleted = await prisma.workflowRun.deleteMany({ where: { startedAt: { lt: runCutoff } } })
    const logsDeleted = await prisma.workflowWebhookRequest.deleteMany({ where: { receivedAt: { lt: logCutoff } } })

    return NextResponse.json({
      success: true,
      mode: 'cleanup',
      runDays,
      logDays,
      runsDeleted: runsDeleted.count,
      webhookLogsDeleted: logsDeleted.count,
    })
  }

  // F7/P4: recuperación de RUNNING huérfanos (lease vencido) → RUN_STALE.
  if (mode === 'recover') {
    const stale = await prisma.workflowRun.findMany({
      where: { status: 'RUNNING', leaseExpiresAt: { lt: new Date() } },
      select: { id: true },
      take: limit,
    })
    let recovered = 0
    for (const run of stale) {
      await prisma.workflowRun.update({
        where: { id: run.id },
        data: { status: 'FAILED', errorMessage: 'RUN_STALE', finishedAt: new Date() },
      })
      recovered += 1
    }
    return NextResponse.json({ success: true, mode: 'recover', recovered })
  }

  const workflows = await prisma.workflow.findMany({
    where: { status: 'ACTIVE', triggerJson: { path: ['kind'], equals: 'CRON' } },
    orderBy: { updatedAt: 'asc' },
    take: limit,
  })

  const runs: Array<{ workflowId: string; name: string; ok: boolean; runId?: string; error?: string; dryRun?: boolean }> = []
  const empresaGating = new Map<string, string | null>()
  const actor: WorkflowActor = { kind: 'SYSTEM' }

  const checkEmpresa = async (empresaId: string): Promise<string | null> => {
    if (empresaGating.has(empresaId)) return empresaGating.get(empresaId) ?? null
    try {
      await assertEmpresaPuedeEjecutar({ empresaId })
      empresaGating.set(empresaId, null)
      return null
    } catch (error) {
      const message = error instanceof Error ? error.message : 'EMPRESA_NOT_ALLOWED'
      empresaGating.set(empresaId, message)
      return message
    }
  }

  for (const workflow of workflows) {
    const trigger = parseWorkflowTriggerJson(workflow.triggerJson)
    const expression = (trigger.cronExpression ?? '').trim()
    const now = new Date()
    const due = expression ? matchesCronExpression(expression, now) : false
    const lastRunAt = workflow.lastRunAt?.getTime() ?? 0
    if (!due || now.getTime() - lastRunAt < 60_000) continue

    const gatingError = await checkEmpresa(workflow.empresaId)
    if (gatingError) {
      runs.push({ workflowId: workflow.id, name: workflow.name, ok: false, error: gatingError })
      continue
    }

    if (dryRun) {
      runs.push({ workflowId: workflow.id, name: workflow.name, ok: true, dryRun: true })
      continue
    }

    const sede = resolveRunSede({ workflowSedeId: workflow.sedeId ?? null, actor })
    const dispatched = await dispatchWorkflowRun({
      workflow,
      triggerKind: 'CRON',
      triggerPayload: {},
      actor,
      sedeId: sede.sedeId,
      sedeSource: sede.source,
      triggerMethod: 'CRON',
    })
    // F5: lastRunAt se actualiza al encolar (no al terminar) para no disparar dos veces.
    await prisma.workflow.update({ where: { id: workflow.id }, data: { lastRunAt: new Date() } })
    runs.push({
      workflowId: workflow.id,
      name: workflow.name,
      ok: dispatched.kind === 'queued' ? true : dispatched.result.ok,
      runId: dispatched.kind === 'queued' ? dispatched.runId : dispatched.result.runId,
      error: dispatched.kind === 'queued' ? undefined : dispatched.result.ok ? undefined : dispatched.result.error,
    })
  }

  const executed = runs.filter((item) => !item.dryRun)

  return NextResponse.json({
    success: true,
    dryRun,
    total: runs.length,
    executed: executed.length,
    succeeded: executed.filter((item) => item.ok).length,
    failed: executed.filter((item) => !item.ok).length,
    runs,
  })
}
