import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { sql } from 'drizzle-orm'
import { db as metadataDb } from './metadata.js'
import { customerDatabases } from './schema.js'
import { nanoid } from 'nanoid'

const clientCache = new Map<string, ReturnType<typeof drizzle>>()

export function getCustomerDb(schemaName: string) {
  const cached = clientCache.get(schemaName)
  if (cached) return cached

  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL not set')

  const client = postgres(process.env.DATABASE_URL, {
    max: 5,
    // Set search_path to customer schema
    connection: { search_path: schemaName },
  })
  const db = drizzle(client)
  clientCache.set(schemaName, db)
  return db
}

export async function provisionCustomerDatabase(userId: string): Promise<{ schemaName: string }> {
  // Check if already provisioned
  const existing = await metadataDb
    .select()
    .from(customerDatabases)
    .where(sql`user_id = ${userId}`)
    .limit(1)

  if (existing.length > 0) {
    return { schemaName: existing[0].schemaName }
  }

  const schemaName = `cust_${nanoid(8).toLowerCase().replace(/[^a-z0-9]/g, 'x')}`

  // Create the schema in Supabase
  const adminClient = postgres(process.env.DATABASE_URL!)
  await adminClient`CREATE SCHEMA IF NOT EXISTS ${adminClient(schemaName)}`
  await adminClient.end()

  // Record in metadata DB
  await metadataDb.insert(customerDatabases).values({
    userId,
    schemaName,
    connectionString: process.env.DATABASE_URL!,
  })

  return { schemaName }
}

export async function createTableFromSchema(
  schemaName: string,
  tableName: string,
  columns: Array<{
    proposedColumnName: string
    postgresType: string
    nullable: boolean
    isPrimaryKey: boolean
  }>
) {
  const db = getCustomerDb(schemaName)

  const colDefs = columns.map((col) => {
    const base = `"${col.proposedColumnName}" ${col.postgresType}`
    const nullability = col.nullable ? '' : ' NOT NULL'
    const pk = col.isPrimaryKey ? ' PRIMARY KEY' : ''
    return base + nullability + pk
  })

  // Add mirmis tracking columns
  colDefs.push('"_mirmis_row_hash" text')
  colDefs.push('"_mirmis_updated_at" timestamptz DEFAULT now()')

  const safeTableRef = `"${schemaName}"."${tableName.replace(/"/g, '')}"`
  await db.execute(
    sql.raw(`CREATE TABLE IF NOT EXISTS ${safeTableRef} (${colDefs.join(', ')})`)
  )
}
