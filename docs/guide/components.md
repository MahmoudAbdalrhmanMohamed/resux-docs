# Components

Resux components use a compiler-supported `.vue` SFC subset and render without default Vue hydration.

## Basic component

```vue
<script setup lang="ts">
const props = defineProps<{ label: string; step?: number }>()
const emit = defineEmits<{ changed: [value: number] }>()
const count = ref(0)

function increment() {
  count.value += props.step ?? 1
  emit('changed', count.value)
}
</script>

<template>
  <button @click="increment">
    {{ props.label }}: {{ count }}
  </button>
</template>

<style scoped>
button { font: inherit; }
</style>
```

A Resux component requires a `<template>` block. Plain CSS and scoped CSS are supported. Style modules, style `src`, and non-CSS style languages are rejected for resumable components.

## Component events

An emitted event calls the handler written on the component tag:

```vue
<Counter label="Clicks" @changed="onChanged" />
```

```ts
function onChanged(value: number) {
  total.value = value
}
```

- The handler receives all emitted arguments. An inline handler such as `@changed="total = $event"` gets the first argument as `$event`.
- Event names match in camelCase, so `@save-item` and `emit('saveItem')` are the same event.
- Events nobody listens to are ignored.
- During the server render `emit` does nothing. The page payload carries the link from each child to its parent handler, so a resumed child, or a child created in the browser inside `v-if` / `v-for`, reaches its parent without the server running again.
- Attributes on a component tag that the child does not declare as props, such as `class`, `style`, `id`, `aria-*` and `data-*`, fall through to the child's root element, like Vue. `class` and `style` are merged (the child's own first, then the parent's). Declared props are not repeated, `defineOptions({ inheritAttrs: false })` turns it off, and a child with several roots drops them. See Current Limits for the details.
- DOM events on a component tag, such as `@click`, `@input`, `@keydown` or `@submit`, fall through to the child's root element and call the parent's handler, with modifiers such as `.stop` and `.prevent`. This is plain resumable markup, so it works after resume, in `v-for` and for components created in the browser. The child needs one plain element as its root, or one component (without `v-if`) whose own root can take them. Fragments, text roots, roots that are slots or `<template>`, `<component :is>` and a root component with `v-if` are skipped. An element root with `v-if` takes them once its block shows, and a root carrying `v-for` takes them on every element the loop renders. If the root element already handles the same event, both run: the root's own handler first, then the parent's, and each keeps its own modifiers and its own `.once`. A handler that throws does not stop the next one. Names that are not DOM events, such as `@save`, are component events only. A child that emits an event named like a DOM event, such as `emit('click')`, runs the parent handler for both the emit and the DOM event. Modifiers on component events (`@save.once`) are not supported.

## Setup macros

The setup context provides compiler-compatible helpers including:

- `defineProps`
- `defineEmits`
- `defineExpose`
- `defineSlots`
- `defineOptions`
- `defineModel`
- `definePageMeta`

Use only the behavior documented for Resux; these helpers do not imply complete Vue SFC compatibility.

Templates call the functions `<script setup>` returns. Vue instance properties such as `$emit`, `$attrs`, `$refs` and `$parent` are not available in a Resux template, so `@click="$emit('save')"` does not compile. Declare the event and call it from a handler instead:

```vue
<script setup lang="ts">
const emit = defineEmits<{ save: [] }>()

function save() {
  emit('save')
}
</script>

<template>
  <button @click="save">Save</button>
</template>
```

## Auto-discovery

Components are discovered from:

- `components/`
- `app/components/`
- module-added component files
- module-added component directories

A tag that starts with a capital letter is a component tag; anything else is an HTML element, so `<site-header>` is markup and not the `SiteHeader` component. A component tag resolves to the component whose name matches it exactly, ignoring case: `<SiteHeader>` finds `site-header.vue`. Failing that, a short name with exactly one match still resolves: `<GarySetion>` finds `PublicGarySetion`, the component in `components/public/GarySetion.vue`, because the file's path makes the name and only one component ends that way. More than one match is an error rather than a guess: with both `SiteHeader.vue` and `PageHeader.vue`, `<Header>` answers `Unknown component <Header>. It matches PageHeader and SiteHeader. Write the exact name.` A short name that resolves back to the component drawing the tag is also an error, naming the recursion, because it drew itself until the process died; a component that draws a lowercase tag draws the HTML element, not itself, which is why that check is case-sensitive. A tag that matches nothing answers `Unknown component <NoSuchThing>.` and then says where a Vue component belongs: inside a `<VueIsland>` or another explicit runtime boundary, since importing it in a page does not register it.

Generated component declarations are written under `.resux/types` and made available during preparation.

## Pages and layouts are components

Pages may define route metadata:

```ts
definePageMeta({
  layout: 'dashboard',
  middleware: ['auth'],
  title: 'Dashboard',
  meta: [{ name: 'robots', content: 'noindex' }]
})
```

