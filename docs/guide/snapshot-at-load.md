# Snapshot at Load

A page can declare a persisted display value it wants correct before first paint: a saved total the server renders itself, a currency preference, a count in markup nothing else touches. The build emits one small program at the end of the body, the browser reads the stored value and writes it into the element, and the visitor never sees the server's placeholder.

The feature is for **display values in static markup**. It boots no component, attaches no handler, and does nothing beyond reading storage and setting text.

## Declaring a value

In page meta, as a bare statement:

```ts
definePageMeta({
  snapshot: [
    { key: 'nun-cart', path: 'count', target: '#cart-count' }
  ]
})
```

- `key` is the `localStorage` key.
- `path` is the dot path inside the stored JSON.
- `target` is a selector for the element that shows the value. Use a plain `#id`: the check that reports a target the runtime also owns resolves a selector that ends in an id, and reports the rest as unchecked.

`definePageMeta` must be a bare statement. Exported as a default it is never read, and the compiler now fails the build rather than compiling a page with no meta.

An app can declare entries once, for every page, in `resux.config`:

```ts
export default defineResuxConfig({
  snapshot: [
    { key: 'nun-cart', path: 'count', target: '#cart-count' }
  ]
})
```

App entries and page entries are merged, and a page entry wins over an app entry with the same target. That is how a badge that lives in a layout gets declared once. When a page entry replaces an app entry for the same target the build prints a warning naming the app key and path and the page file that won, so a badge that quietly stopped updating is a file to open rather than a hunt. Two entries that share a `path` but name different `key`s collide: both write the same path, and the last one seeded wins.

## What it will not do

The program writes text and nothing else, so a stored value can never become markup. Every failure leaves the server-rendered value in place: unreadable storage, a payload that is not JSON, a path that does not exist, a value that is not a string, number or boolean, a missing element.

A declaration that cannot be used is dropped silently, so a typo makes the feature quietly do nothing: an empty target, or a `path` with a segment that is not a plain identifier (or that names `__proto__` or `constructor`), is not emitted at all. If a page's value never appears, check the declaration first.

A page that declares nothing emits neither the block nor the program. A build where neither the app nor any page declares anything pays zero bytes. An app-level declaration costs every page its block, which is the point of declaring a layout's badge once.

## Where it does not work

Two cases are reported, naming the target, because both fail silently otherwise: the value is written before first paint and then put back. The check runs wherever a document is assembled, so it fires at build time for the pages the build renders (prerendered routes) and at request time for server-rendered pages. In production it is a warning in the server log; in development it is an error.

There is a third report: a target that does not end in an id cannot be resolved against the output, so it is reported as unchecked rather than passed over. A compound selector keeps its trailing id (`span#badge`, `#panel #badge`) and is checked; the rest of the selector is not verified.

**Inside an island.** The island hydrates its own container from the props it resumed with, so a value written into that markup is replaced at hydration. In development the browser logs a hydration mismatch; in production there is no console message at all, and the visitor just sees the value flicker back. Do not declare a snapshot for that value: render it from the island's own resumed state. What the declaration does get is the report: a target inside a server-rendered island container, or the container itself, is named at build time for prerendered routes and at request time for server-rendered pages. What it does not get is a seeded value, and there is no setting that makes it one. A target beside an island is ordinary static markup, is not reported, and seeds as usual.

**On a node the runtime patches.** A text binding such as `data-rx-text` is written by the runtime from the state it resumed with, so a snapshot there is overwritten when the page resumes. This is the common case for a badge whose number comes from a store: the node looks like plain markup, but the runtime owns it. Do not declare a snapshot for it either. Render it from the state the page resumes with, and accept that it shows the server's value until the runtime runs, which is the trade the marker makes everywhere else.

**Where the value lives decides whether the seed lands.** The seed writes the declared path only where the state the page resumes with already carries it. When the value is the page's own scope state, as `useState('count', () => 1)` makes it, the payload carries it, the seed writes the stored value into it, and the boot resumes from the stored value: with 5 stored, the badge reads 5 at first paint, the payload state is 5, and one click reads 6. When the value is a plain `ref` the component owns, the ref is not serialized, the scope state is empty, the seed has nothing to write, and the runtime's own value patches over the stored one at the next update: 5 at first paint, 2 after a click. Nothing warns about that shape, in development or in production, because an empty scope state is read as nothing to judge rather than as a path that is missing.

The program only seeds a node the runtime patches, which it finds by the `data-rx-text` or `data-rx-text-host` marker. On a plain static node there is no marker, so the stored value is written and stays, which is the case this feature is for.

**A binding whose expression is not the declared path.** The runtime patches the node from the binding's expression, so the next patch reverts the seeded value, and nothing can detect the mismatch: the declaration and the binding are two strings that are never compared.

**A plugin cannot seed it either.** `useGlobalState()` is only available while a Resux component setup runs, so a client plugin that calls it throws, and the boot with it. For a persisted value a component renders, seed it in that component's own setup, guarded so the server does not read storage, and the first client render already has the value. When that component is an island, the value also has to reach the server render, or the seed happens after hydration and the page logs the mismatch described above; `resumeAtLoad` is the flag for that case.

The rule is the same for all three: a snapshot owns display values in static markup, and anything the runtime patches comes from the state it resumed with. A page that needs real resumption rather than display-only values sets [`resumeAtLoad`](/guide/resumability-handlers) instead.

## Content Security Policy

The program text is identical on every page, so one hash covers it:

```ts
import { getSnapshotCspHash } from 'resuxjs/runtime/snapshot-csp'

const hash = getSnapshotCspHash() // 'sha256-...'
```

Add it to `script-src`. The block carries the page's nonce as well when one is set. The program is inline, never deferred and never a module, because it has to run as soon as the body is parsed.
