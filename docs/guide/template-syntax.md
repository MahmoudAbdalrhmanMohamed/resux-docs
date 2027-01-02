# Template Syntax

Resux parses `.vue` templates with Vue compiler packages, then emits its own resumable template model. Public Resux directives use the branded `rx-*` prefix.

::: tip Official shortcuts
Use `@event` as the concise form of `rx-on:event`, and `:prop` as the concise form of `rx-bind:prop`. These are first-class Resux shortcuts and are recommended for everyday templates.
:::

::: tip Migration compatibility
Existing `v-*` syntax remains accepted so projects can migrate gradually. It is compatibility syntax, while `rx-*`, `@event`, and `:prop` are the public Resux forms for new code.
:::

Read [How Resux Uses Vue](/guide/how-resux-uses-vue) for the complete compiler and runtime boundary.

## Text and interpolation

```vue
<template>
  <h1>Hello {{ user.name }}</h1>
</template>
```

Refs are auto-unwrapped in template expressions. Script code still uses `.value`.

## Static and dynamic attributes

Use `:name` for concise dynamic bindings:

```vue
<button
  id="save"
  :disabled="pending"
  :aria-label="label"
  :class="['button', { active, loading: pending }]"
  :style="{ opacity: pending ? 0.5 : 1 }"
>
  Save
</button>
```

The explicit form is equivalent:

```vue
<button rx-bind:disabled="pending">Save</button>
```

Dynamic bindings become patch targets in the Resux runtime.

A native element can have both a static `class` and a `:class`. They render as one `class` attribute with the static classes first: `<div class="card" :class="{ active }">` renders `class="card active"` when `active` is true and `class="card"` when it is false. The same merge applies to `rx-bind:class`. On a component tag, `class` follows the attribute fallthrough rules in Current Limits.

## Events

Use `@event` for concise event handlers:

```vue
<button @click="increment">Add</button>
<button @click="count.value = 0">Reset</button>
<form @submit.prevent="save">...</form>
<input @keydown.enter.exact="search" />
```

The explicit form is equivalent:

```vue
<button rx-on:click="increment">Add</button>
```

Supported modifier groups include:

- control: `prevent`, `stop`, `self`, `once`
- delegated syntax: `capture`, `passive`
- system: `ctrl`, `shift`, `alt`, `meta`, `exact`
- mouse: `left`, `middle`, `right`
- key filters: `enter`, `tab`, `delete`, `esc`, `escape`, `space`, `up`, `down`, `left`, `right`

A modifier Resux does not recognise is rejected at build time with the file and position.

`left`, `middle` and `right` combine with or, so an element carrying two of them responds to either button; `ctrl`, `shift`, `alt` and `meta` combine with and.

The browser runtime remains delegated even when capture/passive syntax is accepted.

### Development-only delegation diagnostics

During `resux dev`, Resux reports clear cases where a normal Resux component bypasses its resumable delegated event model.

```vue
<!-- RX_EVENT_INLINE_ATTRIBUTE: use @click instead. -->
<button onclick="save()">Save</button>

<script setup lang="ts">
const button = ref<HTMLButtonElement | null>(null)

onMounted(() => {
  // RX_EVENT_DIRECT_LISTENER: move this to @click on the template element.
  button.value?.addEventListener('click', save)
})
</script>
```

Each warning includes a stable code, file, line, column, and an actionable replacement. The diagnostics are advisory: they do not fail compilation and are not printed by production builds.

Resux intentionally avoids warnings for:

- `window` and `document` listeners,
- third-party or unknown `EventTarget` objects,
- dependencies under `node_modules`,
- and Vue components under `islands/vue`.

Use a direct listener when the interaction genuinely belongs to a global target, a third-party API, or manual lifecycle work. In those cases, remove the listener during cleanup; an `AbortController` or a client enhancement that returns a cleanup function is usually the safest pattern.

## Conditional chains

```vue
<p rx-if="status === 'loading'">Loading</p>
<p rx-else-if="status === 'error'">Failed</p>
<p rx-else>Ready</p>
```

Adjacent `rx-if`, `rx-else-if`, and `rx-else` branches are compiled as one conditional chain.

## Visibility

```vue
<section rx-show="open">Panel</section>
```

`rx-show` patches visibility without removing the element.

## Lists

```vue
<li rx-for="(item, index) in items" :key="item.id">
  {{ index }} — {{ item.title }}
</li>
```

List locals are tracked so expressions and inline handlers can reference the item and index.

`v-for` iterates arrays only. A plain object (`v-for="(value, key) in obj"`) renders nothing: in development Resux warns with the expression and the file, and in production the list is simply empty. Use `Object.entries(obj)` or a computed array of rows.

A plain integer literal counts from 1: `v-for="n in 3"` renders 1, 2 and 3, and `v-for="n in 0"` renders nothing. The compiler expands the literal into an array, so it costs nothing at runtime. The limit is 1000 items; a larger literal is a compile error. A number held in a variable or an expression (`n in count`, `n in 2 + 3`) is not supported, use an array. A literal that is not a plain whole number (`-3`, `2.5`, `1e3`, `007`, `0x10`) is a compile error.

## Text and HTML

```vue
<p rx-text="message" />
<div rx-html="trustedHtml" />
```

Only use `rx-html` with content you trust or sanitize. Framework rendering is not a substitute for application-specific HTML sanitization.

