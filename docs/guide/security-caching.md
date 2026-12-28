# Security and Caching

Resux provides secure defaults and extension points, but application authorization, validation, dependency review, and infrastructure security remain the developer's responsibility.

## Production headers

The production Node server enables hardening headers including examples such as:

- `x-content-type-options`
- `referrer-policy`
- `x-frame-options`
- `cross-origin-opener-policy`
- restrictive `permissions-policy`

A file the server sends from `public/` or `assets/`, and a Resux asset under `/__resux/`, also carries `vary: Accept-Encoding`. The server negotiates `br` and `gzip` against the precompressed copies the build wrote beside each file and sets `content-encoding` when the client accepts one, so one etag covers the plain file and both compressed copies. A cache that ignores `vary` can hand a brotli body to a client that asked for none, so a CDN or proxy in front of `resux start` has to keep the header and key on the encoding.

Disable the hardening headers only when a trusted host or reverse proxy owns the complete policy:

```sh
resux start --no-security-headers
```

## Route rules

```ts
routeRules: {
  '/account/**': {
    cache: false,
    headers: { 'x-robots-tag': 'noindex' }
  },
  '/public-api/**': {
    cors: {
      origin: 'https://example.com',
      methods: ['GET'],
      headers: ['content-type']
    }
  },
  '/assets/**': {
    cache: { maxAge: 31536000 }
  }
}
```

`cache: false` produces `no-store`. String values are passed as cache-control. Object values support `maxAge` and `swr`.

Route rules apply to app assets under `/assets/**`. The framework serves its own content-hashed files under `/__resux/runtime/**` and `/__resux/chunks/**` with `public, max-age=31536000, immutable`. Handler, plugin, middleware and Vue island modules are emitted under content-hashed names in `/__resux/runtime/` (for example `/__resux/runtime/handlers/m4.CY57ABBi.mjs`), so they are immutable too, and a changed module gets a new URL. The old fixed URLs (`/__resux/handlers/**`, `/__resux/plugins/**`, `/__resux/middleware/**`, `/__resux/vue-islands/**`) remain as small `no-store` re-exports of the hashed files for HTML cached by an earlier release. `/__resux/runtime-client.mjs` and `/__resux/client-enhancements.mjs` keep their fixed names and are served `no-store`. Hashed entry modules arrived in 1.4.6. In 1.4.5 the handler, plugin, middleware and island modules were fixed-name and `no-store`, and up to 1.4.4 they were fixed-name and `immutable`.

## Default cache model

- route payloads and dynamic SSR data should not be cached accidentally,
- content-hashed runtime files, entry modules and lazy chunks may use immutable caching; the fixed-name `runtime-client.mjs`, `client-enhancements.mjs` and the legacy entry URLs use `no-store`,
- transformed media can use long-lived or configured persistent caching,
- user-specific APIs should normally use `no-store` unless carefully varied.

## Runtime config

Only `runtimeConfig.public` reaches the browser. Private keys belong in server-only config and files.

Deep config merging blocks prototype-pollution keys.

## Public files and traversal

Public, asset, generated media, and framework asset handlers resolve paths against explicit roots and reject paths outside those roots.

## Outbound fetches

Every fetch the framework makes for a source goes through one guard - a source named in your configuration, like the icon provider or the AI endpoint, or in your content, like an image or a video source: a font at build time, an image or video through the media endpoint, an icon from your provider, and the AI endpoint a Halal policy points at. The rules are the same for all of them:

- the address is resolved and refused if it is private,
- the connection goes to the address that was checked, not to whatever the name resolves to a second time,
- every redirect is checked again before it is followed,
- the body is capped, and a body over the cap is a refusal with a message rather than a partial file.

A request the framework makes for its own bookkeeping does not go through the guard, because there is nothing to check: the AEO handler reading the app's own routes, and the browser's stylesheet probe, are both that shape, and both fetch something the framework itself just served.

