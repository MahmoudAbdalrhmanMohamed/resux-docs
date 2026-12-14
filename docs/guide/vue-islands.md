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

### What an island costs

An island brings the Vue client runtime to the page. In one measured app, a production build of a checkout page went from 268 KB to 432 KB of script transferred when its form moved into an island: about 74 KB more gzip, after the page's own resumable handler chunks stopped loading. Most of it is Vue itself, 78.7 KB gzip, plus the components it renders and the island's own code, which was 12.6 KB raw here.

That cost is paid once per session, by the first island a visitor reaches. On a second page in the same session the Vue and component chunks came from cache and that island added 2.2 KB gzip, so later islands cost their own module and little else.

A page that does not need Vue should not have an island. A resumable Resux page ships the runtime and fetches each handler when it is used.

Numbers behind it, so you can check rather than trust me: measured on the checkout page of one production app, same framework build on both sides, before 268,338 bytes of script in 12 files and after 432,466 in 10; added vue 78,711 gzip, ui 3,195, island module 3,715, helpers ~1,000; removed the page's handler chunks 11,129 gzip. Second-island figures from the order page in the same session, 2,155 gzip for its own module with everything else from cache. Single run per page, one app, production build, and the gzip figures are the same built files compressed - so the text says "in one measured app" rather than presenting it as a benchmark.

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

An island's own `<template>` block is compiled at build time, so an island needs no template compiler in the browser. A component in `islands/` that carries a `template:` string warns at build time, because an island build has no template compiler and that component renders nothing; a template string in a module outside `islands/` is not reported.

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

The server renders the island container, the island's own markup from the same props the browser mounts with, and whatever children the island is given. The browser hydrates that markup instead of rebuilding it. An island marked `client-only`, one with `trigger="interaction"`, and a build with no server renderer are served the older way: container and fallback children only, with the island's markup rendered by Vue in the browser.

```vue
<VueIsland name="ReviewEditor" :props="{ draft: id }">
  <p>Loading the editor…</p>
</VueIsland>
```

That fallback is display content only. It is server-rendered, so it is what the page shows before the Vue runtime loads, and it never reaches the island's `<slot />`. An island that needs that content inside its slot has no route to it today: island props must be JSON-compatible, so markup cannot be passed that way either. `trigger="interaction"` already requires children, because the first interaction needs a reachable target.

The practical consequence is that an island's content is in the HTML but its interactivity is not: nothing in the island responds until the Vue runtime boots. An island page downloads about 86 KB gzip of JavaScript in three files - the island's own module with Vue inside it, the Resux client runtime, and a sub-kilobyte entry - before the island becomes interactive. About 26 KB of that is the island's own cost: a page with no island loads the runtime and the entry but not the island module. A `client-only` island or a `trigger="interaction"` island pays that wait for its content as well, which is why anything that has to be in the HTML on first paint belongs outside those.

## When the island loads

`trigger` decides when the island's JavaScript is fetched and mounted. The container is in the HTML from the start; the trigger moves the download, not the markup.

| `trigger` | When the island's module downloads |
| --- | --- |
| `immediate` (default) | As soon as the loader sees the container. |
| `idle` | In `requestIdleCallback`, or after a 32 ms timeout where that is not available. |
| `visible` | When the container comes into view. An island already on screen at load downloads at once, and so does one in a browser without `IntersectionObserver`. |
| `page-load` | After the window `load` event. |
| `interaction` | On the first `click`, `pointerdown`, `touchstart`, `focusin` or `keydown` on the container. All five are listened for in the capture phase and removed once one fires. Requires fallback children, because the first interaction needs a reachable target. |
| `manual` | Never on its own. Nothing in Resux mounts such an island yet, so treat `manual` as reserved. |

A value Resux does not recognise falls back to `immediate`, the most expensive of the six. The build warns about an unrecognised trigger, and the browser warns once per page per value, so a typo shows up instead of quietly shipping the island on load.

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
