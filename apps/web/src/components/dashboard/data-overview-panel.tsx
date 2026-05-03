import { db } from '@mirmis/db'
import { customerDatabases, users, planLimits } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'

export async function DataOverviewPanel({ userId }: { userId: string }) {
  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return null

  const [customerDb] = await db
    .select()
    .from(customerDatabases)
    .where(eq(customerDatabases.userId, user.id))
    .limit(1)

  const [limits] = await db
    .select()
    .from(planLimits)
    .where(eq(planLimits.plan, user.plan))
    .limit(1)

  if (!customerDb) {
    return (
      <section className="border rounded-lg p-6">
        <h2 className="font-semibold mb-1">Data overview</h2>
        <p className="text-muted-foreground text-sm">No data loaded yet. Connect a source to get started.</p>
      </section>
    )
  }

  const usagePct = limits ? Math.round((customerDb.rowCount / limits.maxRows) * 100) : 0

  return (
    <section className="border rounded-lg p-6">
      <h2 className="font-semibold mb-4">Data overview</h2>
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">Rows stored</span>
          <span className="font-medium">
            {customerDb.rowCount.toLocaleString()}
            {limits ? ` / ${limits.maxRows.toLocaleString()}` : ''}
          </span>
        </div>
        {limits && (
          <div className="w-full bg-muted rounded-full h-2">
            <div
              className={`h-2 rounded-full ${usagePct >= 80 ? 'bg-destructive' : 'bg-primary'}`}
              style={{ width: `${Math.min(usagePct, 100)}%` }}
            />
          </div>
        )}
        {usagePct >= 80 && (
          <p className="text-xs text-destructive">
            You're at {usagePct}% of your row limit.{' '}
            <a href="/dashboard/settings" className="underline">
              Upgrade your plan
            </a>
          </p>
        )}
      </div>
    </section>
  )
}
