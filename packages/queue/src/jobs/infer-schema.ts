import { db } from '@mirmis/db'
import { connections, schemaProposals, syncRuns } from '@mirmis/db/schema'
import { eq } from 'drizzle-orm'
import { decrypt } from '@mirmis/db/encryption'
import { getAuthenticatedClient, fetchSpreadsheetData, isTokenExpiringSoon, refreshGoogleToken } from '@mirmis/connectors'
import { encrypt } from '@mirmis/db/encryption'
import { inferSchema } from '@mirmis/ai'

export async function runInferSchema({ connectionId, userId }: { connectionId: string; userId: string }) {
  const [connection] = await db
    .select()
    .from(connections)
    .where(eq(connections.id, connectionId))
    .limit(1)

  if (!connection) throw new Error(`Connection ${connectionId} not found`)

  // Refresh token if needed
  let accessToken = decrypt(connection.accessToken!)
  if (isTokenExpiringSoon(connection.tokenExpiresAt)) {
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
  }

  const authClient = getAuthenticatedClient(accessToken, connection.refreshToken ? decrypt(connection.refreshToken) : undefined)

  // Get list of spreadsheets from config
  const spreadsheetIds = (connection.config as { spreadsheetIds?: string[] }).spreadsheetIds ?? []
  if (spreadsheetIds.length === 0) {
    throw new Error('No spreadsheet IDs in connection config')
  }

  const allIngestionResults = []
  for (const spreadsheetId of spreadsheetIds) {
    const results = await fetchSpreadsheetData(authClient as Parameters<typeof fetchSpreadsheetData>[0], spreadsheetId)
    allIngestionResults.push(...results)
  }

  const { proposal, inputTokens, outputTokens } = await inferSchema(allIngestionResults)

  await db.insert(schemaProposals).values({
    connectionId,
    userId,
    proposedSchema: proposal,
    status: 'pending',
  })

  // Update connection status
  await db.update(connections)
    .set({ status: 'active', updatedAt: new Date() })
    .where(eq(connections.id, connectionId))

  return { tableCount: proposal.tables.length, inputTokens, outputTokens }
}
