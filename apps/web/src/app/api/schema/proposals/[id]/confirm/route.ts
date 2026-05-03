import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db } from '@mirmis/db'
import { users, schemaProposals } from '@mirmis/db/schema'
import { eq, and } from 'drizzle-orm'
import { syncQueue } from '@mirmis/queue'

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json()
  const { confirmedSchema } = body

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  const [proposal] = await db
    .select()
    .from(schemaProposals)
    .where(and(eq(schemaProposals.id, id), eq(schemaProposals.userId, user.id)))
    .limit(1)

  if (!proposal) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (proposal.status !== 'pending') {
    return NextResponse.json({ error: 'Already processed' }, { status: 409 })
  }

  await db.update(schemaProposals)
    .set({ status: 'confirmed', confirmedSchema, updatedAt: new Date() })
    .where(eq(schemaProposals.id, id))

  await syncQueue.add('apply-schema', {
    proposalId: id,
    userId: user.id,
    connectionId: proposal.connectionId,
  })

  return NextResponse.json({ success: true })
}
