'use client'

import { useEffect } from 'react'
import { useUser } from '@clerk/nextjs'
import { initPostHog, posthog } from '@/lib/posthog'

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoaded } = useUser()

  useEffect(() => {
    initPostHog()
  }, [])

  useEffect(() => {
    if (!isLoaded) return
    if (user) {
      posthog.identify(user.id, {
        email: user.primaryEmailAddress?.emailAddress,
        name: user.fullName,
      })
    } else {
      posthog.reset()
    }
  }, [user, isLoaded])

  return <>{children}</>
}
