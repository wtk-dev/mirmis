import { auth } from '@clerk/nextjs/server'
import { db } from '@mirmis/db'
import { connections, syncRuns, customerDatabases } from '@mirmis/db/schema'
import { eq, desc } from 'drizzle-orm'
import { SyncHealthPanel } from '@/components/dashboard/sync-health-panel'
import { DataOverviewPanel } from '@/components/dashboard/data-overview-panel'
import { McpEndpointPanel } from '@/components/dashboard/mcp-endpoint-panel'
import { UpgradePrompt } from '@/components/dashboard/upgrade-prompt'

export default async function DashboardPage() {
  const { userId } = await auth()
  if (!userId) return null

  const userConnections = await db
    .select()
    .from(connections)
    .where(eq(connections.userId, userId))
    .orderBy(desc(connections.createdAt))

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Your data sources and sync health</p>
      </div>

      <SyncHealthPanel connections={userConnections} />
      <DataOverviewPanel userId={userId} />
      <McpEndpointPanel userId={userId} />
      <UpgradePrompt userId={userId} />
    </div>
  )
}
