import { Queue } from 'bullmq'
import type { ConnectionOptions } from 'bullmq'
import type { RealtimeNotificationPayload } from '@/lib/notification-realtime'

export type NotificationWebPushJob = {
  payloads: RealtimeNotificationPayload[]
}

function getRedisUrl(): string {
  return (process.env.REDIS_URL || '').trim()
}

export function isNotificationQueueEnabled(): boolean {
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
  if (!url) throw new Error('Falta REDIS_URL para usar la cola de notificaciones')
  return parseRedisUrlToConnectionOptions(url)
}

let _queue: Queue | null = null

export function getNotificationQueue(): Queue {
  if (_queue) return _queue
  _queue = new Queue('notifications', {
    connection: getConnection(),
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: true,
      removeOnFail: 500,
    },
  })
  return _queue
}

export async function enqueueWebPushNotifications(payloads: RealtimeNotificationPayload[]): Promise<void> {
  if (!payloads.length) return
  const queue = getNotificationQueue()
  await queue.add('web-push', { payloads })
}
