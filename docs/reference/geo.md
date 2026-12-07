# AI Crawler Module (`resuxjs/geo`)

`resuxjs/geo` decides what the AI crawlers named in `robots.txt` may fetch, and reports what a crawler that does not run JavaScript receives from each page.

```ts
export default defineResuxConfig({
  modules: ['resuxjs/seo', 'resuxjs/geo'],
  seo: { siteUrl: 'https://example.com' },
  geo: {
    aiCrawlers: 'search-only',
    deliveryReport: true
  }
})
```

Each module reads the top-level key of its own name. The tuple form is equivalent when you would rather keep the options next to the module: `modules: [['resuxjs/seo', { siteUrl: 'https://example.com' }], ['resuxjs/geo', { aiCrawlers: 'search-only' }]]`. A project that writes both gets a shallow merge, with the tuple winning on a collision.

## Options

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `aiCrawlers` | `'open' \| 'search-only' \| 'closed'` | `'open'` | Which crawler groups to write into `robots.txt`. |
| `deliveryReport` | `boolean` | `true` | Print the delivery table after the build. |

An unknown `aiCrawlers` value throws at setup rather than being ignored, so a typo cannot silently leave the policy open.

## The three policies

| Policy | robots.txt effect |
| --- | --- |
| `open` | Nothing. The module contributes no groups, so `robots.txt` is byte-identical to an app without it. |
| `search-only` | Crawlers that fetch a page to answer a question or cite it get `Allow: /`; crawlers that collect content for training get `Disallow: /`. |
| `closed` | Every listed crawler gets `Disallow: /`. |

The split follows each operator's own documentation, not a guess about intent. Answer-time crawlers are `OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`, `Claude-SearchBot`, `Claude-User`, `Perplexity-User`, `Amzn-SearchBot`, `Amzn-User` and `Meta-ExternalFetcher`. Training crawlers are `GPTBot`, `ClaudeBot`, `Google-Extended`, `Applebot-Extended`, `CCBot`, `Bytespider`, `meta-externalagent` and `Amazonbot`.

Two of them, `Amzn-User` and `Meta-ExternalFetcher`, document that they may not follow `robots.txt`. The module still writes their group, because a rule is what an operator can be held to, and the delivery report names them so you are not told a rule you wrote will be obeyed when it may not be.

::: warning A robots.txt rule is a request, not enforcement
Nothing in this module blocks a request. If a crawler ignores the file, the page is served. Blocking has to happen at the edge or in middleware.
:::

## Where the rules land

The module does not write `robots.txt` itself when another module owns the file. It contributes its groups to the same registry [`resuxjs/seo`](./seo.md) writes from, so the crawler groups appear in one file with the app's own `Allow`/`Disallow` lines, in either setup order. If nothing else writes `robots.txt`, the module writes the file from the same builder so the policy is never silently dropped.

## The delivery report

With `deliveryReport` on, the module scans the HTML a build emitted into `.output/public` and prints a table after the build finishes:

```
route        bytes   words  content  json-ld
/            12480     312  content        2
/dashboard    2210       0  empty          0
[resux:geo] 1 of 2 page(s) have no text in their HTML: a crawler that does not run JavaScript sees them empty.
```

`bytes` is the size of the HTML file a crawler downloads, `words` is the visible text in that HTML without scripts, styles or `noscript`: the `<main>` subtree when the page has one, otherwise the `<body>`, so a `<title>` is never counted as page text, `content` says whether any of it is text or only appears after the client bundle runs, and `json-ld` counts `application/ld+json` script tags.

On a target that renders per request there is no build-time HTML to read, and the report says so instead of printing an empty table. When the policy names crawlers that may ignore `robots.txt`, the report adds a line naming them.

The same table is available without the module. `resux check --ai-delivery` prints it from the last build's `.output/public` (see [`resux check`](/reference/cli#check)). The command does not load the app config, so the line naming crawlers that may ignore `robots.txt` is always printed there, whatever policy the app sets.

## Public API

```ts
import geoModule, {
  AI_CRAWLERS,
  resolveAiCrawlerGroups,
  analyzeHtml,
  formatAiDeliveryReport,
  scanAiDelivery,
  type AiCrawlerPolicy,
  type AiDeliveryReport,
  type AiDeliveryRow
} from 'resuxjs/geo'
```

- `AI_CRAWLERS` is the crawler list the policies are built from: `userAgent`, `purpose` (`'answer'` or `'training'`), and `ignoresRobots` when the operator documents that the agent may bypass the file.
- `resolveAiCrawlerGroups(policy)` returns the `robots.txt` groups for a policy. `'open'` returns none.
- `analyzeHtml(route, html)` returns one report row for a page you already have in memory.
- `scanAiDelivery(publicDir)` reads every `.html` file under a directory and returns the rows plus how many are empty.
- `formatAiDeliveryReport(report, bypassAgents?)` renders the table as text.

These are build-time helpers: they read the filesystem and belong in build tooling, not in browser code.

## Related

- [`resuxjs/seo`](./seo.md) for `sitemap.xml`, `robots.txt` and who writes them.
- [`resuxjs/aeo`](./aeo.md) for `llms.txt`, `llms-full.txt` and JSON-LD.