A source that points at your own origin is still guarded: the checks run rather than being skipped because the address looks local, and the loopback carve-out a configured origin gets decides whether that address is permitted, not whether it is checked.

Two of those rules a browser cannot apply, and the framework does not pretend otherwise. A browser cannot see what a hostname resolves to, and it cannot inspect the hops of a redirect, because the browser makes that decision itself. So when a fetch runs in the reader's browser - the icon fetcher is the one that does - it checks the URL it was given: the scheme, any credentials in it, a literal private address, a `.local` name. It cannot check what that name resolves to or where a redirect lands. That request is made from the reader's own browser to a URL your project named, and a browser will not let a page read a response from a private address the page was not served from. When the same fetch runs on your server, at build time or in server rendering, the address is resolved, refused if private, and pinned.

Timeouts are part of the same policy, and they depend on the transport honouring the abort signal, which the built-in ones do.

## Remote media

The media pipeline accepts HTTP(S) sources, and fetches them through the guard above, so the private-address and redirect checks are the framework's rather than yours to write. Treat remote-source support as a network boundary anyway, because the list below is the layer the framework does not own:

- restrict sources at your application or proxy layer,
- avoid exposing unrestricted private-network fetching,
- limit payload sizes and timeouts at infrastructure level,
- and monitor transformation CPU usage.

## HTML and user content

Do not treat `v-html` as an authorization or sanitization system. Sanitize user-controlled HTML with a dedicated, well-maintained policy appropriate to your application.

## Halal Core

Halal Core scans policy categories and protects production reports with authenticated integrity when a signing secret is configured. It is an additional policy layer, not a replacement for application security review.

## Dependencies

Use package diagnostics and ordinary supply-chain tools:

```sh
resux inspect packages --json
npm audit
npm outdated
```

Pin and review sensitive server dependencies, and configure package modes so server-only code cannot leak into browser bundles.

## Strict CSP without `'unsafe-inline'` for scripts

The resume bootstrap is a fixed script. Page data lives in JSON blocks (`type="application/json"`), which a CSP does not treat as executable. So the bootstrap can be allowed by hash instead of `'unsafe-inline'`.

The two elements carry stable ids a proxy or a policy can rely on: the page payload is `<script type="application/json" id="__rx_payload">`, marked `data-static` when a static build wrote it, and the bootstrap's own parameters are in `#__rxb`.

```ts
import { getResumeBootstrapCspHashes } from 'resuxjs/runtime/resume-csp'

const hashes = getResumeBootstrapCspHashes().join(' ')

// ['resux:security', { contentSecurityPolicy: ... }]
const contentSecurityPolicy =
  `default-src 'self'; script-src 'self' ${hashes}; style-src 'self' 'unsafe-inline'`
```

Those options go in the module tuple, as the comment in that snippet shows. `security` is not a top-level config key, and neither is `resux`: `security: { contentSecurityPolicy }` and `resux: { security: { ... } }` are both ignored. The build prints `[resux] Warning: "security" is not a recognised Resux config key`, carries on, enables the module with its defaults, sends no `content-security-policy` header, and has no policy to check a hash against, so a policy in the wrong shape is enforced nowhere. The warning is the only signal. The check worth making once is the response headers of a built page: a policy configured in the tuple arrives as a `content-security-policy` header on the routes the module covers. A policy written as a `<meta http-equiv="content-security-policy">` in `app.head` is sent in the page instead, and the hash check reads that one too.


