import { db } from '@mirmis/db'
import { mcpCredentials, users } from '@mirmis/db/schema'
import { eq, isNull } from 'drizzle-orm'
import Link from 'next/link'

export async function McpEndpointPanel({ userId }: { userId: string }) {
  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return null

  const keys = await db
    .select()
    .from(mcpCredentials)
    .where(eq(mcpCredentials.userId, user.id))

  const activeKeys = keys.filter((k) => !k.revokedAt)
  const mcpUrl = `${process.env.NEXT_PUBLIC_APP_URL}/mcp`

  return (
    <section className="border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold">MCP endpoint</h2>
        <Link href="/dashboard/mcp" className="text-sm text-primary hover:underline">
          Manage keys
        </Link>
      </div>
      <div className="bg-muted rounded-md px-3 py-2 font-mono text-sm mb-4 break-all">{mcpUrl}</div>
      {activeKeys.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No API keys yet.{' '}
          <Link href="/dashboard/mcp" className="underline">
            Generate your first key
          </Link>{' '}
          to connect AI tools.
        </p>
      ) : (
        <div className="text-sm text-muted-foreground">
          {activeKeys.length} active key{activeKeys.length !== 1 ? 's' : ''}
          {activeKeys[0]?.lastUsedAt && (
            <> · Last used {new Date(activeKeys[0].lastUsedAt).toLocaleDateString()}</>
          )}
        </div>
      )}
    </section>
  )
}
