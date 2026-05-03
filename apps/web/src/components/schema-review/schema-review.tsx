'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { SchemaProposal as SchemaProposalRecord } from '@mirmis/db/schema'
import type { SchemaProposal, TableSchema } from '@mirmis/ai'

function ConfidenceBadge({ score }: { score: number }) {
  const color = score >= 0.85 ? 'text-green-700 bg-green-100' : score >= 0.6 ? 'text-yellow-700 bg-yellow-100' : 'text-red-700 bg-red-100'
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${color}`}>
      {Math.round(score * 100)}% confidence
    </span>
  )
}

export function SchemaReview({ proposal }: { proposal: SchemaProposalRecord }) {
  const router = useRouter()
  const schema = proposal.proposedSchema as SchemaProposal
  const [tables, setTables] = useState<TableSchema[]>(schema.tables)
  const [submitting, setSubmitting] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const [hasScrolled, setHasScrolled] = useState(false)

  function updateColumn(tableIdx: number, colIdx: number, field: string, value: unknown) {
    setTables((prev) => {
      const next = structuredClone(prev)
      // @ts-expect-error dynamic field update
      next[tableIdx].columns[colIdx][field] = value
      return next
    })
  }

  async function handleConfirm() {
    setSubmitting(true)
    try {
      const res = await fetch(`/api/schema/proposals/${proposal.id}/confirm`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmedSchema: { ...schema, tables } }),
      })
      if (res.ok) router.push('/dashboard/mcp')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="px-6 py-4 bg-muted/50 border-b">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{tables.length} table{tables.length !== 1 ? 's' : ''} proposed</h2>
        </div>
        {schema.overallNotes && (
          <p className="text-sm text-muted-foreground mt-1">{schema.overallNotes}</p>
        )}
      </div>

      <div
        className="max-h-[60vh] overflow-y-auto px-6 py-4 space-y-8"
        onScroll={(e) => {
          const el = e.currentTarget
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) setHasScrolled(true)
        }}
      >
        {tables.map((table, ti) => (
          <div key={ti}>
            <div className="flex items-center gap-3 mb-3">
              <h3 className="font-medium">{table.proposedTableName}</h3>
              <ConfidenceBadge score={table.overallConfidence} />
              <span className="text-xs text-muted-foreground">from: {table.sourceSheetName}</span>
            </div>
            <p className="text-sm text-muted-foreground mb-3">{table.description}</p>
            <div className="border rounded overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Source column</th>
                    <th className="text-left px-3 py-2 font-medium">DB column</th>
                    <th className="text-left px-3 py-2 font-medium">Type</th>
                    <th className="text-left px-3 py-2 font-medium">Nullable</th>
                    <th className="text-left px-3 py-2 font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {table.columns.map((col, ci) => (
                    <tr key={ci} className="border-t">
                      <td className="px-3 py-2 text-muted-foreground font-mono text-xs">{col.sourceColumnName}</td>
                      <td className="px-3 py-2">
                        <input
                          className="border rounded px-2 py-0.5 text-xs font-mono w-full"
                          value={col.proposedColumnName}
                          onChange={(e) => updateColumn(ti, ci, 'proposedColumnName', e.target.value)}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          className="border rounded px-2 py-0.5 text-xs"
                          value={col.postgresType}
                          onChange={(e) => updateColumn(ti, ci, 'postgresType', e.target.value)}
                        >
                          {['text', 'integer', 'numeric', 'boolean', 'timestamptz', 'date', 'jsonb'].map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={col.nullable}
                          onChange={(e) => updateColumn(ti, ci, 'nullable', e.target.checked)}
                        />
                      </td>
                      <td className="px-3 py-2">
                        {col.dataQualityFlags.length > 0 && (
                          <span className="text-xs text-amber-700">{col.dataQualityFlags.join(', ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div className="px-6 py-4 border-t flex items-center justify-between">
        <button
          onClick={() => router.push('/dashboard/connect')}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Start over
        </button>
        <button
          onClick={handleConfirm}
          disabled={!hasScrolled || submitting}
          className="bg-primary text-primary-foreground px-5 py-2 rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-40"
          title={!hasScrolled ? 'Scroll through all tables to enable' : undefined}
        >
          {submitting ? 'Applying schema…' : 'Apply schema'}
        </button>
      </div>
    </div>
  )
}
