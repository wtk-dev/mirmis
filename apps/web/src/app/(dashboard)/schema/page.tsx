import { auth } from '@clerk/nextjs/server'
import { db } from '@mirmis/db'
import { users, schemaProposals } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'
import { SchemaReview } from '@/components/schema-review/schema-review'

export default async function SchemaPage() {
  const { userId } = await auth()
  if (!userId) return null

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return null

  const proposals = await db
    .select()
    .from(schemaProposals)
    .where(eq(schemaProposals.userId, user.id))
    .orderBy(schemaProposals.createdAt)

  const pending = proposals.filter((p) => p.status === 'pending')

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-semibold mb-2">Schema review</h1>
      <p className="text-muted-foreground mb-8">
        Review and confirm the database structure we've proposed for your data.
      </p>
      {pending.length === 0 ? (
        <div className="border rounded-lg p-8 text-center text-muted-foreground">
          No pending schema proposals.{' '}
          <a href="/dashboard/connect" className="underline">
            Connect a data source
          </a>{' '}
          to get started.
        </div>
      ) : (
        <div className="space-y-8">
          {pending.map((proposal) => (
            <SchemaReview key={proposal.id} proposal={proposal} />
          ))}
        </div>
      )}
    </div>
  )
}
