# Benchmarks

These are measurements of a freshly generated Resux app on one machine, on one day. They are facts about that setup, not a promise for yours, and they make no comparison with any other framework. Rerun the script below on your own hardware before relying on any number.

## Setup

| Item | Value |
| --- | --- |
| Date | 2026-12-02 |
| Resux | `resuxjs` 1.4.8 from npm |
| App | `npx create-resuxjs@1.4.8 app --yes --no-install`, then `npm install resuxjs@1.4.8` in it, then `resux build` and `resux start` (node-server output) |
| Machine | Linux 6.1, 2 vCPU (virtualized Intel Xeon), about 2 GB RAM |
| Node.js | v22.23.5 |
| Browser | Google Chrome 157.0.8103.78 (headless, no cache) |
| Load | 16 concurrent `fetch` connections for 5 seconds, same machine as the server, after one warm-up request |
| Server env | `RESUX_HALAL_REPORT_SIGNING_SECRET` set, no other tuning |

The load client runs on the same two CPUs as the server, so the server did not have the machine to itself.

The second `npm install` is not optional. `create-resuxjs` scaffolds from the framework package it resolves rather than from its own version, so `npx create-resuxjs@1.4.8 app` writes a `package.json` that depends on the current release, not on 1.4.8. Pinning `resuxjs@1.4.8` in the app afterwards is what makes the app the version these numbers describe.

## Variants

- **Scaffold as generated.** The files `create-resuxjs` produces, unchanged.
- **Scaffold without plugins.** The same app after deleting everything in `plugins/`. The scaffold ships four plugins, including a `.client.ts` one. In this measurement, the generated app loaded the client runtime on every page, and on a page with no interactive code the plugin-free app did not.
- **Minimal template.** `create-resuxjs --template minimal`, unchanged. It has no plugins.

Pages measured: `/` (the scaffold home page: a counter button, a Vue island and server-side data loading) and `/about` (a page with no interactive code).

## Results: browser

JavaScript requests made by the browser, counted from the network events, with no cache.

| Variant | Page | JS requests on load | JS transfer on load (uncompressed) | JS requests after first click |
| --- | --- | --- | --- | --- |
| Scaffold as generated | `/` | 6 | 381,361 bytes | 1 (the click handler, 11,964 bytes) |
| Scaffold as generated | `/about` | 5 | 168,224 bytes | no button on the page |
| Scaffold without plugins | `/` | 3 | 379,544 bytes | 1 (the click handler) |
| Scaffold without plugins | `/about` | 0 | 0 bytes | no button on the page |
| Minimal template | `/` | 0 | 0 bytes | 3 (runtime, runtime chunk and click handler, 169,394 bytes) |

Both tables were measured on 2026-12-02 with `resuxjs` 1.4.8. An earlier version of the browser table, measured on 1.4.7, showed fewer requests because `resux start` in 1.4.7 answered the plugin, island and handler files with 404. Those requests are served in 1.4.8.

`/about` in the plugin-free variant loads no JavaScript at all. Its HTML has no `<script>` tag. In the scaffold as generated, `/about` has no interactive code but still loads the client runtime (two files) and three plugin modules. On `/` the Vue island adds its own module. The minimal template loads nothing until the first click, and then loads the client runtime and the handler.

The transfer size is the uncompressed byte count of the script responses for that page load: the files were fetched with `Accept-Encoding: identity`, so the column is what those files weigh, not what a compressing server sends, which is roughly a third of it for this content. A compressed figure is not given here because the numbers above were not collected with compression on. The handler fetched after the click is a separate request and is not included in that number here.

## Results: server throughput

Three consecutive runs per row. The first run of a series was slower in every series, so all three are shown.

| Variant | Page | HTML bytes | Requests per second (run 1 / 2 / 3) | p50 ms (run 1 / 2 / 3) | p95 ms (run 1 / 2 / 3) | p99 ms (run 1 / 2 / 3) | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Scaffold as generated | `/` | 12,973 | 696 / 960 / 962 | 20.7 / 15.3 / 15.4 | 37.3 / 27.2 / 26.1 | 56.8 / 34.3 / 35.6 | 0 |
| Scaffold as generated | `/about` | 11,568 | 2,043 / 2,259 / 2,183 | 6.6 / 6.0 / 6.2 | 15.2 / 13.3 / 13.7 | 22.2 / 20.6 / 20.5 | 0 |
| Scaffold without plugins | `/` | 12,600 | 635 / 909 / 994 | 22.4 / 16.2 / 14.7 | 41.9 / 28.6 / 25.8 | 58.8 / 37.1 / 37.4 | 0 |
| Scaffold without plugins | `/about` | 9,504 | 2,152 / 2,533 / 2,460 | 6.2 / 5.3 / 5.5 | 14.9 / 11.6 / 12.8 | 21.1 / 17.7 / 19.2 | 0 |

The home page does a server-side data load, so it does more work per request than `/about`.

## What these numbers do not show

- Only one machine, one Node.js version and one app shape.
- Requests per second varied by about 57 percent between runs on `/`. Treat any single run as approximate.
- No TLS, no CDN, no reverse proxy, no real network latency.
- Browser numbers cover transfer of script files only. They are not paint or interaction timings.

## Reproduce

Start the built app, then run the script against it. Part 1 needs only Node.js 18 or newer. Part 2 runs only if `playwright` is installed (`npm install playwright`).

```bash
npx create-resuxjs@1.4.8 app
cd app
npm install
export RESUX_HALAL_REPORT_SIGNING_SECRET=<a-secret-of-at-least-32-characters>
npx resux build
PORT=3000 npx resux start &
node measure.mjs http://localhost:3000 /
node measure.mjs http://localhost:3000 /about
```

For the plugin-free variant, delete the files in `plugins/` before `resux build`.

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
