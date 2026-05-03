import { getCustomerDb } from '@mirmis/db'
import { sql } from 'drizzle-orm'

export async function listTables(schemaName: string) {
  const db = getCustomerDb(schemaName)
  const result = await db.execute<{ table_name: string; row_count: string }>(sql`
    SELECT
      t.table_name,
      COALESCE(s.n_live_tup, 0)::text AS row_count
    FROM information_schema.tables t
    LEFT JOIN pg_stat_user_tables s
      ON s.schemaname = ${schemaName}
      AND s.relname = t.table_name
    WHERE t.table_schema = ${schemaName}
      AND t.table_type = 'BASE TABLE'
    ORDER BY t.table_name
  `)

  return result.rows.map((r) => ({
    name: r.table_name,
    rowCount: parseInt(r.row_count, 10),
  }))
}
