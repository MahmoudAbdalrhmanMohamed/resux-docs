# Accordion

::: warning Vue runtime boundary
`RxAccordion` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxAccordion>` directly fails at request time with `500` and `Unknown component <RxAccordion>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxAccordion` is a small single disclosure component. It renders one button and conditionally renders its content.

## Import

```ts
import { RxAccordion } from 'resuxjs/ui'
// Equivalent alias: ResuxAccordion
```

## Basic usage

```vue
<RxAccordion title="Shipping details">
  Ships in 2–3 business days.
</RxAccordion>
```

## Initial open state

```vue
<RxAccordion title="Details" :open="true">
  Initially visible content.
</RxAccordion>
```

::: warning `open` is initialization, not controlled state
The implementation creates internal state from `props.open` during setup. It does not watch later `open` prop changes and it does not emit `update:open`. Use this primitive for simple local disclosure, not for externally controlled accordion state.
:::

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| `title` | `string` | `'Accordion Title'` | No | Button label. |
| `open` | `boolean` | `false` | No | Initial internal open state. |
| `unstyled` | `boolean` | `false` | No | Omits Resux accordion classes. |

## Events

No custom events.

## Slots

| Slot | Props | Description |
| --- | --- | --- |
| `default` | None | Content rendered only while internal state is open. |

## Styling

Styled markup uses `rx-accordion` on the root, `rx-accordion-header` on the button, and `rx-accordion-body` on the content. Open state also adds `open` to the root, so a stylesheet can target `.rx-accordion.open`.

## Accessibility

The trigger is a native `<button type="button">`, so focus and Enter/Space activation work. The current implementation does **not** set `aria-expanded`, connect the trigger to content with `aria-controls`, assign a region role, or expose IDs for those relationships.

For a production disclosure that must follow the ARIA Accordion pattern, add/test the missing semantics or use an integration that implements the complete pattern.

## SSR / resumability / hydration

The island is server-rendered from the same props the browser mounts it with, so the accordion's markup and its initial `open` value are in the HTML. Toggling is local Vue state and requires the island runtime. Because the component does not synchronize external prop changes, parent state cannot control it after setup through the documented API.

## Related

- [Tabs](./tabs.md)
- [Current limits](/reference/limits)
- [Vue Islands](/guide/vue-islands)
