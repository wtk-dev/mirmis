import express from 'express'
import { authMiddleware } from './middleware/auth.js'
import { rateLimitMiddleware } from './middleware/rate-limit.js'
import { handleSse } from './sse.js'

const app = express()
app.use(express.json())

// Health check
app.get('/health', (_req, res) => res.json({ ok: true }))

// MCP SSE endpoint
app.get('/mcp', authMiddleware, rateLimitMiddleware, handleSse)
app.post('/mcp', authMiddleware, rateLimitMiddleware, handleSse)

const port = process.env.MCP_SERVER_PORT ?? 3001
app.listen(port, () => {
  console.log(`MCP server listening on port ${port}`)
})
