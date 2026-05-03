import type { Request, Response, NextFunction } from 'express'
import Redis from 'ioredis'

const redis = new Redis(process.env.REDIS_URL!)

export async function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const auth = req.auth
  if (!auth) {
    res.status(401).json({ error: 'Unauthorized' })
    return
  }

  const limit = auth.planLimitsData.mcpRateLimitPerMinute
  const key = `mcp:rate:${auth.credentialId}`
  const now = Math.floor(Date.now() / 1000)
  const windowStart = now - 60

  const pipe = redis.pipeline()
  pipe.zremrangebyscore(key, 0, windowStart)
  pipe.zadd(key, now, `${now}-${Math.random()}`)
  pipe.zcard(key)
  pipe.expire(key, 120)
  const results = await pipe.exec()

  const count = (results?.[2]?.[1] as number) ?? 0
  if (count > limit) {
    res.status(429).json({
      error: 'Rate limit exceeded',
      retryAfter: 60,
      limit,
    })
    return
  }

  next()
}
