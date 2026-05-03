import { db } from '@mirmis/db'
import { users, customerDatabases, planLimits } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'
import Link from 'next/link'

export async function UpgradePrompt({ userId }: { userId: string }) {
  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user || user.plan !== 'free') return null

  const [customerDb] = await db
    .select()
    .from(customerDatabases)
    .where(eq(customerDatabases.userId, user.id))
    .limit(1)

  const [limits] = await db.select().from(planLimits).where(eq(planLimits.plan, 'free')).limit(1)
  if (!limits || !customerDb) return null

  const usagePct = (customerDb.rowCount / limits.maxRows) * 100
  if (usagePct < 80) return null

  return (
    <section className="border border-amber-200 bg-amber-50 rounded-lg p-6">
      <h3 className="font-semibold text-amber-900">Approaching your free tier limit</h3>
      <p className="text-sm text-amber-800 mt-1">
        You're at {Math.round(usagePct)}% of your 1,000 row limit. Upgrade to keep syncing your
        data.
      </p>
      <Link
        href="/dashboard/settings"
        className="mt-3 inline-block bg-amber-900 text-white px-4 py-2 rounded-md text-sm font-medium hover:opacity-90"
      >
        View upgrade options
      </Link>
    </section>
  )
}
