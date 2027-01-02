# Async Data and Fetching

Resux async resources expose reactive values while remaining serializable across SSR and browser resume.

## `useAsyncData`

```ts
const users = await useAsyncData('users', async ({ signal }) => {
  return $fetch<Array<{ id: number; name: string }>>('/api/users', { signal })
})
```

The resource contains:

```ts
type AsyncDataResource<T> = {
  data: Ref<T | undefined>
  value: Ref<T | undefined>
  pending: Ref<boolean>
  error: Ref<{ name: string; message: string } | null>
}
```

The resource is thenable. Awaiting it waits for the initial server-side resolution and returns the same ref-based shape.

## `useFetch`

```ts
const status = await useFetch<{ ok: boolean }>('/api/status')

if (status.error.value) {
  console.error(status.error.value.message)
}
```

`useFetch` returns an async-data resource, not a plain ref.

## `$fetch`

```ts
const result = await $fetch<{ saved: boolean }>('/api/items', {
  method: 'POST',
  // A plain object or array is sent as JSON with a content-type header.
  body: { title: 'Example' }
})
```

`$fetch` resolves internal URLs correctly during SSR and returns parsed data directly.

`$fetch` takes the standard `RequestInit` options plus `query`, and resolves internal URLs during SSR. If `body` is a plain object or an array, Resux sends it with `JSON.stringify` and adds `content-type: application/json` unless you set a content type yourself. Any other body (a string, `FormData`, `URLSearchParams`, a `Blob`) is passed through unchanged. A non-2xx response throws an `Error` whose message is `Fetch failed for <url>: <status>`. The error also has `status`, `statusMessage` and `data`, the response body parsed as JSON when possible and text otherwise. A successful response is parsed with `response.json()`, so the endpoint must return JSON.

### Query parameters

Both `$fetch` and `useFetch` accept `query` on the server and in the browser, including in a resumed handler:

```ts
const items = await useFetch('/api/items?limit=20&tag=old', {
  query: { tag: ['blue', 'green'], page: 2 }
})
```

This requests `/api/items?limit=20&tag=blue&tag=green&page=2`. An option replaces every existing value for the same key in the URL. Other keys stay in place. An array writes the key once per value in array order; an empty array removes that key. `null` and `undefined` are skipped. `useFetch` uses the final URL in its resource key, so distinct filters have distinct data. `query` applies in components and composables; in a file under `server/api`, `$fetch` is Nitro's own global rather than Resux's and serializes the query itself.


## Native `fetch` and `apiURL`

```ts
const response = await fetch(apiURL('/api/status'))
```

Use `apiURL` when native `fetch` may execute during SSR. Resux resolves an absolute application origin from the route or public runtime config.

## Public origin configuration

```ts
export default defineResuxConfig({
  runtimeConfig: {
    public: {
      appOrigin: 'https://example.com'
    }
  }
})
```

Recognized public origin keys include `appOrigin`, `appURL`, `siteURL`, and `origin`.

When the serialized payload's route origin differs from the browser's, the runtime replaces it with `location.origin` before resume, so links and fetches stay on the origin the page was served from.

## Cancellation and cleanup

The async-data handler receives an optional `AbortSignal`. Pass it to fetch operations so obsolete or disposed work can be cancelled.

```ts
const route = useRoute()
const record = await useAsyncData(`record:${route.params.id}`, ({ signal }) =>
  $fetch(`/api/records/${route.params.id}`, { signal })
)
```

## Error behavior

Errors are serialized into a minimal `{ name, message }` shape. Do not depend on server stacks or private error properties reaching the browser.

When the handler rejects, `data` and `value` are cleared to `undefined` and `pending` becomes `false`; the failure is carried only in `error`. A rejection that is not an `Error` is reported as `{ name: "Error", message: String(value) }`.

The resolved value must be JSON-serializable. A value that is not is turned into an error on the resource rather than delivered as data, and the error names the key it came from.

A response is also refused, not serialized, when it is too large for the Halal runtime scan: a rendered page or handler result over 500,000 characters (the default) returns `451` with `content_too_large_to_scan`, and the body says it was not inspected. That is a size ceiling, not a finding about the data. A route that legitimately returns a large list or export raises it with `halalAI.runtimeScanMaxCharacters` in `resux.halal.config.ts`. See [Halal Core](/guide/halal-core#runtime-response-scanning).

For fatal page errors:

```ts
if (!record.data.value) {
  throw createError({ statusCode: 404, message: 'Record not found' })
}
```

## Key design

Use stable keys that represent the data identity. Avoid using one key for unrelated resources, because the state belongs to the rendered/resumed scope.

## Avoid duplicate fetching

Await the resource during SSR when the page needs the data to render. The resolved value is serialized, so the browser can resume without repeating the initial request.
