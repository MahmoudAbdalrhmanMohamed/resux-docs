# Server API

Resux discovers server handlers and executes them before page rendering when their route matches.

## API routes

```ts
// server/api/users.ts -> /api/users
export default defineEventHandler(() => [
  { id: 1, name: 'Mahmoud' }
])
```

## Dynamic API routes

```ts
// server/api/users/[id].ts -> /api/users/:id
export default defineEventHandler((event) => ({
  id: event.params.id
}))
```

## Custom routes

```ts
// server/routes/robots.txt.ts -> /robots.txt
export default defineEventHandler(() => 'User-agent: *\nAllow: /')
```

## Event shape

```ts
type EventHandlerEvent = {
  path: string
  method: string
  query: Record<string, string | string[]>
  params: Record<string, string>
  node: { req: unknown; res: unknown }
}
```

`node` is typed as `unknown` so the event contract does not depend on the Node request type. To read request headers or the raw response, narrow it first:

```ts
export default defineEventHandler((event) => {
  const node = event.node as { req?: { headers?: Record<string, string | string[] | undefined> } }
  const userAgent = node.req?.headers?.['user-agent']
  return { userAgent }
})
```

## Helpers

```ts
export default defineEventHandler(async (event) => {
  if (event.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const query = getQuery(event)

  let body: unknown
  try {
    body = await readBody(event)
  } catch {
    return new Response('Invalid request body', { status: 400 })
  }

  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    !('title' in body) ||
    typeof body.title !== 'string' ||
    !body.title.trim()
  ) {
    return new Response('Title is required', { status: 400 })
  }

  setHeader(event, 'cache-control', 'no-store')
  return { query, title: body.title.trim() }
})
```

`getRouterParam(event, name)` returns one route parameter, the same value as `event.params[name]`, or `undefined` when the route has no such parameter:

```ts
export default defineEventHandler((event) => ({ id: getRouterParam(event, 'id') }))
```

`setResponseStatus(event, statusCode, statusText?)` sets the status the response is written with. The status is recorded on the response, so a handler that also returns a body keeps the status you set:

```ts
setResponseStatus(event, 202)
return { queued: true }
```

The helpers delegate to h3 where appropriate. TypeScript annotations do not validate network input, so validate parsed bodies at runtime before reading their fields.

## Response forms

A server handler may return:

- JSON-compatible data,
- a string,
- a Web `Response`,
- `false` for a forbidden response,
- `{ type: 'redirect', to, statusCode? }` to send a redirect with a `Location` header (default status `302`),
- `{ type: 'abort', statusCode?, message? }` to end with an error status and a plain-text body (default status `403`),
- or a promise of any supported result.

```ts
return { type: 'redirect', to: '/sign-in', statusCode: 307 }
```

```ts
return { type: 'abort', statusCode: 401, message: 'Sign-in required' }
```

The `type` field distinguishes these results from ordinary JSON. Untagged objects such as `{ redirect: '/sign-in' }` and `{ abort: true }` are JSON, not control flow. If your JSON payload itself matches a tagged result, return `Response.json(payload)` to send it as data. You can also return a Web `Response` to set the status, headers and body explicitly.

## Route rules

Server handlers receive route-rule headers, cache, CORS, and default status behavior for their matched path.

## Internal requests

```ts
const result = await $fetch('/api/users')
```

Use `$fetch`, `useFetch`, or `apiURL` for SSR-safe internal URLs.

## Module-added handlers

```ts
resux.addServerHandler({
  route: '/api/module/status',
  handler: './runtime/status.ts',
  method: 'GET'
})
```

## Security

- Validate request bodies and parameters.
- Authorize access on the server.
- Avoid returning private errors or secrets.
- Set explicit cache policy for user-specific responses.
- Apply rate limiting at middleware, reverse proxy, or hosting layer.
- Know what the Halal runtime scan does to a response. Every rendered page and server-handler result is scanned at request time, on by default. A body that matches a blocked or review-required rule comes back as `451` with `content_withheld`; a body over the 500,000-character scan limit comes back as `451` with `content_too_large_to_scan`, which says the body was not inspected rather than implying anything about the content. A route that legitimately serves larger bodies raises the ceiling deliberately with `halalAI.runtimeScanMaxCharacters` in `resux.halal.config.ts`. A handler result returned as a raw `Response` object is not scanned. See [Halal Core](/guide/halal-core#runtime-response-scanning).
