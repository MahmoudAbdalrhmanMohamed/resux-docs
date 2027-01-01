# Font Configuration

Resux provides a unified, strongly-typed font configuration interface supporting automatic CSS/template scanning, fontless integration for configured families, Fontaine zero-CLS fallback metrics, local self-hosted files, and multi-provider options.

## Module options (`ResuxFontsModuleOptions`)

```ts
export interface ResuxFontsModuleOptions {
  /** Scan the app's CSS and templates and self-host the families found; also maps configured families into fontless. Defaults to true. */
  autoScan?: boolean

  /** How scanning treats a discovered family: which to leave alone, where to cache, and whether a failure stops the build. */
  scan?: {
    /** Family names the scanner must leave alone. */
    ignore?: string[]
    /**
     * What happens when a family the scan discovered cannot be resolved or downloaded. `"warn"` (the default) keeps
     * the build running: no files are self-hosted for that family, the page requests it from the provider at runtime
     * as it did before the scan existed, or falls back to a system font when no provider serves the name. Either way
     * the build names the family, the file and the line it is used at. `"error"` stops the build instead.
     *
     * A family declared in `families` is a demand, not a mode of this switch: a Google family Google does not serve,
     * with no files self-hosted for it, stops the build whatever `onError` is set to, rather than rendering in a
     * system font.
     */
    onError?: 'error' | 'warn'
    /**
     * What happens when a provider that publishes licence text has none for a family. `"skip"` (the default) leaves
     * the family out of the output - no font files are written - and keeps building, with a warning that names the
     * family and says how to self-host it; the page requests that family from the provider at runtime instead.
     * `"error"` stops the build. `"warn"` writes a licence file naming the family, the provider and its terms page,
     * and ships the files. A provider that publishes no licence text at all always gets that naming file.
     */
    onLicenceMissing?: 'error' | 'warn' | 'skip'
    /** Where downloaded files are cached between builds. Defaults to `node_modules/.cache/resux-fonts`. */
    cacheDir?: string
  }

  /** Global font defaults across all resolved families */
  defaults?: {
    preload?: boolean
    subsets?: string[]
    weights?: ResuxFontWeight[]
    styles?: Array<'normal' | 'italic' | 'oblique'>
    fallbacks?: string[]
  }

  /** Provider configurations (google, bunny, fontshare, fontsource, local) */
  providers?: {
    google?: boolean | Record<string, unknown>
    bunny?: boolean | Record<string, unknown>
    fontshare?: boolean | Record<string, unknown>
    fontsource?: boolean | Record<string, unknown>
    local?: boolean | Record<string, unknown>
  }

  /** Devtools panel toggle during development (defaults to true) */
  devtools?: boolean

  /** Provider-aware font families list */
  families?: ResuxFontFamilyInput[]

  /** Backward-compatible Google font families list */
  google?: ResuxFontFamilyInput[]

  /** Add preconnect hints when Google families exist. Defaults to true. */
  preconnect?: boolean

  /** Default loading strategy across families ('eager' | 'preload' | 'lazy'). Defaults to 'preload'. */
  strategy?: 'eager' | 'preload' | 'lazy'

  /** Default deferral until window.load */
  deferUntilPageLoad?: boolean
}
```

The scan reads `.vue` and `.css` files only. A family named only from a `.ts` file, a canvas, or a `<link>` you write yourself is not discovered and not self-hosted; declare it in the module options so it is. The source scan reports CSS and Vue paths it cannot read or that exceed its 512 KiB per-file limit. Those files were not inspected for font families or weights. For an expected large source, split it or name the fonts in the `resuxjs/fonts` module options in `resux.config.ts`. For a family that should stay local to the browser, set `scan.ignore` in those same module options:

```ts
export default defineResuxConfig({
  modules: [
    ['resuxjs/fonts', { scan: { ignore: ['Your local font'] } }]
  ]
})
```

## Family options (`ResuxFontFamilyInput`)

