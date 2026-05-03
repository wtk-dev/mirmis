import Anthropic from '@anthropic-ai/sdk'
import { LRUCache } from 'lru-cache'
import { Parser } from 'node-sql-parser'
import crypto from 'crypto'

const client = new Anthropic()
const parser = new Parser()
const cache = new LRUCache<string, string>({ max: 500, ttl: 1000 * 60 * 60 })

const FORBIDDEN_STATEMENTS = ['insert', 'update', 'delete', 'drop', 'truncate', 'create', 'alter', 'grant', 'revoke']

export async function nlToSql(
  question: string,
  schemaName: string,
  schemaDef: string,
): Promise<{ sql: string; cached: boolean }> {
  const cacheKey = crypto
    .createHash('sha256')
    .update(`${question}::${schemaName}::${schemaDef}`)
    .digest('hex')

  const cached = cache.get(cacheKey)
  if (cached) return { sql: cached, cached: true }

  const message = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 512,
    system: `You are a SQL expert. Generate a PostgreSQL SELECT query to answer the user's question.
Rules:
- Use schema prefix "${schemaName}." before every table name
- ONLY generate SELECT statements — never INSERT, UPDATE, DELETE, DROP, etc.
- Do not include any LIMIT clause — it will be added automatically
- Return ONLY the SQL query, no explanation, no markdown
- If the question cannot be answered with the available schema, return: SELECT 'Unable to answer: <reason>' AS message`,
    messages: [
      {
        role: 'user',
        content: `Schema:\n${schemaDef}\n\nQuestion: ${question}`,
      },
    ],
  })

  const rawSql = (message.content[0] as { type: string; text: string }).text.trim()

  // Validate: must be SELECT only
  const sql = validateAndSanitize(rawSql, schemaName)

  cache.set(cacheKey, sql)
  return { sql, cached: false }
}

function validateAndSanitize(rawSql: string, schemaName: string): string {
  // Strip markdown code fences if present
  const stripped = rawSql.replace(/^```sql\s*/i, '').replace(/```$/, '').trim()

  try {
    const ast = parser.astify(stripped, { database: 'PostgresQL' })
    const statements = Array.isArray(ast) ? ast : [ast]

    for (const stmt of statements) {
      const type = (stmt as { type?: string }).type?.toLowerCase()
      if (!type || type !== 'select') {
        throw new Error(`Non-SELECT statement detected: ${type}`)
      }
    }

    // Ensure schema prefix is present — additional safety
    if (!stripped.includes(schemaName + '.')) {
      throw new Error('Query does not reference customer schema')
    }

    // Add row limit (cap at 1000 unless lower limit already present)
    const hasLimit = /\bLIMIT\s+\d+/i.test(stripped)
    return hasLimit ? stripped : `${stripped} LIMIT 1000`
  } catch (err) {
    throw new Error(`SQL validation failed: ${(err as Error).message}`)
  }
}
