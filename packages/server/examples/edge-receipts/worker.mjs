import { createHash, timingSafeEqual } from 'node:crypto'
import { McpServer, createMcpHandler } from '@modelcontextprotocol/server'
import { receiptFilter, receiptOutput, selectReceipts, summarizeReceipts } from './receipts.mjs'
import { renderView, script, styles } from './view.mjs'

const version = '0.1.0'
const uri = 'ui://starlight-edge-receipts/explorer.html'
const mimeType = 'text/html;profile=mcp-app'
const tokenPattern = /^[A-Za-z0-9_-]{43}$/
const encoder = new TextEncoder()
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const hash = content => `'sha256-${createHash('sha256').update(content).digest('base64')}'`
const pagePolicy = `default-src 'none'; script-src ${hash(script)}; style-src ${hash(styles)}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`
const handler = createMcpHandler(() => {
  const server = new McpServer({ name: 'starlight-edge-receipts', version })
  server.registerTool('edge_receipts_list', {
    title: 'Inspect release receipts',
    description: 'List labeled synthetic release receipts, checks, and next actions. Filter by decision outcome. The tool only reads shipped fixture data.',
    inputSchema: receiptFilter,
    outputSchema: receiptOutput,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    _meta: { ui: { resourceUri: uri } },
  }, ({ outcome }) => {
    const result = selectReceipts(outcome)
    return { structuredContent: result, content: [{ type: 'text', text: summarizeReceipts(result) }] }
  })
  server.registerResource('receipt-explorer', uri, { title: 'Release receipt explorer', mimeType }, () => ({
    contents: [{ uri, mimeType, text: renderView(), _meta: { ui: { prefersBorder: true } } }],
  }))
  return server
}, { legacy: 'stateless', maxRequestBodySize: 8192 })

function authorized(request, token) {
  const supplied = request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{43})$/i)?.[1]
  return Boolean(supplied && timingSafeEqual(encoder.encode(supplied), encoder.encode(token)))
}
function json(value, status = 200, extra = {}) {
  return Response.json(value, { status, headers: { ...headers, ...extra } })
}
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/mcp') {
      if (request.headers.has('Origin')) return json({ error: 'origin_denied' }, 403)
      if (!tokenPattern.test(env.EDGE_MCP_TOKEN ?? '')) return json({ error: 'mcp_disabled' }, 503)
      if (!authorized(request, env.EDGE_MCP_TOKEN)) {
        return json({ error: 'unauthorized' }, 401, { 'WWW-Authenticate': 'Bearer realm="edge-receipts"' })
      }
      const response = await handler.fetch(request)
      const responseHeaders = new Headers(response.headers)
      for (const [key, value] of Object.entries(headers)) responseHeaders.set(key, value)
      return new Response(response.body, { status: response.status, headers: responseHeaders })
    }
    if (pathname !== '/' && pathname !== '/health') return json({ error: 'not_found' }, 404)
    if (!['GET', 'HEAD'].includes(request.method)) return json({ error: 'method_not_allowed' }, 405, { Allow: 'GET, HEAD' })
    const isHead = request.method === 'HEAD'
    if (pathname === '/health') {
      const body = JSON.stringify({ service: 'starlight-edge-receipts', version, data: 'synthetic' })
      return new Response(isHead ? null : body, { headers: { ...headers, 'Content-Type': 'application/json' } })
    }
    return new Response(isHead ? null : renderView(selectReceipts()), {
      headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': pagePolicy },
    })
  },
}
