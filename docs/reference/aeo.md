# Answer Engine Module (`resuxjs/aeo`)

`resuxjs/aeo` writes the two files an answer engine reads before it fetches a page, `llms.txt` and `llms-full.txt`, and it adds page-level JSON-LD through `useAeo()`.

```ts
export default defineResuxConfig({
  modules: ['resuxjs/aeo'],
  aeo: {
    siteUrl: 'https://example.com',
    name: 'Acme',
    description: 'What Acme does, in one sentence.',
    logo: 'https://example.com/logo.png',
    sameAs: ['https://x.com/acme']
  }
})
```

The module reads the top-level `aeo` key. The tuple form is equivalent when you would rather keep the options next to the module: `modules: [['resuxjs/aeo', { siteUrl: 'https://example.com' }]]`. A project that writes both gets a shallow merge, with the tuple winning on a collision.

Without `siteUrl` the module returns at setup and writes nothing. `name` falls back to the hostname of `siteUrl` when it is empty.

This `siteUrl` is the module's own option. It does not read the top-level [`siteUrl`](/reference/configuration#siteurl) field, and that field does not read it: they are the same value stated twice, so set both to the same origin.

## Options

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `siteUrl` | `string` | `''` | Absolute origin. Required. |
| `name` | `string` | hostname | Organization and WebSite name, and the first breadcrumb. |
| `description` | `string` | `''` | Written into the site blocks and used as the `llms.txt` summary. |
| `logo` | `string` | `''` | Organization logo URL. |
| `sameAs` | `string[]` | `[]` | Organization profiles elsewhere. |
| `llmsTxt` | `boolean` | `true` | Write `llms.txt` from the route manifest. |
| `llmsFullTxt` | `boolean` | `true` | Produce `llms-full.txt` from rendered pages. |
| `pages` | `Record<string, { title?: string; description?: string }>` | `{}` | Per-path labels and summaries for `llms.txt`, keyed by path. |

## What the module adds to every page

Organization and WebSite describe the site, not the page, so the module writes both as `application/ld+json` scripts into the app head once, and every page carries them. It also extends the runtime config with `public.aeo = { siteUrl, name }`, which is what `useAeo()` reads when a page does not pass a URL.

Nothing here invents a value: a field the caller did not supply is left out rather than filled with a guess, because an engine that reads a wrong `datePublished` repeats it as fact.

## `llms.txt`

Built at build time from the route manifest the compiler resolved, and written into the build's generated public directory. Only real paths are listed: a dynamic route such as `/blog/[slug]` has no single URL, so it is skipped, the same rule the sitemap uses.

The file is a title line, the summary as a blockquote when `description` is set, and one line per page: `- [Title](absolute-url): description`. A page's title comes from the `pages` map, then from the last path segment turned into words (`/release-notes` becomes `Release Notes`), then `Home` for `/`.

## `llms-full.txt`

This one needs rendered pages, so how it is produced depends on the target:

- **Static or prerendered output**: after the Nitro build finishes, the module reads every `.html` file in `.output/public`, turns each into text, and writes `llms-full.txt` there. It runs after Nitro rather than at build:done because Nitro replaces `.output/public` afterwards.
- **A target that renders per request**: no prerendered HTML exists at build time, so the module contributes a Nitro route that renders each route once through Nitro's in-process `$fetch`, builds the same text, and caches it for the life of the process. The module logs that it took this path instead of writing the file.

A page with no visible text is left out of the file. An empty section would tell a reader the page is empty, which is a lie about a page that simply had not rendered. The build logs how many pages were rendered out of how many were visited.

## `useAeo()`

`useAeo()` runs inside a page's setup and writes that page's own head entries:

```ts
useAeo({
  article: { headline: 'Shipping v1.4', datePublished: '2026-12-01' },
  faq: [{ question: 'Is it free?', answer: 'Yes.' }]
})
```

| Input | Effect |
| --- | --- |
| `url` | Canonical URL. Defaults to `siteUrl` plus the current path. |
| `canonical` | Write the canonical link. Defaults to `true`; `false` writes none. |
| `article` | Article markup. `url` comes from the canonical URL, so it is not passed here. |
| `faq` | Question/answer pairs, written as `FAQPage` only when every pair has both sides. |
| `breadcrumb` | Breadcrumb trail. Defaults to one derived from the path; `false` writes none. |

The breadcrumb trail starts at the site name, then one crumb per path segment, and needs at least two items: a one-segment path has nothing to describe, so no `BreadcrumbList` is written for it.

::: info i18n owns the canonical link
When the app configures `resux:i18n`, that module already writes the canonical link with the locale prefix normalized. `useAeo()` then writes no canonical link, because two canonical URLs on one page is worse than none.
:::

## Text extraction

`htmlToText()` is the function behind both files and the delivery report: it removes scripts, styles and `noscript`, prefers the contents of `<main>` when there is one, strips the remaining tags, decodes the common entities, and collapses whitespace.

## Public API

```ts
import aeoModule, {
  useAeo,
  buildLlmsTxt,
  buildLlmsFullTxt,
  htmlToText,
  type ResuxAeoModuleOptions,
  type UseAeoInput,
  type LlmsTxtEntry,
  type LlmsTxtOptions,
  type LlmsFullPage,
  type LlmsFullTxtOptions
} from 'resuxjs/aeo'
```

- `buildLlmsTxt({ name, summary?, siteUrl, entries })` returns the `llms.txt` text for entries you supply.
- `buildLlmsFullTxt({ name, summary?, siteUrl, pages })` returns the `llms-full.txt` text, skipping pages whose text is empty.
- `htmlToText(html)` returns the visible text of a rendered page: the `<main>` subtree when the page has one, otherwise the `<body>`, with scripts, styles, `noscript` and tags removed. Head text such as `<title>` is never included, so a page whose body is empty has no text.

The JSON-LD builders behind `useAeo()` are internal to the package. Use `useAeo()` in a page rather than assembling schema.org objects yourself.

## Related

- [`resuxjs/seo`](./seo.md) for `sitemap.xml` and `robots.txt`.
- [`resuxjs/geo`](./geo.md) for crawler policy and the delivery report.
- [Head and SEO](/guide/head-seo) for titles, descriptions, Open Graph and `robots` meta tags.
