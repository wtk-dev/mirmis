'use client'

import { useState } from 'react'
import { formatDistanceToNow } from 'date-fns'
import type { McpCredential } from '@mirmis/db/schema'

export function McpCredentialsManager({ activeKeys }: { activeKeys: McpCredential[] }) {
  const [keys, setKeys] = useState(activeKeys)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [label, setLabel] = useState('')
  const [creating, setCreating] = useState(false)
  const [confirmed, setConfirmed] = useState(false)

  async function createKey() {
    setCreating(true)
    try {
      const res = await fetch('/api/mcp-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: label || 'Default' }),
      })
      const data = await res.json()
      if (data.key) {
        setNewKey(data.key)
        setKeys((prev) => [...prev, data.credential])
        setLabel('')
      }
    } finally {
      setCreating(false)
    }
  }

  async function revokeKey(id: string) {
    await fetch(`/api/mcp-credentials/${id}`, { method: 'DELETE' })
    setKeys((prev) => prev.filter((k) => k.id !== id))
  }

  return (
    <section className="border rounded-lg p-6">
      <h2 className="font-semibold mb-4">API keys</h2>

      {newKey && !confirmed && (
        <div className="mb-4 border border-green-200 bg-green-50 rounded-lg p-4">
          <p className="text-sm font-medium text-green-900 mb-2">
            Copy your API key now — it won't be shown again.
          </p>
          <div className="bg-white border rounded px-3 py-2 font-mono text-sm break-all mb-3">
            {newKey}
          </div>
          <button
            onClick={() => {
              navigator.clipboard.writeText(newKey)
              setConfirmed(true)
            }}
            className="text-sm bg-green-700 text-white px-3 py-1.5 rounded hover:opacity-90"
          >
            Copy & confirm
          </button>
        </div>
      )}

      <div className="space-y-2 mb-4">
        {keys.length === 0 ? (
          <p className="text-sm text-muted-foreground">No API keys yet.</p>
        ) : (
          keys.map((key) => (
            <div key={key.id} className="flex items-center justify-between py-2 border-b last:border-0">
              <div>
                <span className="font-mono text-sm">{key.keyPrefix}…</span>
                <span className="text-xs text-muted-foreground ml-2">{key.label}</span>
                {key.lastUsedAt && (
                  <span className="text-xs text-muted-foreground ml-2">
                    · used {formatDistanceToNow(new Date(key.lastUsedAt), { addSuffix: true })}
                  </span>
                )}
              </div>
              <button
                onClick={() => revokeKey(key.id)}
                className="text-xs text-destructive hover:underline"
              >
                Revoke
              </button>
            </div>
          ))
        )}
      </div>

      <div className="flex gap-2">
        <input
          className="border rounded px-3 py-1.5 text-sm flex-1"
          placeholder="Key label (optional)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          onClick={createKey}
          disabled={creating}
          className="bg-primary text-primary-foreground px-4 py-1.5 rounded text-sm font-medium hover:opacity-90 disabled:opacity-50"
        >
          {creating ? 'Creating…' : 'Generate key'}
        </button>
      </div>
    </section>
  )
}
