import { getCustomerDb } from '@mirmis/db'
import { sql } from 'drizzle-orm'

export async function getRecentChanges(
  schemaName: string,
  tableName: string,
  limit: number = 20,
) {
  const db = getCustomerDb(schemaName)

  // Validate table belongs to schema
  const tableCheck = await db.execute<{ table_name: string }>(sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = ${schemaName} AND table_name = ${tableName}
    LIMIT 1
  `)
  if (tableCheck.rows.length === 0) {
    throw new Error(`Table "${tableName}" not found`)
  }

  // Check if _mirmis_updated_at column exists (added by sync engine)
  const hasUpdatedAt = await db.execute<{ column_name: string }>(sql`
    SELECT column_name FROM information_schema.columns
    WHERE table_schema = ${schemaName}
      AND table_name = ${tableName}
      AND column_name = '_mirmis_updated_at'
    LIMIT 1
  `)

  const safeTableRef = `"${schemaName}"."${tableName.replace(/"/g, '')}"`
  const safeLimit = Math.min(Math.max(1, limit), 100)

  if (hasUpdatedAt.rows.length > 0) {
    const result = await db.execute(
      sql.raw(`SELECT * FROM ${safeTableRef} ORDER BY _mirmis_updated_at DESC LIMIT ${safeLimit}`)
    )
    return result.rows
  }

  // Fallback: return last N rows
  const result = await db.execute(
    sql.raw(`SELECT * FROM ${safeTableRef} LIMIT ${safeLimit}`)
  )
  return result.rows
}
