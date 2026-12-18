# Dropdown

::: warning Vue runtime boundary
`RxDropdown` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxDropdown>` directly fails at request time with `500` and `Unknown component <RxDropdown>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxDropdown` is a compact click-toggled action list. Items contain a label and an optional callback.

## Import

```ts
import { RxDropdown } from 'resuxjs/ui'
// Equivalent alias: ResuxDropdown
```

## Basic usage

```vue
<script setup lang="ts">
import { RxDropdown } from 'resuxjs/ui'

const items = [
  { label: 'Rename', action: () => rename() },
  { label: 'Archive', action: () => archive() }
]
</script>

<template>
  <RxDropdown :items="items" />
</template>
```

The built-in trigger text is `Menu`.

## Open state

```vue
<RxDropdown v-model:open="open" :items="items" />
```

Clicking the trigger emits `update:open`. Selecting an item calls its optional `action` callback and emits `update:open` with `false`.

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| `items` | `{ label: string; action?: () => void }[]` | `[]` | No | Action entries. |
| `open` | `boolean` | `false` | No | Current list visibility. |
| `unstyled` | `boolean` | `false` | No | Omits Resux dropdown classes. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `update:open` | `boolean` | Trigger toggles or item selection closes the dropdown. |

## Slots

| Slot | Props | Description |
| --- | --- | --- |
| `trigger` | None | Replaces the built-in `Menu` button entirely. Render your own `<button type="button">` in it: the wrapper around the slot is a plain `div`, so a bare text node here is not reachable with the keyboard. |

Item rendering is fixed by the current implementation. Without a `trigger` slot the built-in `Menu` button is used.

## Styling

Styled markup uses `rx-dropdown`, `rx-dropdown-trigger`, `rx-dropdown-menu`, and `rx-dropdown-item`.

## Accessibility

The trigger is a native button, but the list is rendered as `<ul><li>…</li></ul>` without menu roles, item buttons, roving focus, Arrow-key handling, Escape handling, focus return, or `aria-expanded`. Item activation is currently attached to the `<li>` click.

::: danger Accessibility limitation
Do not represent `RxDropdown` as a complete keyboard-accessible application menu. For important actions, a visible list of native buttons/links—or a tested menu integration—is safer until the primitive grows the complete interaction contract.
:::

## SSR / resumability / hydration

The island is server-rendered from the same props the browser mounts it with, so the dropdown's markup is in the HTML. Open state and action callbacks require the island runtime, so the dropdown is not a zero-hydration Resux control.

## Related

- [Popover](./popover.md)
- [Select](./select.md)
- [Current limits](/reference/limits)
