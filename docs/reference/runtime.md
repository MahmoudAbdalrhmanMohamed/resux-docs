# Runtime Reference

The runtime package contains server rendering definitions, application composables, route/payload types, and the generated browser runtime source.

## Server rendering

```ts
import { renderApp, renderDocument } from 'resuxjs/runtime'

const result = await renderApp({
  page,
  route,
  components,
  layouts,
  runtimeConfig,
  appHead,
  plugins
})

const html = renderDocument(result)
```

Advanced integrations may use `renderAppAsync`, `AsyncResuxRenderer`, `renderTemplateNodesAsync`, expression/patch helpers, and server setup context creation.

## Component model

The runtime represents compiled components with:

- a server setup function,
- template nodes,
- handlers,
- styles,
- optional page metadata,
- and stable module identifiers.

## Payload

```ts
type ResuxPayload = {
  route: RouteContext
  scopes: Record<string, SerializedScope>
  modules: Record<string, string>
  vueIslands?: Record<string, string>
  config?: RuntimeConfig
  plugins?: ClientPluginManifestRecord[]
  middleware?: ClientRouteMiddlewareManifestRecord[]
  pageMeta?: PageMeta
}
```

## Device parsing

`parseUserAgent()` is a public low-level utility used by the runtime's device helpers.

```ts
import { parseUserAgent } from 'resuxjs/runtime'

const device = parseUserAgent(request.headers.get('user-agent') ?? '')
```

```ts
interface DeviceInfo {
  isMobile: boolean
  isTablet: boolean
  isDesktop: boolean
  isIos: boolean
  isAndroid: boolean
  [key: string]: boolean
}

function parseUserAgent(ua?: string): DeviceInfo
```

The current implementation derives those booleans from user-agent string patterns. Treat the result as lightweight feature/context classification rather than authoritative device detection.

## Browser runtime

`getClientRuntimeSource()` generates the delegated resume runtime used by compiler output. It supports event dispatch, patches, navigation, plugins, client middleware, packages, enhancements, and cleanup.

## Client enhancements

Advanced APIs include:

- `defineClientEnhancement`
- `getClientEnhancement`
- `hasClientEnhancement`
- `scanClientEnhancements`
- `useClientEnhancement`
- `disposeClientEnhancements`

## Runtime types

The subpath exposes definitions for routes, handlers, middleware results, components, templates, bindings, app injections, package modes/adapters, media config, head/SEO input, errors, async data, device information, and rendering.

## Application types and low-level helpers

These are exported from both `resuxjs` and `resuxjs/runtime`.

### `ResuxError`

The error type returned by `createError()` and held by `useError()`. It extends `Error`.

```ts
interface ResuxError extends Error {
  statusCode?: number
  statusMessage?: string
  fatal?: boolean
  data?: JsonValue
}
```

### `ResuxRouter`

The type of the object `useRouter()` returns.

```ts
interface ResuxRouter {
  push(to: string): Promise<void> | void
  replace(to: string): Promise<void> | void
  back(): void
  forward(): void
  go(delta: number): void
}
```

### `SeoMetaInput`

The input type of `useSeoMeta()`. Every field is optional. Values are `string | number | boolean | null | undefined`; `description`, `keywords`, `ogImage` and `twitterImage` also accept an array of those values.

Fields: `title`, `description`, `keywords`, `robots`, `author`, `themeColor`, `colorScheme`, `applicationName`, `referrer`, `generator`, `ogTitle`, `ogDescription`, `ogImage`, `ogImageSecureUrl`, `ogImageAlt`, `ogImageWidth`, `ogImageHeight`, `ogUrl`, `ogType`, `ogSiteName`, `ogLocale`, `fbAppId`, `twitterCard`, `twitterTitle`, `twitterDescription`, `twitterImage`, `twitterImageAlt`, `twitterSite`.

### `ResuxFetchInit`

The `init` argument type of `useFetch()` and `$fetch()`. It is `RequestInit` with a wider `body`:

```ts
type ResuxFetchInit = Omit<RequestInit, 'body'> & {
  body?: BodyInit | null | Record<string, unknown> | unknown[]
}
```

### `RouteRecord`

Describes one route: its id, path, source file, param names, page component and a matcher.

```ts
interface RouteRecord {
  id: string
  path: string
  file: string
  params: string[]
  component: ComponentDefinition
  match(pathname: string): Record<string, string> | null
}
```

`match()` returns the route params for a matching pathname, or `null`.

### `bindSlotLocals(param, slotProps, locals)`

Low-level helper used while rendering slot content. It returns a new `locals` object with the slot parameter bound to `slotProps`.

```ts
function bindSlotLocals(
  param: SlotParam | undefined,
  slotProps: Record<string, unknown>,
  locals: Record<string, unknown>
): Record<string, unknown>
```

- With no `param`, it returns `locals` unchanged (the same object).
- `{ kind: 'ident', name }` (for `v-slot="props"`) binds the whole `slotProps` object to `name`.
- `{ kind: 'pairs', pairs: [{ key, local }] }` (for `v-slot="{ a, b: c }"`) binds `slotProps[key]` to `local` for each pair.

### `createServerSetupContext(...)`

Low-level function that builds the setup context passed to a component's server setup function. Application code does not call it. Renderer integrations do.

```ts
function createServerSetupContext(
  route: RouteContext,
  props: Record<string, unknown>,
  stateRefs: Record<string, Ref<unknown>>,
  asyncDataRefs: Record<string, AsyncDataResource<unknown>>,
  headEntries: HeadEntry[],
  resuxApp: ResuxAppLike,
  runtimeConfig: RuntimeConfig,
  globalStateRefs?: Record<string, Ref<unknown>>,
  globalStateKeys?: Set<string>
): SetupContext
```

The last two arguments default to empty collections. The returned `SetupContext` carries the reactivity helpers, `useState`, `useSeoMeta`, `useFetch` and `$fetch` for that render.

## Focused runtime entry points

The package also publishes focused runtime subpaths for integrations that do not need the full `resuxjs/runtime` surface.

| Import | Primary surface |
| --- | --- |
| `resuxjs/runtime/core` | Browser enhancement scheduling and trigger types |
| `resuxjs/runtime/router` | Three exports: `isLocalClientNavigation`, `normalizeClientPath` and `navigateClient` - same-origin navigation classification, URL normalization, and a client navigation call. Route CSS preloading and View Transitions are not exported here; they run inside the runtime when it swaps a route, and the composable form of the transition is exported from `resuxjs` and `resuxjs/runtime`, not from this subpath |
| `resuxjs/runtime/reactivity` | Runtime-focused re-export of standalone Resux reactivity |
| `resuxjs/runtime/resume` | Lazy resumable-handler registry/loading and resume bootstrap utilities |
| `resuxjs/runtime/streaming` | Streaming eligibility, async HTML streaming, buffering, and Web `ReadableStream` creation |

Use these as low-level integration contracts rather than default application imports.

## Stability

Runtime internals are lower-level than application composables. Generated client source shape and internal URLs may evolve; prefer documented high-level APIs for application code.
