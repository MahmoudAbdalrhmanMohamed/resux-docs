# Public API Documentation Coverage

This page maps each public `resuxjs` package entry point to the documentation that owns its public contract. Source code, package exports, and tests remain the source of truth.

| Public package | Primary documentation | Coverage responsibility |
| --- | --- | --- |
| `resuxjs` | [Public API Index](./api-index.md), [Composables and Globals](./composables.md) | Application-facing runtime surface |
| `resuxjs/runtime` | [Runtime Internals](./runtime.md), [Rendering Lifecycle](/guide/rendering-lifecycle) | Renderer, SSR, templates, composables, payload/client runtime |
| `resuxjs/runtime/core` | [Runtime Internals](./runtime.md) | Browser enhancement triggers and scheduling |
| `resuxjs/runtime/router` | [Runtime Internals](./runtime.md), [Routing](/guide/routing) | Lightweight local/external client navigation helpers |
| `resuxjs/runtime/reactivity` | [Runtime Internals](./runtime.md), [Reactivity API](./reactivity.md) | Runtime-focused re-export of standalone Resux reactivity |
| `resuxjs/runtime/resume` | [Runtime Internals](./runtime.md), [Resumability Deep Dive](/guide/resumability-deep-dive) | Lazy resumable-handler loading and registry contracts |
| `resuxjs/runtime/resume-csp` | [Security and caching](/guide/security-caching) | CSP hashes for the resume bootstrap |
| `resuxjs/runtime/snapshot-csp` | [Snapshot at Load](/guide/snapshot-at-load) | CSP hash of the inline snapshot program |
| `resuxjs/runtime/streaming` | [Runtime Internals](./runtime.md), [Rendering Lifecycle](/guide/rendering-lifecycle) | Streaming eligibility and HTML stream helpers |
| `resuxjs/reactivity` | [Reactivity API](./reactivity.md), [State and Reactivity](/guide/state) | Refs, proxies, computed, watch/effect, scheduler and types |
| `resuxjs/compiler` | [Compiler API](./compiler.md), [Template Syntax](/guide/template-syntax) | Compiler entry points, build/result types and SFC limits |
| `resuxjs/build` | [Package Exports](./packages.md), [Compiler API](./compiler.md) | Public build-contract version, logical module identifiers and artifact paths |
| `resuxjs/create` | [Project Creation API](./create.md), [CLI](./cli.md) | Programmatic scaffolding, arguments and destructive-target safety |
| `resuxjs/i18n` | [i18n API](./i18n.md), [i18n and Localization](/guide/i18n) | Module config/types and public translation/path/head helpers |
| `resuxjs/ui` | [Component catalog](/components/), [UI Package API](./ui.md) | 24 components + aliases + module/motion APIs |
| `resuxjs/icons` | [Icons](/icons/), [Usage](/icons/usage), [Configuration](/icons/configuration), [Runtime Loading](/icons/runtime) | Modular icon engine (`<Icon>` / `<ResuxIcon>`), compile-time SVG inlining, CSS/SVG modes, offline collections, custom SVGs, and LRU cache |
| `resuxjs/fonts` | [Fonts](/fonts/), [Configuration](/fonts/configuration), [Performance](/fonts/performance) | Font engine (`fontless` auto-scanning, `fontaine` zero-CLS metrics, Google/local/multi-provider fonts, named weights, variable axes) |
| `resuxjs/theme` | [Theme](/guide/theme) | Opt-in dark and light mode module: pre-paint mode script, saved choice, CSS variables, `forceTheme`, `useTheme()` |
| `resuxjs/kit` | [Resux Kit API](./kit.md), [Modules and Route Rules](/guide/modules-route-rules) | Module registration/extension helpers and public input types |
| `resuxjs/core` | [Core API](./core.md), [Lifecycle Hooks](./hooks.md) | Config resolver, hooks, module container and core app factory |
| `resuxjs/halal` | [Halal Core API](./halal.md), [Halal Core](/guide/halal-core) | Policy, scanner/evaluator, enforcement, runtime guard/review utilities |
| `resuxjs/seo` | [SEO Module](./seo.md) | Sitemap and robots.txt generation, route matching, i18n alternates, single robots writer |
| `resuxjs/geo` | [AI Crawler Module](./geo.md) | AI crawler policies, the crawler list they are built from, and the build-time delivery report |
| `resuxjs/aeo` | [Answer Engine Module](./aeo.md) | llms.txt / llms-full.txt generation, site-wide and page-level JSON-LD |
| `resuxjs/nitro-config` | [File Conventions](./file-conventions.md), [Compiler API](./compiler.md) | `defineNitroConfig` for the generated `nitro.config.ts`, and how that file resolves under a strict installer |
| `resuxjs/vue-runtime` | [Resumability Deep Dive](/guide/resumability-deep-dive), [File Conventions](./file-conventions.md) | The vue the island's server chunk imports, resolved through the app's own framework install |
| `resuxjs/vue-server-renderer` | [Resumability Deep Dive](/guide/resumability-deep-dive), [File Conventions](./file-conventions.md) | The vue/server-renderer the island's server chunk imports, for the same reason |
| `resuxjs/node` | [Node Handler API](./node.md), [Deployment](/guide/deployment) | Production Node request-handler boundary and options |
| `resuxjs/globals` | [TypeScript and Generated Types](/guide/typescript-generated-types) | Generated app-global declarations |
| `resuxjs/package.json` | [Package Exports](./packages.md) | Package metadata export |

