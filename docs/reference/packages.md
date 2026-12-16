# Package Exports

Resux is published as one npm package, `resuxjs`, with focused subpath exports. Import from the narrowest entry point that matches the environment where your code runs.

## Installation

```sh
npm install resuxjs
```

Create a new application:

```sh
npx create-resuxjs@latest my-app
# or
npx resuxjs@latest init my-app
```

Resux requires a modern Node.js runtime. Check the `engines` field of the installed package when selecting a CI or production Node version.

## Export map

| Import | Use it for |
| --- | --- |
| `resuxjs` | Normal application runtime APIs, reactivity, composables, helpers, and public types |
| `resuxjs/node` | Node server adapters such as `createResuxNodeHandler` |
| `resuxjs/globals` | Type declarations for auto-imported application globals; normally referenced by generated app types |
| `resuxjs/runtime` | Lower-level SSR/runtime APIs and types |
| `resuxjs/runtime/core` | Lightweight browser enhancement scheduling primitives |
| `resuxjs/runtime/router` | Lightweight same-origin client navigation helpers |
| `resuxjs/runtime/reactivity` | Lightweight runtime entry to the standalone Resux reactivity API |
| `resuxjs/runtime/resume` | Lazy resumable-handler registry and resume bootstrap helpers |
| `resuxjs/runtime/resume-csp` | `getResumeBootstrapCspHashes()`: SHA-256 CSP hashes of the resume bootstrap, for a strict CSP without `'unsafe-inline'` for scripts. `getBuiltinStyleCspHash()` (1.4.12): the hash of the built-in style block, for `style-src`; `getVideoStyleCspHash()` (1.8.2): the hash of the media player's stylesheet, which only a page that renders a `ResuxVideo` carries; `getInlineScriptCspHash(source)` (1.5.0): the `'sha256-...'` source of an inline head script your app adds |
| `resuxjs/runtime/snapshot-csp` | `getSnapshotCspHash()` (1.10.0): the `'sha256-...'` source of the snapshot program, the inline script that writes declared persisted values before first paint, for a strict CSP without `'unsafe-inline'` for scripts |
| `resuxjs/runtime/streaming` | HTML streaming decisions, iterators, and Web ReadableStream helpers |
| `resuxjs/reactivity` | Focused Resux-native reactivity APIs |
| `resuxjs/compiler` | Compiler and project-build APIs for tooling; Node/build-time only |
| `resuxjs/build` | Stable build-contract module/artifact identifiers for tooling and integrations |
| `resuxjs/create` | Programmatic application scaffolding |
| `resuxjs/i18n` | i18n module and localization helpers |
| `resuxjs/ui` | UI tokens, primitives, motion helpers, and animation support |
| `resuxjs/icons` | Icon module and icon runtime helpers |
| `resuxjs/fonts` | Font optimization module |
| `resuxjs/theme` | Opt-in dark and light mode module and `useTheme()` |
| `resuxjs/kit` | Module-author utilities and extension types |
| `resuxjs/core` | Lower-level framework container APIs for advanced tooling |
| `resuxjs/halal` | Halal Core policy, scanner/evaluator, enforcement, runtime guard, review, AI, integrity, and reporting APIs |
| `resuxjs/seo` | Sitemap and robots.txt generation from the route manifest |
| `resuxjs/geo` | AI crawler policy for robots.txt and the build-time AI delivery report |
| `resuxjs/aeo` | `llms.txt` / `llms-full.txt` generation and page-level JSON-LD through `useAeo()` |
| `resuxjs/nitro-config` | `defineNitroConfig` for the generated `nitro.config.ts`, exported so that file resolves through your own `resuxjs` install instead of reaching for `nitropack` at the app root |
| `resuxjs/vue-runtime` | The vue the island server chunk imports, named through the framework so the built chunk resolves from the app root instead of a path from the build machine |
| `resuxjs/vue-server-renderer` | The vue/server-renderer the island server chunk imports, for the same reason |
| `resuxjs/package.json` | Package metadata |

## Root runtime export

Use the root entry in Resux pages, components, plugins, middleware, and server files when imports are preferable to globals:

```ts
import {
  ref,
  reactive,
  computed,
  watch,
  useState,
  useAsyncData,
  useFetch,
  useRoute,
  useRouter,
  useHead,
  useSeoMeta,
  defineResuxConfig,
  defineResuxPlugin,
  defineEventHandler
} from 'resuxjs'
```

Generated applications normally include `resuxjs/globals` types, so the same APIs can be used without imports inside application files.

## Reactivity export

Use the focused entry when publishing a library or when you only need Resux reactivity:

