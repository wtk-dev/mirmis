import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db } from '@mirmis/db'
import { users, connections } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'
import { exchangeGoogleCode } from '@mirmis/connectors'
import { encrypt } from '@mirmis/db/encryption'
import { syncQueue } from '@mirmis/queue'

export async function GET(req: Request) {
  const { userId } = await auth()
  if (!userId) return NextResponse.redirect(new URL('/sign-in', req.url))

  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const error = url.searchParams.get('error')

  if (error || !code) {
    return NextResponse.redirect(new URL('/dashboard/connect?error=oauth_denied', req.url))
  }

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return NextResponse.redirect(new URL('/sign-in', req.url))

  const tokens = await exchangeGoogleCode(code)

  const [connection] = await db.insert(connections).values({
    userId: user.id,
    sourceType: 'google_sheets',
    displayName: 'Google Sheets',
    config: {},
    accessToken: encrypt(tokens.access_token),
    refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
    tokenExpiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
    status: 'pending',
  }).returning()

  // Enqueue ingestion job
  await syncQueue.add('ingest', { connectionId: connection.id, userId: user.id })

  return NextResponse.redirect(new URL('/dashboard/connect?step=select', req.url))
}
