import { Queue } from 'bullmq'
import type { ConnectionOptions } from 'bullmq'

/**
 * Colas BullMQ de Workflows (F4/F5), patrón de `src/lib/marketing/queue.ts`.
 *
 * - `workflows-run`: ejecución de un run (webhook/cron/evento encolados).
 * - `workflows-resume`: reanudación de runs `WAITING` con `resumeAt` vencido.
 *
 * `jobId` idempotente: `runId` para run, `runId:resumeAt` para resume.
 */

export type WorkflowRunJob = {
  runId: string
  empresaId: string
  payload: Record<string, unknown>
  triggerQuery?: Record<string, string>
  triggerHeaders?: Record<string, string>
  triggerMethod?: string | null
  sedeId?: string | null
  sedeSource?: 'WORKFLOW' | 'USER' | 'SYSTEM' | 'NONE'
}
export type WorkflowResumeJob = { runId: string; empresaId: string }

function getRedisUrl(): string {
  return (process.env.REDIS_URL || '').trim()
}

export function isWorkflowQueueEnabled(): boolean {
  return Boolean(getRedisUrl())
}

function parseRedisUrlToConnectionOptions(url: string): ConnectionOptions {
  const u = new URL(url)
  const isTls = u.protocol === 'rediss:'
  const port = u.port ? Number(u.port) : 6379
  const username = u.username ? decodeURIComponent(u.username) : undefined
  const password = u.password ? decodeURIComponent(u.password) : undefined
  const db = u.pathname && u.pathname !== '/' ? Number(u.pathname.replace('/', '')) : undefined

  return {
    host: u.hostname,
    port,
    username,
    password,
    db: Number.isFinite(db as number) ? (db as number) : undefined,
    tls: isTls ? {} : undefined,
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
  }
}

function getConnection(): ConnectionOptions {
  const url = getRedisUrl()
  if (!url) throw new Error('Falta REDIS_URL para usar las colas de workflows')
  return parseRedisUrlToConnectionOptions(url)
}

let _runQueue: Queue | null = null
let _resumeQueue: Queue | null = null

export function getWorkflowRunQueue(): Queue {
  if (_runQueue) return _runQueue
  _runQueue = new Queue('workflows-run', {
    connection: getConnection(),
    defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: 500, removeOnFail: 2000 },
  })
  return _runQueue
}

export function getWorkflowResumeQueue(): Queue {
  if (_resumeQueue) return _resumeQueue
  _resumeQueue = new Queue('workflows-resume', {
    connection: getConnection(),
    defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 2000 }, removeOnComplete: 500, removeOnFail: 2000 },
  })
  return _resumeQueue
}

export async function enqueueWorkflowRun(job: WorkflowRunJob): Promise<void> {
  const queue = getWorkflowRunQueue()
  await queue.add('run', job, { jobId: job.runId })
}

export async function enqueueWorkflowResume(job: WorkflowResumeJob, delayMs: number): Promise<void> {
  const queue = getWorkflowResumeQueue()
  await queue.add('resume', job, { jobId: `${job.runId}:${delayMs}`, delay: Math.max(0, delayMs) })
}
