# Current Limits and Compatibility Boundaries

Resux has a working resumable framework core, but it is not a drop-in replacement for the complete Vue or Nuxt ecosystems. This page documents the boundaries developers must design around.

Do not rely on a version number written in documentation to decide compatibility. Check the installed `resuxjs` package, its release notes, and the behavior of `resux check` for the application being deployed.

## Stable framework direction

The intended core includes:

- the documented Vue-like SFC subset
- file-system pages and layouts
- server rendering and payload serialization
- delegated resumable event handlers
- Resux-native reactivity
- route payload navigation
- plugins and route/server middleware
- server API routes
- build-time modules and route rules
- project creation, preparation, development, build, preview, start, inspect, check, and deploy commands

Compatibility outside the documented surface is not implied.

## Vue syntax is a focused subset

Normal Resux components use `.vue` files, but they are compiled into Resux component definitions and resumable handlers. They do not become normal hydrated Vue components.

Unsupported Vue syntax should fail at compile time instead of silently hydrating the application. Check [Template Syntax](/guide/template-syntax) before copying a Vue component from another project.

## Components inside `v-if` and `v-for`

Components inside `v-if` and `v-for` blocks are created in the browser when a block re-renders. Their module loads on demand, so a page without components inside blocks pays nothing extra. Current limits:

- Named and scoped slots work the same as on the server, with slot content evaluated in the parent scope. A scoped slot depends on the child's props, so a child that uses one is created fresh when its block re-renders. Text in a scoped slot that reads the parent's own state updates on the child's next re-render, not when the parent changes, and until then it shows the previous value; the slot's nodes stay on the page meanwhile. Plain slots are patched live.
- Children are kept across block re-renders by `:key`. Without a key they are matched by position among siblings of the same component, and development mode logs a warning. The compiler also warns once per component tag and file when a component inside `v-for` has no `:key`. A child whose props changed keeps its state and DOM and re-renders in place with the new props. A prop holding a `Map`, a `Set`, a `Date`, a `RegExp` or a `BigInt` re-renders the child when it changes, because the comparison reads each of those by its content. A symbol is keyed by its description, so two symbols written with the same description compare equal; a function and a circular reference are keyed by kind alone, so a change from one function to another is not seen as a change. Plain objects and arrays compare by value with their keys sorted, so property order does not matter. `NaN` compares equal to `NaN`, and `undefined` is a different value from `null`, so a prop moving between them re-renders the child. Development mode warns once, naming the prop, that it must be JSON serializable, because the server refuses such a prop: the client keeps the value and compares it by its parts, and a page that sends it fails on the server render. Setup code that copied a prop into its own ref or computed keeps the old value, because props are plain values there. A child whose (unscoped) slot content changed is created fresh and restarts its state. The compiler warns once per component tag and file when a component inside `v-for` has slot content (default, named or scoped), because of this. Built-in components such as `ResuxLink`, `NuxtLink`, `RouterLink`, `Icon`, `ClientOnly` and `Teleport`, and the `Transition` boundary, are skipped by both warnings. `<KeepAlive>` and `<Suspense>` are not implemented: the compiler refuses them.
- `<component :is="name">` takes the name of a registered or auto-discovered component as a string. Component objects, such as an imported component passed as a value, are not supported and fail with a clear error, as does an unknown name. When the name changes in the browser, the old component is dropped and the new one starts fresh. The same name keeps its state.
- A keyed component that the server rendered inside a `v-for` block keeps its DOM and state when the block first re-renders in the browser, as long as its key, props and emits are unchanged. Children without a `:key` are matched by position among siblings of the same component, like Vue without `:key`, so their state also survives the first re-render; with a reorder the state stays at the position, not with the item. Children with slot content and children whose props changed are created again from their props, so a local ref inside such a child resets. This shows up when the parent state changes in response to the child's emit. Keep state that must survive in the parent, add a `:key`, or avoid slot content on components inside a `v-for`.

