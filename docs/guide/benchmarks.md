# Benchmarks

These are measurements of a freshly generated Resux app on one machine, on one day. They are facts about that setup, not a promise for yours, and they make no comparison with any other framework. Rerun the script below on your own hardware before relying on any number.

## Setup

| Item | Value |
| --- | --- |
| Date | 2026-12-19 |
| Resux | `resuxjs` 1.15.0 from npm |
| App | `npx create-resuxjs@1.15.0 app` and `npx create-resuxjs@1.15.0 app-min --template minimal`, then `resux build` and `resux start` (node-server output) |
| Machine | Linux 6.1.190, 2 vCPU (virtualized Intel Xeon), about 1 GB RAM |
| Node.js | v22.24.0 |
| Browser | Playwright Chromium 161.0.8219.4 (headless shell, no cache, default 1280x720 viewport) |
| Load | 16 concurrent `fetch` connections for 5 seconds, same machine as the server, after one warm-up request |
| Server env | `RESUX_HALAL_REPORT_SIGNING_SECRET` set, no other tuning |

The load client runs on the same two CPUs as the server, so the server did not have the machine to itself.

## Variants

- **Default scaffold.** The files `create-resuxjs` produces, unchanged. Its plugins are server-only, so none of them loads the client runtime; its Vue island is `trigger="visible"`.
- **Minimal template.** `create-resuxjs --template minimal`, unchanged. It has no plugins.

The 1.4.8 page had a third variant, the same scaffold after deleting everything in `plugins/`, because that scaffold shipped a `.client.ts` plugin and loaded the client runtime on every page. The current default scaffold ships only `.server.ts` plugins, so the plugin-free variant would be the same app as the scaffold as generated; the row was dropped rather than kept as a comparison between two identical apps.

Pages measured: `/` (the scaffold home page: a counter button, a Vue island and server-side data loading) and `/about` (a page with no interactive code).

## Results: browser

JavaScript requests made by the browser, counted from the network events, with no cache.

| Variant | Page | JS requests on load | JS transfer on load | JS requests after first click |
| --- | --- | --- | --- | --- |
| Default scaffold | `/` | 3 | 76,522 bytes | 1 (the click handler, 2,360 bytes) |
| Default scaffold | `/about` | 0 | 0 bytes | no button on the page |
| Minimal template | `/` | 0 | 0 bytes | 3 (runtime, runtime chunk and click handler, 53,381 bytes) |

Both tables were measured on 2026-12-19 with `resuxjs` 1.15.0. The default scaffold's `/` loads three scripts at load because its Vue island is on screen at the script's 1280x720 viewport: the runtime entry, the runtime chunk and the island's own module. At 800x600 the same page loaded 0 requests, because the island was below the fold; the island's three requests arrive when it scrolls into view. `/about` loads no JavaScript at all and its HTML has no `<script>` tag. The minimal template loads nothing until the first click, and then loads the runtime, the runtime chunk and the handler.

The transfer size is the bytes on the wire for the script responses of that page load. The handler fetched after the click is a separate request and is not included in that number here.

## Results: server throughput

Three consecutive runs per row. The first run of a series was slower in every series, so all three are shown.

| Variant | Page | HTML bytes | Requests per second (run 1 / 2 / 3) | p50 ms (run 1 / 2 / 3) | p95 ms (run 1 / 2 / 3) | p99 ms (run 1 / 2 / 3) | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Default scaffold | `/` | 21,401 | 604 / 749 / 823 | 24.4 / 19.6 / 18.7 | 39.1 / 31.8 / 25.5 | 52.3 / 40.7 / 36.5 | 0 |
| Default scaffold | `/about` | 4,314 | 1,747 / 1,830 / 1,867 | 8.5 / 8.1 / 8.0 | 13.8 / 13.6 / 12.8 | 22.4 / 22.0 / 18.2 | 0 |
| Minimal template | `/` | 10,964 | 1,908 / 2,215 / 2,379 | 7.0 / 6.2 / 6.1 | 14.8 / 12.6 / 11.5 | 23.0 / 17.8 / 16.9 | 0 |

