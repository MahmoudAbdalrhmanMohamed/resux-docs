# Fonts (`resuxjs/fonts`)

The deep font documentation lives in the dedicated [Fonts](/fonts/) section:

- [Overview](/fonts/)
- [Configuration and TypeScript API](/fonts/configuration)
- [Performance, Zero-CLS, and CSP](/fonts/performance)

This guide URL remains available so existing links continue to work.

## Modern Font Engine Scope

`resuxjs/fonts` provides:

- **`autoScan` (default `true`):** walks the app's own CSS and templates for `font-family` declarations, downloads the families it finds, and writes them to `public/_resux/fonts` with `@font-face` rules, so they are served from your origin. It also hands the families you declare under `families` to the `fontless` build integration. A family the scan found that cannot be fetched does not stop the build: it keeps the runtime stylesheet link it had before the scan existed, and the build names the family, the file and the line it is used at and says the page will request it from the provider at runtime. `scan.onError: 'error'` stops the build instead. A family whose files arrive but whose licence text does not is left out of the output rather than shipped without its terms (`scan.onLicenceMissing`, default `'skip'`; `'error'` stops the build and `'warn'` ships the files with a licence file naming the source).
- **Zero-CLS fallback metric overrides:** Calculates and emits `@font-face` rules with `size-adjust`, `ascent-override`, and `descent-override` using `fontaine`.
- **Declared families are refused when they cannot be delivered.** A family you declare under `families` is a demand, not a discovery. If the build self-hosts no files for a Google-hosted family, the page is linked to the family's Google stylesheet at runtime, so the build probes that exact link: a family Google answers for and does not serve - a typo, or a family the provider retired - stops the build, naming the family and saying that the page would get nothing back and fall back, and what to do about it: check the spelling, self-host the files, or remove the family. A probe that cannot reach Google stops nothing: the link is kept and the build says the check could not run.
- **Multi-provider font delivery:** Native support for Google Fonts, local self-hosted files, and custom font providers.
- **Semantic named weights & variable axes:** Weight normalization from `'thin'` to `'black'` and variable axis declarations (`axes: { wght: 700 }`).
- **Flexible loading strategies:** `eager`, `preload`, and `lazy` loading with automatic preconnect hints.

```ts
export default defineResuxConfig({
  modules: [
    ['resuxjs/fonts', {
      autoScan: true,
      families: [
        {
          name: 'Inter',
          weights: ['regular', 'bold'],
          fallbacks: ['Arial'],
          variable: '--font-inter',
        }
      ]
    }]
  ]
})
```

See [Font Performance and Zero-CLS](/fonts/performance) for best practices on Core Web Vitals and layout stability.
