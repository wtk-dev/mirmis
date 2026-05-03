import { auth } from '@clerk/nextjs/server'
import { db } from '@mirmis/db'
import { users, connections, planLimits } from '@mirmis/db/schema'
import { eq, count } from 'drizzle-orm'
import { ConnectWizard } from '@/components/onboarding/connect-wizard'

export default async function ConnectPage() {
  const { userId } = await auth()
  if (!userId) return null

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return null

  const [{ value: connectionCount }] = await db
    .select({ value: count() })
    .from(connections)
    .where(eq(connections.userId, user.id))

  const [limits] = await db.select().from(planLimits).where(eq(planLimits.plan, user.plan)).limit(1)
  const atLimit = limits ? connectionCount >= limits.maxConnections : false

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-2xl font-semibold mb-2">Connect a data source</h1>
      <p className="text-muted-foreground mb-8">Read-only access. We never modify your spreadsheets.</p>
      <ConnectWizard atLimit={atLimit} plan={user.plan} />
    </div>
  )
}