## Form model

```vue
<input rx-model="form.name" />
<input type="checkbox" rx-model="accepted" />
```

The model expression must be assignable, such as a ref, member expression, or indexed member expression.

## Slots

A component tag can pass content to named slots, and the component can pass props back to that content (scoped slots). `#name`, `v-slot:name` and `rx-slot:name` are the same thing:

```vue
<!-- Card.vue -->
<template>
  <section>
    <header><slot name="header" :count="count">Default header</slot></header>
    <slot>Default body</slot>
    <ul><li v-for="item in items" :key="item.id"><slot name="row" :item="item" /></li></ul>
  </section>
</template>

<!-- parent -->
<Card>
  <template #header="{ count }"><h2>Items: {{ count }}</h2></template>
  <p>The body goes to the default slot.</p>
  <template #row="{ item }">{{ item.name }}</template>
</Card>
```

- Content written directly inside the tag (outside any `<template #name>`) is the default slot.
- Content inside `<slot>` is the fallback. It renders when the parent does not provide that slot. A default slot counts as provided only when it has something other than whitespace.
- Slot params are a name (`#row="props"`) or simple destructuring (`#row="{ item, index: i }"`). Defaults, nested patterns, rest and dynamic names (`#[name]`) are compile errors, as is providing the same slot twice.
- `:name` on a `<slot>` outlet is the slot's own name, never a slot prop, so a slot prop cannot be called `name`: `<slot name="body" :name="value">` passes no prop at all and the parent's `#body="{ name }"` reads nothing. Use a different name for the prop.
- Slot content is evaluated in the parent's scope, on the server, in the browser and after resume. The child's page payload lists the slots it was given and where the parent renders them, so a resumed child shows current content without running the server again.
- `<slot>` works inside `v-if` and `v-for` of the child.
- A child whose first browser render is a prop refresh renders the parent's current slot content, scoped or not. Slot content is never removed by an update that does not change it: a prop refresh on the child, a list re-render, or a sibling's update leaves the slot's nodes where the server put them.
- Text in a scoped slot that reads the parent's own state is the one case that can lag: it updates on the child's next re-render, not on the parent's change, and until that render it keeps showing the previous value. Plain slots are patched live. See [Current Limits](/reference/limits#slot-content-and-parent-updates).

## Dynamic components

`<component :is="name">` renders the component whose registered or auto-discovered name the expression returns:

```vue
<script setup lang="ts">
const which = ref('Badge')
</script>
<template>
  <component :is="which" />
</template>
```

The name must be a string. An unknown name or a component object fails with an error on the server and logs a development error in the browser. Changing the name in the browser creates the new component and releases the old one. The page payload lists the component names a page can switch between only for pages that use a dynamic `:is`. See [Current Limits](/reference/limits) for details.

## Directive mapping

| Public Resux syntax | Shortcut | Internal parser spelling |
| --- | --- | --- |
| `rx-if` | — | `v-if` |
| `rx-else-if` | — | `v-else-if` |
| `rx-else` | — | `v-else` |
| `rx-for` | — | `v-for` |
| `rx-show` | — | `v-show` |
| `rx-text` | — | `v-text` |
| `rx-html` | — | `v-html` |
| `rx-model` | — | `v-model` |
| `rx-bind:name` | `:name` | `v-bind:name` |
| `rx-on:event` | `@event` | `v-on:event` |
| `rx-slot:name` | `#name` | `v-slot:name` |

The full and shortcut forms emit the same Resux template model. The emitted model does not keep Vue directive objects.

## Choosing full or shortcut syntax

Prefer shortcuts for normal application code:

```vue
<button @click="save" :disabled="pending">Save</button>
```

Use the full form when teaching Resux, documenting the directive family, or when explicit naming improves clarity:

```vue
<button rx-on:click="save" rx-bind:disabled="pending">Save</button>
```

Mixing the two forms is valid, but consistent local style is easier to read.

## Template refs

Template ref bindings can be declared in setup and referenced from supported client work. Treat actual elements as browser-only values; never put DOM nodes into resumable state.

## Built-in application tags

- `<ResuxPage />`
- `<ResuxLayout />`
- `<ResuxLink />`
- `<ResuxImg />`
- `<ResuxPicture />`
- `<ResuxVideo />`
- `<VueIsland />`
- `<slot />`

## Styles

```vue
<style scoped>
.card { padding: 1rem; }
</style>
```

Supported in normal resumable components:

- plain CSS
- multiple style blocks
- scoped styles

Not supported there:

- `<style module>`
- `<style src>`
- preprocessors through `lang` such as Sass/Less

Use global CSS, Tailwind, modules that add CSS, or a Vue island when a different style pipeline is required.

## Unsupported directives

Unsupported SFC behavior fails at compile time. `<style module>`, `<style src>`, a `lang` preprocessor, a dynamic or duplicated slot name, a slot parameter with a default, and a `v-model` target that is not assignable all stop the build with a located error. Resux never silently falls back to whole-component hydration.

An unknown directive is the exception. `v-foo="x"` on an element compiles and renders as a literal `v-foo` attribute with the expression's value, so a mistyped directive name reaches the page as markup instead of failing the build. When a directive seems to do nothing, check the rendered HTML for the attribute before looking for a runtime cause.
