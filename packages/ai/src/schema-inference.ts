import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import type { SheetIngestionResult } from '@mirmis/connectors'

const client = new Anthropic()

// Zod schema for LLM response validation
const ColumnSchema = z.object({
  sourceColumnName: z.string(),
  proposedColumnName: z.string(),
  postgresType: z.enum(['text', 'integer', 'numeric', 'boolean', 'timestamptz', 'date', 'jsonb']),
  nullable: z.boolean(),
  isPrimaryKey: z.boolean(),
  isForeignKey: z.boolean(),
  foreignKeyTable: z.string().optional(),
  dataQualityFlags: z.array(z.string()),
  confidence: z.number().min(0).max(1),
})

const TableSchemaZ = z.object({
  sourceSheetName: z.string(),
  proposedTableName: z.string(),
  description: z.string(),
  columns: z.array(ColumnSchema),
  overallConfidence: z.number().min(0).max(1),
})

const SchemaProposalZ = z.object({
  tables: z.array(TableSchemaZ),
  relationships: z.array(z.object({
    fromTable: z.string(),
    fromColumn: z.string(),
    toTable: z.string(),
    toColumn: z.string(),
  })),
  overallNotes: z.string(),
})

export type ColumnSchema = z.infer<typeof ColumnSchema>
export type TableSchema = z.infer<typeof TableSchemaZ>
export type SchemaProposal = z.infer<typeof SchemaProposalZ>

const SYSTEM_PROMPT = `You are a data architect analyzing raw spreadsheet data from a small business.
Your task is to propose a clean, normalized Postgres schema.

Rules:
- Propose clear, snake_case table names that describe the business entity
- Identify the likely primary key for each table
- Detect relationships between tables (foreign keys)
- Suggest appropriate Postgres column types
- Flag columns with mixed or ambiguous types
- Identify obvious data quality issues (empty columns, duplicates)
- Never make up columns that don't exist in the source data
- Confidence score 0-1 for each table mapping

Return ONLY valid JSON matching the SchemaProposal type. No prose.`

function buildPrompt(ingestionResults: SheetIngestionResult[]): string {
  const parts: string[] = []

  for (const result of ingestionResults) {
    const sample = result.rows.slice(0, 20)
    parts.push(`SHEET: "${result.sheetName}"`)
    parts.push(`Headers: ${result.headers.join(', ')}`)
    parts.push(`Detected types: ${JSON.stringify(result.detectedTypes)}`)
    parts.push(`Row count: ${result.rowCount}`)
    parts.push(`Sample rows (up to 20):`)
    parts.push(JSON.stringify(sample, null, 2))
    parts.push('')
  }

  return parts.join('\n')
}

export async function inferSchema(
  ingestionResults: SheetIngestionResult[],
): Promise<{ proposal: SchemaProposal; inputTokens: number; outputTokens: number }> {
  const prompt = buildPrompt(ingestionResults)

  const message = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: prompt }],
  })

  const inputTokens = message.usage.input_tokens
  const outputTokens = message.usage.output_tokens

  // Estimate cost and warn if high
  const estimatedCost = (inputTokens * 3 + outputTokens * 15) / 1_000_000
  if (estimatedCost > 0.10) {
    console.warn(`[schema-inference] High cost inference: $${estimatedCost.toFixed(4)} (${inputTokens} in, ${outputTokens} out)`)
  }

  const rawText = (message.content[0] as { type: string; text: string }).text

  // Parse and validate JSON response
  let parsed: unknown
  try {
    // Strip potential markdown code fences
    const jsonStr = rawText.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/, '').trim()
    parsed = JSON.parse(jsonStr)
  } catch {
    throw new Error(`LLM returned invalid JSON: ${rawText.slice(0, 200)}`)
  }

  const validated = SchemaProposalZ.safeParse(parsed)
  if (!validated.success) {
    throw new Error(`Schema validation failed: ${validated.error.message}`)
  }

  return { proposal: validated.data, inputTokens, outputTokens }
}
