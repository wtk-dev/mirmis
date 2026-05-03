/**
 * Scheduler — runs hourly via Railway cron.
 * Enqueues sync jobs for connections that are due.
 */
import { db } from '@mirmis/db'
import { connections, users, planLimits, syncRuns } from '@mirmis/db/schema'
import { eq, and, lt, or, isNull } from 'drizzle-orm'
import { sql } from 'drizzle-orm'
import { syncQueue } from './index.js'

async function scheduleSync() {
  console.log('[scheduler] Running sync scheduler...')

  const activeConnections = await db
    .select({
      connection: connections,
      plan: users.plan,
    })
    .from(connections)
    .innerJoin(users, eq(users.id, connections.userId))
    .where(eq(connections.status, 'active'))

  let enqueued = 0
  for (const { connection, plan } of activeConnections) {
    const [limits] = await db.select().from(planLimits).where(eq(planLimits.plan, plan)).limit(1)
    if (!limits) continue

    const freqMs = limits.syncFrequencyHours * 60 * 60 * 1000
    const dueAfter = new Date(Date.now() - freqMs)

    // Check last sync time
    const lastSync = await db
      .select({ startedAt: syncRuns.startedAt })
      .from(syncRuns)
      .where(eq(syncRuns.connectionId, connection.id))
      .orderBy(sql`started_at desc`)
      .limit(1)

    const isDue = lastSync.length === 0 || lastSync[0].startedAt < dueAfter

    if (isDue) {
      await syncQueue.add('sync', { connectionId: connection.id, userId: connection.userId })
      enqueued++
    }
  }

  console.log(`[scheduler] Enqueued ${enqueued} sync jobs`)
}

scheduleSync().then(() => process.exit(0)).catch((err) => {
  console.error('[scheduler] Error:', err)
  process.exit(1)
})