## Slot content and parent updates

Slot content belongs to the parent and is rendered in the parent's scope. Two different things happen when the parent changes, and they are easy to mix up:

- The slot's nodes are never removed by an update that does not change the slot. A prop refresh on the child, a list re-render elsewhere on the page, or a sibling's update leaves the content where the server put it. A child whose first browser render is a prop refresh renders the parent's current slot content, scoped or not, so a scoped slot that reads a changed prop shows the new value straight away. Slot content that disappears is a bug, not a limit.
- Text in a scoped slot that reads the parent's own state is the one case that can lag. It updates on the child's next re-render, not on the parent's change, and until that render it keeps showing the previous value. Plain slots are patched live and follow the parent immediately.

So a scoped slot whose text reads only the child's slot props follows the child, and a scoped slot whose text reads the parent's own state waits for the child. Neither case drops the node.

## Component tag attributes

Attributes on a component tag that the child does not declare as props fall through to the child's root element, like Vue. `class` and `style` are merged (the child's own first, then the parent's), and `id`, `aria-*`, `data-*` and any other attribute are set on the root. A declared prop (`defineProps`, `defineModel`) is not repeated on the root, and `defineOptions({ inheritAttrs: false })` turns the fallthrough off. A dynamic `:class` or `:style` on the tag is patched onto the root when its value changes, and the parent's scoped-style marker is on the root. Current limits:

- A child with more than one root element drops the attributes and listeners, and the server logs one warning per component saying so.
- When the compiler cannot read the declared props (a props type imported from another file, or a props object built elsewhere), only `class`, `style`, `id`, `aria-*` and `data-*` fall through.
- When the child's root is itself another component, the attributes and listeners are passed on to that inner component's root element, and so on down a chain of root components. They are dropped, with one server warning per component, when the root component has `v-if`, when the inner component has several roots or `inheritAttrs: false`, and for a `<component :is>` root. In those cases pass them as props or put an element in between.

## Server handler imports

Server handlers, server middleware and server plugins can import other project files by relative path or with the `@/` and `~/` aliases (for example `import { x } from '../lib/x'`). Imported `.ts`, `.tsx`, `.js` and `.jsx` files are compiled into the build output, and `export ... from` re-exports (barrel files) are followed. npm packages work as before.

They can also import a `.json` file, for example `import data from './data.json'`, when the file sits inside `pages`, `components`, `layouts`, `server`, `plugins`, `middleware`, `islands`, `composables`, `utils` or `shared`. Those are the folders Halal Core reads, so the file is scanned like the rest of your source. A `.json` anywhere else, behind a symlink, under `node_modules` or over the 100 MB scan limit fails the build with a message that says so. A file over 20 MB is still scanned, but it cannot be allowlisted. Other non-code files such as `.csv` still fail the build.

## No automatic hydration fallback

Resux does not automatically switch an unsupported component to full Vue hydration.

Use one of these explicit choices:

- rewrite the component using the supported Resux subset
- attach a client enhancement to server-rendered HTML
- isolate the widget in a Vue island

This makes runtime cost and execution context visible.

## Vue islands are an escape hatch

Vue islands are useful for complex Vue widgets, but they add the Vue client runtime for that island and may not share every Resux lifecycle or serialization behavior automatically.

An island is a real Vue component and hydrates in the browser. That is the boundary working as designed rather than a gap in resumability: everything outside the island resumes, and the island is the only Vue runtime the framework itself mounts. A Vue boundary you create yourself, in a client plugin, a client enhancement, or a package read through `useClientPackage`, is yours to own.

Test island props, emitted events, routing behavior, CSS, and cleanup across client navigation.

## UI components and accessibility