```ts
import {
  ref,
  reactive,
  computed,
  watch,
  watchEffect,
  readonly,
  toRef,
  toRefs,
  unref,
  isRef,
  isReactive,
  isReadonly,
  nextTick
} from 'resuxjs/reactivity'
```

This is Resux-native reactivity. It does not require Vue hydration for normal Resux components.

## Node export

Use Node-only APIs from `resuxjs/node`:

```ts
import { createResuxNodeHandler } from 'resuxjs/node'

const handler = createResuxNodeHandler({
  appRoot: process.cwd(),
  securityHeaders: true
})
```

Do not import this entry into browser code.

## Runtime export

`resuxjs/runtime` exposes lower-level rendering and runtime types used by adapters, testing tools, and advanced integrations:

```ts
import {
  renderApp,
  renderDocument,
  type ComponentDefinition,
  type RouteContext,
  type ResuxPayload
} from 'resuxjs/runtime'
```

Most applications do not call these functions directly.

### Focused runtime subpaths

Use focused runtime subpaths when an integration needs one low-level capability without importing the broader runtime entry:

- `resuxjs/runtime/core` — `scheduleBrowserEnhancement()` and browser trigger types.
- `resuxjs/runtime/router` — `isLocalClientNavigation()`, `normalizeClientPath()`, and `navigateClient()`.
- `resuxjs/runtime/reactivity` — the standalone Resux reactivity API exposed through a runtime-focused path.
- `resuxjs/runtime/resume` — resumable-handler registry/loading and resume bootstrap utilities.
- `resuxjs/runtime/resume-csp` — `getResumeBootstrapCspHashes()` and `getInlineScriptCspHash()` for strict CSP setups (see [Security and caching](/guide/security-caching)).
- `resuxjs/runtime/snapshot-csp` — `getSnapshotCspHash()` for a page that declares a snapshot, so a strict CSP allows the program that writes the stored value before first paint (see [Snapshot at Load](/guide/snapshot-at-load)).
- `resuxjs/runtime/streaming` — response streaming decisions plus HTML async-iterator and `ReadableStream` helpers.

These are advanced/runtime integration APIs. Application code should prefer higher-level framework APIs unless it specifically needs the lower-level contract.

## Build contract export

`resuxjs/build` exposes the public build-artifact contract used by tooling and adapters:

```ts
import {
  RESUX_BUILD_CONTRACT_VERSION,
  RESUX_BUILD_MODULES,
  createResuxBuildContract,
  getResuxBuildArtifact
} from 'resuxjs/build'
```

It describes stable logical artifacts such as the server/client entries, manifests, routes, styles, resume manifest, and route resources. This is a tooling/build-time surface rather than an application browser entry.

## Compiler export

`resuxjs/compiler` is intended for build tools and framework integrations:

```ts
import { buildProject } from 'resuxjs/compiler'

await buildProject(process.cwd(), '.resux', {
  vite: 'build'
})
```

Compiler imports belong in Node/build-time code, never in client handlers.

## Kit and module authoring

Use `resuxjs/kit` when creating a module:

```ts
import { defineResuxModule } from 'resuxjs/kit'

export default defineResuxModule({
  meta: { name: 'my-module', configKey: 'myModule' },
  defaults: { enabled: true },
  setup(options, resux) {
    if (!options.enabled) return
    resux.addCss('/my-module.css')
    resux.addHead({
      meta: [{ name: 'x-module', content: 'enabled' }]
    })
  }
})
```

The module context supports components, component directories, imports, plugins, route middleware, server handlers, server plugins, templates, type templates, page extension, Vite extension, Nitro extension, Vite plugins, and prerender routes.

## Optional first-party modules

Optional features remain tree-shakable until configured:

```ts
export default defineResuxConfig({
  modules: [
    ['resuxjs/i18n', { /* options */ }],
    ['resuxjs/icons', { /* options */ }],
    ['resuxjs/fonts', { /* options */ }],
    ['resuxjs/ui', { /* options */ }]
  ]
})
```

Some built-in modules also use `resux:` aliases, such as `resux:security`, `resux:performance`, and `resux:i18n`. Prefer the form documented by the feature guide and the version installed in your project.

## Import safety

To keep client bundles small:

- Do not import `resuxjs/compiler`, `resuxjs/node`, or Node built-ins in components that can reach the browser.
- Put server-only code in `server/`, `.server` plugins/middleware, build modules, or deployment adapters.
- Put browser-only packages behind `.client` files, progressive package loading, client enhancements, or Vue islands.
- Use `import type` for types that should disappear from emitted JavaScript.
