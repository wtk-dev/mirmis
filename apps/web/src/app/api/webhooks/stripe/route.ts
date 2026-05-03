import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import Stripe from 'stripe'
import { db } from '@mirmis/db'
import { users } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)

const planByPriceId: Record<string, 'starter' | 'growth' | 'business'> = {
  [process.env.STRIPE_PRICE_STARTER!]: 'starter',
  [process.env.STRIPE_PRICE_GROWTH!]: 'growth',
  [process.env.STRIPE_PRICE_BUSINESS!]: 'business',
}

export async function POST(req: Request) {
  const body = await req.text()
  const headerPayload = await headers()
  const sig = headerPayload.get('stripe-signature')

  if (!sig) return NextResponse.json({ error: 'No signature' }, { status: 400 })

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object as Stripe.Checkout.Session
    const clerkId = session.metadata?.clerkId
    const priceId = session.metadata?.priceId
    if (!clerkId || !priceId) return NextResponse.json({ received: true })

    const plan = planByPriceId[priceId]
    if (!plan) return NextResponse.json({ received: true })

    await db.update(users)
      .set({
        plan,
        planStatus: 'active',
        stripeCustomerId: session.customer as string,
        stripeSubscriptionId: session.subscription as string,
        trialEndsAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.clerkId, clerkId))
  }

  if (event.type === 'customer.subscription.updated') {
    const sub = event.data.object as Stripe.Subscription
    const priceId = sub.items.data[0]?.price.id
    const plan = priceId ? planByPriceId[priceId] : undefined
    const status = sub.status === 'active' ? 'active'
      : sub.status === 'past_due' ? 'past_due'
      : sub.status === 'canceled' ? 'canceled'
      : sub.status === 'trialing' ? 'trialing'
      : 'active'

    await db.update(users)
      .set({
        ...(plan ? { plan } : {}),
        planStatus: status,
        updatedAt: new Date(),
      })
      .where(eq(users.stripeSubscriptionId, sub.id))
  }

  if (event.type === 'customer.subscription.deleted') {
    const sub = event.data.object as Stripe.Subscription
    await db.update(users)
      .set({ plan: 'free', planStatus: 'canceled', updatedAt: new Date() })
      .where(eq(users.stripeSubscriptionId, sub.id))
  }

  return NextResponse.json({ received: true })
}
