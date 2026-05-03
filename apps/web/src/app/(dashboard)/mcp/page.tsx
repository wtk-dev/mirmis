import { auth } from '@clerk/nextjs/server'
import { db } from '@mirmis/db'
import { users, mcpCredentials } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'
import { McpCredentialsManager } from '@/components/dashboard/mcp-credentials-manager'

export default async function McpPage() {
  const { userId } = await auth()
  if (!userId) return null

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return null

  const keys = await db
    .select()
    .from(mcpCredentials)
    .where(eq(mcpCredentials.userId, user.id))

  const activeKeys = keys.filter((k) => !k.revokedAt)
  const mcpUrl = `${process.env.NEXT_PUBLIC_APP_URL}/mcp`

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-semibold mb-2">MCP endpoint</h1>
      <p className="text-muted-foreground mb-8">
        Connect your data to Cursor, Claude Desktop, or ChatGPT using the Model Context Protocol.
      </p>

      <section className="border rounded-lg p-6 mb-6">
        <h2 className="font-semibold mb-3">Your MCP URL</h2>
        <div className="bg-muted rounded-md px-3 py-2 font-mono text-sm break-all">{mcpUrl}</div>
      </section>

      <McpCredentialsManager activeKeys={activeKeys} />

      <section className="border rounded-lg p-6 mt-6">
        <h2 className="font-semibold mb-3">How to connect</h2>
        <div className="space-y-4 text-sm text-muted-foreground">
          <div>
            <strong className="text-foreground">Cursor</strong>
            <pre className="bg-muted rounded p-3 mt-2 text-xs overflow-x-auto">{JSON.stringify({
              mcpServers: {
                mirmis: {
                  url: mcpUrl,
                  headers: { Authorization: 'Bearer YOUR_API_KEY' }
                }
              }
            }, null, 2)}</pre>
          </div>
          <div>
            <strong className="text-foreground">Claude Desktop</strong>
            <pre className="bg-muted rounded p-3 mt-2 text-xs overflow-x-auto">{JSON.stringify({
              mcpServers: {
                mirmis: {
                  command: 'npx',
                  args: ['-y', '@modelcontextprotocol/server-sse', mcpUrl],
                  env: { MIRMIS_API_KEY: 'YOUR_API_KEY' }
                }
              }
            }, null, 2)}</pre>
          </div>
        </div>
      </section>
    </div>
  )
}
