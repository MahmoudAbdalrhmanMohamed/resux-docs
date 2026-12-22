# Compiler warnings

The compiler prints a warning when it can carry on and still produce a page, but the page will not be what you wrote, or something you asked for is not going to happen. A warning never stops the build.

Every warning begins with `[resux] Warning:` and most name the file they came from. Development-only warnings begin with `[Resux dev:<CODE>]` and carry `file:line:column`.

If a warning is about something the compiler cannot fix at all, it is an error and the build stops. Nothing on this page stops a build.

One error is listed here because it replaced a message people used to have to look up elsewhere. A `.vue` file imported dynamically, as in `import("./Row.vue")`, fails the build with an error that names the import and says a `.vue` file has to be imported statically. The compiler maps a static `.vue` import to the component it already compiled, and a dynamic one leaves a path the build cannot resolve. Before this, the same code failed later with `[UNRESOLVED_IMPORT]` from the bundler, which sent the reader looking for a bundler problem.

A second error is listed here for the same reason: an island component with a template string used to warn, and it now stops the build, so the entry stays where readers already looked for it.

## Template warnings

### `<Teleport to>` that is not `#teleports`

**Fires when** a `<Teleport>` has a static `to` other than `#teleports`, and does not have `disabled`.

**Says** the content is placed by the browser, so it is not in the server HTML and is not seen without JavaScript or by crawlers.

**Do** use `to="#teleports"` when the content must be in the server HTML. Any other target is placed after hydration.

**Can it fire when nothing is wrong?** No. Any other target really is client-placed.

### Unknown `<VueIsland trigger>`

**Fires when** a `<VueIsland>` has a static `trigger` outside the supported values: `immediate`, `visible`, `interaction`, `idle`, `page-load`, `manual`.

**Says** the value is not one Resux knows, so the island falls back to `immediate` and mounts, and downloads, at page load.

**Do** use one of the supported values. The warning lists them.

**Can it fire when nothing is wrong?** No. A bound `:trigger` is not checked, and a value that is not one of the six really does fall back.

### A component inside `v-for` without `:key`

**Fires when** a capitalised component, or `<component>`, sits inside a `v-for` and has no `key` attribute. Framework tags (`Resux*`, `Icon`, `ClientOnly`, `Teleport`, `Transition*`, `KeepAlive`, `Suspense`) are skipped.

**Says** state is matched by position, so reordering or removing items moves state onto the wrong item.

**Do** add `:key` with a stable id, not the array index when the list can reorder.

**Can it fire when nothing is wrong?** No, though it fires once per component name per file, so a list that is never reordered still gets one warning.

### A component inside `v-for` with slot content

**Fires when** the same component also has slot children.

**Says** its local state restarts when that slot content changes, and always when a scoped slot is used.

**Do** keep state that has to survive in the parent.

**Can it fire when nothing is wrong?** No. The warning describes a real limit of the renderer, not a mistake.

### An interpolation inside a raw-text tag

**Fires when** `{{ }}` appears inside `script`, `style`, `title` or `textarea`.

**Says** the parser reads that content as raw text, so `{{ }}` reaches the page literally.

**Do** use the head config, such as `useHead({ title: ... })`, to set that content. If you meant a literal `{{`, the warning can be ignored.

**Can it fire when nothing is wrong?** Only for a literal `{{` in that content, which the warning itself calls out.

## Files and routes

### A page that no request will reach

**Fires when** a file in `pages/` uses a bracket pattern the router does not support, such as `[[opt]].vue`.

**Says** the path the page is served at, which segment is unsupported, and the supported forms: `index.vue`, `[id].vue` for a dynamic segment, `[...slug].vue` for a catch-all.

**Do** rename the file, or move it out of `pages/` if it is not a page.

**Can it fire when nothing is wrong?** No. The page is served at a literal path with brackets in it, so nothing reaches it.

### A file in an enhancements directory that is not a client enhancement

**Fires when** a file sits in an `enhancements/` directory and its name does not end in `.client.ts`.

**Says** the file is not registered, and names the name to use.

**Do** rename it to `<name>.client.ts` to register it, or move it out of that directory.

**Can it fire when nothing is wrong?** Only for a file that is deliberately not an enhancement but lives in that directory.

## Icons

### An icon that could not be resolved

**Fires when** an icon name resolves to no collection and no SVG file.

**Says** the icon name, the file, and that the placeholder icon is rendered instead.

**Do** install the collection package (`@iconify-json/<collection>`) or add the SVG under the configured icons directory.

**Can it fire when nothing is wrong?** No. The page really does render a placeholder.

### An icon with no `name`

**Fires when** an icon component has neither `name` nor a bound name.

**Says** the placeholder icon is rendered, and gives both forms to fix it: `name="lucide:check"` or `:name="iconName"`.

**Do** add one of them.

