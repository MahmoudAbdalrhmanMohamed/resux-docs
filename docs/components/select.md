# Select

::: warning Vue runtime boundary
`RxSelect` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxSelect>` directly fails at request time with `500` and `Unknown component <RxSelect>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxSelect` renders a **native `<select>`** with `<option>` children, wrapped in a styled `<div>` with a decorative arrow. The browser supplies the whole interaction: the popup, keyboard navigation, typeahead, and screen-reader support. The component adds the `v-model` binding and Resux styling, not a reimplementation of the control.

## Import

```ts
import { RxSelect } from 'resuxjs/ui'
// Equivalent alias: ResuxSelect
```

## Basic usage

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RxSelect } from 'resuxjs/ui'

const role = ref('')
const options = [
  { label: 'Admin', value: 'admin' },
  { label: 'Editor', value: 'editor' }
]
</script>

<template>
  <RxSelect v-model="role" :options="options" placeholder="Choose a role" />
</template>
```

String options are normalized to `{ label, value }` using the same string for both:

```vue
<RxSelect v-model="region" :options="['Africa', 'Europe', 'Asia']" />
```

## Controlled value

The selected value comes from `modelValue`; choosing an option emits `update:modelValue` from the select's native `change` event.

```vue
<RxSelect v-model="choice" :options="options" />
```

## Keyboard behavior

The keyboard is the browser's native select behavior: Arrow Up/Down move through the options, Home/End jump to the first and last, typing letters runs the browser's own typeahead, and Enter, Space or a click opens the popup. Nothing here is reimplemented, so behavior follows the platform in each browser and needs no scripted fallback.

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| `modelValue` | `string | number` | `''` | No | Selected option value. |
| `options` | `(string | { label: string; value: string | number; disabled?: boolean })[]` | `[]` | No | Available options. |
| `placeholder` | `string` | `'Select an option'` | No | Renders a disabled, hidden empty `<option>` that is selected when no option matches. |
| `disabled` | `boolean` | `false` | No | Sets the native `disabled` attribute on the `<select>` and `data-disabled="true"` on the wrapper. |
| `unstyled` | `boolean` | `false` | No | Omits every Resux class, and with them the wrapper and the arrow: only the `<select>` renders. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `update:modelValue` | `string | number` | Emitted on the select's native `change` event with the chosen option's value. |

A listener you put on the tag runs after the component has updated its model, so it sees the value the user chose rather than the previous one.

## Slots

No slots are declared. Labels come from `options`.

## Markup and ARIA

```html
<div class="rx-select" data-disabled="false">
  <select class="rx-select-native" name="plan">...</select>
  <span class="rx-select-arrow" aria-hidden="true">▾</span>
</div>
```

The `<select>` itself carries the attributes you pass (`id`, `name`, `required`, `aria-*`, and so on), so semantics, `aria-invalid`, and assistive-technology behavior are the platform's native select behavior. `class` and `style` land on the wrapper. With `unstyled`, the wrapper and the arrow are not rendered at all and every attribute goes straight to the `<select>`.

Each option renders as `<option value="..." disabled? selected?>`, and a `placeholder` adds a disabled, hidden empty option in front.

## Styling

Styled markup uses `rx-select` on the wrapper, `rx-select-native` on the select, and `rx-select-arrow` for the decorative arrow; `unstyled` drops all three. The select shares `RxInput`'s control styling through the `--rx-control-*` custom properties (`--rx-control-bg`, `--rx-control-border`, `--rx-control-text`, `--rx-control-accent`, `--rx-control-danger`, `--rx-control-placeholder`, `--rx-control-border-hover`, `--rx-control-disabled-bg`).

## SSR / resumability / hydration

The island is server-rendered from the same props the browser mounts it with, so the select markup is in the HTML and the browser hydrates it instead of rebuilding it. Option selection is Vue runtime behavior. The component therefore needs a Vue island/runtime boundary.

## Complete example

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RxSelect } from 'resuxjs/ui'

const plan = ref('starter')
const plans = [
  { label: 'Starter', value: 'starter' },
  { label: 'Team', value: 'team' },
  { label: 'Enterprise', value: 'enterprise' }
]
</script>

<template>
  <div>
    <span id="plan-label">Plan</span>
    <RxSelect
      v-model="plan"
      :options="plans"
      aria-labelledby="plan-label"
    />
    <p>Selected: {{ plan }}</p>
  </div>
</template>
```

## Related

- [Input](./input.md)
- [Dropdown](./dropdown.md)
- [Current limits](/reference/limits)
- [Vue Islands](/guide/vue-islands)
