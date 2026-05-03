import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db } from '@mirmis/db'
import { users, mcpCredentials } from '@mirmis/db/schema'
import { eq, and } from 'drizzle-orm'

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  await db.update(mcpCredentials)
    .set({ revokedAt: new Date() })
    .where(and(eq(mcpCredentials.id, id), eq(mcpCredentials.userId, user.id)))

  return NextResponse.json({ success: true })
}
