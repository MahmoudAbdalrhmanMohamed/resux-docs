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

The byte figures have their own check, not a benchmark: `npm run test:perf` builds the same packed framework and asserts size budgets - the inline bootstrap at 14,900 B raw / 5,280 B gzip, the payload and chunk ceilings - so a run that grows past a budget fails. It measures bytes, not timings, and it reproduces none of the tables here.

## The deployed node server

What a deployed server carries is a different measurement from what a page downloads, and it has its own ruler: the packed framework (`npm pack`) installed into a minimal scaffold, built by its CLI, then the artifact read from disk. Measured at resux main `e3d3049b` (after the source maps left the artifact in #999 and the build-only compiler prune in #1001), on the same machine class as the tables above.

The minimal scaffold is one shape, not the rule. Two builds are the baseline, because an island renders from the server artifact and an app with an island carries a path the island-free build never reaches; an app that asks for the compiler or the image optimizer carries an order of magnitude more again, in the second table below.

| Metric | Minimal scaffold | With one `.vue` island |
| --- | --- | --- |
| `.output/server` on disk | 1,597,557 B (1.5 MiB) | 1,996,122 B (1.9 MiB) |
| Source maps inside that total | 0 B | 0 B |
| Source maps moved to `.output/sourcemaps/server` | 688,202 B | 688,412 B |
| TypeScript compiler in the artifact | absent | absent |
| Vue template compiler chain (`@vue/compiler-*`, `@babel/parser`) | absent | absent |
| `import('resuxjs/node')` inside the artifact | tens of milliseconds; the spread is below, and it is not a figure to compare | not measured |

The island build moves by a few bytes between runs, a build id or hash inside it, so read 1,996,122 B as one run rather than an exact constant.

The island adds 398,565 B, and the delta is attributable rather than one number: `@vue` 388,458 B, `vue` 3,361 B, `resuxjs` 149 B. At main `e1cb622`, before the prune, the same island build measured 3,688,077 B against 2,276,352 B for the minimal one, and the 1,411,725 B it added was the Vue template compiler: `@vue/compiler-*` 667,695 B, `@babel/parser` 531,980 B, `source-map-js` 127,481 B. They arrived through a subpath resolution, not a build step: the island's generated server module imports `resuxjs/vue-server-renderer`, and Node resolves a package subpath through an exports map, where `@vue/server-renderer`'s map answers the `node` condition first - the CommonJS entry, which requires `@vue/compiler-ssr` when it loads. The framework's subpath now re-exports the ESM build, so that entry is never reached; `resuxjs/vue-runtime` names a file instead, and a path into a package skips the exports map, which is why the runtime side never carried it. 688,207 B of the minimal build was source maps counted inside the total.

Source maps now sit beside the artifact instead of in it: 688,202 B of `.output/sourcemaps/server` for the minimal build. The numbers in the table are what a server runs, not what a debugger reads, and that directory has to travel with the build if you read production stack traces.

The ceilings are in `deploy-artifact-budget.json`, and each names the build it is measured on: `nodeServerBytes` 3,000,000 B applies to both node builds above, `halalAppServerBytes` 40,000,000 B to the app `scripts/test-deploy-artifact-serves.mjs` builds, and `typescriptBytes` 9,600,000 B, `vueGraphBytes` 800,000 B and `imageOptimizerBytes` 21,600,000 B to the packages inside that app.

An app that asks for more carries more, by an order of magnitude each time. On the app that imports `resuxjs/halal`, renders an island and uses the image pipeline, at the same commit:

| What the app uses | What the artifact carries | Bytes |
| --- | --- | --- |
| `resuxjs/halal` on a route | TypeScript, for the scanner | 9,123,975 B |
| `<ResuxImage>` on a page | sharp with this host's platform pair, plus `@img`, `detect-libc` and `semver` | 20,608,751 B |
| a Vue island | the `vue` and `@vue` graph | 446,546 B |
| all three | the whole `.output/server` | 32,305,244 B (34,086,628 B before the prune) |

An app that uses none of the three carries none of them: that is what the 1,597,557 B build above is.

`npm run test:artifact` in a checkout of the framework reproduces the first table: it packs the framework, builds both scaffolds, asserts the byte budget (3,000,000 B) on both, asserts the compiler chain's absence, and prints the import median without asserting it. `npm run test:artifact:serves` reproduces the second. The import time is printed rather than gated because a CI runner's clock is not a stable ruler: the byte budget catches a regression, and a timing gate would only teach people to switch the check off. Read the import time as an order of magnitude, not as a figure to compare across machines: the same build measured 58-84 ms across runs today, on different machines and Node versions, and it was about 400 ms before the #978 prune, when the same artifact measured 12,253,077 B.
