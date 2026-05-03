import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db } from '@mirmis/db'
import { users, connections } from '@mirmis/db/schema'
import { eq, desc } from 'drizzle-orm'

export async function GET() {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return NextResponse.json({ connections: [] })

  const userConnections = await db
    .select()
    .from(connections)
    .where(eq(connections.userId, user.id))
    .orderBy(desc(connections.createdAt))

  // Strip sensitive fields
  return NextResponse.json({
    connections: userConnections.map((c) => ({
      id: c.id,
      sourceType: c.sourceType,
      displayName: c.displayName,
      status: c.status,
      lastError: c.lastError,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  })
}
