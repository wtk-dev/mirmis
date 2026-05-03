import type { ConnectionOptions } from 'bullmq'

let connectionOptions: ConnectionOptions | null = null

export function getRedisConnection(): ConnectionOptions {
  if (connectionOptions) return connectionOptions

  const url = process.env.REDIS_URL
  if (!url) throw new Error('REDIS_URL environment variable is required')

  const parsed = new URL(url)
  connectionOptions = {
    host: parsed.hostname,
    port: parseInt(parsed.port, 10) || 6379,
    password: parsed.password || undefined,
    tls: parsed.protocol === 'rediss:' ? {} : undefined,
  }

  return connectionOptions
}
