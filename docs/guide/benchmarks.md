# Benchmarks

These are measurements of a freshly generated Resux app on one machine, on one day. They are facts about that setup, not a promise for yours, and they make no comparison with any other framework. Rerun the steps below on your own hardware before relying on any number.

## Setup

| Item | Value |
| --- | --- |
| Date | 2026-12-19 |
| Resux | `resuxjs` 1.15.0 from npm, resux main `5388f38` |
| App | `npx create-resuxjs@latest app` (default template), `npm install`, `resux build`, `node .output/server/index.mjs` |
| Second app | `npx create-resuxjs@latest app --template minimal`, plus one page with a counter button and a 200-item `v-for` list |
| Machine | Linux 6.1, 2 vCPU (virtualized), about 2 GB RAM |
| Node.js | v22.24.0 |
| Browser | Google Chrome 159.0.8154.58 (headless, no cache), on the same machine as the server |
| Server env | `RESUX_HALAL_REPORT_SIGNING_SECRET` set, no other tuning |

The browser and the server share two CPUs. Nothing here includes network latency.

## Default template: what the browser downloads

Script responses counted from the browser's network events, no cache, median of 9 cold loads. Brotli is what the server sent on the wire here; the gzip column is the same files compressed with gzip, shown for comparison, not a second transfer.

| Page | Script files at load | Raw | gzip | Brotli |
| --- | --- | --- | --- | --- |
| `/` (a Vue island) | 3 | 256,408 B | 85,993 B | 75,454 B |
| `/about` (no client work) | 0 | 0 B | 0 B | 0 B |

The three files on `/` are the 1,298 B re-export shim, the 186,468 B runtime chunk and the 68,642 B island module. The server answered all three with brotli. The island page's HTML is 21,518 B raw and 6,456 B gzip, and it carries 13,543 B of inline bootstrap (3,763 B gzip) plus a 1,826 B JSON payload.

`/about` has no `<script>` tag at all. That is the resume claim measured, not asserted: a page with no client work requests no JavaScript.

## A resumable page with no island

The minimal template with one page that has a click handler and a 200-item list. Nothing is loaded at page load; the first click fetches the runtime and the handler.

| Moment | Script files | Raw | gzip |
| --- | --- | --- | --- |
| Page load | 0 | 0 B | 0 B |
| After the first click | 3 (shim, runtime chunk, handler) | 192,129 B | 60,638 B |

The page carries 5,960 B of inline script (2,083 B gzip) and a 2,098 B JSON payload at load. The click handler was 4,363 B raw. Time from the click to the first DOM change: 25.8 ms, including fetching and starting the runtime. On the island page, where the island is already loaded at page load, the same measurement is 9.7 ms.

## Files on disk

Read from `.output/public/__resux/` after `resux build`, uncompressed size plus the `.gz` and `.br` copies the build writes beside it.

| File | Raw | gzip | Brotli |
| --- | --- | --- | --- |
| `chunks/runtime-client-*.mjs` | 186,468 B | 58,610 B | 50,608 B |
| `chunks/media-*.mjs` | 41,127 B | 9,491 B | 8,451 B |
| `runtime/vue-islands/CounterIsland.*.mjs` | 68,642 B | 26,673 B | 24,301 B |

A checkout of the framework builds the same chunk slightly larger (187,863 B raw), because it resolves the framework's own pinned Vite instead of the app's; the README states which ruler each figure comes from.

## What these numbers do not show

- One machine, one Node.js version, one app shape.
- No TLS, no CDN, no real network latency, no cold start of the server.
- Server throughput and latency are not measured here. The previous table on this page was measured on 1.4.8 and no longer described the code, so it was removed rather than left to mislead; the old script it used is in this page's history.
- Only script transfer is counted. Paint and layout timings are not.

## Reproduce

```bash
npx create-resuxjs@latest app
cd app
npm install
export RESUX_HALAL_REPORT_SIGNING_SECRET=<a-secret-of-at-least-32-characters>
npx resux build
PORT=3000 node .output/server/index.mjs
```

Then open the page in Chrome with the network panel recording and count script responses at load and after the first click; the file sizes above can be read with `stat -c %s` on `.output/public/__resux/chunks/*`.

There is no shipped script that reproduces every table on this page, and the steps above are the record of how these figures were taken. One of them does have a script: the click path on the minimal template - a counter button and a 200-item `v-for` list, which is the shape in "A resumable page with no island" - is what the framework's own `npm run bench` measures. In a checkout of the framework, `npm run build && npm run bench` builds that app from the packed framework, serves it with the production server and measures it in headless Chromium; `BENCH_RUNS` sets the number of runs (default 9) and `--json` prints the raw result. It covers that page and the timings, not the default template's island page or the files on disk.

The byte figures have their own check, not a benchmark: `npm run test:perf` builds the same packed framework and asserts size budgets - the inline bootstrap at 14,720 B raw / 5,280 B gzip, the payload and chunk ceilings - so a run that grows past a budget fails. It measures bytes, not timings, and it reproduces none of the tables here.

## The deployed node server

What a deployed server carries is a different measurement from what a page downloads, and it has its own ruler: the packed framework (`npm pack`) installed into a minimal scaffold, built by its CLI, then the artifact read from disk. Measured at resux main `cb8472d` (after the runtime-entry prune in #978), on the same machine class as the tables above:

| Metric | Value | How it is taken |
| --- | --- | --- |
| `.output/server` on disk | 2,546,294 B (2.4 MiB) | every file under the directory, summed |
| TypeScript compiler in the artifact | absent | the compiler was 8.8 MB of the 13 MB artifact before the prune |
| `import('resuxjs/node')` inside the artifact | median 79.5 ms (min 75.9, max 89.6) | five cold Node processes, each importing once |

The same artifact before #978 measured 12,253,077 B and a 418 ms import on this machine, which is what the prune changed.

`npm run test:artifact` in a checkout of the framework reproduces this: it packs the framework, builds the scaffold, asserts the byte budget (3,000,000 B) and the compiler's absence, and prints the import median without asserting it. The import time is printed rather than gated because a CI runner's clock is not a stable ruler: the byte budget catches a regression, and a timing gate would only teach people to switch the check off. Treat the import figure as the shape of the cost - about 80 ms here, about 400 ms before the prune - not as a number to compare across machines.
