# Head and SEO

Resux composes global configuration, module contributions, page metadata, component head calls, and i18n alternate links into the rendered document head.

## Global head

```ts
export default defineResuxConfig({
  app: {
    head: {
      title: 'My App',
      meta: [
        { name: 'description', content: 'A Resux application' },
        { name: 'theme-color', content: '#111827' }
      ],
      link: [{ rel: 'icon', href: '/favicon.svg' }],
      htmlAttrs: { lang: 'en' },
      bodyAttrs: { class: 'app-body' }
    }
  }
})
```

Global/module head composition supports arrays such as `meta`, `link`, `script`, `style`, and `noscript`, plus merged HTML/body attributes.

A `noscript` entry takes a string, which becomes its text, or an object with `textContent`, `innerHTML` or `children` for its content and an optional `link` array for the elements to load when scripts are off. A closing `</noscript` inside the content is escaped.

## `useHead`

```ts
useHead({
  title: 'Pricing',
  meta: [{ name: 'description', content: 'Pricing options' }],
  link: [{ rel: 'canonical', href: 'https://example.com/pricing' }],
  htmlAttrs: { lang: 'en' }
})
```

Use structured entries rather than interpolating untrusted HTML into head fields.

### Reactive head values and style descriptors

`useHead` accepts reactive refs or getter functions across `title`, `htmlAttrs`, `bodyAttrs`, `meta`, `link`, and `style`. Style descriptors (`style: [...]`) support `textContent`, `children`, or `innerHTML` (with `textContent` preferred), alongside attributes such as `id`, `media`, `nonce`, and `blocking`:

```ts
const themeColor = ref('#0f172a')

useHead({
  meta: [{ name: 'theme-color', content: themeColor }],
  style: [
    {
      id: 'critical-tokens',
      textContent: ':root { --brand: #38bdf8; }'
    }
  ]
})
```

### Critical `<meta>` tag ordering

Resux automatically places critical document-level `<meta>` tags (`charset`, `http-equiv` such as Content Security Policy, and `viewport`) at the very top of `<head>`—before preload links, stylesheets, and scripts—so browser parsers apply character encoding, viewport sizing, and security policies before fetching subresources.

### Meta tag deduplication

When head entries from several sources (modules, layouts, `useHead`, `useSeoMeta`, page metadata) are merged, `<meta>` tags are deduplicated by key: `charset`, `name`, `property`, or `http-equiv`. The last entry wins, so a page-level call overrides layout and global defaults. Deduplication resolves conflicts across entries only: repeated tags inside a single entry are preserved, so intentional lists such as multiple `og:image` tags from one `useSeoMeta` call still emit every entry. The global `app.head` config, `definePageMeta` metadata, and the runtime i18n head (which supplies locale `htmlAttrs` and alternate links, not meta tags) merge into one shared entry before everything else: page metadata overrides same-key tags from `app.head` during that merge, but same-key repeats written within `app.head` itself are kept. Critical tags (`charset`, `viewport`, and `http-equiv` meta) always render at the top of `<head>` regardless of source position; every other winning tag keeps the position it had in the source entry it came from, so a page override of `description` appears where the page emitted it, not where the layout's dropped tag sat. This ordering guarantee covers server rendering: on client-side navigation, head reconciliation reuses existing matching tags in place and only appends new ones, so reordering an already-mounted list (for example swapping two `og:image` entries) does not move the mounted elements.

Reconciliation only touches head elements the runtime marked with `data-rx-head="true"`; tags already in the document without that marker are left alone across navigation.

Page metadata from `definePageMeta` merges before layout head entries, so a layout `useHead` value for the same key, such as `description`, overrides the page's `definePageMeta` value. Only `useHead` or `useSeoMeta` calls made in the page component itself override layout values.

## `useSeoMeta`

```ts
useSeoMeta({
  title: 'Product',
  description: 'Product details',
  robots: 'index,follow',
  ogTitle: 'Product',
  ogDescription: 'Product details',
  ogImage: 'https://example.com/og.png',
  twitterCard: 'summary_large_image',
  twitterImage: 'https://example.com/og.png'
})
```

The helper maps common keys to name/property meta entries.

## Page metadata

```ts
definePageMeta({
  title: 'Dashboard',
  meta: [{ name: 'robots', content: 'noindex' }]
})
```

For dynamic SEO, use `useHead` or `useSeoMeta` in setup.

## Image preload priority

The renderer can prioritize relevant head image preloads so critical images are discovered early. Use responsive media attributes and avoid preloading every image.

## i18n SEO

When enabled, i18n can add canonical and alternate `hreflang` links. Configure:

```ts
i18n: {
  seo: { hreflang: true }
}
```

## Inspect SEO

```sh
resux inspect seo
resux inspect seo --json
```

The SEO target checks route metadata and reports diagnostics such as missing canonical information in applicable test routes.

## Safety notes

- Escape or validate user-derived titles and URLs.
- Do not inject arbitrary scripts from user input.
- Keep canonical and Open Graph URLs absolute in production.
- Keep private runtime config out of head output.
