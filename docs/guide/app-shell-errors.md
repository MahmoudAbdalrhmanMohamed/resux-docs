# App Shell, Errors, and Public Files

## `app.vue`

`app.vue` is the optional outer application component. A common shell renders navigation, layout selection, the active page, and global UI.

```vue
<template>
  <div class="app-shell">
    <header>My App</header>
    <ResuxLayout>
      <ResuxPage />
    </ResuxLayout>
  </div>
</template>
```

Resux also checks `app/app.vue` when a root file is absent.

## Layout and page placeholders

- `<ResuxPage />` renders the matched page.
- `<ResuxLayout />` renders the layout selected by page metadata.
- `<slot />` renders page content inside a layout.

Avoid rendering the page twice by placing both `<ResuxPage />` and a layout that already contains the page placeholder incorrectly.

## `error.vue`

`error.vue` can render not-found and server errors. It may read the current error through `useError()`.

```vue
<script setup lang="ts">
const error = useError()

function recover() {
  // Clears the error, then returns the user somewhere useful.
  clearError('/')
}
</script>

<template>
  <main>
    <h1>{{ error?.statusCode ?? 500 }}</h1>
    <p>{{ error?.message ?? 'Unexpected error' }}</p>
    <button @click="recover">Try again</button>
  </main>
</template>
```

Related APIs:

- `createError(input)` creates a structured error.
- `showError(input)` stores and throws a fatal render error.
- `useError()` returns the current error ref.
- `clearError()` clears it and emits the error-cleared hook. It takes an optional redirect - `clearError('/')` or
  `clearError({ redirect: '/' })` - which navigates there after the error is cleared. With no argument it only clears;
  it never moves the user on its own. On the server the redirect is ignored, because a server render cannot navigate.

## Server error responses

Server handlers may return a `Response`, a string, JSON-compatible data, `false`, a redirect result, or an abort result. An unhandled error is rendered as the error page, with these rules about what it says:

- A 4xx keeps the message the page or handler wrote. `createError({ statusCode: 404, message: 'No product 9' })` was written for the visitor, so the visitor sees it.
- A 5xx does not. The message an unexpected error was thrown with can carry a secret, an internal path or a dependency's internals, so a server error in production shows its reason phrase and not its message. The `statusMessage` a page sets on purpose still reaches the page, and the status code's reason phrase is the fallback.
- `RESUX_DEBUG_ERRORS=1` (`true`, `yes` and `on` work too) keeps a 5xx message in the response but not its stack, which is attached in development only, whatever this variable says: the switch is named for errors, and it shows the reason, not the trace.
- A request whose `accept` header prefers `application/json` over `text/html` gets a JSON body instead of the error page: `{ "statusCode", "statusMessage" }`, plus `message` when the response keeps one, with `cache-control: no-store`. A `fetch` to a page route that fails is then something the caller can parse rather than HTML.

```sh
# Keep the thrown message on a 5xx in a production build, while diagnosing.
RESUX_DEBUG_ERRORS=1 node .output/server/index.mjs
```

## Public files

Files under `public/` are served from `/`:

```txt
public/favicon.svg  -> /favicon.svg
public/robots.txt   -> /robots.txt
```

The server applies path-boundary checks to prevent traversal.

## Source assets

Resux also serves `/assets/*` from the app's `assets/` directory because compiled imports and configured CSS may resolve there.

For optimized images and video, prefer [Media and Optimization](/guide/media).

## Loading hooks and UI

The core hook system includes:

- `page:loading:start`
- `page:loading:end`
- `page:finish`
- `app:error`
- `app:error:cleared`

Modules or advanced integrations can use these hooks to implement loading indicators and centralized error reporting.
