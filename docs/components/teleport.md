# Teleport

Resux includes a built-in, resumable `<Teleport>` component that places a component's content in a target DOM node outside the component hierarchy (such as `document.body` or `#modals`).

Unlike standard Vue SSR which requires full hydration to attach teleports, Resux's Teleport is **resumable**: the server writes the teleport content with boundary markers and the browser runtime resumes placement, target switching, and reactive updates with zero hydration overhead.

> **Server HTML and crawlers.** Content teleported to `#teleports` is in the server HTML. Content teleported to `body` or any other target is **not** in the server HTML as elements. The browser runtime places it, so a visitor without JavaScript and a crawler that does not run JavaScript do not see it. See [Server-Side Rendering](#server-side-rendering-ssr-resumability).

## Basic usage

```vue
<script setup lang="ts">
import { ref } from 'resuxjs'

const showModal = ref(false)
</script>

<template>
  <button type="button" @click="showModal = true">
    Open Modal
  </button>

  <Teleport to="body">
    <div v-if="showModal" class="modal-overlay">
      <div class="modal-card">
        <h3>Teleported Modal</h3>
        <p>This content is rendered inside document.body.</p>
        <button type="button" @click="showModal = false">Close</button>
      </div>
    </div>
  </Teleport>
</template>
```

## Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `to` | `string` | *(required)* | Target element query selector (e.g. `'body'`, `'#modal-root'`, `'[data-portal]'`). Only `'#teleports'` puts the content in the server HTML. |
| `disabled` | `boolean` | `false` | When `true`, content remains at its original location in the template instead of being moved to `to`. |

## Dynamic disabling

You can toggle the `disabled` prop reactively to keep elements in place on mobile viewports while teleporting them on desktop:

```vue
<script setup lang="ts">
import { ref } from 'resuxjs'

const isMobile = ref(false)
</script>

<template>
  <Teleport to="#sidebar-slot" :disabled="isMobile">
    <aside class="sidebar-widget">
      Navigation Content
    </aside>
  </Teleport>
</template>
```

When `disabled` changes:
- `false -> true`: Resux reconciles the nodes back to their original position in the DOM.
- `true -> false`: Resux moves the nodes to the specified `to` target selector.

## Server-Side Rendering (SSR) & Resumability

What the server writes depends on the target.

**`to="#teleports"`.** Every page has a `<div id="teleports" data-rx-teleport-fallback="true">` container at the end of `<body>`. Content teleported to `#teleports` is rendered inside it, wrapped in markers:

```html
<div id="teleports" data-rx-teleport-fallback="true">
  <!--resux-teleport-start:t0-->
  <div class="modal-overlay">...</div>
  <!--resux-teleport-end:t0-->
</div>
```

This content is in the server HTML, so it is visible without JavaScript and to crawlers.

A teleport to `#teleports` is written to the server HTML twice: once as elements inside the container, and once percent-encoded inside a comment at its original position, which the runtime uses to resume placement and to restore the content when `disabled` turns on. The comment carries the panel's content again in encoded form, so a page with a large teleported panel pays for it twice in the HTML.

**`to="body"` or any other target.** The target is left as it is in the server HTML. In place of the teleport, the server writes a `<!--resux-teleport-source:...-->` comment. The content is inside the comment as percent-encoded text, not as elements:

```html
<main>
  <!--resux-teleport-source:%7B%22to%22%3A%22body%22%2C...-->
  <!--resux-teleport-end-->
</main>
```

The browser runtime reads the comment and moves the content into the target before `DOMContentLoaded`. With JavaScript, the visitor sees the content once, in the target. Without JavaScript, or for a crawler that does not run it, the content is not in the document. If a modal, menu or other teleported content must be visible without JavaScript or crawlable, teleport to `#teleports`.

The compiler warns once per file and target when a `<Teleport>` has a literal `to` other than `#teleports` and no `disabled`. A bound `:to` is not checked.

On the client:
1. If the target element exists in the initial DOM, Resux's resume runtime immediately moves the nodes into the target element.
2. If the target element has not yet rendered (e.g. declared lower in the document), Resux automatically defers attachment until the target element appears in the DOM (`deferMissingTarget: true`).
3. Resux manages SVG and MathML namespaces across boundaries so elements moved into `<svg>` or `<math>` containers preserve their correct XML namespaces.
4. If an implicit HTML table wrapper triggers foster parenting, Resux's teleport engine recovers and reconciles the orphaned nodes without hydration mismatch errors.
