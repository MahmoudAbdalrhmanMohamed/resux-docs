# Layouts

Layouts wrap pages without adding whole-app hydration.

## Default layout

```vue
<!-- layouts/default.vue -->
<template>
  <div class="layout">
    <header>Site header</header>
    <main><slot /></main>
    <footer>Site footer</footer>
  </div>
</template>
```

Select it from a page:

```ts
definePageMeta({ layout: 'default' })
```

## Named layout

```txt
layouts/dashboard.vue
```

```ts
definePageMeta({ layout: 'dashboard' })
```

Layout names come from their file paths and are normalized by the compiler.

A page uses exactly one layout: selecting `dashboard` renders the page inside `layouts/dashboard.vue`, and `default` does not wrap that layout as well.

## Disable a layout

```ts
definePageMeta({ layout: false })
```

## App shell relationship

A common `app.vue` structure is:

```vue
<template>
  <ResuxLayout>
    <ResuxPage />
  </ResuxLayout>
</template>
```

The app shell is global. A layout is page-selectable. The page is the matched route component.

## The route inside a layout

A layout stays mounted while pages change underneath it, and the route object `useRoute()` returns does not move, so inside a layout it is the route the layout was set up with rather than the page you are on now. Read `useResuxApp().route` in a layout handler when it needs the current path, and let `<ResuxLink>` mark the current link instead of comparing paths yourself: the router re-marks it after a client navigation that keeps the layout in place ([Active links](./routing.md#active-links)).

## Layout state

A layout is a normal Resux component and can use state, async data, head helpers, and resumable handlers. Keep state keys stable and serializable.

## Head composition

App, module, layout, and page head entries are composed rather than treated as one replace-only object. Arrays such as meta and links can accumulate; attributes are merged. Verify final output with:

```sh
resux inspect seo --json
```

## Localized layouts

Layouts do not need separate copies for each locale. Read the locale from `useI18n()` ([i18n](../reference/i18n.md)), not off the layout's route object: `useI18n().locale` is a `Readonly<Ref<string>>` that follows a client navigation, while `route.path` in a layout can still be the page the layout was set up on.
