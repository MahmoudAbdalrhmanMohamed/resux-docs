# Tooltip

::: warning Vue runtime boundary
`RxTooltip` is a Vue component from `resuxjs/ui`. It renders only inside a [Vue island](/guide/vue-islands) or another explicit Vue runtime boundary. A Resux page, or a file in `components/`, that writes `<RxTooltip>` directly fails at request time with `500` and `Unknown component <RxTooltip>`; importing the component does not register it with the page renderer. The examples below are island template content - see [the runnable wrapper](/components/#vue-runtime-boundary).
:::


`RxTooltip` shows supplemental text while the pointer is over its wrapper.

## Import

```ts
import { RxTooltip } from 'resuxjs/ui'
// Equivalent alias: ResuxTooltip
```

## Basic usage

```vue
<RxTooltip text="Copy to clipboard">
  <span aria-hidden="true">⧉</span>
</RxTooltip>
```

The default slot is always rendered. Tooltip content is conditionally rendered after mouse enter and removed after mouse leave.

## Placement

```vue
<RxTooltip text="Top" placement="top">...</RxTooltip>
<RxTooltip text="Bottom" placement="bottom">...</RxTooltip>
```

`placement` is a free-form string used in a class name. Verify/application-style any placement you use; the source does not enforce a closed set.

## Props

| Prop | Type | Default | Required | Description |
| --- | --- | --- | --- | --- |
| `text` | `string` | `''` | No | Tooltip text. |
| `placement` | `string` | `'top'` | No | Adds `rx-tooltip-${placement}`. |
| `unstyled` | `boolean` | `false` | No | Omits Resux tooltip classes. |

## Events

No custom events.

## Slots

| Slot | Props | Description |
| --- | --- | --- |
| `default` | None | Hover target content. |

## Accessibility

::: danger Hover-only behavior
The current implementation listens to `mouseenter` and `mouseleave` only. It does not show on keyboard focus, set `role="tooltip"`, create `aria-describedby`, support Escape dismissal, or keep the tooltip available when moving the pointer into it.
:::

Therefore:

- never put required instructions only in `RxTooltip`;
- make the wrapped control independently accessible;
- do not use it as the only label for an icon button;
- prefer always-visible helper text or an accessible tooltip integration for critical information.

## SSR / resumability / hydration

The island's container and its fallback children are server-rendered; the tooltip's own markup is not. The wrapper and default slot render when Vue mounts, and visibility is Vue state driven by pointer events, so it requires the island runtime.

## Related

- [Popover](./popover.md)
- [Button](./button.md)
- [Current limits](/reference/limits)
