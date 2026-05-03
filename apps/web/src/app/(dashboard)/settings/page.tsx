import { auth, currentUser } from '@clerk/nextjs/server'
import { db } from '@mirmis/db'
import { users } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'

export default async function SettingsPage() {
  const { userId } = await auth()
  if (!userId) return null

  const clerkUser = await currentUser()
  const [user] = await db.select().from(users).where(eq(users.clerkId, userId)).limit(1)
  if (!user) return null

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <h1 className="text-2xl font-semibold">Settings</h1>

      {/* Account */}
      <section className="border rounded-lg p-6">
        <h2 className="font-semibold mb-4">Account</h2>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Name</span>
            <span>{clerkUser?.fullName ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Email</span>
            <span>{clerkUser?.primaryEmailAddress?.emailAddress ?? '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Plan</span>
            <span className="capitalize font-medium">{user.plan}</span>
          </div>
        </div>
      </section>

      {/* Billing */}
      <section className="border rounded-lg p-6">
        <h2 className="font-semibold mb-4">Billing</h2>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium capitalize">{user.plan} plan</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Status: {user.planStatus}
              </div>
            </div>
            {user.stripeCustomerId && (
              <form action="/api/stripe/portal" method="POST">
                <button
                  type="submit"
                  className="text-sm border px-3 py-1.5 rounded hover:bg-accent"
                >
                  Manage subscription
                </button>
              </form>
            )}
          </div>
          {user.plan === 'free' && (
            <div className="pt-2 border-t">
              <p className="text-sm text-muted-foreground mb-3">Upgrade to sync more data and add more sources.</p>
              <div className="flex gap-2">
                <form action="/api/stripe/checkout" method="POST">
                  <input type="hidden" name="plan" value="starter" />
                  <button type="submit" className="text-sm border px-3 py-1.5 rounded hover:bg-accent">
                    Starter — $49/mo
                  </button>
                </form>
                <form action="/api/stripe/checkout" method="POST">
                  <input type="hidden" name="plan" value="growth" />
                  <button type="submit" className="text-sm bg-primary text-primary-foreground px-3 py-1.5 rounded hover:opacity-90">
                    Growth — $99/mo
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Danger zone */}
      <section className="border border-destructive/30 rounded-lg p-6">
        <h2 className="font-semibold text-destructive mb-4">Danger zone</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Permanently delete your account and all associated data. This cannot be undone.
        </p>
        <a
          href="/api/account/delete"
          className="text-sm text-destructive border border-destructive px-3 py-1.5 rounded hover:bg-destructive/5"
          onClick={(e) => {
            const confirmed = window.prompt('Type DELETE to confirm account deletion')
            if (confirmed !== 'DELETE') e.preventDefault()
          }}
        >
          Delete my account
        </a>
      </section>
    </div>
  )
}
