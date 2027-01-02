# Rendering Lifecycle

This page follows a Resux application from command execution to browser interaction and disposal.

## 1. Preparation

`resux prepare`, `resux check --fix`, `resux dev`, and `resux build` can scaffold required safe files and generated directories.

Preparation produces or validates items such as:

- `env.d.ts`
- `tsconfig.json`
- `nitro.config.ts`
- `.resux-nitro/handler.ts`
- generated component/import/type declarations
- ignored generated paths

## 2. Configuration and modules

Resux loads `resux.config.ts`, resolves defaults, and creates the module container. Modules contribute config and files, then lifecycle hooks run, including `config:resolved` and `app:resolve`.

## 3. Discovery

The compiler discovers:

- components and component directories,
- pages and layouts,
- `app.vue` and `error.vue`,
- plugins and client enhancements,
- route and request middleware,
- server handlers and server plugins,
- Vue islands,
- auto-import directories,
- and package usage.

## 4. SFC compilation

Each Resux `.vue` file is parsed with Vue's compiler packages but converted into Resux's own component definition.

Compilation produces:

- server source,
- browser handler source,
- template nodes,
- expression and binding ids,
- styles and scope ids,
- handler names,
- and page metadata.

Unsupported style languages, style modules, style `src`, unsupported directives, and unsafe handler captures fail with a `ResuxCompileError` and source location when available.

## 5. Manifest and generated output

The build records routes, components, layouts, plugins, enhancements, middleware, server handlers, islands, route rules, runtime config, package diagnostics, and generated type information.

Development emits Vite client entries. Production bundles client assets and a server manifest, then builds Nitro output.

## 6. Request handling

For an HTTP request, Resux applies this broad order:

1. health and internal framework endpoints,
2. request middleware,
3. route-rule matching,
4. server API/custom route matching,
5. static and generated media handling,
6. page route matching,
7. route middleware,
8. SSR rendering,
9. response headers and document output.

Redirects and aborts can stop the flow earlier.

## 7. SSR rendering

Rendering creates an app context, runs eligible plugins, executes page/layout/component setup, resolves async data, builds component scopes, renders template nodes, merges app/page/module head entries, and serializes the payload.

The result contains:

```ts
type RenderResult = {
  html: string
  payload: ResuxPayload
  head: HeadEntry
  statusCode?: number
}
```

## 8. Browser boot

The runtime reads the payload, installs delegated listeners, initializes route navigation, registers client plugins and middleware, and scans registered client enhancements.

It does not eagerly execute every handler module.

Which of the three boot modes a document gets is decided per page, from the work that page carries:

| Mode | What the browser runs at load | When the page gets it |
| --- | --- | --- |
| `none` | Nothing: no payload block and no Resux script. | The page has no client work. |
| `interaction` | The serialized payload and the inline resume bootstrap; the full runtime arrives when the page's deferred work needs it: on the first interaction, or earlier when a deferred trigger fires, such as a `visible` island whose container is on screen at load. | The page has resumable events or deferred client work. |
| `eager` | The full client runtime, at load. | The page needs code before any interaction: a client plugin or client middleware, an `immediate` enhancement or island, a managed teleport, async data still pending, or more resumable event names than the bootstrap carries. |

The default is the cheapest mode the page's own work allows, so `none` for a page with no client work and `interaction` for a page whose work can wait. `eager` is never chosen for a page that could defer its work.

The mode says how the runtime is loaded, not whether it can arrive early: a page in `interaction` mode carries no runtime script tag, and its bootstrap fetches the runtime when a trigger fires. A `visible` island whose container is in view at load is exactly that case - the document is `interaction`, and the runtime arrives at load because the trigger fired, with no interaction involved.

## 9. Interaction resume

When an event reaches a Resux-marked element:

1. modifiers and filters are checked,
2. the component handler module is imported if needed,
3. the serialized scope is reconstructed,
4. the handler runs,
5. reactive dependencies trigger updates,
6. marked DOM bindings are patched.

A scope is reconstructed once per page, and once per parent for a server-rendered slot parent. A global-state write made during that reconstruction reaches every scope that reads the key at once, and the scope that wrote it finishes its own mount once instead of being reconstructed again; [Global state written during a mount](/guide/state#global-state-written-during-a-mount) has what that changes for a mount that loads data.

## 10. Client navigation

Internal links are intercepted when eligible. The runtime asks `/__resux/route` for the destination, handles redirect/abort results, updates the page content and head, applies the new payload, and runs page loading/finish hooks.

## 11. Cleanup

When enhancements or page content are replaced, Resux disconnects shared observers, removes pending registrations, and calls cleanup functions returned by enhancements. A cleanup function returned from an `onMounted()` callback is not registered for disposal; put that work in a client enhancement, as Components describes.

This lifecycle is why cleanup-returning setup functions are important for global listeners, observers, timers, and library instances.
