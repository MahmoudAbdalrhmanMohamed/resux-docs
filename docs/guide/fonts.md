# Fonts (`resuxjs/fonts`)

The deep font documentation lives in the dedicated [Fonts](/fonts/) section:

- [Overview](/fonts/)
- [Configuration and TypeScript API](/fonts/configuration)
- [Performance, Zero-CLS, and CSP](/fonts/performance)

This guide URL remains available so existing links continue to work.

## Modern Font Engine Scope

`resuxjs/fonts` provides:

- **`autoScan` (default `true`):** walks the app's own CSS and templates for `font-family` declarations, downloads the families it finds, and writes them to `public/_resux/fonts` with `@font-face` rules, so they are served from your origin. It also hands the families you declare under `families` to the `fontless` build integration. A family that cannot be fetched fails the build unless `scan.onError: 'warn'` is set.
- **Zero-CLS fallback metric overrides:** Calculates and emits `@font-face` rules with `size-adjust`, `ascent-override`, and `descent-override` using `fontaine`.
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
