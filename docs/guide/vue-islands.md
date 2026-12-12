# Vue Islands

Vue islands are an explicit boundary for widgets that need the full Vue runtime. Normal Resux components use the Resux compiler, reactivity layer, server renderer, and resumable browser runtime.

Read [How Resux Uses Vue](/guide/how-resux-uses-vue) before choosing this boundary.

## When to use an island

Use a Vue island for:

- a Vue-specific component library,
- complex Vue lifecycle behavior,
- client-side rendering patterns outside the Resux compiler subset,
- or an existing Vue widget that is not practical to rewrite as a progressive enhancement.

Do not use islands by default for simple counters, forms, links, or server-rendered content.

## Create an island

A file under `islands/vue` is a real Vue component. Import reactivity from `vue` and use native Vue template semantics inside the island:

```vue
<!-- islands/vue/CounterIsland.vue -->
<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{ initial?: number }>()
const count = ref(props.initial ?? 0)
</script>

<template>
  <button @click="count++">Vue count: {{ count }}</button>
</template>
```

Resux discovers islands and creates separate Vite/Vue client entries.

## Render an island from Resux

The surrounding page is a normal Resux component. Use the official `:binding` shortcut there:

```vue
<template>
  <section>
    <h2>Interactive counter</h2>
    <VueIsland
      name="CounterIsland"
      :props="{ initial: 3 }"
    />
  </section>
</template>
```

`:props` is the concise Resux form of `rx-bind:props`. Only the island container is mounted by Vue. The surrounding page remains server-rendered and resumable.

The `@click` inside `CounterIsland.vue` is handled by Vue because that file is inside the Vue-island boundary. The `:props` binding on `<VueIsland>` is handled by Resux because it appears in a normal Resux component. The familiar spelling does not change which runtime owns each side.

## Props

The `props` binding must evaluate to an object whose values are JSON-compatible. Resux serializes the object into the SSR island container and passes it to Vue during mounting.

```vue
<VueIsland
  name="CounterIsland"
  :props="{
    initial: 3,
    labels: ['Increase', 'Reset'],
    preferences: { compact: true }
  }"
/>
```

The explicit Resux form is also valid:

```vue
<VueIsland name="CounterIsland" rx-bind:props="{ initial: 3 }" />
```

Do not pass functions, live refs, class instances, DOM nodes, open connections, or private server objects through island props.

## What the server renders

The server renders the island itself, into the page, and the browser picks that markup up rather than replacing it.

```vue
<VueIsland name="ReviewEditor" :props="{ draft: id }">
  <p>Loading the editor…</p>
</VueIsland>
```

What is in the HTML:

- The container, carrying `data-rx-vue-ssr`, holds the island component's own server-rendered markup. A page does not ship an empty container for an island it could render.
- The children you passed are not the island's content and never reach its `<slot />`. They sit beside the container inside an inert `<template data-rx-vue-fallback>`, which the browser removes after the island mounts.
- The container is the same element before and after mount, so it is a stable hook for your own CSS and scripts. It gains `data-rx-vue-status="mounted"` once the island is live.

Three cases keep the older shape, where the container ships with the fallback children and no island markup: an island with `trigger="interaction"`, an island marked client-only, and an island whose server render throws. Those are the cases where the server either cannot or must not render the island, and the fallback children are what the visitor sees until the runtime arrives. `trigger="interaction"` already requires children, because the first interaction needs a reachable target.

The consequence for weight is narrower than it used to be: an island page still downloads its island JavaScript - on one measured page about 136 KB gzip of Vue chunk plus the Resux client runtime - but the content is already in the HTML, so that download is what makes the island interactive rather than what makes it appear. Anything that has to be in the HTML is fine inside the island; what an island cannot give you is content inside its slot that only the children were carrying.

## Island styles

An island's `<style scoped>` compiles to a CSS file of its own. The build records that file, plus the stylesheets of every component the island renders whose CSS the bundler splits into a shared chunk, and the page that renders the island links them.

- **A full page load** links the island's stylesheets in the page head, before the body, so the island is styled at first paint. Only the islands the page actually renders are linked; a page with no island links nothing.
- **A client-side navigation** replaces only the body, so the head cannot carry the link. The page's island-to-stylesheet map travels in the client payload and the island loader links any missing stylesheet, in parallel with importing the island's module, before it mounts. A full page load and a navigation therefore end up with exactly one link per stylesheet, not two.
- **Island CSS is delivered as a link today**, even when it would fit under `inlineCssMaxBytes`. Nothing needs to wait for the island's module to download before the stylesheet starts.

The map is per page, so its cost follows the islands on that page rather than the size of the app. It holds each island's name plus one hashed filename per stylesheet, so it is a few dozen bytes per island plus the length of those filenames: on one fixture, 77 B for a page with one island and 179 B for two islands sharing a component, and nothing at all on a page with no island. The exact number moves with the island names and the hashed filenames in your build.

If a stylesheet does not settle, the loader stops waiting after 1.5 seconds and mounts the island anyway. The island is then unstyled until the stylesheet lands, which is the pre-fix behaviour, instead of not appearing at all. The next navigation retries the link.

## Boundaries

- Island state is Vue state, not Resux resumable state.
- Island lifecycle is Vue lifecycle.
- Resux route navigation may replace the island container and mount a new instance.
- Global listeners and external library instances still require cleanup.
- Data crossing the boundary must be serializable and safe for the browser.

## Alternatives

Before using an island, consider:

- a Resux event handler,
- a client enhancement,
- a progressive package adapter,
- native HTML/CSS behavior,
- or a server-rendered interaction.

Client enhancements usually ship less framework runtime than a Vue island.
