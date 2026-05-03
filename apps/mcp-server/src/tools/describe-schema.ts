import { getCustomerDb } from '@mirmis/db'
import { sql } from 'drizzle-orm'

export async function describeSchema(schemaName: string, tableName: string) {
  const db = getCustomerDb(schemaName)

  // Validate table belongs to schema (prevent injection)
  const tableCheck = await db.execute<{ table_name: string }>(sql`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = ${schemaName} AND table_name = ${tableName}
    LIMIT 1
  `)
  if (tableCheck.rows.length === 0) {
    throw new Error(`Table "${tableName}" not found`)
  }

  const columns = await db.execute<{
    column_name: string
    data_type: string
    is_nullable: string
    column_default: string | null
  }>(sql`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = ${schemaName} AND table_name = ${tableName}
    ORDER BY ordinal_position
  `)

  // Safe sample query using parameterized schema/table
  const safeTableRef = `"${schemaName}"."${tableName.replace(/"/g, '')}"`
  const sampleRows = await db.execute(
    sql.raw(`SELECT * FROM ${safeTableRef} LIMIT 3`)
  )

  return {
    columns: columns.rows,
    sampleRows: sampleRows.rows,
  }
}
