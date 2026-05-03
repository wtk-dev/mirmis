'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Props {
  atLimit: boolean
  plan: string
}

export function ConnectWizard({ atLimit, plan }: Props) {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function initiateGoogleOAuth() {
    setLoading(true)
    try {
      const res = await fetch('/api/connections/google/initiate', { method: 'POST' })
      const data = await res.json()
      if (data.error === 'CONNECTION_LIMIT_REACHED') {
        router.push('/dashboard/settings?tab=billing')
        return
      }
      if (data.url) {
        window.location.href = data.url
      }
    } finally {
      setLoading(false)
    }
  }

  if (atLimit) {
    return (
      <div className="border rounded-lg p-6 text-center">
        <p className="text-muted-foreground mb-4">
          You've reached the connection limit for your <strong>{plan}</strong> plan.
        </p>
        <a
          href="/dashboard/settings?tab=billing"
          className="bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:opacity-90 inline-block"
        >
          Upgrade to add more sources
        </a>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <button
        onClick={initiateGoogleOAuth}
        disabled={loading}
        className="w-full border rounded-lg p-6 text-left hover:bg-accent/50 transition-colors disabled:opacity-50 flex items-center gap-4"
      >
        <div className="w-10 h-10 bg-muted rounded-md flex items-center justify-center text-lg">
          G
        </div>
        <div>
          <div className="font-medium">Google Sheets</div>
          <div className="text-sm text-muted-foreground">
            {loading ? 'Redirecting to Google…' : 'Connect your spreadsheets'}
          </div>
        </div>
      </button>

      <div className="border rounded-lg p-6 opacity-50 cursor-not-allowed flex items-center gap-4">
        <div className="w-10 h-10 bg-muted rounded-md flex items-center justify-center text-lg">N</div>
        <div>
          <div className="font-medium">Notion</div>
          <div className="text-sm text-muted-foreground">Coming soon</div>
        </div>
      </div>

      <div className="border rounded-lg p-6 opacity-50 cursor-not-allowed flex items-center gap-4">
        <div className="w-10 h-10 bg-muted rounded-md flex items-center justify-center text-lg">H</div>
        <div>
          <div className="font-medium">HubSpot</div>
          <div className="text-sm text-muted-foreground">Coming soon</div>
        </div>
      </div>
    </div>
  )
}
