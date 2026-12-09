# Snapshot at Load

A page can declare a persisted display value it wants correct before first paint: a cart count in a header badge, a currency preference, a saved total. The build emits one small program at the end of the body, the browser reads the stored value and writes it into the element, and the visitor never sees the server's placeholder.

The feature is for **display values in static markup**. It boots no component, attaches no handler, and does nothing beyond reading storage and setting text.

## Declaring a value

In page meta:

```ts
export default definePageMeta({
  snapshot: [
    { key: 'nun-cart', path: 'count', target: '#cart-badge' }
  ]
})
```

- `key` is the `localStorage` key.
- `path` is the dot path inside the stored JSON.
- `target` is a selector for the element that shows the value.

An app can declare entries once, for every page, in `resux.config`:

```ts
export default defineConfig({
  snapshot: [
    { key: 'nun-cart', path: 'count', target: '#cart-badge' }
  ]
})
```

App entries and page entries are merged, and a page entry wins over an app entry with the same target. That is how a badge that lives in a layout gets declared once.

## What it will not do

The program writes text and nothing else, so a stored value can never become markup. Every failure leaves the server-rendered value in place: unreadable storage, a payload that is not JSON, a path that does not exist, a value that is not a string, number or boolean, a missing element.

A page that declares nothing emits neither the block nor the program. A build where neither the app nor any page declares anything pays zero bytes. An app-level declaration costs every page its block, which is the point of declaring a layout's badge once.

## Where it does not work

Two cases are reported at build time and at render time, naming the target, because both fail silently otherwise: the value is written before first paint and then put back.

**Inside an island.** The island hydrates its own container from the props it resumed with, so a value written into that markup is replaced at hydration. The console reports a hydration mismatch and the visitor sees the value flicker back. For a value inside an island, keep it in the island's own resumed state.

**On a node the runtime patches.** A text binding such as `data-rx-text` is written by the runtime from the state it resumed with, so a snapshot there is overwritten when the page resumes. This is the common case for a badge whose number comes from a store: the node looks like plain markup, but the runtime owns it. Keep that value in the state the page resumes with.

The rule is the same for both: a snapshot owns display values in static markup, and anything the runtime patches comes from the state it resumed with. A page that needs real resumption rather than display-only values sets [`resumeAtLoad`](/guide/resumability-handlers) instead.

## Content Security Policy

The program text is identical on every page, so one hash covers it:

```ts
import { getSnapshotCspHash } from 'resuxjs/runtime'

const hash = getSnapshotCspHash() // 'sha256-...'
```

Add it to `script-src`. The block carries the page's nonce as well when one is set. The program is inline, never deferred and never a module, because it has to run as soon as the body is parsed.
