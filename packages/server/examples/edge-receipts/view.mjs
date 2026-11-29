export const styles = String.raw`
:root { color-scheme: dark; font-family: system-ui, sans-serif; background: #111615; color: #efefe0; --line: #38443b; --acid: #d6f48c; --muted: #bccbbd; }
* { box-sizing: border-box; }
body { margin: 0; }
main { max-width: 65rem; margin: auto; padding: clamp(1rem, 5vw, 4.7rem); }
.mast { border-bottom: 1px solid var(--line); padding: 0 0 1rem; color: var(--acid); display: flex; gap: .7rem; align-items: center; }
.mast::before { content: ''; width: .68rem; height: .68rem; background: var(--acid); transform: rotate(45deg); margin-inline: .18rem .2rem; }
.mono, .mast, .eyebrow, .status { font-family: ui-monospace, monospace; font-size: .84rem; letter-spacing: .045em; }
.hero { padding: clamp(1.5rem, 6vw, 4.4rem) 0 2rem; }
.eyebrow { color: var(--muted); margin: 0 0 1rem; }
h1, h2 { font-family: Georgia, serif; font-weight: 400; letter-spacing: -.036em; margin: 0; }
h1 { font-size: clamp(2.4rem, 8vw, 5.5rem); line-height: .99; }
h2 { font-size: clamp(1.6rem, 4vw, 2.4rem); line-height: 1.06; margin: .65rem 0 1.4rem; }
.intro { color: var(--muted); max-width: 42ch; line-height: 1.55; margin: 1rem 0 0; }
.workspace { border-top: 2px solid var(--acid); background: #19221c; }
.toolbar { display: flex; gap: .4rem; flex-wrap: wrap; padding: .85rem; border-bottom: 1px solid var(--line); }
button { color: inherit; font: inherit; background: transparent; border: 1px solid transparent; min-height: 44px; cursor: pointer; }
button:focus-visible { outline: 2px solid var(--acid); outline-offset: 2px; }
.filters button { padding: .4rem .75rem; font-size: .92rem; }
.filters button[aria-pressed=true] { background: var(--acid); color: #172017; }
.filters { display: flex; flex-wrap: wrap; gap: .25rem; }
.result-count { margin: 0; align-self: center; color: var(--muted); margin-inline-start: auto; padding: 0 .35rem; }
.ledger { display: grid; grid-template-columns: minmax(14rem, 42%) 1fr; }
ul { list-style: none; padding: 0; margin: 0; }
.receipt { display: grid; width: 100%; text-align: start; grid-template-columns: 1fr auto; gap: .35rem .5rem; padding: .83rem .9rem; border-block-end-color: var(--line); }
.receipt[aria-pressed=true] { background: #29372a; border-inline-start: 3px solid var(--acid); padding-inline-start: calc(.9rem - 2px); }
.receipt .mono { display: block; color: var(--muted); grid-column: 1 / -1; }
.status { color: var(--acid); }
.status.held { color: #ffda92; }
.status.rejected { color: #ffb8a9; }
.details { border-inline-start: 1px solid var(--line); padding: clamp(1rem, 4vw, 2.15rem); min-width: 0; }
.details > .mono { color: var(--muted); }
dl, dd { margin: 0; }
dt { color: var(--acid); font-weight: 600; margin: 0 0 .2rem; }
dd { color: var(--muted); margin: 0 0 1rem; line-height: 1.42; }
dd:last-child { margin: 0; }
.notice { padding: 1.15rem; margin: 0; color: var(--muted); }
footer { padding-top: 1rem; color: var(--muted); font-size: .86rem; }
[hidden] { display: none !important; }
@media (max-width: 40rem) {
  .ledger { grid-template-columns: 1fr; }
  .details { border-inline-start: 0; }
  .result-count { margin-inline-start: 0; }
}
@media (forced-colors: active) {
  .filters button[aria-pressed=true] { text-decoration: underline; text-underline-offset: .3em; }
}
@media (hover: hover) and (pointer: fine) {
  .receipt:hover { background: #29372a; }
  .filters button:hover { border-color: var(--acid); }
}
`
export const script = String.raw`
(() => {
  const get = id => document.getElementById(id)
  const filters = get('filters')
  const list = get('receipt-list')
  const detail = get('details')
  const notice = get('notice')
  const outcomes = new Set(['accepted', 'held', 'rejected'])
  let rows = []
  let filter = 'all'
  let selected
  let initialized = false
  let sizeObserver
  const requestId = 'edge-receipts-init'
  const protocolVersion = '2026-01-26'

  function select(item) {
    selected = item
    detail.hidden = !item
    if (!item) return
    for (const key of ['id', 'title', 'check', 'rationale', 'next']) {
      get('detail-' + key).textContent = item[key]
    }
    for (const button of list.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.id === selected.id))
    }
  }

  function render() {
    const visible = rows.filter(item => filter === 'all' || item.outcome === filter)
    list.replaceChildren()
    for (const item of visible) {
      const row = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'receipt'
      button.dataset.id = item.id
      button.setAttribute('aria-controls', 'details')
      const id = document.createElement('span')
      id.className = 'mono'
      id.textContent = item.id
      const title = document.createElement('span')
      title.textContent = item.title
      const outcome = document.createElement('span')
      outcome.className = 'status ' + item.outcome
      outcome.textContent = item.outcome
      button.append(id, title, outcome)
      button.addEventListener('click', () => select(item))
      row.append(button)
      list.append(row)
    }
    select(visible.find(item => item.id === selected?.id) ?? visible[0])
    get('count').textContent = visible.length + (visible.length === 1 ? ' receipt' : ' receipts')
    notice.hidden = visible.length > 0
    notice.textContent = 'No receipts match this outcome.'
  }

  function load(result) {
    if (result?.source !== 'synthetic' || !Array.isArray(result.receipts) || result.receipts.length > 6) return false
    const limits = { id: 6, title: 90, check: 140, rationale: 280, next: 200 }
    const valid = item => item && outcomes.has(item.outcome) &&
      Object.entries(limits).every(([key, max]) => typeof item[key] === 'string' && item[key].length > 0 && item[key].length <= max) &&
      /^FX-[0-9]{3}$/.test(item.id)
    if (!result.receipts.every(valid) || new Set(result.receipts.map(item => item.id)).size !== result.receipts.length) return false
    rows = result.receipts
    get('toolbar').hidden = false
    render()
    return true
  }

  function unavailable(message) {
    rows = []
    select()
    list.replaceChildren()
    get('toolbar').hidden = true
    notice.hidden = false
    notice.textContent = message
  }

  filters.addEventListener('click', event => {
    const button = event.target.closest('button[data-outcome]')
    if (!button) return
    filter = button.dataset.outcome
    for (const candidate of filters.querySelectorAll('button')) {
      candidate.setAttribute('aria-pressed', String(candidate === button))
    }
    render()
  })

  const fixtures = JSON.parse(get('fixture-data').textContent)
  if (fixtures && load(fixtures)) return
  if (window.parent === window) {
    unavailable('Open the browser demo or load this view through an MCP Apps client.')
    return
  }

  // MCP Apps sandboxes may have opaque origins. Trust only the immediate host frame.
  const send = message => window.parent.postMessage({ jsonrpc: '2.0', ...message }, '*')
  const handshakeTimeout = setTimeout(() => unavailable('The MCP host did not respond.'), 10000)
  window.addEventListener('message', ({ source, data }) => {
    if (source !== window.parent || data?.jsonrpc !== '2.0') return
    if (data.id === requestId && !initialized) {
      clearTimeout(handshakeTimeout)
      if (data.result?.protocolVersion !== protocolVersion) {
        unavailable('This host did not negotiate the supported MCP Apps version.')
        return
      }
      initialized = true
      filters.setAttribute('aria-label', 'Filter returned receipts by outcome')
      send({ method: 'ui/notifications/initialized' })
      let lastSize = ''
      sizeObserver = new ResizeObserver(() => {
        const width = document.documentElement.clientWidth
        const height = Math.ceil(document.body.getBoundingClientRect().height)
        const size = width + 'x' + height
        if (size === lastSize) return
        lastSize = size
        send({ method: 'ui/notifications/size-changed', params: { width, height } })
      })
      sizeObserver.observe(document.body)
    }
    if (initialized && data.method === 'ping' && (typeof data.id === 'string' || typeof data.id === 'number')) {
      send({ id: data.id, result: {} })
    }
    if (initialized && data.method === 'ui/notifications/tool-result') {
      if (data.params?.isError || !load(data.params?.structuredContent)) unavailable('The tool did not return valid sample receipts.')
    }
    if (initialized && data.method === 'ui/notifications/tool-cancelled') unavailable('The host canceled the receipt request.')
    if (initialized && data.method === 'ui/resource-teardown' && (typeof data.id === 'string' || typeof data.id === 'number')) {
      sizeObserver?.disconnect()
      send({ id: data.id, result: {} })
    }
  })
  send({ id: requestId, method: 'ui/initialize', params: {
    appInfo: { name: 'Release receipt explorer', version: '0.1.0' },
    appCapabilities: { availableDisplayModes: ['inline'] },
    protocolVersion,
  } })
})()
`
export function renderView(data = null) {
  const fixtures = JSON.stringify(data).replaceAll('<', '\\u003c')
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Release receipt explorer | Starlight</title>
  <style>${styles}</style>
</head>
<body>
<main>
  <header class="mast">Starlight · MCP App Foundry</header>
  <section class="hero" aria-labelledby="title">
    <p class="eyebrow">Synthetic release fixtures</p>
    <h1 id="title">Release receipt<br>explorer</h1>
    <p class="intro">Review the evidence behind a release decision and see what the operator should do next.</p>
  </section>
  <section class="workspace" aria-label="Release receipts">
    <div class="toolbar" id="toolbar" hidden>
      <div class="filters" id="filters" role="group" aria-label="Filter by outcome">
        <button type="button" data-outcome="all" aria-pressed="true">All</button>
        <button type="button" data-outcome="accepted" aria-pressed="false">Accepted</button>
        <button type="button" data-outcome="held" aria-pressed="false">Held</button>
        <button type="button" data-outcome="rejected" aria-pressed="false">Rejected</button>
      </div>
      <p class="result-count mono" id="count" role="status"></p>
    </div>
    <div class="ledger">
      <ul id="receipt-list" aria-label="Matching receipts"></ul>
      <article id="details" class="details" aria-labelledby="detail-title" hidden>
        <div class="mono" id="detail-id"></div>
        <h2 id="detail-title"></h2>
        <dl>
          <dt>Release check</dt><dd id="detail-check"></dd>
          <dt>Evidence</dt><dd id="detail-rationale"></dd>
          <dt>Next action</dt><dd id="detail-next"></dd>
        </dl>
      </article>
    </div>
    <p class="notice" id="notice" role="status">Waiting for release receipts.</p>
    <noscript><p class="notice">Enable JavaScript to use the explorer.</p></noscript>
  </section>
  <footer>Sample records. No live releases, model requests, or customer data.</footer>
</main>
<script id="fixture-data" type="application/json">${fixtures}</script>
<script>${script}</script>
</body>
</html>
`
}
