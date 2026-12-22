# Resumability and Handlers

Resumability lets the browser continue from server-rendered output without hydrating the full component tree.

## What is serialized

A scope may contain:

- component/module id,
- serializable props,
- component-scoped `useState` values,
- resolved async data,
- pending and error state,
- and references to generated browser modules.

The application payload may also contain `useGlobalState` values once under `payload.globalState`.

Only values representable by the Resux JSON payload should cross the server/browser boundary.

::: tip Scoped and global state
`useState` values belong to one rendered component scope. The same key used by another component instance does not overwrite this scope.

Use `useGlobalState` when multiple component scopes intentionally need the same serialized ref. Its SSR registry is isolated to the current request, while the browser registry is shared by the active Resux application. For ordinary local UI state that does not require named serialization, prefer `ref` or `reactive`.
:::

## Safe serialized state

The examples in this section intentionally use `useState` because they demonstrate values that must be included in the serialized scope payload:

```ts
const count = useState('counter', () => 0)
const filters = useState('filters', () => ({ query: '', active: true }))
```

Good values include strings, numbers, booleans, `null`, arrays, and plain objects made from those values.

Avoid functions, class instances, DOM nodes, streams, sockets, `Map`, `Set`, and private server clients.

## Safe handler captures

```ts
const count = useState('counter', () => 0)
const step = 2

function increment() {
  count.value += step
}
```

The compiler analyzes handlers and rejects captures it cannot safely reproduce. Imports intended for browser execution must be compatible with the configured package mode.

Move private or server-only work behind an API:

```ts
async function save() {
  await $fetch('/api/save', {
    method: 'POST',
    body: { value: count.value }
  })
}
```

## Delegated events

Resux installs shared event listeners and finds handler metadata in the event path. Named and supported inline handlers compile to browser modules.

```vue
<button @click="increment">Add</button>
<form @submit.prevent="save">...</form>
<input @keydown.enter="search" />
```

Supported modifier groups include control, system, mouse, and key filters. `.capture` and `.passive` are accepted syntax but still participate in the delegated runtime model.

Event delegation uses browser propagation so one shared listener can serve many rendered elements, including elements produced later by reactive list or conditional updates. The runtime uses `event.target` and the event path to find the matching Resux handler metadata.

### Development warnings for delegation bypasses

During `resux dev`, the compiler warns about clear element-level patterns that bypass the resumable event system:

```vue
<button onclick="increment()">Add</button>
```

```ts
const button = ref<HTMLButtonElement | null>(null)

onMounted(() => {
  button.value?.addEventListener('click', increment)
})
```

Use `@click="increment"` for these cases. The warning is development-only, does not fail compilation, and is deduplicated to avoid repeated HMR noise.

Direct event listeners are still appropriate for global targets, third-party `EventTarget` implementations, or integrations that need manual lifecycle ownership. Resux does not warn for `window`, `document`, Vue islands, dependencies, or unknown third-party objects.

## Reactive patches

The compiler records dynamic text, attributes, class, style, visibility, and HTML bindings. After a handler mutates a dependency, the resumed effect evaluates the relevant expressions and updates the matching DOM nodes.

```vue
<p :class="{ active: count > 0 }">{{ count }}</p>
```

Patches are computed when the handler settles: the dispatcher awaits the handler's promise and then evaluates the bindings. A write made before that promise resolves is included, including one made in `queueMicrotask`. A write made after the handler settles is not lost either: changing state the handler read schedules its own patch on a task, so a write from a later macrotask, a timer or a socket callback reaches the DOM on the next task.

```ts
async function load() {
  const items = await $fetch('/api/items')
  list.value = items                                   // patched: the handler is still pending
  setTimeout(() => { list.value = [] }, 0)             // also patched, on the next task
}
```

Write state from a handler that awaits the work it depends on where you can: the ordering is simpler to reason about. A write that lands outside a handler is not lost. Each scope watches the values it renders, so a write patches the scopes that hold that value, once per task, and several writes in the same tick patch once. A write made while a handler is running is not patched by that watcher: the handler's own render carries it, which is why the dispatcher evaluates the bindings when the handler settles. The patch a later write schedules is queued as a task rather than a microtask so that it lands after the event that resumed the scope has been handled, which is what keeps a write from a handler from being overwritten by a patch that read the state from before it.

