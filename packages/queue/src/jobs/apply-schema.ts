import { db } from '@mirmis/db'
import { schemaProposals, connections, syncRuns } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'
import { provisionCustomerDatabase, createTableFromSchema, getCustomerDb } from '@mirmis/db'
import { decrypt } from '@mirmis/db/encryption'
import { getAuthenticatedClient, fetchSpreadsheetData, isTokenExpiringSoon, refreshGoogleToken } from '@mirmis/connectors'
import { encrypt } from '@mirmis/db/encryption'
import type { SchemaProposal } from '@mirmis/ai'
import { sql } from 'drizzle-orm'
import crypto from 'crypto'

export async function runApplySchema({
  proposalId,
  userId,
  connectionId,
}: {
  proposalId: string
  userId: string
  connectionId: string
}) {
  const [proposal] = await db
    .select()
    .from(schemaProposals)
    .where(eq(schemaProposals.id, proposalId))
    .limit(1)

  if (!proposal) throw new Error(`Proposal ${proposalId} not found`)
  if (proposal.status !== 'confirmed') throw new Error('Proposal not confirmed')

  const schema = (proposal.confirmedSchema ?? proposal.proposedSchema) as SchemaProposal

  // Provision customer DB schema if needed
  const { schemaName } = await provisionCustomerDatabase(userId)

  // Create tables from confirmed schema
  for (const table of schema.tables) {
    await createTableFromSchema(schemaName, table.proposedTableName, table.columns)
  }

  // Load initial data
  const [connection] = await db.select().from(connections).where(eq(connections.id, connectionId)).limit(1)
  if (!connection) throw new Error('Connection not found')

  let accessToken = decrypt(connection.accessToken!)
  if (isTokenExpiringSoon(connection.tokenExpiresAt)) {
    const refreshToken = decrypt(connection.refreshToken!)
    const newTokens = await refreshGoogleToken(refreshToken)
    accessToken = newTokens.access_token
    await db.update(connections)
      .set({ accessToken: encrypt(newTokens.access_token), updatedAt: new Date() })
      .where(eq(connections.id, connectionId))
  }

  const authClient = getAuthenticatedClient(accessToken)
  const spreadsheetIds = (connection.config as { spreadsheetIds?: string[] }).spreadsheetIds ?? []

  const [syncRun] = await db.insert(syncRuns).values({
    connectionId,
    userId,
    status: 'running',
  }).returning()

  let totalRowsAdded = 0
  try {
    const customerDb = getCustomerDb(schemaName)

    for (const spreadsheetId of spreadsheetIds) {
      const ingestionResults = await fetchSpreadsheetData(authClient as Parameters<typeof fetchSpreadsheetData>[0], spreadsheetId)

      for (const result of ingestionResults) {
        const matchingTable = schema.tables.find((t) => t.sourceSheetName === result.sheetName)
        if (!matchingTable) continue

        const safeTableRef = `"${schemaName}"."${matchingTable.proposedTableName}"`

        for (const row of result.rows) {
          const rowHash = crypto.createHash('md5').update(JSON.stringify(row)).digest('hex')
          const colNames = matchingTable.columns.map((c) => `"${c.proposedColumnName}"`).join(', ')
          const values = matchingTable.columns.map((c) => row[c.sourceColumnName] ?? null)

          await customerDb.execute(sql.raw(
            `INSERT INTO ${safeTableRef} (${colNames}, _mirmis_row_hash, _mirmis_updated_at)
             VALUES (${values.map((_, i) => `$${i + 1}`).join(', ')}, $${values.length + 1}, now())
             ON CONFLICT DO NOTHING`,
          ))
          totalRowsAdded++
        }
      }
    }

    // Mark proposal as applied
    await db.update(schemaProposals)
      .set({ status: 'applied', appliedAt: new Date() })
      .where(eq(schemaProposals.id, proposalId))

    await db.update(syncRuns)
      .set({ status: 'completed', rowsAdded: totalRowsAdded, completedAt: new Date() })
      .where(eq(syncRuns.id, syncRun.id))

    await db.update(connections)
      .set({ status: 'active', updatedAt: new Date() })
      .where(eq(connections.id, connectionId))
  } catch (err) {
    await db.update(syncRuns)
      .set({ status: 'failed', errorMessage: (err as Error).message, completedAt: new Date() })
      .where(eq(syncRuns.id, syncRun.id))
    throw err
  }
}
