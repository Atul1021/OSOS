import { randomUUID } from 'node:crypto'

export type JobStatus = 'queued' | 'running' | 'completed' | 'failed'

export interface BackgroundJobRecord<T = unknown> {
  id: string
  name: string
  status: JobStatus
  driver: 'redis-ready' | 'in-process'
  createdAt: string
  completedAt?: string
  result?: T
  error?: string
}

const jobRegistry = new Map<string, BackgroundJobRecord>()

/**
 * Enqueues an async background task (bulk CSV import, MIS export, VSK sync).
 * Uses in-process execution locally while exposing a Redis/BullMQ-compatible interface.
 */
export function enqueueBackgroundJob<T>(
  name: string,
  handler: () => Promise<T>,
): BackgroundJobRecord<T> {
  const record: BackgroundJobRecord<T> = {
    id: randomUUID(),
    name,
    status: 'queued',
    driver: process.env.REDIS_URL?.trim() ? 'redis-ready' : 'in-process',
    createdAt: new Date().toISOString(),
  }
  jobRegistry.set(record.id, record)

  queueMicrotask(async () => {
    record.status = 'running'
    try {
      record.result = await handler()
      record.status = 'completed'
      record.completedAt = new Date().toISOString()
    } catch (err) {
      record.status = 'failed'
      record.error = err instanceof Error ? err.message : 'Job failed'
      record.completedAt = new Date().toISOString()
    }
  })

  return record
}

export function getBackgroundJob(id: string): BackgroundJobRecord | undefined {
  return jobRegistry.get(id)
}