The `resuxjs/ui` package ships visual primitives, not accessible widgets. The simple controls are native elements or carry the ARIA they need: `RxButton`, `RxInput`, `RxTextarea`, `RxSelect` and `RxDatePicker` render native form controls, `RxAlert` is a `role="alert"` region, and `RxSwitch` is a native button with `role="switch"` and `aria-checked`. The complex widgets listed below add none of the ARIA or keyboard contract that the pattern they look like implies. No component in `resuxjs/ui` adds a `keydown` or `keyup` handler, and nothing in the package sets a `tabindex`. The framework does listen for `keydown`, but only as a resumability trigger: an interaction-triggered island or handler wakes on `pointerdown`, `keydown` or `focusin`, and the inline resume runtime captures the `keydown` to replay it once the handler has loaded. No UI component adds its own key handler; the native controls above get their keyboard behaviour from the browser.

- `Alert`: the root carries `role="alert"`, so it is announced as an alert. When `dismissible` is set, the dismiss button displays `×` and has no `aria-label`.
- `Switch`: a native `<button type="button">` with `role="switch"` and `aria-checked`, so it is focusable, operable with Enter or Space and state-announced. It generates no label, so pass `aria-label` or `aria-labelledby`.
- `Select`: a native `<select>`; attributes pass through to it, so give it a label with `aria-label`, `aria-labelledby` or a `<label>`. The wrapper adds no role.
- `Modal`: no `role="dialog"`, no `aria-modal`, no focus trap and no Escape handler. The backdrop closes it on click, and a click inside the content does not.
- `Tabs`: no `role="tablist"`, `role="tab"` or `role="tabpanel"`, no `aria-selected`, and no arrow-key movement between tabs. The tabs are ordinary buttons.
- `Accordion`: the header is a `<button>`, and it carries no `aria-expanded` and no `aria-controls`.
- `Popover`: no `aria-expanded` on the trigger, no close on an outside click, and no Escape handler.
- `Tooltip`: no `role="tooltip"` and no `aria-describedby` on the trigger, and it opens on mouse enter only, so keyboard focus does not show it.
- `Dropdown`: the trigger is a `div` with a click handler and the items are `li` elements with click handlers, with no `menu` or `menuitem` role, no roving focus and no keyboard activation.

An island whose trigger is `visible`, `idle` or `page-load` is mounted by that trigger alone, and no attribute marks the control as not ready yet. A press that lands before the mount is handled one way: while the island waits it listens for `keydown`, `focusin` and `pointerdown` on itself, a press there starts the load, and a keyboard press is replayed into the island once it has mounted. A mouse press is not replayed - a synthetic `pointerdown` produces no click - so a click before the mount is still lost. The listeners come off when the mount finishes or five seconds pass, and until then they stop the `keydown` and `focusin` they catch at the container, so those events reach neither the document nor the island's own controls inside it. A `manual` island arms none of this, because nothing is scheduled until your code mounts it; an `immediate` one does not need it, because it starts loading as soon as the bootstrap runs. Islands accept those triggers plus `interaction` and `immediate`; `hover` and `timer` are client-enhancement triggers only, and an island that names one falls back to its default.

Add the behaviour your product needs around the component, or use your own markup inside a Vue island. Read the page for the component you are using before you rely on it; each one states the limits that apply to it.

## Serializable state only

Values stored in resumable state or async-data payloads must be JSON-compatible.

Why: the server writes the page state into the HTML as JSON, and the browser reads it back to continue without running the app again. JSON has no `Map` or `Set` type, so one would become `{}` and the data would be gone after the resume. Resux throws on the server instead of letting that happen quietly. A typed encoding that round-trips them would add bytes to the payload and decoder code to the page for every app, including apps that never use a `Map`, so it is not part of the core today.

Avoid serializing:

- functions and closures
- class instances
- DOM nodes
- streams and sockets
- database clients
- `Map`, `Set`, `WeakMap`, and `WeakSet`
- cyclic objects
- request/response objects
- secret server configuration