Styles have a hash too, from 1.4.12 (see [Styles by hash](#styles-by-hash)).

`getResumeBootstrapCspHashes()` returns five `'sha256-...'` sources, because the script text is not the same on every page:

- one for a page with deferred targets and one for a page without, and
- the same two again for a page that sets `resumeAtLoad`, whose bootstrap carries an extra block, and
- one for the small classic script an eager page runs in front of its runtime module, which marks the page pending and catches that module failing to load. An eager page has no bootstrap, so that script is the only thing that can see the failure.

An app with no page that sets `resumeAtLoad` only ever emits the first two, so joining the whole array into the policy is the safe choice: the extra sources are unused, and a policy that lists an unused hash is not a violation. This also works for static and prerendered output.

From 1.11.0 the bootstrap carries a block that cancels a same-page link click before the browser starts a navigation, which changed the text and so every hash above. A policy pinned against 1.10.x therefore stops matching. Recompute the hashes at build time from the installed version, and do not copy the values out of this page or out of a blog post. [What a stale hash costs](#what-a-stale-hash-costs) is the next section, and it is the reason this matters.

From 1.11.0 the build also refuses a policy whose pinned hash it does not emit for the bootstrap or for the built-in style block, and the error names the hashes that build does emit. That turns a silent break, where the browser blocks the inline script and the page never resumes while the build stays green, into a build failure you can act on.

### The resume marker: `data-rx-resume`

A page that never resumes looks exactly like a page that is still loading. The framework puts the difference on `<html>` as `data-rx-resume`, with three states:

- `pending` - the page is running script and the client runtime has not registered yet.
- `resumed` - the runtime registered, so the page is interactive.
- `failed` - the runtime did not arrive: its script failed to load (a 404, a CSP block, a rule that rewrote the URL), or it loaded and never registered within ten seconds.

The marker is a state, not a banner: nothing is painted on the page. It is there so a developer can style it, a log can carry it, or a monitoring probe can read it - a crawler or an uptime check can see the difference between slow and broken without running your app's code.

If the runtime arrives after the ten-second watchdog has already marked the page, the marker moves to `resumed` rather than staying wrong. A slow connection or a throttled background tab is not a failure, and a signal that cries wolf is worse than none.

The few lines that act on it:

```html
<style>
  html[data-rx-resume='failed'] .app-shell { outline: 2px solid #b91c1c; }
</style>
<script>
  addEventListener('load', () => {
    const state = document.documentElement.dataset.rxResume
    if (state === 'failed') navigator.sendBeacon?.('/__resume-failure', location.pathname)
  })
</script>
```

Read it after `load`, not before: `pending` is the honest answer while the page is still starting, and the marker is the only thing that changes when it stops being true. Nothing is logged on a page that resumes, so a healthy page stays quiet.

### What a stale hash costs

A hash that does not match the text this build emits costs more than a console warning. The browser blocks the inline bootstrap and nothing else happens: the page still arrives with its server-rendered HTML, but it never resumes, so none of it becomes interactive.

Concretely, on a page whose policy is stale:

- no event handler runs, because the runtime that would attach them never started;
- a `ResuxLink`, or anything that would call `router.push`, does a full document load instead of a client-side navigation;
- a form that should submit through the router does a full document load too;
- nothing the runtime mounts on resume appears, and persisted state the bootstrap would have written before first paint is missing.

The page does not throw, and before 1.11.0 the build did not fail either: the only sign was a Content-Security-Policy violation in the browser console, which nobody reads on a page that looks fine. That is why the hash has to be computed at build time from the installed version rather than copied, and why 1.11.0 fails the build when a pinned hash is not one it emits.

### When the runtime module never loads

A stale hash is one way to lose the runtime. The page comes out the same way from three other causes: a 404 on the hashed entry module - a deploy replaced `runtime-client.<hash>.mjs` and a cached copy of the HTML still names the old one - a policy that blocks the module rather than the inline bootstrap, or a CDN rule that drops or rewrites `/__resux/runtime/**`.

In all four cases the page still arrives with its server-rendered HTML and nothing resumes. Every diagnostic Resux has lives inside the module that did not load - the enhancement warnings, the `data-rx-enhancement-error` marker, the managed-media error listener - so none of them can report the module's own absence. What reports it sits outside the module. Since 1.20.0 the page marks itself `<html data-rx-resume="failed">` and prints one console warning: the small classic script an eager page runs in front of its module tag catches the module failing to load, and a page whose runtime loads and never registers is caught by a ten-second watchdog. See [The resume marker](#the-resume-marker-data-rx-resume). Nothing is painted, so the visitor still gets the list above - no handler runs, links and forms do full document loads, and nothing the runtime mounts on resume appears - unless a stylesheet or a probe acts on the marker.

The framework does not create this window by itself. Pages are served `no-store`, and `/__resux/runtime/**` and `/__resux/chunks/**` are content-hashed and `immutable` (see [Route rules](#route-rules)), so a freshly served page never names an asset the current deploy no longer has. The old fixed URLs - `/__resux/handlers/**`, `/__resux/plugins/**`, `/__resux/middleware/**`, `/__resux/vue-islands/**` - are kept as `no-store` re-exports of the hashed files for exactly this reason. The entry module is the part those re-exports do not cover: the page names it by hash, so a page that is itself cached is the one case where a deploy can leave it asking for a file that is gone.

That makes the window as wide as your HTML cache, which by default is zero. It becomes real when something in front of the app caches HTML: a static host serving pre-built pages with a `max-age`, or a CDN rule that overrides the origin. If you do cache HTML, keep the previous build's `/__resux/runtime/**` and `/__resux/chunks/**` reachable for at least as long as that cache can serve the page.

### Baseline policy

This policy was measured in Chrome against a built Resux app with resume, a same-origin `fetch` and a form. It reported zero violations:

```ts
import { getResumeBootstrapCspHashes } from 'resuxjs/runtime/resume-csp'

const hashes = getResumeBootstrapCspHashes().join(' ')

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' ${hashes}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ')
```

Two parts of this policy are easy to drop by mistake:

- `img-src 'self' data:`. The lazy-image placeholder is a `data:` GIF, so a policy without `data:` blocks it.
- `style-src 'self' 'unsafe-inline'`. Resume still works without `'unsafe-inline'`, but style attributes stop applying. In 1.4.12 and later the `v-if`, `v-for` and transition wrappers no longer use one, so they keep working under a hash-only policy (see below). Other style attributes still need `'unsafe-inline'`.

### Styles by hash

From 1.4.12, the wrapper elements that Resux renders for `v-if`, `v-for` and transitions carry no `style` attribute. They get `display: contents` from the built-in `<style>` block, which is the same text on every page. `getBuiltinStyleCspHash()` returns its `'sha256-...'` source:

```ts
import { getBuiltinStyleCspHash } from 'resuxjs/runtime/resume-csp'

const styleSrc = `style-src 'self' ${getBuiltinStyleCspHash()}`
```

This was measured in Chrome on a page with flex and grid containers, `v-if`, `v-for`, components and a transition, under `style-src 'self'` plus that hash and no `'unsafe-inline'`. It reported zero violations and the layout was identical to the same page without a policy. Under `style-src 'self'` alone the browser blocked the built-in style block.

A page that renders a `ResuxVideo` carries a second `<style>` element for the player's stylesheet, and the media runtime injects the same text after a client-side navigation to such a page. That text is not part of the built-in block, so it needs its own hash, and a page with a video needs both:

```ts
import { getBuiltinStyleCspHash, getVideoStyleCspHash } from 'resuxjs/runtime/resume-csp'

const styleSrc = `style-src 'self' ${getBuiltinStyleCspHash()} ${getVideoStyleCspHash()}`
```

A page without a video never needs the second hash; listing it in the policy costs nothing on those pages.

With a nonce instead of hashes, nothing changes: the second `<style>` element carries the page's nonce like the built-in one, and the media runtime copies the page nonce onto the element it injects after a client-side navigation.

The hash changes when Resux changes its built-in style, so compute it when you build and run the app, not once by hand. This works only while your app writes no style attribute of its own. Anything that does needs `'unsafe-inline'`: your own `style="..."`, and the Resux features that write a style attribute when you use them (for example reserved space for deferred content, video, the loading indicator and icons).

### Inline head scripts by hash

An inline script your app adds itself, an analytics snippet in `useHead` for example, needs its own `'sha256-...'` source in `script-src`. `getInlineScriptCspHash()` returns it, computed over the text exactly as Resux writes it between the tags:

```ts
import { getInlineScriptCspHash, getResumeBootstrapCspHashes } from 'resuxjs/runtime/resume-csp'

const analytics = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());`

// ['resux:security', { contentSecurityPolicy: ... }]
const contentSecurityPolicy =
  `default-src 'self'; script-src 'self' ${getResumeBootstrapCspHashes().join(' ')} ${getInlineScriptCspHash(analytics)}; style-src 'self' 'unsafe-inline'`

useHead({ script: [{ key: 'analytics', textContent: analytics }] })
```

Pass the same text to `getInlineScriptCspHash()` and to `textContent` (or `innerHTML`). One changed character changes the hash, and a hash that does not match the text buys nothing. Text containing `</script>` is hashed as Resux escapes it, `</script` becoming `<\/script`, which is the text the browser hashes too.

Resux drops an inline head script when it knows the policy, from a `<meta http-equiv="Content-Security-Policy">` in the head or a `csp` passed to `renderDocument`, and that policy does not allow the script: no nonce, no `'unsafe-inline'`, and no matching hash. With the hash listed, the script is kept.

When the policy is only a response header, as with the `resux:security` module, the renderer never sees it. The script is written to the page and the browser decides. Without the hash in that header the browser blocks it and reports a violation, so check the console of a production build the first time you add one.

This was measured in Chrome against a built app with `default-src 'self'; script-src 'self'` plus the bootstrap hashes and the snippet's hash, and no `'unsafe-inline'`: zero violations, the snippet ran, and the page still resumed on the first click. The same app without the snippet's hash reported the block and the snippet did not run.

### The snapshot program by hash

A page that declares a snapshot emits a small inline program that writes the stored value before first paint, and it is not a module or deferred: it has to run as the body is parsed to be worth anything. The program text is identical on every page, so one hash covers every page that emits it. `getSnapshotCspHash()` returns it:

```ts
import { getSnapshotCspHash } from 'resuxjs/runtime/snapshot-csp'

const snapshotHash = getSnapshotCspHash() // 'sha256-...'
```

Add it to `script-src`. A page that declares nothing emits neither the program nor its JSON block, so the hash is only needed by an app that declares a snapshot somewhere. The block also carries the page's nonce when one is set, which is what a nonce-based policy uses instead. [Snapshot at Load](/guide/snapshot-at-load) covers what the program does.

### Allowing more

Start from the baseline and add only what your app uses:

| You use | Add |
| --- | --- |
| An API on another origin | that origin to `connect-src` |
| Images from a CDN | that origin to `img-src` |
| Web fonts from a CDN | that origin to `font-src` |
| A stylesheet from a CDN | that origin to `style-src` |
| An embedded frame (video, map) | that origin to `frame-src` |
| Your own inline script | its `'sha256-...'` hash from `getInlineScriptCspHash()` or a nonce, in `script-src` |

What stays the same:

- `style-src` needs `'unsafe-inline'` as soon as the app uses a style attribute. Before 1.4.12 the `v-if`, `v-for` and transition wrappers used one, so every app needed it.
- The dev reload script is not covered. Use the hashed policy for production builds.
- Your own inline scripts need their own hash or nonce. The theme script is one of them (see [Theme](./theme.md#content-security-policy)). Use [`getInlineScriptCspHash()`](#inline-head-scripts-by-hash) for a script you add through `useHead`.
- The `nonce` option still adds a nonce to the bootstrap script if you prefer a per-request nonce.
