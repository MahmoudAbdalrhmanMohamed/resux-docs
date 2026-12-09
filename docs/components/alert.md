# Alert

::: warning Vue runtime boundary
`RxAlert` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxAlert>` directly fails at request time with `500` and `Unknown component <RxAlert>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxAlert` renders a feedback block with `role="alert"`, optional title, default content, and an optional dismiss button.

## Import

```ts
import { RxAlert } from 'resuxjs/ui'
// Equivalent alias: ResuxAlert
```

## Basic usage

```vue
<RxAlert variant="info" title="Heads up">
  Your profile is still incomplete.
</RxAlert>
```

## Variants

The built-in stylesheet defines `info`, `success`, `warning`, and `danger`.

```vue
<RxAlert variant="success">Saved successfully.</RxAlert>
<RxAlert variant="warning">Check the values before continuing.</RxAlert>
<RxAlert variant="danger">The operation failed.</RxAlert>
```

## Dismissible alerts

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RxAlert } from 'resuxjs/ui'

const visible = ref(true)
</script>

<template>
  <RxAlert v-if="visible" dismissible @dismiss="visible = false">
    This alert is controlled by the parent.
  </RxAlert>
</template>
```

::: info Dismiss does not hide automatically
The built-in close button only emits `dismiss`. `RxAlert` does not change its own visibility. The parent must remove/hide it.
:::

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| `variant` | `string` | `'info'` | No | Adds `rx-alert-${variant}`. Built-in styles: info/success/warning/danger. |
| `title` | `string` | `''` | No | Optional title text. |
| `dismissible` | `boolean` | `false` | No | Renders a close button that emits `dismiss`. |
| `unstyled` | `boolean` | `false` | No | Omits Resux alert classes. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `dismiss` | None | Emitted when the built-in dismiss button is clicked. |

## Slots

| Slot | Props | Description |
| --- | --- | --- |
| `default` | None | Alert body content. |

## Accessibility

The root uses `role="alert"`, which is assertive live-region semantics. Reserve it for information that should be announced promptly; not every static informational box needs an alert role.

The current dismiss button renders the visible character `×` but does not add an explicit `aria-label`. If the symbol is not announced clearly in your target assistive-technology/browser combinations, prefer a non-dismissible alert or augment/test the accessible naming in your application.

Meaning must not rely on the variant color alone.

## SSR / resumability / hydration

The island's container and its fallback children are server-rendered; the alert's own markup is not. Static alert content appears when Vue renders it in the browser, and dismiss handling needs the island runtime and parent state. If the alert is not dismissible and is static, a normal semantic Resux block may avoid the Vue runtime cost.

## Related

- [Badge](./badge.md)
- [Button](./button.md)
- [Current limits](/reference/limits)