The home page does a server-side data load and renders more markup, so it does more work per request than `/about`.

## What these numbers do not show

- Only one machine, one Node.js version and one app shape.
- Requests per second varied by about 36 percent between runs on the default `/` (604 to 823). Treat any single run as approximate.
- No TLS, no CDN, no reverse proxy, no real network latency.
- Browser numbers cover transfer of script files only. They are not paint or interaction timings.

## Reproduce

Start the built app, then run the script against it. Part 1 needs only Node.js 18 or newer. Part 2 runs only if `playwright` is installed (`npm install playwright`).

```bash
npx create-resuxjs@1.15.0 app
npx create-resuxjs@1.15.0 app-min --template minimal
cd app
npm install
export RESUX_HALAL_REPORT_SIGNING_SECRET=<a-secret-of-at-least-32-characters>
npx resux build
PORT=3000 npx resux start &
node measure.mjs http://localhost:3000 /
node measure.mjs http://localhost:3000 /about
```

For the minimal template, repeat the install, build and start in `app-min` on another port, then run `node measure.mjs http://localhost:3001 /`.

`measure.mjs`:

```js
// Usage: node measure.mjs http://localhost:3000 [/path]
// Part 1 (Node only): HTML size, script tags, request throughput and latency.
// Part 2 (needs `playwright` installed): JS requests on load and after the first click.
const base = process.argv[2] ?? 'http://localhost:3000'
const path = process.argv[3] ?? '/'
const url = base + path

const res = await fetch(url)
const html = await res.text()
const scriptTags = (html.match(/<script\b/gi) ?? []).length
console.log(JSON.stringify({ part: 'html', status: res.status, htmlBytes: Buffer.byteLength(html), scriptTags }))

const durationMs = 5000
const concurrency = 16
await (await fetch(url)).arrayBuffer() // warm-up
const latencies = []
let errors = 0
const end = Date.now() + durationMs
await Promise.all(Array.from({ length: concurrency }, async () => {
  while (Date.now() < end) {
    const start = performance.now()
    try {
      const r = await fetch(url)
      await r.arrayBuffer()
      if (r.status !== 200) errors++
    } catch { errors++ }
    latencies.push(performance.now() - start)
  }
}))
latencies.sort((a, b) => a - b)
const q = (p) => +latencies[Math.floor(latencies.length * p)].toFixed(1)
console.log(JSON.stringify({
  part: 'throughput', concurrency, durationMs, requests: latencies.length,
  reqPerSec: Math.round(latencies.length / (durationMs / 1000)),
  p50ms: q(0.5), p95ms: q(0.95), p99ms: q(0.99), errors
}))

let chromium
try { ({ chromium } = await import('playwright')) } catch { console.log('playwright not installed, skipping browser part'); process.exit(0) }
const browser = await chromium.launch()
const context = await browser.newContext()
const page = await context.newPage()
const cdp = await context.newCDPSession(page)
await cdp.send('Network.enable')
const seen = new Map()
cdp.on('Network.responseReceived', (e) => seen.set(e.requestId, { path: new URL(e.response.url).pathname, type: e.type }))
cdp.on('Network.loadingFinished', (e) => { const r = seen.get(e.requestId); if (r) r.bytes = e.encodedDataLength })
const scripts = () => {
  const js = [...seen.values()].filter((r) => r.type === 'Script')
  return { requests: js.length, transferBytes: js.reduce((a, r) => a + (r.bytes ?? 0), 0), paths: js.map((r) => r.path) }
}
await page.goto(url, { waitUntil: 'networkidle' })
const onLoad = scripts()
seen.clear()
const button = page.locator('button').first()
let afterFirstClick = null
if (await button.count()) {
  await button.click()
  await page.waitForTimeout(800)
  afterFirstClick = scripts()
}
console.log(JSON.stringify({ part: 'browser', onLoad, afterFirstClick }))
await browser.close()
```
