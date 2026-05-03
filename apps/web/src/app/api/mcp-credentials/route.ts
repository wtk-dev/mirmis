import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { db } from '@mirmis/db'
import { users, mcpCredentials } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'

export async function GET() {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return NextResponse.json({ keys: [] })

  const keys = await db
    .select()
    .from(mcpCredentials)
    .where(eq(mcpCredentials.userId, user.id))

  return NextResponse.json({
    keys: keys.map((k) => ({
      id: k.id,
      keyPrefix: k.keyPrefix,
      label: k.label,
      lastUsedAt: k.lastUsedAt,
      createdAt: k.createdAt,
      revokedAt: k.revokedAt,
    })),
  })
}

export async function POST(req: Request) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { label } = await req.json()

  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 })

  // Generate secure API key: mirmis_ + 32 random bytes base64url
  const rawKey = `mirmis_${crypto.randomBytes(32).toString('base64url')}`
  const keyPrefix = rawKey.slice(0, 12) // "mirmis_" + 5 chars

  const keyHash = await bcrypt.hash(rawKey, 12)

  const [credential] = await db.insert(mcpCredentials).values({
    userId: user.id,
    keyHash,
    keyPrefix,
    label: label || 'Default',
  }).returning()

  // Return the full key ONCE — never stored in plaintext
  return NextResponse.json({
    key: rawKey,
    credential: {
      id: credential.id,
      keyPrefix: credential.keyPrefix,
      label: credential.label,
      createdAt: credential.createdAt,
    },
  })
}