## Focused coverage completed in this overhaul

### UI

Every public `Rx*` component and its matching `Resux*` alias now has a dedicated page. Pages document verified props, events, slots, styling hooks, native/custom accessibility behavior, and the Vue island/runtime cost. Names are not used to imply behavior the source does not implement—for example, `RxReveal` is mount-triggered and `RxAutoAnimate` currently performs one mount animation rather than mutation-aware layout animation.

### Media

The renderer-owned `ResuxImg`, `ResuxPicture`, `ResuxVideo`, `useResuxImage()`, responsive candidate generation, placeholders, preloads, providers/transforms, caching, Sharp/FFmpeg deployment constraints, security, accessibility and progressive-enhancement behavior now live in dedicated media pages.

### Fonts

The docs cover `resuxjs/fonts` including `fontless` automatic CSS/template scanning (`autoScan`), `fontaine` zero-CLS fallback metric generation, local self-hosted and Google Fonts configuration (`googleFont()`, `localFont()`), semantic named weights, variable font axes, loading strategies, and CSP/performance considerations.

### Icons

The docs cover `resuxjs/icons` including `<Icon>` / `<ResuxIcon>`, compile-time static SVG inlining, `svg` vs `css` rendering modes, offline `@iconify-json/*` collections, local `./assets/icons` custom SVGs, bounded LRU caching, and how `resuxjs/icons` differs from the UI package's `RxIcon`.

### Low-level and optional public packages

Focused references now cover:

- `resuxjs/runtime/core`, `resuxjs/runtime/router`, `resuxjs/runtime/reactivity`, `resuxjs/runtime/resume`, and `resuxjs/runtime/streaming`: focused low-level runtime entry points mapped to the Runtime reference;
- `resuxjs/build`: the public build-contract identifiers and artifact mapping used by tooling/adapters;
- `resuxjs/reactivity`: every exported function and public type family;
- `resuxjs/compiler`: public entry points, result records and environment/compile limits;
- `resuxjs/kit`: every exported module helper and its input contract;
- `resuxjs/core`: config constants/resolution, hooks, module contributions and `createResux()`;
- lifecycle hook names with their exact public payload types and dispatch behavior;
- `resuxjs/create`: programmatic creator and safe destructive-target validation;
- `resuxjs/node`: production Node handler signature/options and guard/build requirements;
- `resuxjs/i18n`: verified entry-point types/composables/head helper without claiming internal shared helpers are exported;
- `resuxjs/halal`: programmatic policy, scanner/evaluator, enforcement, runtime guard, serialization/review and AI/integrity surfaces.

## Coverage maintenance rule

When a new public package export or symbol is added:

1. verify it in source/package exports;
2. document it directly or in a clearly appropriate parent reference;
3. document environment, server/client and resumability implications where material;
4. add conceptual/reference cross-links;
5. update this map when a package entry point or ownership area changes.

Docs CI now checks the current `resux` `package.json` export map against both this coverage map and [Package Exports](./packages.md). Adding a new public package subpath without documenting it fails the parity check.

That CI check is intentionally package-level. Exact public symbol signatures, defaults, implementation semantics, and newly exported symbols inside an existing subpath still require source-aware tests and review. A future richer export-manifest check can extend machine enforcement to that symbol-level contract.
