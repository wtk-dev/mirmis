import { Queue } from 'bullmq'
import { getRedisConnection } from './redis.js'

export const syncQueue = new Queue('sync', {
  connection: getRedisConnection(),
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  },
})
