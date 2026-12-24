# SEO Module (`resuxjs/seo`)

`resuxjs/seo` writes `sitemap.xml` and `robots.txt` for the app at build time, from the route manifest the compiler already resolved. Both files go into the build's generated public directory, which Nitro serves like `public/` on every target, static included, because it is indexed at build time rather than after it.

```ts
export default defineResuxConfig({
  modules: ['resuxjs/seo'],
  seo: {
    siteUrl: 'https://example.com'
  }
})
```

The module reads the top-level `seo` key. The tuple form is equivalent when you would rather keep the options next to the module: `modules: [['resuxjs/seo', { siteUrl: 'https://example.com' }]]`. A project that writes both gets a shallow merge, with the tuple winning on a collision.

Without `siteUrl` the module returns at setup and writes nothing: absolute URLs need an origin, and a sitemap of relative paths is not a sitemap.

This `siteUrl` is the module's own option. It does not read the top-level [`siteUrl`](/reference/configuration#siteurl) field, and that field does not read it: they are the same value stated twice, so set both to the same origin.

## Options

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `siteUrl` | `string` | `''` | Absolute origin, for example `https://example.com`. Required; without it neither file is written. |
| `sitemap` | `boolean` | `true` when `siteUrl` is set | Write `sitemap.xml`. |
| `robots` | `boolean` | `true` when `siteUrl` is set | Write `robots.txt`. |
| `include` | `string[]` | `['/**']` | Route patterns to keep. |
| `exclude` | `string[]` | `['/404', '/500']` | Route patterns to drop, checked after `include`. |
| `routes` | `string[]` | `[]` | Extra URLs the compiler cannot enumerate, such as the real paths behind `/blog/[slug]`. |
| `lastmod` | `string \| false` | build date | ISO date written as `<lastmod>` on every URL, or `false` for none. |
| `disallow` | `string[]` | `[]` | Paths disallowed for every crawler in `robots.txt`. |
| `allow` | `string[]` | `[]` | Paths allowed for every crawler in `robots.txt`. |

## Which routes reach the sitemap

A path is kept when it matches `include`, does not match `exclude`, and is not dynamic: a route containing `[` or `:` has no single URL at build time and is skipped, the same rule `llms.txt` uses. List the real URLs of those pages in `routes`.

Patterns match the way route rules do: `**` spans segments, `*` stays inside one segment, and a pattern ending in `/**` also matches the prefix itself, so `/blog/**` covers both `/blog` and `/blog/post`. The final list is de-duplicated and sorted.

## What the two files contain

`sitemap.xml` is a standard `<urlset>`: one `<url>` per kept path, absolute, with `<lastmod>` when a date is set. XML metacharacters in a path are escaped.

When the app configures `resux:i18n`, locale variants of the same page are grouped by the path they share once the locale prefix is removed, and every URL of the group carries one `<xhtml:link rel="alternate" hreflang="...">` per variant, the URL's own language included. That is what a search engine expects for translated pages, and it is why the `urlset` then declares the `xhtml` namespace.

`robots.txt` is written in this order: a `User-agent: *` group with the `allow` lines then the `disallow` lines, then one group per crawler contributed by another module, then a `Sitemap:` line unless `sitemap` is off.

::: info robots.txt has one writer
This module claims the file. A module that wants lines in it, such as [`resuxjs/geo`](./geo.md), contributes groups to a registry instead of writing its own copy, so two modules can never overwrite each other's version and setup order does not matter. If `resuxjs/seo` is not writing `robots.txt`, `resuxjs/geo` writes the file itself from the same builder.
:::

## Public API

The package entry point exports the module and its option type:

```ts
import seoModule, { type ResuxSeoModuleOptions } from 'resuxjs/seo'
```

The text builders behind the files are internal to the package. If you need sitemap or robots text without a build, generate it in your own code rather than importing them.

## Related

- [Head and SEO](/guide/head-seo) for page metadata, canonical links and `robots` meta tags.
- [`resuxjs/aeo`](./aeo.md) for `llms.txt` and page-level JSON-LD.
- [`resuxjs/geo`](./geo.md) for AI crawler policy and the delivery report.
