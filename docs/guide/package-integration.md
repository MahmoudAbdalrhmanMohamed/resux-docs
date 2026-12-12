# Third-party Package Integration

Third-party packages do not all belong in the same execution context. Resux lets you declare whether a package runs during SSR, only in the browser, only on the server, or as a progressive enhancement.

## Package modes

```ts
type ResuxPackageMode =
  | 'ssr'
  | 'clientOnly'
  | 'serverOnly'
  | 'progressive'
```

| Mode | Use it when |
| --- | --- |
| `ssr` | The package is safe to import and execute during server rendering |
| `clientOnly` | The package requires `window`, `document`, canvas, browser storage, or another browser API. It is kept out of the server build, and a component reads its values through `useClientPackage` - a static import gives the component a server-side stub with no value |
| `serverOnly` | The package contains secrets, filesystem access, database clients, or Node-only behavior |
| `progressive` | HTML should render first and the package should enhance a specific element later |

A `serverOnly` package has no client-side call form. `useLazyPackage('pg')` or `useClientPackage('pg')` from a component or a client enhancement rejects with `Package "pg" is marked serverOnly and cannot run in the browser`, because no browser build of it is ever generated. Call it from a server route, an event handler, a server plugin, or other code that runs on the server. If the package really belongs in the browser, change its `packages.mode` entry.

## Configuration

```ts
export default defineResuxConfig({
  packages: {
    lazy: true,
    clientOnly: ['chart.js'],
    serverOnly: ['pg'],
    mode: {
      swiper: 'progressive',
      zod: 'ssr'
    },
    css: {
      swiper: ['swiper/css']
    }
  }
})
```

## Configuration fields

| Field | Description |
| --- | --- |
| `lazy` | Enable lazy package loading globally or for selected package names |
| `clientOnly` | Packages that must never execute during SSR. A component that needs one calls `useClientPackage`; a static import is stubbed on the server |
| `serverOnly` | Packages that must never enter client output |
| `mode` | Per-package execution mode |
| `css` | Global or per-package CSS imports |

## Lazy loading

```ts
const library = await useLazyPackage<typeof import('some-library')>(
  'some-library',
  {
    mode: 'progressive',
    css: ['some-library/styles.css']
  }
)
```

Useful options include:

- `clientOnly`
- `mode`
- `css`
- `exportName`
- `preferDefault`

Use `useClientPackage()` as the browser-only convenience form:

```ts
const chart = await useClientPackage<typeof import('chart.js')>('chart.js')
```

## Reusable lazy loaders

```ts
const loadEditor = defineClientOnlyPackage<typeof import('some-editor')>(
  'some-editor',
  { css: ['some-editor/editor.css'] }
)

onMounted(async () => {
  const editor = await loadEditor()
  // initialize the editor
})
```

Use `usePackageReady(name)` when a template or enhancement needs to know whether a package was loaded.

## Client enhancements

A client enhancement attaches behavior to existing server-rendered DOM without hydrating the whole component tree.

```ts
export const tooltipEnhancement = defineClientEnhancement(
  'tooltip',
  async (target, context) => {
    const { createTooltip } = await import('./tooltip-client')
    const tooltip = createTooltip(target, context.options)

    return () => {
      tooltip.destroy()
    }
  }
)
```

Activate it:

```ts
const enhancement = await useClientEnhancement('tooltip', {
  target: '#help-button',
  trigger: 'interaction',
  options: { placement: 'bottom' }
})

await enhancement.activate()
await enhancement.dispose()
```

### Activating from markup

Most enhancements are activated by markup rather than by a call. Put the name you passed to `defineClientEnhancement` on the server-rendered element:

```html
<div class="swiper" data-resux-enhancement="swiper" data-trigger="page-load">
  <!-- server-rendered slides -->
</div>
```

`data-trigger` takes the same values as the `trigger` option and defaults to `visible`. Options go in `data-resux-options` as a JSON object, for example `data-resux-options='{"slidesPerView": 2}'`. While the enhancement runs, the element carries `data-rx-enhancement-status` set to `triggered`, `loading`, `active` or `error`, and a failure also writes the message to `data-rx-enhancement-error`.

Supported triggers are:

```ts
'visible' | 'interaction' | 'idle' | 'immediate' | 'manual' | 'page-load'
```

Enhancement setup can return a cleanup function. Resux uses cleanup to prevent stale observers, duplicate listeners, and abandoned package instances across navigation or disposal.

## Package adapters

Adapters package a third-party integration into a reusable definition:

```ts
export const carouselAdapter = definePackageAdapter({
  name: 'carousel',
  packageName: 'swiper',
  mode: 'progressive',
  imports: ['Navigation'],
  css: ['swiper/css', 'swiper/css/navigation'],
  defaults: {
    slidesPerView: 1
  },
  validateOptions(options) {
    const slidesPerView = Number(options.slidesPerView)
    if (!Number.isFinite(slidesPerView) || slidesPerView < 1) {
      throw new Error('slidesPerView must be at least 1')
    }
  },
  async enhance(target, options) {
    const { default: Swiper } = await import('swiper')
    const instance = new Swiper(target, options)
    return () => instance.destroy(true, true)
  }
})
```

## Choosing between an enhancement and a Vue island

Use a client enhancement when:

- SSR HTML already represents the content
- the library can attach to one DOM element
- state does not need a complex Vue component tree
- a cleanup function can fully dispose the library

Use a Vue island when:

- the widget is naturally a Vue component
- it relies on Vue provide/inject, component slots, or a complex reactive subtree
- the library provides a Vue wrapper that is safer than raw DOM integration

## Common failure patterns

### Package touches `window` during SSR

Move it to `clientOnly`, use a `.client` plugin, call it from `onMounted`, or create a progressive enhancement.

### A `serverOnly` package was called from a component

The call rejects with `Package "name" is marked serverOnly and cannot run in the browser` and nothing is loaded. The mode is carried into the build, so the message names the real reason even when the package is installed. Move the call to the server, or change the package's mode if it is safe in the browser.

### CSS is missing

Declare package CSS in `packages.css`, the lazy-package options, a module `addCss()` call, or a client entry imported by the enhancement.

### Duplicate listeners after navigation

Return a cleanup function from the enhancement or adapter and ensure the third-party instance is destroyed.

### Package appears in the wrong bundle

Inspect package diagnostics:

```sh
resux inspect packages --json
resux inspect bundles --json
```

Then correct `mode`, `clientOnly`, or `serverOnly`.

## Security rules

- Never expose server-only secrets through a browser package.
- Do not mark database, filesystem, authentication-admin, or private SDK packages as client-only.
- Validate user-controlled enhancement options before passing them to a library.
- Treat dynamically imported code as part of your application security surface.
- Review package licenses, maintenance status, and supply-chain risk before adoption.
