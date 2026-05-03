import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { Webhook } from 'svix'
import { db } from '@mirmis/db'
import { users } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'

export async function POST(req: Request) {
  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET
  if (!webhookSecret) return NextResponse.json({ error: 'No webhook secret' }, { status: 500 })

  const headerPayload = await headers()
  const svixId = headerPayload.get('svix-id')
  const svixTimestamp = headerPayload.get('svix-timestamp')
  const svixSignature = headerPayload.get('svix-signature')

  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: 'Missing svix headers' }, { status: 400 })
  }

  const body = await req.text()
  const wh = new Webhook(webhookSecret)

  let event: { type: string; data: Record<string, unknown> }
  try {
    event = wh.verify(body, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as typeof event
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  const { type, data } = event

  if (type === 'user.created') {
    const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    await db.insert(users).values({
      clerkId: data.id as string,
      email: (data.email_addresses as Array<{ email_address: string }>)[0]?.email_address ?? '',
      name: `${data.first_name ?? ''} ${data.last_name ?? ''}`.trim() || null,
      plan: 'growth', // trial starts on growth
      planStatus: 'trialing',
      trialEndsAt,
    }).onConflictDoNothing()
  }

  if (type === 'user.updated') {
    await db.update(users)
      .set({
        email: (data.email_addresses as Array<{ email_address: string }>)[0]?.email_address ?? '',
        name: `${data.first_name ?? ''} ${data.last_name ?? ''}`.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(users.clerkId, data.id as string))
  }

  if (type === 'user.deleted') {
    // Queue async data deletion job — don't delete inline for safety
    await db.update(users)
      .set({ planStatus: 'canceled', updatedAt: new Date() })
      .where(eq(users.clerkId, data.id as string))
  }

  return NextResponse.json({ received: true })
}
