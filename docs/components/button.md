# Button

::: warning Vue runtime boundary
`RxButton` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxButton>` directly fails at request time with `500` and `Unknown component <RxButton>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxButton` renders a native `<button>` with Resux UI classes. It is a Vue component, so it runs inside a Vue runtime boundary: an island file under `islands/vue`. Written directly in a Resux page or in a `components/` file it fails at request time with `500` and `Unknown component <RxButton>`.

## Import

```ts
import { RxButton } from 'resuxjs/ui'
// Equivalent alias: ResuxButton
```

## Basic usage

Put the button in an island file. The island is a real Vue component, so the import, the handler, and the tag are all in the same file:

```vue
<!-- islands/vue/SaveButton.vue -->
<script setup lang="ts">
import { RxButton } from 'resuxjs/ui'

function save() {
  // your save logic
}
</script>

<template>
  <RxButton @click="save">Save</RxButton>
</template>
```

Mount it from the page by name:

```vue
<!-- pages/settings.vue -->
<template>
  <VueIsland name="SaveButton" />
</template>
```

The island mounts on the client, so the button markup is not in the server HTML. If you write `<RxButton>` in a page or a `components/` file instead, the request fails with `Unknown component <RxButton>`; see [the runnable wrapper](./index.md#vue-runtime-boundary).

The default `type` is `button`, so placing an `RxButton` inside a form does not submit the form unless you request `type="submit"`.

## Variants

The built-in stylesheet defines these variants:

```vue
<RxButton variant="primary">Primary</RxButton>
<RxButton variant="secondary">Secondary</RxButton>
<RxButton variant="outline">Outline</RxButton>
<RxButton variant="ghost">Ghost</RxButton>
```

`variant` is typed by Vue as a string, not a closed TypeScript union. The four names above are the variants that currently have built-in CSS.

## Sizes

```vue
<RxButton size="sm">Small</RxButton>
<RxButton size="md">Medium</RxButton>
<RxButton size="lg">Large</RxButton>
```

The built-in stylesheet defines `sm`, `md`, and `lg`.

## Disabled

```vue
<RxButton :disabled="saving">
  {{ saving ? 'Saving…' : 'Save' }}
</RxButton>
```

`disabled` is forwarded to the native button. There is no built-in `loading` prop or spinner; model loading state explicitly in your content and application logic.

## Native attributes and events

Attributes not declared as props are forwarded to the `<button>`, so native attributes/listeners can be used:

```vue
<RxButton
  name="intent"
  value="publish"
  aria-describedby="publish-help"
  @focus="onFocus"
  @click="publish"
>
  Publish
</RxButton>
```

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| `variant` | `string` | `'primary'` | No | Adds `rx-btn-${variant}` when styled. Built-in CSS: `primary`, `secondary`, `outline`, `ghost`. |
| `size` | `string` | `'md'` | No | Adds `rx-btn-${size}`. Built-in CSS: `sm`, `md`, `lg`. |
| `type` | `string` | `'button'` | No | Native button `type`. |
| `disabled` | `boolean` | `false` | No | Native disabled state. |
| `unstyled` | `boolean` | `false` | No | Omits Resux-generated button classes. |

## Events

`RxButton` declares no custom emits. Native button listeners such as `@click`, `@focus`, and `@blur` are forwarded through Vue attributes.

## Slots

| Slot | Props | Description |
| --- | --- | --- |
| `default` | None | Button contents. |

## Exposed methods

No component methods are explicitly exposed.

## Styling

With default styles enabled the root receives `rx-btn`, `rx-btn-${variant}`, and `rx-btn-${size}` plus your own class.

```vue
<RxButton class="save-action">Save</RxButton>
<RxButton unstyled class="my-headless-button">Save</RxButton>
```

Built-in CSS uses fixed primitive values. `tokens` configured on the UI module are exposed in runtime config but are not automatically converted into arbitrary CSS variables by this component.

## Accessibility

Because the component renders a native `<button>`, browser keyboard activation, focusability, disabled semantics, and button role are inherited from the platform. Keep visible text or an accessible name when the content is icon-only.

```vue
<RxButton aria-label="Close dialog">×</RxButton>
```

Do not use the `disabled` prop when you only want a visual disabled style—the native disabled state also removes normal activation behavior.

## SSR / resumability / hydration

The island's container and its fallback children are server-rendered; the button's own markup is not. `RxButton` belongs to `resuxjs/ui`, so Vue renders it in the browser, and event listeners such as `@click` need the island runtime that owns the component. It is not a zero-JavaScript Resux event primitive.

For a navigation action that does not require Vue state, prefer an ordinary Resux link/template pattern rather than hydrating a button only to navigate.

## Complete example

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RxButton } from 'resuxjs/ui'

const saving = ref(false)

async function save() {
  saving.value = true
  try {
    await fetch('/api/profile', { method: 'POST' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <RxButton
    variant="primary"
    :disabled="saving"
    :aria-busy="saving ? 'true' : 'false'"
    @click="save"
  >
    {{ saving ? 'Saving…' : 'Save profile' }}
  </RxButton>
</template>
```

## Related

- [Icon](./icon.md)
- [Vue Islands](/guide/vue-islands)
- [UI package reference](/reference/ui)
