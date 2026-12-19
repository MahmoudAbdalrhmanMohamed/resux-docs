# Plugins

Plugins extend the application context. They can run on the server, browser, or both depending on mode.

## Basic plugin

```ts
// plugins/01.app.ts
export default defineResuxPlugin((app) => {
  app.provide('appName', 'Resux App')
})
```

Read provided values through the app context:

```ts
const app = useResuxApp()
const appName = app.provides.appName
```

For stronger typing, augment `ResuxAppInjections` in an application declaration file.

## Execution modes

Filename suffixes:

```txt
plugins/analytics.client.ts
plugins/database.server.ts
plugins/shared.ts
```

Module-registered plugins can set `mode: 'client' | 'server' | 'all'` explicitly.

- `server`: emitted only for SSR/server setup.
- `client`: emitted only for browser runtime.
- `all`: participates in both where supported.

### Plugins and page weight

A plugin that runs in the browser, that is a universal plugin or a `.client` one, makes every page load the Resux client runtime, even a page with no interactive code. The `create-resuxjs` default scaffold keeps its example plugins server-only (`.server.ts`), so a fresh default app answers `/about` with no script tag at all. Add one `.client.ts` plugin and the same page loads two files: a 1,298 B re-export shim and the 186,468 B (58,610 B gzip) runtime chunk behind it. Measured on 1.15.0 (resux main `5388f38`) from a registry install, `resux build` and `resux start`; see [Benchmarks](./benchmarks.md) for the measurements.

- Keep setup that only needs the server in a `.server` plugin. Server-only plugins do not add browser JavaScript.
- Keep a browser plugin only when the app needs it in the browser.
- `create-resuxjs --template minimal` starts with no plugins. Its home page loads no JavaScript until the first interaction.

## Ordering

Plugins are sorted deterministically by normalized file path. Numeric prefixes are a useful way to make order obvious:

```txt
plugins/01.config.ts
plugins/02.analytics.client.ts
```

## Client enhancements

Files under `enhancements/`, `client-enhancements/`, and their `app/` equivalents are discovered as client-mode plugins and registered in the enhancement manifest. The file name must end in `.client.ts` (or `.client.js`): a file without that suffix is skipped, and the build prints `[resux] Warning: <file> sits in an enhancements directory but its name does not end in .client.ts, so it is not registered`. If you miss the warning, the first `useClientEnhancement('name')` call fails with `Client enhancement "name" was used but not registered`.

```ts
export default defineClientEnhancement('chart', async (target, context) => {
  const chart = await createChart(target, context.options)
  return () => chart.destroy()
})
```

Use:

```ts
const enhancement = await useClientEnhancement('chart', {
  target: '#sales-chart',
  trigger: 'visible',
  options: { type: 'bar' }
})
```

## Server plugins

`server/plugins/` is reserved for server-only setup and package analysis. Use it for infrastructure initialization that should not become a browser plugin.

Files in that directory are Nitro plugins, not Resux app plugins: export a function that receives the Nitro app.

```ts
// server/plugins/05.infra.ts
export default (nitroApp) => {
  nitroApp.hooks.hook('request', () => {})
}
```

`defineResuxPlugin` is for files under `plugins/`. Calling it in `server/plugins/` builds without an error and then fails when the production server starts, because that helper is not available there.

## Module-added plugins

```ts
resux.addPlugin({
  src: './runtime/plugin.ts',
  mode: 'client'
})
```

## Rules

- Never put server secrets in a client or all-mode plugin.
- Keep plugin setup deterministic.
- Return/attach cleanup for browser resources through enhancement APIs.
- Prefer server middleware for request-specific behavior.
- Prefer modules for build-time configuration and generated files.