```ts
export interface ResuxFontFamilyInput {
  name: string
  provider?: 'google' | 'local' | 'remote'
  weights?: ResuxFontWeight[]
  weight?: ResuxFontWeight
  style?: 'normal' | 'italic' | 'oblique'
  display?: 'auto' | 'block' | 'swap' | 'fallback' | 'optional'
  strategy?: 'eager' | 'preload' | 'lazy'
  deferUntilPageLoad?: boolean
  src?: string | ResuxFontSourceInput | Array<string | ResuxFontSourceInput>
  faces?: ResuxFontFaceInput[]
  unicodeRange?: string
  preload?: boolean
  variable?: string
  axes?: Record<string, number | [number, number]>
  fallbacks?: string[]
}
```

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | *(required)* | Name of the font family. |
| `provider` | `'google' \| 'local' \| 'remote'` | `'google'` | Provider determining font resolution. |
| `weights` | `Array<number \| string \| ResuxFontWeightName>` | *(unset: the variable range)* | Weights to include. Accepts numeric values (`400`), ranges (`'100..900'`), or semantic names (`'bold'`). Leave it out and a Google family is requested as one variable face over its weight range. |
| `display` | `ResuxFontDisplay` | `'swap'` | CSS `font-display` value. |
| `fallbacks` | `string[]` | `[]` | List of fallback fonts. Resux invokes `fontaine` to calculate and emit zero-CLS fallback metrics (`size-adjust`, `ascent-override`, `descent-override`). |
| `variable` | `string` | `undefined` | CSS custom property to define (e.g. `'--font-inter'`). |
| `axes` | `Record<string, number \| [number, number]>` | `undefined` | Variable font axes settings (e.g. `{ wght: 700, wdth: 100 }`). |
| `src` | `string \| ResuxFontSourceInput \| ...` | `undefined` | File path or URL for local or remote font files. |
| `faces` | `ResuxFontFaceInput[]` | `undefined` | Specific `@font-face` definitions for multi-weight/style local fonts. |
| `strategy` | `'eager' \| 'preload' \| 'lazy'` | inherits module | Loading strategy override for this family. |

### Which key wins when both are set

`deferUntilPageLoad` wins over `strategy`. A family with `strategy: 'preload'` and `deferUntilPageLoad` left at `true` loads lazy, and a family's own `strategy` wins over the module-level `fonts.deferUntilPageLoad`. Since 1.20.0 the build prints a warning that names the family, both keys with their values, and the key that won, so a change to the losing key is not silent. Set one of them rather than both.

### Leaving `weights` out

A family requested without weights asks Google for its variable weight range, so every weight the page uses is the
weight it renders at. Naming weights pins a discrete set instead, and a set can only serve the weights it names: a
request for a weight between two of them is snapped by the browser to the nearest face, which changes text width by up
to about 1.5% and renders a weight you did not ask for. At a weight the set does declare, the static face and the
variable face measure identically.

A family that does not serve a variable range keeps a single default face. The range is confirmed at build time, and
the build warns when it cannot confirm it, when a configured family's weights do not cover a weight the app asks for,
and when a family configures no weights while the app asks for more than one.

### Italic faces and preload

An italic or oblique face is not preloaded by default, even in a family whose strategy is `preload`. The browser only fetches an italic face when italic text renders, so preloading it puts a file most pages never ask for on the critical path. Set `preload: true` on the face, or on the family, when a page shows italic text above the fold:

```ts
faces: [
  { src: '/fonts/ideal-regular.woff2', weight: 400 },
  { src: '/fonts/ideal-italic.woff2', weight: 400, style: 'italic', preload: true }
]
```

The `@font-face` rule is emitted either way, so italic text still renders from the local file.

## Semantic Named Weights

Resux accepts standard CSS numeric weights or any of the following semantic aliases:

- `100`: `'thin'`, `'hairline'`
- `200`: `'extralight'`, `'extra-light'`, `'ultralight'`
- `300`: `'light'`
- `400`: `'normal'`, `'regular'`
- `500`: `'medium'`
- `600`: `'semibold'`, `'semi-bold'`, `'demibold'`
- `700`: `'bold'`
- `800`: `'extrabold'`, `'extra-bold'`, `'ultrabold'`
- `900`: `'black'`, `'heavy'`

## Example Configurations

### 1. Modern Google Font with Fontaine Zero-CLS

```ts
export default defineResuxConfig({
  modules: [
    ['resuxjs/fonts', {
      families: [
        {
          name: 'Inter',
          weights: ['regular', 'bold'],
          display: 'swap',
          fallbacks: ['Arial'],
          variable: '--font-inter',
        }
      ]
    }]
  ]
})
```

### 2. Local Self-Hosted Font

```ts
export default defineResuxConfig({
  modules: [
    ['resuxjs/fonts', {
      families: [
        {
          name: 'CalSans',
          provider: 'local',
          src: '/fonts/CalSans-SemiBold.woff2',
          weight: 'semibold',
          style: 'normal',
          variable: '--font-cal-sans',
        }
      ]
    }]
  ]
})
```

### 3. Variable Font with Axes

```ts
export default defineResuxConfig({
  modules: [
    ['resuxjs/fonts', {
      families: [
        {
          name: 'Roboto Flex',
          weights: ['100..900'],
          axes: {
            wdth: 100,
            opsz: 14
          }
        }
      ]
    }]
  ]
})
```

## Related

- [Fonts overview](./index.md)
- [Performance and Zero-CLS](./performance.md)
