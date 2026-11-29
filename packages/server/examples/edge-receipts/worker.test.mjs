import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import worker from './worker.mjs'
import { receiptFilter, receiptOutput, selectReceipts, summarizeReceipts } from './receipts.mjs'
import { renderView, script, styles } from './view.mjs'

const fixtureToken = 'T'.repeat(43)
const env = { EDGE_MCP_TOKEN: fixtureToken }
const origin = 'https://fixture.example'
const protocol = '2025-11-25'
const uri = 'ui://starlight-edge-receipts/explorer.html'
const authorization = 'Bearer ' + fixtureToken
let sequence = 0

async function rpc(method, params = {}) {
  const id = ++sequence
  const response = await worker.fetch(new Request(origin + '/mcp', {
    method: 'POST',
    headers: {
      authorization,
      accept: 'application/json, text/event-stream',
      'content-type': 'application/json',
      'mcp-protocol-version': protocol,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  }), env)
  assert.equal(response.status, 200)
  const body = await response.text()
  const message = response.headers.get('content-type')?.includes('text/event-stream')
    ? body.split('\n').filter(line => line.startsWith('data: ')).map(line => JSON.parse(line.slice(6))).find(item => item.id === id)
    : JSON.parse(body)
  assert.equal(message?.id, id)
  return message
}

test('default and filtered fixture output are bounded, labeled, and independent', () => {
  assert.deepEqual(receiptFilter.parse({}), { outcome: 'all' })
  assert.equal(receiptFilter.safeParse({ outcome: 'unknown' }).success, false)
  assert.equal(receiptFilter.safeParse({ hidden: true }).success, false)
  assert.equal(receiptOutput.parse(selectReceipts()).receipts.length, 5)
  const filtered = selectReceipts('held')
  assert.deepEqual(filtered.receipts.map(row => row.id), ['FX-102', 'FX-105'])
  assert.match(summarizeReceipts(filtered), /Synthetic release fixtures/)
  filtered.receipts[0].title = 'Changed by consumer'
  assert.equal(selectReceipts('held').receipts[0].title, 'Staged rollout')
})

test('demo and health expose only fixtures, with byte-matched CSP hashes', async () => {
  const index = await worker.fetch(new Request(origin), {})
  const html = await index.text()
  assert.equal(index.status, 200)
  assert.match(html, /FX-101/)
  assert.match(html, /Synthetic release fixtures/)
  assert.equal(index.headers.get('cache-control'), 'no-store')
  for (const body of [script, styles]) {
    const digest = createHash('sha256').update(body).digest('base64')
    assert.ok(index.headers.get('content-security-policy').includes('sha256-' + digest))
  }
  assert.ok(renderView({ text: '</script><script>alert(1)</script>' }).includes('\\u003c/script>'))
  const head = await worker.fetch(new Request(origin, { method: 'HEAD' }), {})
  assert.equal(await head.text(), '')
  const health = await worker.fetch(new Request(origin + '/health'), {})
  assert.deepEqual(await health.json(), { service: 'starlight-edge-receipts', version: '0.1.0', data: 'synthetic' })
  assert.equal((await worker.fetch(new Request(origin + '/missing'), {})).status, 404)
  assert.equal((await worker.fetch(new Request(origin + '/', { method: 'POST' }), {})).status, 405)
})

test('remote transport is fail-closed and rejects browser origins', async () => {
  const request = headers => new Request(origin + '/mcp', { method: 'POST', headers })
  assert.equal((await worker.fetch(request({ authorization }), {})).status, 503)
  assert.equal((await worker.fetch(request({ authorization }), { EDGE_MCP_TOKEN: 'short' })).status, 503)
  assert.equal((await worker.fetch(request({ authorization, origin }), env)).status, 403)
  assert.equal((await worker.fetch(request({}), env)).status, 401)
  const invalid = await worker.fetch(request({ authorization: 'Bearer ' + 'B'.repeat(43) }), env)
  assert.equal(invalid.status, 401)
  assert.match(invalid.headers.get('www-authenticate'), /^Bearer /)
  const tooLarge = await worker.fetch(new Request(origin + '/mcp', {
    method: 'POST', headers: { authorization, 'content-type': 'application/json' }, body: 'x'.repeat(8193),
  }), env)
  assert.equal(tooLarge.status, 413)
})

test('real SDK discovers and calls the tool, serves its MCP App and preserves a text fallback', async () => {
  const init = await rpc('initialize', { protocolVersion: protocol, clientInfo: { name: 'contract-test', version: '1' }, capabilities: {} })
  assert.equal(init.result.serverInfo.name, 'starlight-edge-receipts')
  const list = await rpc('tools/list')
  assert.equal(list.result.tools.length, 1)
  const tool = list.result.tools[0]
  assert.equal(tool.name, 'edge_receipts_list')
  assert.equal(tool._meta.ui.resourceUri, uri)
  assert.equal(tool.annotations.readOnlyHint, true)
  const call = await rpc('tools/call', { name: tool.name, arguments: { outcome: 'held' } })
  assert.deepEqual(call.result.structuredContent, selectReceipts('held'))
  assert.match(call.result.content[0].text, /FX-102/)
  assert.ok(call.result.content[0].text.includes(selectReceipts('held').receipts[0].check))
  const resource = await rpc('resources/read', { uri })
  assert.equal(resource.result.contents[0].mimeType, 'text/html;profile=mcp-app')
  assert.match(resource.result.contents[0].text, /id="fixture-data" type="application\/json">null/)
  const invalid = await rpc('tools/call', { name: tool.name, arguments: { outcome: 'other' } })
  assert.ok(invalid.error || invalid.result?.isError)
})
