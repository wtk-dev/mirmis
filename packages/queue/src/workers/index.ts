import { Worker } from 'bullmq'
import { getRedisConnection } from '../redis.js'
import { runInferSchema } from '../jobs/infer-schema.js'
import { runApplySchema } from '../jobs/apply-schema.js'
import { runSync } from '../jobs/sync.js'

const worker = new Worker(
  'sync',
  async (job) => {
    console.log(`[worker] Processing job: ${job.name} (id: ${job.id})`)

    switch (job.name) {
      case 'ingest':
      case 'infer-schema':
        return runInferSchema(job.data)

      case 'apply-schema':
        return runApplySchema(job.data)

      case 'sync':
        return runSync(job.data)

      default:
        throw new Error(`Unknown job: ${job.name}`)
    }
  },
  {
    connection: getRedisConnection(),
    concurrency: 5,
  }
)

worker.on('completed', (job) => {
  console.log(`[worker] Job completed: ${job.name} (id: ${job.id})`)
})

worker.on('failed', (job, err) => {
  console.error(`[worker] Job failed: ${job?.name} (id: ${job?.id})`, err.message)
})

process.on('SIGTERM', async () => {
  await worker.close()
  process.exit(0)
})

console.log('[worker] Started, listening for jobs...')
