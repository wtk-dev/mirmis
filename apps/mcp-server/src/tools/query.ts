import { getCustomerDb } from '@mirmis/db'
import { sql } from 'drizzle-orm'
import { nlToSql } from '../nl-to-sql.js'
import { describeSchema } from './describe-schema.js'
import { listTables } from './list-tables.js'

export async function queryData(
  schemaName: string,
  question: string,
  tableName?: string,
) {
  const db = getCustomerDb(schemaName)

  // Build schema definition for NL-to-SQL prompt
  const tables = tableName
    ? [{ name: tableName, rowCount: 0 }]
    : await listTables(schemaName)

  const schemaParts: string[] = []
  for (const table of tables.slice(0, 10)) { // cap at 10 tables
    try {
      const { columns } = await describeSchema(schemaName, table.name)
      const colDefs = columns
        .map((c) => `  ${c.column_name} ${c.data_type}${c.is_nullable === 'NO' ? ' NOT NULL' : ''}`)
        .join(',\n')
      schemaParts.push(`TABLE ${schemaName}.${table.name} (\n${colDefs}\n)`)
    } catch { /* skip tables we can't describe */ }
  }

  const schemaDef = schemaParts.join('\n\n')

  const { sql: querySql, cached } = await nlToSql(question, schemaName, schemaDef)

  // Execute with timeout
  const result = await Promise.race([
    db.execute(sql.raw(querySql)),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Query timeout (10s)')), 10_000)
    ),
  ])

  return {
    rows: result.rows,
    rowCount: result.rows.length,
    sql: querySql,
    cached,
  }
}
