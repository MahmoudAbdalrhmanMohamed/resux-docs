# Loading Indicator

Resux shows a loading indicator while a page is on its way: a thin bar across the top of the viewport during a navigation, and during a client data request.

## How it works

The runtime marks the route container, and the built-in stylesheet draws the bar from that mark. The default creates no element and runs no interval, and nothing about it needs hydration to be correct.

```html
<div id="__resux" data-route-transition="loading" aria-busy="true">…</div>
```

- `data-route-transition="loading"` is set while a navigation or a client request is in flight, and removed when the page is idle.
- `aria-busy="true"` tells assistive technology the container is updating.
- The built-in stylesheet draws the bar from `[data-route-transition="loading"]::before`, so the browser owns the animation. Set `--resux-loading-color` to change the colour; `prefers-reduced-motion` turns the sweep into a static bar.

The mark covers a navigation and any client request that goes through `$fetch`. `useFetch` and `useAsyncData` are covered while the request they run goes through `$fetch`; a handler that awaits its own fetch marks nothing. The two can overlap: the mark stays on until both are finished, so a request that ends mid-navigation does not remove the navigation bar, and a navigation that ends while a request is still running keeps the bar in its fetching state.

The default bar waits 120ms before it appears and then stays for at least 300ms. A page that answers in less than 120ms shows nothing at all, and a bar that did appear does not vanish before the visitor registers it.

After the navigation settles the bar hides 160 ms after `complete` and 640 ms after `error`. A project that ships its own indicator element controls this itself with `throttle`.

## Turn it off

```ts
export default defineResuxConfig({
  runtimeConfig: {
    public: {
      router: {
        loadingIndicator: false
      }
    }
  }
})
```

Nothing is marked and nothing is created, so a page that draws its own progress UI pays nothing for this one.

Turning the indicator off also stops `resux:route-transition` from being dispatched, so a page that ships its own progress UI should leave the indicator on and adopt its element instead.

## Ship your own indicator

Render an element with `data-rx-loading-indicator`, or use the built-in `<ResuxLoadingIndicator />` component. The runtime adopts the element on the first transition and never creates a second one: it drives `data-state`, `--resux-progress` and `aria-valuenow`, and sets `data-rx-loading-element` on `<html>` so the built-in bar stands down.

When the runtime adopts your element, the container's `data-route-transition` attribute is set immediately rather than after the 120 ms delay, because your element governs its own timing with `throttle`.

```vue
<template>
  <ResuxLoadingIndicator :height="4" color="#16a34a" :throttle="150" />
</template>
```

| Prop | Default | Meaning |
| --- | --- | --- |
| `height` | `3` | Bar height in pixels. |
| `color` | `#2563eb` | Bar colour. `false` leaves the property unset, and the built-in fallback is the same blue, so it looks unchanged. |
| `errorColor` | `#dc2626` | Colour used when a navigation ends in an error. `false` leaves the built-in red in place. |
| `duration` | `2000` | Milliseconds the progress estimate is tuned to. |
| `throttle` | `200` | Milliseconds to wait before showing the bar, so a fast page does not flash it. |

Content in the component's default slot renders in a `.rx-loading-slot` block below the bar, which is where a "Loading…" label goes.

## Events

Every state change dispatches `resux:route-transition` on `window` with `{ state, path, message, progress }`. The states are `start`, `fetching`, `swapping`, `complete`, `idle` and `error`.

A client data request emits `fetching` and `idle`. A listener that treats the event as navigation-only should check `state` before it acts on it.

The estimate follows an arc-tangent curve tuned to `duration`: it stays within 8-32% while starting, 18-88% while fetching and 72-97% while swapping, and reaches 100% only on `complete` or `error`.

`aria-valuetext` carries `Loading`, `Done`, `Failed` or `Ready` for the current state.

## Restyle the default bar

```css
:root:not([data-rx-loading-element]) [data-route-transition="loading"]::before {
  --resux-loading-color: #16a34a;
  height: 4px;
}
```

Matching the built-in selector is not enough. The built-in style block is emitted after your stylesheets, so on equal specificity the framework's rule wins. Outrank it: `:root:not(…)` carries more weight than the built-in `html:not(…)`, or add `!important`. A bare `[data-route-transition="loading"]::before` rule gets the colour, because a custom property applies wherever it is set, but not the height.
