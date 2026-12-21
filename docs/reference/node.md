# Node Handler API (`resuxjs/node`)

`resuxjs/node` is the focused production Node HTTP entry point. It exports the production request handler factory and its options without requiring callers to import the CLI module directly.

::: warning Server-only
This API uses Node `IncomingMessage` / `ServerResponse` behavior and production build artifacts. It is not browser code and is not an edge-runtime-neutral Fetch handler.
:::

## Imports

```ts
import {
  createResuxNodeHandler,
  publicAssetRangeResponse,
  publicAssetRoots,
  servePublicAssetRange,
  type ResuxNodeHandlerOptions
} from 'resuxjs/node'
```

## `ResuxNodeHandlerOptions`

```ts
interface ResuxNodeHandlerOptions {
  appRoot?: string
  outDir?: string
  securityHeaders?: boolean
  hooks?: any
  localFetch?: (input: string, init?: RequestInit) => Promise<Response>
}
```

| Option | Default | Description |
| --- | --- | --- |
| `appRoot` | `process.cwd()` | Application root used by the production request pipeline. |
| `outDir` | `<appRoot>/.resux` | Compiled Resux output directory. |
| `securityHeaders` | `true` | Enables the production handler's built-in security-header behavior. |
| `hooks` | none | Declared `any`. See the note below; there is no typed contract. |
| `localFetch` | none | In-process fetch used for relative `/api` requests made while rendering, for example Nitro's `localFetch`. |

Paths are resolved to absolute paths when the handler is created.

### `hooks` has no declared contract

`hooks` is declared as `any` in the source, and the package exports no type for it. The only thing the framework does with the value is call `callHook(name, payload)` on it at build and request stages; the hook names, their payloads, and their ordering are not declared anywhere and are not part of a documented contract. Treat it as an internal seam: if you pass one, you are relying on behavior that can change between releases without a type error to warn you.

### `localFetch`

`localFetch` is how the handler resolves relative `/api` requests while it renders a page. The handler stores the function on `globalThis` under `Symbol.for('resux.localFetch')`, and the renderer calls it directly instead of making a loopback HTTP request (src/runtime/index.ts:3706). Only relative `/api` and `/api/*` URLs go through it. Without it, the same request goes over HTTP to the page origin as before, which also fails during a static prerender because nothing is listening.

## `createResuxNodeHandler()`

```ts
function createResuxNodeHandler(
  options?: ResuxNodeHandlerOptions
): (request: IncomingMessage, response: ServerResponse) => void
```

Example with Node's HTTP server:

```ts
import { createServer } from 'node:http'
import { createResuxNodeHandler } from 'resuxjs/node'

const handler = createResuxNodeHandler({
  appRoot: process.cwd(),
  securityHeaders: true
})

createServer(handler).listen(3000)
```

The returned handler dispatches each request through Resux's production request pipeline using the resolved app/output paths and non-development build settings.

## Ranged public assets

A media element seeks by asking for a byte range, and a server that ignores `Range` makes seeking impossible. These three exports answer that request for files under `public/`:

```ts
function publicAssetRoots(cwd: string): string[]
function servePublicAssetRange(event: RangedAssetEvent, options?: { roots?: string[] }): boolean
function publicAssetRangeResponse(event: RangedAssetEvent, options?: { roots?: string[] }): Response | undefined
```

`publicAssetRoots` lists where public files are at runtime: the build output when it exists, then the source folders in development. `publicAssetRangeResponse` returns the ranged response, or `undefined` for a request it does not answer, so a caller can fall through to whatever serves public files. `servePublicAssetRange` is the same decision written straight to the Node response, for a caller that owns the response itself.

Both answer only a `GET` or `HEAD` that carries a single `Range` header for a file they can serve exactly. A request without a range, a range they cannot honour precisely, a path that is not a public file, and any other method all fall through untouched, so mime handling, caching and route rules stay where they were. The bytes served are always the identity bytes, never the `.br` or `.gz` copy the build also writes.

Return the response from an h3 layer rather than writing it from a Nitro `request` hook. A hook cannot stop the request: Nitro runs its own handlers after the hook whatever the hook did, and its public asset handler then sets headers on a response that is already sent. A layer's return value ends the request.

```ts
export default defineNitroPlugin((nitroApp) => {
  const handler = defineEventHandler((event) => publicAssetRangeResponse(event))
  nitroApp.h3App.stack.unshift({ route: '/', handler })
})
```

## Production guard

Creating the handler calls the framework's production Halal Core report guard for the selected output directory before requests are served. In a normal non-test production environment, an invalid or missing authenticated report prevents startup according to the guard behavior.

See [Halal Core](/guide/halal-core) for report signing/verification requirements.

## Build requirement

`createResuxNodeHandler()` expects compiled application output; it does not run `buildProject()` for you.

Typical flow:

```sh
resux build
node server.mjs
```

Use the normal Resux `start`/deployment commands when you do not need to embed the request handler in a custom Node server.

## Security headers

`securityHeaders` defaults to true. Disable it only when another trusted layer owns the complete response-header policy and you have verified there is no coverage gap:

```ts
const handler = createResuxNodeHandler({
  securityHeaders: false
})
```

Do not disable the setting merely to work around a CSP/header bug; fix the deployment/header composition instead.

## Runtime and resumability

This API owns the **server request boundary**. It serves the server-rendered HTML/payload/runtime artifacts generated by the Resux build, but importing `resuxjs/node` does not change the client resumability model or make application components Vue-hydrated.

## Related

- [Deployment](/guide/deployment)
- [Runtime Internals](./runtime.md)
- [Security and Caching](/guide/security-caching)
- [Halal Core](/guide/halal-core)
