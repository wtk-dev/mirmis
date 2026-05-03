-- Mirmis metadata database schema
-- Run against your Supabase project via: psql $DATABASE_URL -f packages/db/migrations/0001_initial.sql

-- Users (synced from Clerk webhooks)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clerk_id TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'growth', 'business')),
  plan_status TEXT NOT NULL DEFAULT 'active' CHECK (plan_status IN ('active', 'past_due', 'canceled', 'trialing')),
  trial_ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Customer database allocation
CREATE TABLE IF NOT EXISTS customer_databases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  supabase_project_id TEXT,
  schema_name TEXT NOT NULL UNIQUE,
  connection_string TEXT NOT NULL,
  row_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Data source connections
CREATE TABLE IF NOT EXISTS connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL CHECK (source_type IN ('google_sheets', 'notion', 'hubspot', 'airtable')),
  display_name TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}',
  access_token TEXT,
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'error', 'revoked')),
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Inferred schemas (pending user confirmation)
CREATE TABLE IF NOT EXISTS schema_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proposed_schema JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected', 'applied')),
  confirmed_schema JSONB,
  applied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Sync history
CREATE TABLE IF NOT EXISTS sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES connections(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed', 'partial')),
  rows_added INTEGER NOT NULL DEFAULT 0,
  rows_updated INTEGER NOT NULL DEFAULT 0,
  rows_deleted INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- MCP API keys
CREATE TABLE IF NOT EXISTS mcp_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT 'Default',
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);

-- Plan limits reference
CREATE TABLE IF NOT EXISTS plan_limits (
  plan TEXT PRIMARY KEY,
  max_connections INTEGER NOT NULL,
  max_rows INTEGER NOT NULL,
  sync_frequency_hours INTEGER NOT NULL,
  mcp_rate_limit_per_minute INTEGER NOT NULL
);

-- Seed plan limits
INSERT INTO plan_limits VALUES
  ('free',     1,   1000,    24,  10),
  ('starter',  3,   50000,   4,   60),
  ('growth',   8,   500000,  1,   300),
  ('business', 99,  5000000, 1,   1000)
ON CONFLICT (plan) DO UPDATE SET
  max_connections = EXCLUDED.max_connections,
  max_rows = EXCLUDED.max_rows,
  sync_frequency_hours = EXCLUDED.sync_frequency_hours,
  mcp_rate_limit_per_minute = EXCLUDED.mcp_rate_limit_per_minute;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_id);
CREATE INDEX IF NOT EXISTS idx_connections_user_id ON connections(user_id);
CREATE INDEX IF NOT EXISTS idx_connections_status ON connections(status);
CREATE INDEX IF NOT EXISTS idx_schema_proposals_user_id ON schema_proposals(user_id);
CREATE INDEX IF NOT EXISTS idx_schema_proposals_status ON schema_proposals(status);
CREATE INDEX IF NOT EXISTS idx_sync_runs_connection_id ON sync_runs(connection_id);
CREATE INDEX IF NOT EXISTS idx_sync_runs_started_at ON sync_runs(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_mcp_credentials_user_id ON mcp_credentials(user_id);
CREATE INDEX IF NOT EXISTS idx_mcp_credentials_key_prefix ON mcp_credentials(key_prefix);

-- Purge old sync runs (called by scheduled job)
CREATE OR REPLACE FUNCTION purge_old_sync_runs() RETURNS void AS $$
  DELETE FROM sync_runs WHERE started_at < now() - INTERVAL '90 days';
$$ LANGUAGE SQL;
