import {
  pgTable,
  uuid,
  text,
  timestamptz,
  integer,
  jsonb,
  check,
} from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'

export const users = pgTable('users', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  clerkId: text('clerk_id').notNull().unique(),
  email: text('email').notNull(),
  name: text('name'),
  stripeCustomerId: text('stripe_customer_id'),
  stripeSubscriptionId: text('stripe_subscription_id'),
  plan: text('plan').notNull().default('free'),
  planStatus: text('plan_status').notNull().default('active'),
  trialEndsAt: timestamptz('trial_ends_at'),
  createdAt: timestamptz('created_at').notNull().default(sql`now()`),
  updatedAt: timestamptz('updated_at').notNull().default(sql`now()`),
})

export const customerDatabases = pgTable('customer_databases', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  supabaseProjectId: text('supabase_project_id'),
  schemaName: text('schema_name').notNull().unique(),
  connectionString: text('connection_string').notNull(),
  rowCount: integer('row_count').notNull().default(0),
  createdAt: timestamptz('created_at').notNull().default(sql`now()`),
})

export const connections = pgTable('connections', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sourceType: text('source_type').notNull(),
  displayName: text('display_name').notNull(),
  config: jsonb('config').notNull().default(sql`'{}'`),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  tokenExpiresAt: timestamptz('token_expires_at'),
  status: text('status').notNull().default('pending'),
  lastError: text('last_error'),
  createdAt: timestamptz('created_at').notNull().default(sql`now()`),
  updatedAt: timestamptz('updated_at').notNull().default(sql`now()`),
})

export const schemaProposals = pgTable('schema_proposals', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  connectionId: uuid('connection_id').notNull().references(() => connections.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  proposedSchema: jsonb('proposed_schema').notNull(),
  status: text('status').notNull().default('pending'),
  confirmedSchema: jsonb('confirmed_schema'),
  appliedAt: timestamptz('applied_at'),
  createdAt: timestamptz('created_at').notNull().default(sql`now()`),
  updatedAt: timestamptz('updated_at').notNull().default(sql`now()`),
})

export const syncRuns = pgTable('sync_runs', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  connectionId: uuid('connection_id').notNull().references(() => connections.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  status: text('status').notNull(),
  rowsAdded: integer('rows_added').notNull().default(0),
  rowsUpdated: integer('rows_updated').notNull().default(0),
  rowsDeleted: integer('rows_deleted').notNull().default(0),
  errorMessage: text('error_message'),
  startedAt: timestamptz('started_at').notNull().default(sql`now()`),
  completedAt: timestamptz('completed_at'),
})

export const mcpCredentials = pgTable('mcp_credentials', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  keyHash: text('key_hash').notNull().unique(),
  keyPrefix: text('key_prefix').notNull(),
  label: text('label').notNull().default('Default'),
  lastUsedAt: timestamptz('last_used_at'),
  createdAt: timestamptz('created_at').notNull().default(sql`now()`),
  revokedAt: timestamptz('revoked_at'),
})

export const planLimits = pgTable('plan_limits', {
  plan: text('plan').primaryKey(),
  maxConnections: integer('max_connections').notNull(),
  maxRows: integer('max_rows').notNull(),
  syncFrequencyHours: integer('sync_frequency_hours').notNull(),
  mcpRateLimitPerMinute: integer('mcp_rate_limit_per_minute').notNull(),
})

// TypeScript types
export type User = typeof users.$inferSelect
export type Connection = typeof connections.$inferSelect
export type SchemaProposal = typeof schemaProposals.$inferSelect
export type SyncRun = typeof syncRuns.$inferSelect
export type McpCredential = typeof mcpCredentials.$inferSelect
export type CustomerDatabase = typeof customerDatabases.$inferSelect
