# Benchmarks

These are measurements of freshly generated Resux apps on one machine, on the day each section names. They are facts about that setup, not a promise for yours, and they make no comparison with any other framework. Rerun the steps below on your own hardware before relying on any number.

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

The browser and the server share two CPUs. Nothing here includes network latency. The tables from "Default template" to "Files on disk" come from the run above. The last section, on the deployed server artifact, is a separate measurement on the published 1.18.2 release and states its own date, version and load.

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

The steps in that block are the browser tables, taken on `resuxjs` 1.15.0; the deployed server table pins the version it measured.

Then open the page in Chrome with the network panel recording and count script responses at load and after the first click; the file sizes above can be read with `stat -c %s` on `.output/public/__resux/chunks/*`.

The deployed server table has its own steps, and they are two scaffolds rather than one, because a second build in one tree is not a clean baseline. The scaffolder installs whatever `resuxjs` the registry serves as newest at that moment, so the version is pinned after scaffolding; without that the block stops reproducing the day a release ships:

```bash
npx create-resuxjs@1.18.2 app-minimal --template minimal --yes --install
npx create-resuxjs@1.18.2 app-island  --template minimal --yes --install

# the scaffolder installs the newest published framework, so the ruler is pinned explicitly
(cd app-minimal && npm install resuxjs@1.18.2 --save-exact)
(cd app-island  && npm install resuxjs@1.18.2 --save-exact)

cd app-island
mkdir -p islands/vue
cp node_modules/resuxjs/templates/default/islands/vue/CounterIsland.vue islands/vue/
cat > pages/island.vue <<'VUE'
<template>
  <main class="page">
    <h1>Island page</h1>
    <VueIsland name="CounterIsland" trigger="visible" :props="{ label: 'Vue island' }" />
  </main>
</template>
VUE
cd ..

export RESUX_HALAL_REPORT_SIGNING_SECRET=<a-secret-of-at-least-32-characters>
(cd app-minimal && npx resux build)
(cd app-island  && npx resux build)

# sums of file sizes, not block allocation; the map count is 0 if the build moved them out
for app in app-minimal app-island; do
  echo "$app server: $(find $app/.output/server -type f -printf '%s\n' | awk '{s+=$1} END {print s}')"
  echo "$app maps inside: $(find $app/.output/server -name '*.map' -printf '%s\n' | awk '{s+=$1} END {print s+0}')"
  echo "$app maps beside: $(find $app/.output/sourcemaps/server -type f -printf '%s\n' | awk '{s+=$1} END {print s}')"
done

# the import, one fresh process per run, from inside the island artifact
cd app-island/.output/server
for i in $(seq 1 9); do
  node --input-type=module -e "const t = performance.now(); await import('resuxjs/node'); console.log((performance.now() - t).toFixed(1))"
done
```

The per-package split comes from the same `find` output with each path under `node_modules/` grouped by the package name that follows it.

There is no shipped script that reproduces every table on this page, and the steps above are the record of how these figures were taken. One of them does have a script: the click path on the minimal template - a counter button and a 200-item `v-for` list, which is the shape in "A resumable page with no island" - is what the framework's own `npm run bench` measures. In a checkout of the framework, `npm run build && npm run bench` builds that app from the packed framework, serves it with the production server and measures it in headless Chromium; `BENCH_RUNS` sets the number of runs (default 9) and `--json` prints the raw result. It covers that page and the timings, not the default template's island page or the files on disk.

The byte figures have their own check, not a benchmark: `npm run test:perf` builds the same packed framework and asserts size caps - the inline bootstrap at 16,700 B raw and 5,280 B gzip, beside the payload and chunk ceilings - so a run that grows past one fails. Those are caps, not measurements: the default template's served inline script is 16,603 B raw and 4,522 B gzip on 1.20.3. `perf-budgets.json` in the framework repository owns the numbers, and it is the file to read rather than any page. This check measures bytes, not timings, and it reproduces none of the tables here.

## The deployed node server