`useState`, `useGlobalState`, `useAsyncData`, and named refs reject `Map`, `Set`, `WeakMap`, and `WeakSet` on the server, including nested inside objects and arrays and inside a `toJSON` result. The error names the key and the path, for example `useState("users") must be JSON serializable: it holds a Set at $.list[0].tags`. Use a plain object or array instead. For `useAsyncData` the error lands in `error` and `data` stays `undefined`.

Some values pass the check but change when the page resumes, because state is stored as JSON:

- a valid `Date` becomes an ISO string, and an invalid `Date` becomes `null`
- `NaN` and `Infinity` become `null`
- an object field set to `undefined` is dropped, and an array item set to `undefined` becomes `null`

Store the string or number you need and build the `Date` where you use it.

Keep runtime-only objects in server code, mounted browser code, package instances, or island-local state.

## Browser APIs are not available during SSR

`window`, `document`, browser storage, canvas, media APIs, and many third-party libraries do not exist during server rendering.

Use:

- `onMounted`
- `.client` plugins or middleware
- `useClientPackage`
- a progressive client enhancement
- a Vue island

Do not hide browser access behind a type assertion; change the execution context.

Nor can a browser apply every rule the framework applies to its own network requests. The framework resolves a fetch's address and refuses it if it is private, pins the connection to the address it checked, and re-checks every redirect; a fetch the browser makes checks the URL it was given rather than what that name resolves to, and it cannot inspect a redirect's hops. [Outbound fetches](/guide/security-caching#outbound-fetches) has the rule and the split.

## Event model

Resux uses delegated event listeners and resumes the associated scope when interaction occurs.

Consequences:

- handlers must be available as generated modules
- captured state must be serializable or reconstructable
- cleanup matters for observers, timers, listeners, and third-party instances
- complex native listener behavior may need a client enhancement or island
- `.capture` and `.passive` exist within the delegated model rather than creating a full Vue hydration listener tree

## Reactivity differences

Resux implements its own reactivity layer. The familiar API names do not guarantee every Vue edge case, scheduler detail, or devtools integration is identical.

Documented behavior includes refs, reactive objects, computed values, watchers, cleanup, readonly helpers, and next-tick scheduling. Library code that depends on Vue internals should run in a Vue island instead.

## Third-party package compatibility

Packages fall into four execution modes: SSR, client-only, server-only, or progressive.

A package may fail when it:

- touches browser globals at import time
- assumes Vue hydration
- mutates DOM outside its target element
- does not expose a cleanup API
- ships incompatible ESM/CJS output
- requires native binaries unavailable on the deployment provider

Use package diagnostics and explicit configuration. See [Third-party Packages](/guide/package-integration).

## Compiler and build diagnostics

The compiler can diagnose only patterns it knows. Dynamic code generation, unusual filesystem layouts, hidden package side effects, and runtime-only failures may escape static checks.

Run all of these before release:

```sh
resux prepare
resux check
resux build
resux inspect --json
```

Then exercise the built production server, not only the dev server.

Route middleware that redirect to each other are not detected in production. The server answers the plain `302` for each hop and runs that page's middleware once for the request it serves, which is the contract a page can rely on for auth, cookies and counters; the browser is what stops the cycle, with its own too-many-redirects page. Detection is a development-only diagnostic by design: `resux dev` follows the chain, which means running the middleware of every page it points at inside that one request, so it logs the chain once per starting path and names it a development check, and production does not run it. The cost of that choice is that a production deployment says nothing about the loop: the too-many-redirects page is the signal, and the server keeps the single run per request.

## Provider-specific deployment

Nitro support provides a deployment path, not a guarantee that every provider preset and runtime behaves identically.

Common provider differences include:

- Node APIs versus worker APIs
- writable filesystem availability
- native dependencies such as `sharp`
- availability of `ffmpeg`
- request and response size limits
- streaming support
- environment variable timing
- cache behavior at the edge

Pin the deployment target/preset and test on the real provider.

## Static target limitations

Applications that depend on request-time SSR, private runtime config, authenticated route payloads, server middleware, or API routes cannot be reduced to a purely static site without changing their architecture.

Use the static target only for routes proven to be build-stable.

## Media limitations

- Image transformation requires a working `sharp` installation.
- A node artifact carries the optimizer only when the build recorded that the app uses the image pipeline. The build reads the project's own sources, so a call to `useResuxImage()`, a page or component that renders `<ResuxImg>` or `<ResuxPicture>`, and a hand-written `/__resux/image?` URL are recorded wherever the file sits - `composables/`, `utils/`, `plugins/` and `server/` included. An app that names none of them carries no optimizer, and a URL assembled at run time from pieces is not seen.
- A request to `/__resux/image` that asks for a transform, on an artifact without the optimizer, answers `501` with a JSON `error` that says the deployment does not carry the optimizer and that a transform request cannot be served. It names the ways out: add `sharp` as a dependency of the app, or hoist the optimizer's packages with `public-hoist-pattern[]` entries in `.npmrc` - the build carries them for an app that renders images through `<ResuxImg>` or `useResuxImage()`. A request that asks for no transform is served unchanged, and an image that names a `fallback` gets the fallback bytes instead of the `501`.
- A deploy that recorded image use and carries none of the optimizer's packages warns and names them. Every request on that artifact that asks for a transform - a width, a height, a quality or a format - then answers `501`, a request that asks for none is served unchanged, and an app whose image URLs are built for another provider never reaches the endpoint. See [Media and Optimization](/media/optimization#sharp-deployment-requirement).
- The conditional carry is the node target's. Vercel and Netlify keep `sharp` unconditionally, and the optimizer's size ceiling is a linux-x64 figure.
- Video transformation requires `ffmpeg` on `PATH` or through `RESUX_FFMPEG_PATH`.
- Remote media proxying must be restricted to avoid SSRF and unexpected bandwidth usage.
- Persistent runtime-generated **disk** caches require writable storage and are not guaranteed to survive across stateless/serverless instances. On supported serverless deployments, Resux can instead return generated media through `/__resux/image` or `/__resux/video` and rely on browser/CDN cache headers without writing into the deployed application directory. See [Image Optimization](/media/optimization#stateless-serverless-cache-behavior) and [Video](/media/video#serverless-generated-video-caching).

## Halal Core limitations

Halal Core is automated policy tooling, not an official religious or legal decision.

- false positives and false negatives are possible
- a rendered page or server-handler result over 500,000 characters is refused with `451` rather than passing uninspected. The body says so (`content_too_large_to_scan`) and names the key that raises the ceiling, `halalAI.runtimeScanMaxCharacters`; a route that legitimately serves larger bodies has to set it deliberately
- the runtime scan reads rendered pages and server-handler results, not a handler result returned as a raw `Response` object
- `review_required` currently uses a manual file exchange
- no automatic email, upload, or GitHub issue is created by the framework
- HMAC signatures authenticate the configured key holder, not the reviewer’s qualifications
- optional remote AI classification still carries privacy risk after redaction
- open-source forks can change enforcement

Read [Halal Core](/guide/halal-core) before using production guards.

## Security boundaries

Framework defaults do not replace application security. Developers remain responsible for:

- authentication and authorization
- input validation
- CSRF strategy
- safe database queries
- secret management
- content security policy
- dependency and supply-chain review
- SSRF protection for remote fetch/media features
- rate limits and abuse controls
- correct CDN and cache keys

## Documentation/version drift

Documentation can move faster or slower than npm releases. To reduce drift:

- this site avoids hard-coding a permanent “latest” version
- release-specific behavior should be checked against package metadata and release notes
- source-only features should be merged and released before application teams depend on them
- examples should be tested against the same package version used by the project

## Reporting a compatibility gap

When opening an issue, include:

- installed `resuxjs` version
- Node version
- operating system and deployment provider
- the smallest reproducing component or project
- `resux check --json` output
- relevant `resux inspect ... --json` output
- the exact production error, not only a screenshot
