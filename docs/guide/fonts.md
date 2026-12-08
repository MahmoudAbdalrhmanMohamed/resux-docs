# Fonts (`resuxjs/fonts`)

The deep font documentation lives in the dedicated [Fonts](/fonts/) section:

- [Overview](/fonts/)
- [Configuration and TypeScript API](/fonts/configuration)
- [Performance, Zero-CLS, and CSP](/fonts/performance)

This guide URL remains available so existing links continue to work.

## Modern Font Engine Scope

`resuxjs/fonts` provides:

- **`autoScan` (default `true`):** hands the configured families to the `fontless` build integration. It does not discover `font-family` declarations from your CSS or templates in a production build: a build with `families: []` and a stylesheet declaring `font-family: 'ScannedFont'` emits no font link, `@font-face` rule or warning. Declare every family you use under `families`.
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