What a deployed server carries is a different measurement from what a page downloads, and it has its own ruler: two scaffolds from the published `create-resuxjs` 1.18.2, each installed to completion with the framework pinned to `resuxjs@1.18.2`, each built exactly once, then the artifact read from disk. The compiler-chain rows below check two things that shipped before this release and are still in it: the source-map move out of the artifact (#999) and the build-only compiler prune (#1001).

| Item | Value |
| --- | --- |
| Date | 2026-12-24 |
| Resux | `resuxjs` 1.18.2 from npm, `create-resuxjs` 1.18.2 |
| Apps | `npx create-resuxjs@1.18.2 app --template minimal --yes --install`, then `npm install resuxjs@1.18.2 --save-exact` in each; one left minimal, one with `islands/vue/CounterIsland.vue` and a page that renders it |
| Builds | one `resux build` per app; neither tree was built twice |
| Machine | Linux 6.1.190, 2 vCPU (Xeon, virtualized), about 2 GB RAM |
| Node.js | v22.24.0 |
| Load | 0.9 to 1.5 on 2 CPUs while installing and building; under 0.5 while the import was measured |
| Server env | `RESUX_HALAL_REPORT_SIGNING_SECRET` set, no other tuning |

A build is only comparable when it is the tree's first build. `.resux-nitro` at the project root and `node_modules/.cache` both survive deleting `.output`, `.resux` and `.nitro`, so a second build in the same tree inherits the first build's server graph, and a baseline taken by adding and removing files in one tree is one build plus a stale one. That is why the two columns come from two scaffolds.

The minimal scaffold is one shape, not the rule. Two builds are the baseline, because an island renders from the server artifact and an app with an island carries a path the island-free build never reaches; an app that asks for the compiler or the image optimizer carries an order of magnitude more again, in the second table below.

| Metric | Minimal scaffold | With one `.vue` island |
| --- | --- | --- |
| `.output/server` on disk | 1,621,933 B (1.5 MiB) | 2,018,457 B (1.9 MiB) |
| Source maps inside that total | 0 B | 0 B |
| Source maps moved to `.output/sourcemaps/server` | 687,282 B | 687,489 B |
| TypeScript compiler in the artifact | absent | absent |
| Vue template compiler chain (`@vue/compiler-*`, `@babel/parser`) | absent | absent |
| `import('resuxjs/node')` inside the artifact | not measured | 60.7 ms median, 59.7 to 64.6 ms over 9 runs |

"On disk" is the sum of the sizes of the files in the directory, not block allocation. Both builds move by a few bytes between runs, a build id or hash inside them, so read 1,621,933 B and 2,018,457 B as one run each rather than exact constants: a second run of the same two trees measured 1,621,953 B and 2,018,483 B, 20 B and 26 B higher. The import figure is one machine's clock; the spread over nine runs is in the last paragraph of this section, and it is not a number to compare across machines.

The island adds 396,524 B, and the delta is attributable rather than one number: `@vue` 363,683 B (runtime-core 221,793 B, runtime-dom 60,843 B, reactivity 53,293 B, shared 27,754 B), `resuxjs` 25,508 B, which is two files the island build adds inside that package, `dist/vue-server-renderer.js` at 24,928 B and `dist/vue-runtime.js` at 580 B, the entries the island's server render goes through, and the app's own entry and chunks 7,333 B. Neither artifact carries a separate `vue` package at 1.18.2, which is why there is no `vue` line in that split. The island column is an island build and not just a bigger tree: served with `node .output/server/index.mjs`, `/island` answers 200 and its HTML carries the island's server-rendered output, the `data-rx-vue-ssr` marker and the island's own markup.

1.18.2 is 10,660 B above the same two builds on 1.18.1, which measured 1,611,273 B and 2,007,803 B on this machine the same evening, and the growth is attributable to the files rather than to the app. Inside the framework's own copy in the artifact, `dist/security/media-fetch.js` (12,571 B) is replaced by `dist/security/guarded-url.js` (10,765 B) and `dist/security/guarded-fetch.js` (11,994 B), and `dist/halal-core/ai/classifyRuntimeContent.js` grows by 460 B; nothing else moves by more than 2 B. That is the font-fetch guard shipping in 1.18.2, one guard shared by the media, font and configured-endpoint fetches instead of a copy for the media path alone. The island's own cost is unchanged between the two releases: `@vue` is 363,683 B in both and the two `resuxjs` entries are 25,508 B in both, while the app's own entry and chunks carry a build hash and move by tens of bytes between runs, so the delta is the same to within that variance rather than to the byte.

The figures this table carried before were 1,597,557 B and 1,996,122 B, measured at resux main `e3d3049b` from a packed framework (`npm pack`). This run measures the published 1.18.2 tarball instead, so the difference of 24,376 B and 22,335 B mixes a change of ruler with two releases' worth of code, and this page does not attribute it further. The old figures are replaced rather than kept beside these, because two numbers from two rulers in one table invite a comparison neither supports.

At main `e1cb622`, before the prune, the same island build measured 3,688,077 B against 2,276,352 B for the minimal one, and the 1,411,725 B it added was the Vue template compiler: `@vue/compiler-*` 667,695 B, `@babel/parser` 531,980 B, `source-map-js` 127,481 B. They arrived through a subpath resolution, not a build step: the island's generated server module imports `resuxjs/vue-server-renderer`, and Node resolves a package subpath through an exports map, where `@vue/server-renderer`'s map answers the `node` condition first - the CommonJS entry, which requires `@vue/compiler-ssr` when it loads. The framework's subpath now re-exports the ESM build, so that entry is never reached; `resuxjs/vue-runtime` names a file instead, and a path into a package skips the exports map, which is why the runtime side never carried it. 688,207 B of the minimal build was source maps counted inside the total.

Source maps now sit beside the artifact instead of in it: 687,282 B of `.output/sourcemaps/server` for the minimal build. The numbers in the table are what a server runs, not what a debugger reads, and that directory has to travel with the build if you read production stack traces.

The ceilings are in `deploy-artifact-budget.json`, and each names the build it is measured on: `nodeServerBytes` 3,000,000 B applies to both node builds above, `halalAppServerBytes` 40,000,000 B to the app `scripts/test-deploy-artifact-serves.mjs` builds, and `typescriptBytes` 9,600,000 B, `vueGraphBytes` 800,000 B and `imageOptimizerBytes` 21,600,000 B to the packages inside that app.

An app that asks for more carries more, by an order of magnitude each time. On the app that imports `resuxjs/halal`, renders an island and uses the image pipeline, at resux main `e3d3049b`, which this run did not repeat:

| What the app uses | What the artifact carries | Bytes |
| --- | --- | --- |
| `resuxjs/halal` on a route | TypeScript, for the scanner | 9,123,975 B |
| `<ResuxImg>` on a page | sharp with this host's platform pair, plus `@img`, `detect-libc` and `semver` | 20,608,751 B |
| a Vue island | the `vue` and `@vue` graph | 446,546 B |
| all three | the whole `.output/server` | 32,305,244 B (34,086,628 B before the prune) |

An app that uses none of the three carries none of them: that is what the 1,621,933 B build above is.

`npm run test:artifact` in a checkout of the framework reproduces the shape of the first table and enforces its budget, not the bytes in it: it packs the checkout's own `dist` into the scaffold, which is the packed-framework ruler the older figures on this page used, so its totals are a different reading from the published tarball above. It asserts the byte budget (3,000,000 B) on both builds, asserts the compiler chain's absence, and prints the import median for the minimal build without asserting it. `npm run test:artifact:serves` reproduces the second on the same packed-framework ruler, with `--tarball` to name a released package instead; its app's other dependencies come from the registry, so those bytes can move with them. The import time is printed rather than gated because a CI runner's clock is not a stable ruler: the byte budget catches a regression, and a timing gate would only teach people to switch the check off. Read the import time as an order of magnitude, not as a figure to compare across machines: the same build measured 58-84 ms across runs on an earlier day, on different machines and Node versions, 57.4 to 64.9 ms over nine fresh processes on the machine above, and it was about 400 ms before the #978 prune, when the same artifact measured 12,253,077 B.