Layouts use `<slot />` to render the page.

## Built-in tags

| Tag | Purpose |
| --- | --- |
| `<ResuxPage />` | Active page placeholder |
| `<ResuxLayout />` | Selected layout wrapper |
| `<ResuxLink>` | Same-origin navigation-aware link |
| `<ResuxImg>` | Responsive optimized image |
| `<ResuxPicture>` | Art-direction picture sources |
| `<ResuxVideo>` | Deferred/optimized video with controls modes |
| `<VueIsland>` | Full Vue runtime boundary |

## Resumable events

Named handlers and supported inline expressions are compiled into client handler modules.

```vue
<button @click="count.value++">Increment</button>
```

Prefer named handlers for complex logic and clearer compile errors.

## Browser-only component work

`onMounted()` runs on the first browser resume of that scope, and a scope resumes when a delegated event reaches the page, a click most often, or, on a page that opted into `resumeAtLoad`, once the document has been parsed (`DOMContentLoaded`). A navigation is not one of those triggers: it replaces the page's scopes, and the first interaction with the new page resumes them. A page whose only browser work sits in `onMounted()` never runs it on its own, so a widget that must appear at load does not appear until the user interacts with something.

A mount that writes a global-state value is set up once from 1.20.2, where it used to be set up again by its own write. [Global state written during a mount](/guide/state#global-state-written-during-a-mount) covers what that changes and what to avoid.

A page can opt into resuming at load instead. Set `resumeAtLoad` in its page meta:

```vue
<script setup>
definePageMeta({ resumeAtLoad: true })
</script>
```

The page root then carries `data-rx-resume-at-load="true"`, and once the document is parsed the browser starts resuming every scope the page server-rendered, so `onMounted()` runs without an interaction and the state it writes appears on its own. It does not wait for the window's `load` event, which would add the image and subresource wait to the time the page shows server markup; the hooks run when the runtime and the page's own modules have arrived, which on an uncached first visit is after `load` - 47 ms after it on a 2-vCPU Linux sandbox with Node 22.24, Chrome 159 and a local server. If the document is already parsed when the bootstrap runs, it resumes immediately instead of waiting for an event that has already fired. That switch is for a cart read from `localStorage`, a stored theme, or any other browser-only value.

It is a cost, not a free switch. The page's client code for every scope on it is fetched and executed at load whether or not the reader touches anything, which is the work the interaction trigger exists to defer, and it starts after the document is parsed, so the first paint is still the server's and the browser value replaces it once it resolves. The window between the two is what you trade for a correct first state: the server markup stays on screen until the scopes mount. Two things follow from the earlier trigger. Images and web fonts can still be pending at `DOMContentLoaded`, so an `onMounted` that measures layout can read a pre-layout value where it used to run after `load`. And the page's scopes mount one after another rather than together, so on a page with many scopes the cost is paid serially. Opt in on the pages whose first paint depends on browser state, not on every page.

What else runs at load is a client enhancement activated from markup with `data-trigger="page-load"` or `data-trigger="immediate"`:

```html
<section data-resux-enhancement="body-resize-observer" data-trigger="page-load"></section>
```

That enhancement runs on load, but activating it does not resume the page's own scope, so `onMounted()` in the page still waits for an interaction unless the page opted into `resumeAtLoad`. Put work that must run at load in the enhancement itself. A cleanup function returned from an `onMounted()` callback is not registered for disposal, so use a client enhancement when the work owns observers, event listeners, or external instances.

```ts
// enhancements/body-resize-observer.client.ts (the .client.ts suffix is required)
export const bodyResizeObserver = defineClientEnhancement(
  'body-resize-observer',
  (target) => {
    const observer = new ResizeObserver(() => {
      console.log(target.getBoundingClientRect().width)
    })

    observer.observe(target)
    return () => observer.disconnect()
  }
)
```

```ts
onMounted(async () => {
  const enhancement = await useClientEnhancement('body-resize-observer', {
    target: 'body',
    trigger: 'immediate'
  })

  await enhancement.activate()
})
```

For library-driven DOM behavior, a [client enhancement](/guide/package-integration#client-enhancements) is often a better boundary. For complete Vue lifecycle and rendering behavior, use [Vue Islands](/guide/vue-islands).

## UI package components

`resuxjs/ui` exports both `Rx*` and `Resux*` names for primitives including:

- Button, Input, Textarea, Select, DatePicker
- Card, Badge, Avatar, Alert, Divider, Skeleton, Kbd
- Accordion, Tabs, Switch, Dropdown, Popover, Tooltip, Modal
- Motion, Reveal, and AutoAnimate

These are Vue runtime components from the optional UI subpath; use them in an appropriate Vue/client context and read [UI & Motion Primitives](/guide/ui-animations).
