# Public API Index

This index maps the public `resuxjs` package entry points to their focused documentation. The package exports and implementation are the source of truth; use the narrowest entry point that matches the environment and task.

## `resuxjs`

The root entry re-exports the application-facing runtime surface, including:

- reactivity: `ref`, `reactive`, `computed`, `watch`, `watchEffect`, `readonly`, conversion/check helpers, and `nextTick`;
- routing: `useRoute`, `useRouter`, `navigateTo`, `abortNavigation`, and `useViewTransition`;
- app/config: `useRuntimeConfig`, `useResuxApp`, and application/plugin/module factories;
- errors: `useError`, `createError`, `showError`, and `clearError`;
- server helpers, package/client-enhancement helpers, device/i18n helpers, and `useResuxImage()`.

State/data and head composables (`useState`, `useGlobalState`, `useAsyncData`, `useFetch`, `$fetch`, `apiURL`, `useHead`, `useSeoMeta`), the reactivity helpers (`ref`, `reactive`, `computed`, `watch`, `watchEffect`, `readonly`, `nextTick`, `unref`, `toRef`, `toRefs`, `isRef`, `isReactive`), the routing, config, error and device helpers (`useRoute`, `useRouter`, `useRuntimeConfig`, `useError`, `createError`, `showError`, `clearError`, `useDevice`, `navigateTo`) and the i18n helpers (`useI18n`, `useLocalePath`, `useSwitchLocalePath`) are exported from both the root entry and `resuxjs/runtime`, and for those names the two specifiers are interchangeable in browser code: the client build resolves both to the shared client runtime, so neither pulls the server runtime into the page chunk. That covers the client runtime's exports, which are those names plus the client enhancement helpers. Four things follow, and each one bites if you miss it.

- In the browser these are setup-scoped. `useRoute()` reads the route of the component being set up, and calling it outside a Resux component setup throws the same `only available while executing a Resux component setup` error `useState` throws. In server data the same name works, because the server has a request behind it.
- `navigateTo` means two different things. The exported browser function navigates; inside a route middleware the compiler still rewrites it to `defineClientRouteRedirect`, which returns a descriptor for the router to act on.
- `readBody`, `setHeader` and `abortNavigation` are not in the client runtime, so a browser module that imports them from either specifier fails the build. The first two take a server event, and `abortNavigation` has no client function of that name because the compiler maps it to `defineClientRouteAbort` for a client middleware. Use `resuxjs/runtime` for server-side modules such as server handlers and server middleware, where it resolves to the full server runtime.
- The interchangeability above is a browser-code guarantee. The published Node entries for the root and `resuxjs/runtime` export the same names, with one exception: `useI18n`, `useLocalePath` and `useSwitchLocalePath` are exported by `resuxjs/i18n`, not by either of them, and they reach the client runtime through that optional module. Server code imports them from `resuxjs/i18n`.

A named import the client runtime does not export fails the build with that name, instead of failing in the browser at run time; a namespace import or an `export *` is not checked, so that name reaches the browser as `undefined`. Inside a component's `<script setup>` the choice makes no difference for these names, because the compiler rewrites those calls. The `resuxjs/globals` types also make all of them available without imports inside Resux application files.

Read [Composables and Globals](./composables.md), [Runtime Internals](./runtime.md), and the conceptual guides for the feature you are using.

## `resuxjs/runtime`

Advanced renderer/runtime APIs and types for component/template definitions, server setup, document rendering, routes/payloads, browser-runtime generation, client enhancements, media rendering, and runtime composables.

Primary reference: [Runtime Internals](./runtime.md).

## `resuxjs/reactivity`

Focused Resux-native reactivity without the rest of the application runtime:

- `effect()` / `stop()`;
- refs and conversion helpers;
- reactive/readonly proxies;
- computed values;
- `watch()` / `watchEffect()`;
- `nextTick()`;
- public ref/watch/effect types.

Primary reference: [Reactivity API](./reactivity.md). Conceptual usage: [State and Reactivity](/guide/state).

