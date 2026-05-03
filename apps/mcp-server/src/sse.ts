import type { Request, Response } from 'express'
import { listTables } from './tools/list-tables.js'
import { describeSchema } from './tools/describe-schema.js'
import { queryData } from './tools/query.js'
import { getRecentChanges } from './tools/recent-changes.js'

interface McpTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
}

const TOOLS: McpTool[] = [
  {
    name: 'list_tables',
    description: 'List all available data tables in your business database with row counts',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'describe_schema',
    description: 'Get the column definitions and sample data for a specific table',
    inputSchema: {
      type: 'object',
      properties: {
        table_name: { type: 'string', description: 'The table to describe' },
      },
      required: ['table_name'],
    },
  },
  {
    name: 'query_data',
    description: 'Ask a question about your business data in plain English',
    inputSchema: {
      type: 'object',
      properties: {
        question: { type: 'string', description: 'Your question in plain English' },
        table_name: { type: 'string', description: 'Optional: specific table to query' },
      },
      required: ['question'],
    },
  },
  {
    name: 'get_recent_changes',
    description: 'See what data was added or updated in the last sync',
    inputSchema: {
      type: 'object',
      properties: {
        table_name: { type: 'string' },
        limit: { type: 'number', default: 20 },
      },
      required: ['table_name'],
    },
  },
]

function sendEvent(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
}

export async function handleSse(req: Request, res: Response) {
  const auth = req.auth!
  const schemaName = auth.schemaName

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders()

  // MCP initialize
  if (req.method === 'GET') {
    sendEvent(res, 'message', {
      jsonrpc: '2.0',
      method: 'initialize',
      result: {
        protocolVersion: '2024-11-05',
        serverInfo: { name: 'mirmis', version: '1.0.0' },
        capabilities: { tools: {} },
      },
    })
    sendEvent(res, 'message', {
      jsonrpc: '2.0',
      method: 'tools/list',
      result: { tools: TOOLS },
    })
    req.on('close', () => res.end())
    return
  }

  // Handle POST tool calls
  const body = req.body as { id: string | number; method: string; params?: { name?: string; arguments?: Record<string, unknown> } }

  if (body.method === 'tools/list') {
    sendEvent(res, 'message', {
      jsonrpc: '2.0',
      id: body.id,
      result: { tools: TOOLS },
    })
    res.end()
    return
  }

  if (body.method === 'tools/call') {
    const { name, arguments: args = {} } = body.params ?? {}
    try {
      let result: unknown
      switch (name) {
        case 'list_tables':
          result = await listTables(schemaName)
          break
        case 'describe_schema':
          result = await describeSchema(schemaName, args.table_name as string)
          break
        case 'query_data':
          result = await queryData(schemaName, args.question as string, args.table_name as string | undefined)
          break
        case 'get_recent_changes':
          result = await getRecentChanges(schemaName, args.table_name as string, args.limit as number | undefined)
          break
        default:
          throw new Error(`Unknown tool: ${name}`)
      }
      sendEvent(res, 'message', {
        jsonrpc: '2.0',
        id: body.id,
        result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] },
      })
    } catch (err) {
      sendEvent(res, 'message', {
        jsonrpc: '2.0',
        id: body.id,
        error: { code: -32000, message: (err as Error).message },
      })
    }
    res.end()
    return
  }

  sendEvent(res, 'message', {
    jsonrpc: '2.0',
    id: body.id,
    error: { code: -32601, message: `Method not found: ${body.method}` },
  })
  res.end()
}
