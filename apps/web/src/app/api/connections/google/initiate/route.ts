import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db } from '@mirmis/db'
import { users, connections, planLimits } from '@mirmis/db/schema'
import { eq, count } from 'drizzle-orm'
import { buildGoogleOAuthUrl } from '@mirmis/connectors'

export async function POST() {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Check connection limit
  const [{ value: connectionCount }] = await db
    .select({ value: count() })
    .from(connections)
    .where(eq(connections.userId, user.id))

  const [limits] = await db.select().from(planLimits).where(eq(planLimits.plan, user.plan)).limit(1)
  if (limits && connectionCount >= limits.maxConnections) {
    return NextResponse.json(
      { error: 'CONNECTION_LIMIT_REACHED', upgradeUrl: '/dashboard/settings?tab=billing' },
      { status: 403 }
    )
  }

  const { url, state } = buildGoogleOAuthUrl()
  // state is embedded in URL — Google will echo it back in callback
  return NextResponse.json({ url })
}
