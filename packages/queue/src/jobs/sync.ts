import { db, getCustomerDb } from '@mirmis/db'
import { connections, syncRuns, schemaProposals, customerDatabases } from '@mirmis/db/schema'
import { eq, and } from 'drizzle-orm'
import { decrypt, encrypt } from '@mirmis/db/encryption'
import { getAuthenticatedClient, fetchSpreadsheetData, isTokenExpiringSoon, refreshGoogleToken } from '@mirmis/connectors'
import type { SchemaProposal } from '@mirmis/ai'
import { sql } from 'drizzle-orm'
import crypto from 'crypto'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function runSync({ connectionId, userId }: { connectionId: string; userId: string }) {
  const [connection] = await db.select().from(connections).where(eq(connections.id, connectionId)).limit(1)
  if (!connection) throw new Error(`Connection ${connectionId} not found`)
  if (connection.status === 'revoked') return

  // Refresh token if needed
  let accessToken = decrypt(connection.accessToken!)
  if (isTokenExpiringSoon(connection.tokenExpiresAt)) {
    try {
      const refreshToken = decrypt(connection.refreshToken!)
      const newTokens = await refreshGoogleToken(refreshToken)
      accessToken = newTokens.access_token
      await db.update(connections)
        .set({
          accessToken: encrypt(newTokens.access_token),
          refreshToken: newTokens.refresh_token ? encrypt(newTokens.refresh_token) : connection.refreshToken,
          tokenExpiresAt: newTokens.expiry_date ? new Date(newTokens.expiry_date) : null,
        })
        .where(eq(connections.id, connectionId))
    } catch (err) {
      await db.update(connections)
        .set({ status: 'error', lastError: 'Token refresh failed: ' + (err as Error).message })
        .where(eq(connections.id, connectionId))
      await sendSyncFailureAlert(connection.userId, connection.displayName, 'Token refresh failed')
      throw err
    }
  }

  const [syncRun] = await db.insert(syncRuns).values({
    connectionId,
    userId,
    status: 'running',
  }).returning()

  try {
    const authClient = getAuthenticatedClient(accessToken)

    // Load applied schema
    const [proposal] = await db
      .select()
      .from(schemaProposals)
      .where(and(eq(schemaProposals.connectionId, connectionId), eq(schemaProposals.status, 'applied')))
      .limit(1)

    if (!proposal) throw new Error('No applied schema found')

    const schema = (proposal.confirmedSchema ?? proposal.proposedSchema) as SchemaProposal

    const [customerDb] = await db
      .select()
      .from(customerDatabases)
      .where(eq(customerDatabases.userId, userId))
      .limit(1)

    if (!customerDb) throw new Error('No customer database found')

    const { schemaName } = customerDb
    const db2 = getCustomerDb(schemaName)
    const spreadsheetIds = (connection.config as { spreadsheetIds?: string[] }).spreadsheetIds ?? []

    let rowsAdded = 0
    let rowsUpdated = 0

    for (const spreadsheetId of spreadsheetIds) {
      const ingestionResults = await fetchSpreadsheetData(authClient as Parameters<typeof fetchSpreadsheetData>[0], spreadsheetId)

      for (const result of ingestionResults) {
        const matchingTable = schema.tables.find((t) => t.sourceSheetName === result.sheetName)
        if (!matchingTable) continue

        const safeTableRef = `"${schemaName}"."${matchingTable.proposedTableName}"`

        // Fetch existing hashes
        const existingHashes = await db2.execute<{ _mirmis_row_hash: string }>(
          sql.raw(`SELECT _mirmis_row_hash FROM ${safeTableRef} WHERE _mirmis_row_hash IS NOT NULL`)
        )
        const hashSet = new Set(existingHashes.rows.map((r) => r._mirmis_row_hash))

        for (const row of result.rows) {
          const rowHash = crypto.createHash('md5').update(JSON.stringify(row)).digest('hex')

          if (hashSet.has(rowHash)) continue // unchanged

          const colNames = matchingTable.columns.map((c) => `"${c.proposedColumnName}"`).join(', ')
          const values = matchingTable.columns.map((c) => row[c.sourceColumnName] ?? null)

          const exists = await db2.execute(
            sql.raw(`SELECT 1 FROM ${safeTableRef} WHERE _mirmis_row_hash = '${rowHash}' LIMIT 1`)
          )

          if (exists.rows.length === 0) {
            await db2.execute(sql.raw(
              `INSERT INTO ${safeTableRef} (${colNames}, _mirmis_row_hash, _mirmis_updated_at) VALUES (${values.map((_, i) => `$${i + 1}`).join(', ')}, '${rowHash}', now())`,
            ))
            rowsAdded++
          } else {
            const setClauses = matchingTable.columns.map((c, i) => `"${c.proposedColumnName}" = $${i + 1}`).join(', ')
            await db2.execute(sql.raw(
              `UPDATE ${safeTableRef} SET ${setClauses}, _mirmis_updated_at = now() WHERE _mirmis_row_hash = '${rowHash}'`,
            ))
            rowsUpdated++
          }
        }
      }
    }

    await db.update(syncRuns)
      .set({ status: 'completed', rowsAdded, rowsUpdated, completedAt: new Date() })
      .where(eq(syncRuns.id, syncRun.id))

    await db.update(connections)
      .set({ status: 'active', lastError: null, updatedAt: new Date() })
      .where(eq(connections.id, connectionId))
  } catch (err) {
    await db.update(syncRuns)
      .set({ status: 'failed', errorMessage: (err as Error).message, completedAt: new Date() })
      .where(eq(syncRuns.id, syncRun.id))

    await db.update(connections)
      .set({ status: 'error', lastError: (err as Error).message, updatedAt: new Date() })
      .where(eq(connections.id, connectionId))

    // Check for consecutive failures
    const recentRuns = await db
      .select()
      .from(syncRuns)
      .where(eq(syncRuns.connectionId, connectionId))
      .orderBy(sql`started_at desc`)
      .limit(2)

    const consecutiveFailures = recentRuns.filter((r) => r.status === 'failed').length
    if (consecutiveFailures >= 2) {
      await sendSyncFailureAlert(connection.userId, connection.displayName, (err as Error).message)
    }

    throw err
  }
}

async function sendSyncFailureAlert(userId: string, connectionName: string, errorMessage: string) {
  try {
    const [user] = await db
      .select({ email: (await import('@mirmis/db/schema')).users.email })
      .from((await import('@mirmis/db/schema')).users)
      .where(eq((await import('@mirmis/db/schema')).users.id, userId))
      .limit(1)

    if (!user) return

    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? 'hello@mirmis.com',
      to: user.email,
      subject: `Sync failed: ${connectionName}`,
      html: `<p>Your data source <strong>${connectionName}</strong> failed to sync.</p>
             <p>Error: ${errorMessage}</p>
             <p><a href="${process.env.NEXT_PUBLIC_APP_URL}/dashboard">View dashboard</a></p>`,
    })
  } catch {
    // Don't throw if email fails
  }
}
