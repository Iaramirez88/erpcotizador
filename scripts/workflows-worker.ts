import 'dotenv/config'
import { Worker, type Job, type ConnectionOptions } from 'bullmq'
import { processWorkflowResumeJob, processWorkflowRunJob } from '../src/lib/workflows/runner'
import type { WorkflowResumeJob, WorkflowRunJob } from '../src/lib/workflows/queue'

function requiredEnv(name: string): string {
  const value = (process.env[name] || '').trim()
  if (!value) throw new Error(`Falta variable de entorno: ${name}`)
  return value
}

const redisUrl = requiredEnv('REDIS_URL')
const concurrency = Math.max(1, Number(process.env.WORKFLOWS_WORKER_CONCURRENCY || 5) || 5)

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

const connection = parseRedisUrlToConnectionOptions(redisUrl)

const worker = new Worker<WorkflowResumeJob>(
  'workflows-resume',
  async (job: Job<WorkflowResumeJob>) => {
    const startedAt = Date.now()
    try {
      await processWorkflowResumeJob(job.data)
      console.log(`[WORKFLOWS-WORKER] resume runId=${job.data.runId} ok durationMs=${Date.now() - startedAt}`)
    } catch (error) {
      console.warn(`[WORKFLOWS-WORKER] resume runId=${job.data.runId} reintentable: ${error instanceof Error ? error.message : error}`)
      throw error
    }
  },
  { connection, concurrency, lockDuration: 5 * 60 * 1000, maxStalledCount: 1 },
)

const runWorker = new Worker<WorkflowRunJob>(
  'workflows-run',
  async (job: Job<WorkflowRunJob>) => {
    const startedAt = Date.now()
    try {
      await processWorkflowRunJob(job.data)
      console.log(`[WORKFLOWS-WORKER] run runId=${job.data.runId} ok durationMs=${Date.now() - startedAt}`)
    } catch (error) {
      console.warn(`[WORKFLOWS-WORKER] run runId=${job.data.runId} reintentable: ${error instanceof Error ? error.message : error}`)
      throw error
    }
  },
  { connection, concurrency, lockDuration: 5 * 60 * 1000, maxStalledCount: 1 },
)

worker.on('ready', () => {
  console.log(`[WORKFLOWS-WORKER] listo (workflows-resume). concurrency=${concurrency}`)
})

worker.on('error', (error: unknown) => {
  console.error('[WORKFLOWS-WORKER] error:', error)
})

worker.on('failed', (job: Job<WorkflowResumeJob> | undefined, error: unknown) => {
  console.error(`[WORKFLOWS-WORKER] job falló id=${job?.id}:`, error instanceof Error ? error.message : error)
})

runWorker.on('ready', () => {
  console.log(`[WORKFLOWS-WORKER] listo (workflows-run). concurrency=${concurrency}`)
})

runWorker.on('error', (error: unknown) => {
  console.error('[WORKFLOWS-WORKER] run error:', error)
})

runWorker.on('failed', (job: Job<WorkflowRunJob> | undefined, error: unknown) => {
  console.error(`[WORKFLOWS-WORKER] run job falló id=${job?.id}:`, error instanceof Error ? error.message : error)
})

async function shutdown() {
  console.log('[WORKFLOWS-WORKER] cerrando...')
  await Promise.all([worker.close(), runWorker.close()])
  process.exit(0)
}

process.on('SIGINT', () => void shutdown())
process.on('SIGTERM', () => void shutdown())