## Lifecycle hooks

`onMounted` runs on the client when the scope resumes. A page's scopes resume on the first interaction, not at page load, unless the page opts into `resumeAtLoad` in its page meta (`definePageMeta({ resumeAtLoad: true })`), which starts resuming every scope on the page once the document has been parsed (`DOMContentLoaded`), without waiting for the window's `load` event; the hooks themselves run when the runtime and the page's own modules have arrived, which on an uncached first visit is after `load` (measured on 1.16.2: the hook ran 47 ms after the load event, on a 2-vCPU Linux sandbox with Node 22.24, Chrome 159 and a local server).

```ts
const cart = ref<string[]>([])

onMounted(() => {
  cart.value = JSON.parse(localStorage.getItem('cart') ?? '[]')
})
```

That page renders an empty cart until the visitor interacts with it, because the write happens when the scope resumes and nothing renders before that. State the first paint depends on has to come from the server: render it during SSR, or read it from the request in the page's server-side data with `useRequestHeaders()`, which returns the incoming request headers, cookies included. The cookie is in the server render: on a first load, and on the render for a client navigation, where the router asks the server for the page and the server renders it for that request. A render that runs on the client has no request and returns `{}`, including when a scope resumes after the first interaction. A static export is the one case where even the server render has no request: a prerendered page is built once, so a value read from the cookie is baked in as if the cookie were absent.

Mind the resume. A component that reads the cookie this way shows the value in the served HTML, and then its setup runs again in the browser when the scope resumes, where `useRequestHeaders()` is empty. A local `ref` derived from it is rebuilt from that empty answer, so the page shows the cookie value until the first interaction and then flips. Hold the value in `useState` or `useGlobalState`, seeded from the cookie on the server: the server's value is restored on resume and the browser's own factory result is ignored.

A page that needs browser state it cannot get from the server can opt into `resumeAtLoad`, which resumes its scopes at load instead of on the first interaction; the trade is described in [Browser-only component work](/guide/components#browser-only-component-work).

## Global state

A global is created once. The first scope to call `useGlobalState(key, factory)` creates it, from the server's snapshot when the page carries one and otherwise from the factory, and every later call with that key receives that same ref. So a page factory cannot seed a global that a layout already created, and a value the server rendered wins over any factory.

```ts
// layout, which renders first
const cart = useGlobalState('cart', () => ({ items: [] }))

// page, same key: this factory never runs
const cart = useGlobalState('cart', () => ({ items: readFromStorage() }))
```

Seed the value where the global is created, and read it everywhere else without a factory:

```ts
const cart = useGlobalState('cart')      // a reader: no factory, no seeding
```

The component that renders first, or the server render itself, is the place that decides the initial value.

## Watch cleanup

```ts
watchEffect((onCleanup) => {
  const timer = setInterval(refresh, 5000)
  onCleanup(() => clearInterval(timer))
})
```

Watch dependencies are cleaned before re-running, which prevents stale branches from continuing to trigger effects.

## Mounted cleanup

```ts
onMounted(() => {
  const controller = new AbortController()
  window.addEventListener('resize', handleResize, { signal: controller.signal })
  return () => controller.abort()
})
```

Mounted work runs when the scope first resumes in the browser, not during SSR.

## Client enhancements

Enhancement setup receives a target and context and may return a cleanup function:

```ts
export default defineClientEnhancement('tooltip', (target, context) => {
  const instance = createTooltip(target, context.options)
  return () => instance.destroy()
})
```

Use `useClientEnhancement` for manual control and `disposeClientEnhancements` for explicit global disposal in advanced integration code.

## Debugging

```sh
resux inspect enhancements --json
resux inspect bundles --json
```

These two commands show what the compiler produced.

If a handler fails compilation, reduce captures, move work to a server endpoint, configure the package mode, or use a client enhancement/Vue island.
