import type { Request, Response, NextFunction } from 'express'
import bcrypt from 'bcryptjs'
import { db } from '@mirmis/db'
import { mcpCredentials, customerDatabases, users, planLimits } from '@mirmis/db/schema'
import { eq, isNull } from 'drizzle-orm'

export interface AuthContext {
  userId: string
  schemaName: string
  planLimitsData: { mcpRateLimitPerMinute: number }
  credentialId: string
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing API key' })
    return
  }

  const apiKey = authHeader.slice(7)
  if (!apiKey.startsWith('mirmis_')) {
    res.status(401).json({ error: 'Invalid API key format' })
    return
  }

  // Find candidate credentials by prefix (first 12 chars)
  const prefix = apiKey.slice(0, 12)
  const candidates = await db
    .select()
    .from(mcpCredentials)
    .where(eq(mcpCredentials.keyPrefix, prefix))

  const validCred = candidates.find(
    (c) => !c.revokedAt && bcrypt.compareSync(apiKey, c.keyHash)
  )

  if (!validCred) {
    res.status(401).json({ error: 'Invalid or revoked API key' })
    return
  }

  // Update last used
  await db.update(mcpCredentials)
    .set({ lastUsedAt: new Date() })
    .where(eq(mcpCredentials.id, validCred.id))

  // Load user + schema
  const [user] = await db.select().from(users).where(eq(users.id, validCred.userId)).limit(1)
  if (!user) {
    res.status(401).json({ error: 'User not found' })
    return
  }

  const [customerDb] = await db
    .select()
    .from(customerDatabases)
    .where(eq(customerDatabases.userId, user.id))
    .limit(1)

  if (!customerDb) {
    res.status(403).json({ error: 'No database provisioned. Complete setup at mirmis.com/dashboard' })
    return
  }

  const [limits] = await db.select().from(planLimits).where(eq(planLimits.plan, user.plan)).limit(1)

  req.auth = {
    userId: user.id,
    schemaName: customerDb.schemaName,
    planLimitsData: { mcpRateLimitPerMinute: limits?.mcpRateLimitPerMinute ?? 10 },
    credentialId: validCred.id,
  }

  next()
}