**Can it fire when nothing is wrong?** No.

## Media

These fire where the build can continue safely, but the page will not show what you wrote.

### A media attribute value that is rounded

**Fires when** `width`, `height` or `quality` is a number with a fractional part, inside the allowed range.

**Says** the value it rounds to.

**Do** use a whole number.

**Can it fire when nothing is wrong?** No, but the page renders with the rounded value.

### Entries dropped from a media list

**Fires when** `densities` or `widths` contains an entry that is not a positive number.

**Says** which entries were dropped and why.

**Do** use positive numbers only.

**Can it fire when nothing is wrong?** No, but the page renders without the dropped entries.

An unknown format, an out-of-range number and a non-numeric value are errors, not warnings: the build stops.

## Packages and imports

### A static import of a package listed in `packages.clientOnly`

**Fires when** a server module imports a package the config lists as client-only.

**Says** the file, the packages, and that a static import is stubbed on the server and yields no value there.

**Do** read the package with `useClientPackage` instead.

**Can it fire when nothing is wrong?** No. The binding really is empty while the server renders.

### A package declared in `packages` that nothing uses

**Fires when** the config lists a package that no app file imports.

**Says** the package name, and that its client chunk is emitted and no page loads it.

**Do** remove it from the config, or use it. A package imported only dynamically, or only from a server handler, counts as used and is not reported.

**Can it fire when nothing is wrong?** Only if a package is genuinely declared and never loaded.

### An auto-import that collides with a runtime built-in

**Fires when** a project export has the same name as a setup global such as `defineProps` or `useHead`.

**Says** the exporting file, the name, and that the built-in wins.

**Do** import your own explicitly.

**Can it fire when nothing is wrong?** No. The export is skipped, so a page that relied on it would call the built-in instead.

## Vue islands

### An island that reads a browser global while it sets up

**Fires when** an island's script reads `window`, `document` and similar at the top level, or in a computed getter.

**Says** the island name, each global with its `file:line`, and why it matters: the island renders on the server, where the global does not exist, and Vue does not repair a class or attribute mismatch in production.

**Do** read it in `onMounted`, or mark the island client-only with `<VueIsland name="..." client-only>`.

**Can it fire when nothing is wrong?** No, and the warning states its own limit: it looks at the top level of the script and at computed getters only.

### An island component with a template string (build error)

**Fails when** a file in the islands directory matches a template-string pattern. The build stops, naming every offending file in one error.

**Says** that the component needs Vue's template compiler, which an island build does not include, so it cannot render anything: `[resux] <files>: a component with a template string needs Vue's template compiler, which an island build does not include, so this component cannot render anything. Move the template into a .vue file or write a render function.`

**Do** move the template into a `.vue` file, or write a render function.

**Can it fail a build when nothing is wrong?** It is a pattern match, so a string that merely looks like a template can be reported, and the build stops either way. That island really would render nothing, so the report is worth reading even then. The check reads the islands tree only: the same string in a module outside it, or in a file nothing imports, is not reported.

### Islands that could not be compiled for the server

**Fires when** the island server build fails for an island-shaped reason. Islands are a progressive enhancement, so the build continues.

**Says** every island name, that they are served client-only and nothing is server rendered, and the underlying error.

**Do** read the underlying error in the same message.

**Can it fire when nothing is wrong?** No. The islands are client-only for that build, which is a real change in what the page returns.

## Environment

### The Vue runtime entry could not be resolved

**Fires when** the bundler entry the island builds use cannot be resolved.

**Says** which entry fell back, that islands ship Vue's template compiler as a result, and to check the installed Vue version.

**Do** fix the project's Vue installation.

**Can it fire when nothing is wrong?** No, though the pages still render; the cost is bundle size.

### An h3 helper that Resux server handlers do not provide

**Fires when** a server handler names an h3 helper that Resux does not provide.

**Says** the handler, the helper, why it fails (a ReferenceError and a 500 at request time), and what Resux does provide.

**Do** use one of the listed helpers, or import the value yourself.

**Can it fire when nothing is wrong?** No. Names that are declared locally, or that Resux provides, are excluded.

## Development only

These appear while running `resux dev` and never in a production build.

### `RX_EVENT_INLINE_ATTRIBUTE`

**Fires when** an event handler is written as an inline string, such as `@click="doThing()"` inside an attribute that the renderer reads as text.

**Do** bind the handler: `@click="doThing"`.

### `RX_EVENT_DIRECT_LISTENER`

**Fires when** a listener is attached directly to a DOM node in a way the renderer will not keep in sync.

**Do** use the template binding for that event.

Both carry `file:line:column` and are deduplicated per location.

## Related

- [Compiler API](./compiler.md)
- [Troubleshooting](/guide/troubleshooting)
- [File Conventions](./file-conventions.md)
- [Icons](/icons/)
