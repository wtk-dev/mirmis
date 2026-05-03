'use client'

import { useState } from 'react'
import { formatDistanceToNow } from 'date-fns'
import type { Connection } from '@mirmis/db/schema'

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active: 'bg-green-100 text-green-800',
    pending: 'bg-yellow-100 text-yellow-800',
    error: 'bg-red-100 text-red-800',
    revoked: 'bg-gray-100 text-gray-600',
  }
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colors[status] ?? 'bg-gray-100'}`}>
      {status}
    </span>
  )
}

export function SyncHealthPanel({ connections }: { connections: Connection[] }) {
  const [syncing, setSyncing] = useState<string | null>(null)

  async function triggerSync(connectionId: string) {
    setSyncing(connectionId)
    try {
      await fetch(`/api/connections/${connectionId}/sync`, { method: 'POST' })
    } finally {
      setSyncing(null)
    }
  }

  if (connections.length === 0) {
    return (
      <section className="border rounded-lg p-6">
        <h2 className="font-semibold mb-1">Data sources</h2>
        <p className="text-muted-foreground text-sm">
          No data sources connected yet.{' '}
          <a href="/dashboard/connect" className="underline">
            Connect your first source
          </a>
        </p>
      </section>
    )
  }

  return (
    <section className="border rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold">Data sources</h2>
        <a href="/dashboard/connect" className="text-sm text-primary hover:underline">
          + Add source
        </a>
      </div>
      <div className="space-y-3">
        {connections.map((conn) => (
          <div key={conn.id} className="flex items-center justify-between py-3 border-b last:border-0">
            <div>
              <div className="font-medium text-sm">{conn.displayName}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {conn.updatedAt
                  ? `Last sync ${formatDistanceToNow(new Date(conn.updatedAt), { addSuffix: true })}`
                  : 'Never synced'}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge status={conn.status} />
              {conn.status === 'active' && (
                <button
                  onClick={() => triggerSync(conn.id)}
                  disabled={syncing === conn.id}
                  className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
                >
                  {syncing === conn.id ? 'Syncing…' : 'Sync now'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
