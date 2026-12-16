# File Conventions Reference

## Resux components

| Path | Meaning |
| --- | --- |
| `app.vue` or `app/app.vue` | app shell |
| `error.vue` or `app/error.vue` | error component |
| `pages/**/*.vue` or `app/pages/**/*.vue` | routes |
| `layouts/**/*.vue` or `app/layouts/**/*.vue` | layouts |
| `components/**/*.vue` or `app/components/**/*.vue` | components |
| `islands/vue/**/*.vue` | Vue runtime islands |

## Support files

| Path | Meaning |
| --- | --- |
| `plugins/**/*.ts` | app plugins |
| `app/plugins/**/*.ts` | nested app plugins |
| `middleware/**/*.ts` | route middleware |
| `app/middleware/**/*.ts` | nested route middleware |
| `enhancements/**/*.ts` | client enhancements |
| `client-enhancements/**/*.ts` | client enhancements |
| `server/middleware/**/*.ts` | request middleware |
| `server/plugins/**/*.ts` | server plugins |
| `server/api/**/*.ts` | `/api` handlers |
| `server/routes/**/*.ts` | custom handlers |

A method suffix in a server file name, such as `server/api/hello.get.ts`, serves `/api/hello` for that method only (`.get`, `.post`, `.put`, `.delete`, `.patch`, `.head`, `.options`, `.connect`, `.trace`); other methods get a 404. Static routes win over `[param]` routes, and `[param]` routes win over `[...catch]` routes. A trailing slash and percent-encoded characters in a static segment match like they do in the Nitro output.

## Auto-import directories

- `composables/`
- `utils/`
- `shared/`
- `server/utils/`
- module-added import directories

Exports from `composables/`, `utils/` and `shared/` are auto-imported into pages, components, layouts, the app shell and the error page, whether a name is used in the script or only in the template, and they also feed package analysis. A name that collides with a built-in composable keeps the built-in; import the project export explicitly to use it. `server/utils/` exports are imported into server handlers and server middleware.

## Mode suffixes

- `.client.ts`
- `.server.ts`
- no suffix for all mode
- `.global.ts` for global route middleware

Suffixes can be combined according to the support-file parser.

## Route filenames

```txt
index.vue          index route
about.vue          static route
[id].vue           dynamic segment
[...slug].vue      catch-all segment
```

The same bracket rules apply to server handler discovery.

## Configuration and types

| File | Meaning |
| --- | --- |
| `resux.config.ts` | main app config |
| `resux.halal.config.ts` | safety policy |
| `nitro.config.ts` | Nitro configuration |
| `env.d.ts` | app/global type entry |
| `types/**/*.d.ts` | app augmentation |
| `.env.example` | environment variable names |

## The generated `nitro.config.ts`

`resux dev`, `resux build`, `resux preview`, `resux start` and `resux prepare` write `nitro.config.ts` when a project has none, and keep two entries current in one that already exists: the generated plugins list and the `.resux/public` asset entry. The file it writes starts with:

```ts
import { defineNitroConfig } from "resuxjs/nitro-config";
```

That subpath is public for a reason. Nitro loads `nitro.config.ts` from the app root, so a bare `nitropack/config` in it has to resolve from the app root, and an isolated installer such as pnpm keeps `nitropack` under the framework's own `node_modules`, where the app root cannot see it. The failure is not a missing package: nitropack's `./config` export carries only the `import` condition, so the CommonJS resolution the config loader uses fails with `ERR_PACKAGE_PATH_NOT_EXPORTED`. Importing `resuxjs/nitro-config` resolves through the `resuxjs` install the app declares, and exports the same `defineNitroConfig` identity function, the one that exists so the config is type-checked.

A `nitro.config.ts` the framework generated in an earlier version is moved onto that subpath on the next build. The rewrite touches only the first line the framework writes: if you changed that import yourself, the line is yours and it is left alone.

## Assets

- `public/` maps directly to root URLs.
- `assets/` contains source CSS/media and is served through a protected `/assets` mapping where needed.
- `assets/css/tailwind.css` activates the managed Tailwind pipeline when dependencies are available.

## Generated paths

- `.resux/`
- `.resux-nitro/`
- `.nitro/`
- `.output/`
- `.resux-generated/`

Do not commit or edit generated output unless a specific deployment workflow requires an artifact outside source control.
