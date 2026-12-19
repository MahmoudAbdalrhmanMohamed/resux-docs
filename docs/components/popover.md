# Popover

::: warning Vue runtime boundary
`RxPopover` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxPopover>` directly fails at request time with `500` and `Unknown component <RxPopover>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxPopover` is a click-toggled content container with a `trigger` slot and default content slot.

## Import

```ts
import { RxPopover } from 'resuxjs/ui'
// Equivalent alias: ResuxPopover
```

## Basic usage

```vue
<RxPopover>
  <template #trigger>
    <button type="button">More options</button>
  </template>
  <p>Popover content</p>
</RxPopover>
```

From 1.15.2 the `trigger` slot is rendered as given, inside a `div.rx-popover-trigger` that carries the click. On 1.15.1 the slot was wrapped in the component's own `<button>`, so a button in the slot became a button inside a button; the examples above are written for that behaviour. That makes the element you put in the slot the thing the keyboard reaches, so it has to be interactive: a `<button type="button">` of your own, as above. Plain text in the slot is a `div` with a click handler, which a mouse opens and a keyboard cannot. With no `trigger` slot the component renders its own `<button type="button">` labelled "Toggle", which needs no help from you.

## Controlled open prop

```vue
<RxPopover v-model:open="open">
  <template #trigger><button type="button">Toggle details</button></template>
  Details
</RxPopover>
```

The rendered visibility follows `open`, and clicking the trigger emits `update:open` with the opposite value.

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| `open` | `boolean` | `false` | No | Current visible state. |
| `unstyled` | `boolean` | `false` | No | Omits Resux popover classes. |

## Events

| Event | Payload | Description |
| --- | --- | --- |
| `update:open` | `boolean` | Emitted when the trigger toggles. |

## Slots

| Slot | Props | Description |
| --- | --- | --- |
| `trigger` | None | The element that toggles the popover, rendered as given in 1.15.2. Use an interactive element, such as a `<button type="button">`; with no slot, the component renders its own button. |
| `default` | None | Popover content rendered while `open` is true. |

## Styling

Styled markup uses `rx-popover`, `rx-popover-trigger`, and `rx-popover-content`.

## Attributes and the content wrapper

Undeclared attributes and listeners - `class`, `id`, `data-*`, `aria-*`, `@click` - reach the component's root element only, the `div.rx-popover`. They do not reach the trigger or the content wrapper inside it, so `<RxPopover class="plan-menu">` styles the root, and nothing you put on the tag lands on `div.rx-popover-content`. To style the content, use its own class or pass `unstyled` and own the markup inside the slot. A listener on the tag is attached to the root, not to the content, so a click inside the content that reaches the root runs it.

This is the general rule for `resuxjs/ui` primitives rather than something specific to the popover - see [Native attributes](./component-anatomy.md#native-attributes).

## Accessibility and focus

The trigger is a native button when you pass no `trigger` slot; when you do pass one, the trigger is whatever element you put there, so it is a button only if you make it one. The current implementation does **not** add `aria-expanded`, `aria-controls`, popover/dialog role semantics, focus movement, focus return, Escape handling, or outside-click dismissal.

Use it for simple non-critical toggled content only when those limitations are acceptable. For menus/dialog-like popovers, use a pattern/integration that implements the expected focus and keyboard behavior.

## SSR / resumability / hydration

The island is server-rendered from the same props the browser mounts it with, so a popover that is `open` at first render is in the HTML. Toggling requires Vue event handling. The popover is therefore a Vue-island interaction rather than a resumable Resux template primitive.

## Related

- [Dropdown](./dropdown.md)
- [Tooltip](./tooltip.md)
- [Modal](./modal.md)
- [Current limits](/reference/limits)