## `resuxjs/compiler`

Node/build-time compiler APIs:

- `buildProject()`;
- `compileVueFile()`;
- `compileVueSource()`;
- `createRouteManifest()`;
- `ResuxCompileError`;
- compile/build/result/route/plugin/middleware/handler/island types.

Primary reference: [Compiler API](./compiler.md).

## `resuxjs/create`

Node-only programmatic project creation/scaffolding and destructive-target safety validation.

Primary reference: [Project Creation API](./create.md). User workflow: [Getting Started](/guide/getting-started) and [CLI](./cli.md).

## `resuxjs/i18n`

Optional i18n module/runtime surface, including public configuration types, `useI18n()`, locale-path helpers, `defineI18nConfig()`, and `createI18nHeadEntry()`.

Primary reference: [i18n API](./i18n.md). Conceptual guide: [i18n and Localization](/guide/i18n).

## `resuxjs/ui`

Optional Vue UI/motion package:

- 24 public `Rx*` components (including `RxVerificationCode`) plus matching `Resux*` aliases;
- module options and `defineUiTokens()`;
- `isReducedMotion()` and `useAnimate()`;
- `vAnime` / `vAnimate`.

Primary docs: [UI component catalog](/components/) and [UI Package API](./ui.md).

## `resuxjs/icons`

Optional modular icon system (`<Icon>` / `<ResuxIcon>`) with Nuxt Icon syntax parity, compile-time static SVG inlining, `svg` and `css` rendering modes, offline `@iconify-json/*` collection loading, custom local SVGs, and bounded LRU caching.

Primary docs: [Icons](/icons/), [Usage and Registry](/icons/usage), [Configuration](/icons/configuration), and [Runtime Loading](/icons/runtime).

## `resuxjs/fonts`

Modern font engine (`fontless` automatic CSS/template scanning, `fontaine` zero-CLS fallback metric overrides, Google Fonts, local self-hosted fonts via `localFont()`, `googleFont()`, semantic named weights, and variable font axes).

Primary docs: [Fonts](/fonts/), [Configuration](/fonts/configuration), and [Performance and CSP](/fonts/performance).

## `resuxjs/kit`

Build/module-authoring helpers for components, imports, plugins, middleware, server handlers/plugins, generated templates/types, pages, runtime config, Vite/Nitro extension, route rules, and prerender routes.

Primary reference: [Resux Kit API](./kit.md). Conceptual guide: [Modules and Route Rules](/guide/modules-route-rules).

## `resuxjs/core`

Low-level configuration resolver/constants, hook registry, module contribution container, and core app factory for builders/framework integrations.

Primary references: [Core API](./core.md) and [Lifecycle Hooks](./hooks.md).

## `resuxjs/node`

Focused production Node request-handler entry point exporting `createResuxNodeHandler()` and `ResuxNodeHandlerOptions`.

Primary reference: [Node Handler API](./node.md). Operational guide: [Deployment](/guide/deployment).

## `resuxjs/halal`

Halal Core policy, scanner/evaluator, lifecycle enforcement, runtime-content guard, signed reviewed-memory, AI classifier, integrity/report/CLI utilities and their related types.

Primary reference: [Halal Core API](./halal.md). Conceptual/security guide: [Halal Core](/guide/halal-core).

## `resuxjs/globals`

Type-only app-global declarations used by generated applications. Configure them through generated TypeScript/project types rather than importing this entry for runtime behavior.

Primary guide: [TypeScript and Generated Types](/guide/typescript-generated-types).

## `resuxjs/package.json`

Package metadata export. Package-level documentation: [Package Exports](./packages.md).

## Keeping this index complete

When a public entry point or symbol changes:

1. verify the implementation/export first;
2. update or add its focused reference;
3. document parameters/types/defaults, environment and runtime/resumability limits where relevant;
4. cross-link the conceptual guide and API reference;
5. update [Documentation Coverage](./coverage.md).

The coverage map is intentionally human-reviewable today; it should not be treated as machine-enforced export coverage until CI actually implements that check.
