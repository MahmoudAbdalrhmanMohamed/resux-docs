# Deployment

Resux builds a server-rendered application with a resumable client runtime. A normal production build creates both framework-level output and a Nitro-compatible production server.

## Build output

```sh
npm run build
```

Important directories:

```txt
.resux/          compiler output, manifests, client assets, server bundle, reports
.resux-nitro/    generated Resux-to-Nitro adapter files
.nitro/          Nitro intermediate files
.output/         production server/public output
```

Do not edit generated directories manually.

### Islands must be renderable at deploy time

A deploy refuses an artifact whose server manifest declares Vue islands and carries no renderer for them. That artifact used to deploy without a word and answer 200 on every route with an empty container where the island should be; the runtime warned once per island that the manifest listed an island the loaded bundle had no renderer for, but the deploy did not stop. It now stops at the deploy step instead. Two builds produce it: one whose island server build failed part-way, which the build log explains, and one produced by the compiler in `BuildOptions.server: 'modules'` mode ([Compiler API](/reference/compiler#server-what-a-build-writes)), which writes no server bundle at all. Make the island build succeed and rebuild; do not deploy that artifact. An app that means to serve its islands from the browser only says so in its config, with `islands: { server: 'client-only' }` ([the `islands` key](/reference/configuration#islands)), and then the deploy warns once instead of refusing.

## Run the production server

The production server verifies the authenticated Halal report when it boots (1.4.7 and later; earlier versions checked on the first request), so the report signing secret must be present in the runtime environment as well as the build environment. A failed check ends the process before the server listens:

```sh
RESUX_HALAL_REPORT_SIGNING_SECRET="$RESUX_HALAL_REPORT_SIGNING_SECRET" \
  node .output/server/index.mjs
```

Generated applications normally provide:

```sh
RESUX_HALAL_REPORT_SIGNING_SECRET="$RESUX_HALAL_REPORT_SIGNING_SECRET" \
  npm run start
```

The health endpoint is:

```txt
/__resux/health
```

Use it for container, load balancer, and uptime probes.

## Deployment targets

Resux deployment target names are:

```ts
'auto' | 'node' | 'vercel' | 'netlify' | 'cloudflare' | 'static'
```

Configure them in `resux.config.ts`:

```ts
export default defineResuxConfig({
  deploy: {
    target: 'vercel',
    nitroPreset: 'vercel'
  }
})
```

`target: 'auto'` resolves the deployment from the strongest available signal, including:

1. explicit `deploy.target` and `deploy.nitroPreset`
2. `NITRO_PRESET` or `RESUX_NITRO_PRESET`
3. provider environment variables
4. project files such as `vercel.json`, `netlify.toml`, or `wrangler.*`
5. package-script heuristics

### Set the report signing secret before the first deploy

Every configured deployment target makes the build a production deployment, and a production build must sign its Halal report. Set one variable in the host's build environment:

```sh
RESUX_HALAL_REPORT_SIGNING_SECRET="a-long-private-random-value-at-least-32-characters"
```

It must be at least 32 characters, and the same value has to be present when the artefact starts, not only while it builds. On Vercel that means the variable is set for the build step and for the runtime environment; on Netlify the same applies to its build and function environments. Keep it in the host's environment, never in the repository.

Without it the build stops before writing any output, with:

```
[resux-halal-core] Build failed: this build targets a deployment (vercel) and
RESUX_HALAL_REPORT_SIGNING_SECRET is not configured, so the Halal report would be
written with an unauthenticated checksum.
```

That message is the guard working, not a failure to debug: an unauthenticated checksum can be recomputed by anyone who can write the deployed output, so a report served in production has to be signed with a key. The same build without a deployment target only warns and writes a checksum report, which is why a local `resux build` succeeds where the first deploy fails.

Pin the target in CI when the same repository is built for multiple providers.

Cloudflare worker presets are opt-in because Node-oriented adapters are not automatically valid inside a Worker runtime.

## Static target

Set the target in `resux.config.ts` to get prerendered HTML:

```ts
export default defineResuxConfig({
  deploy: {
    target: 'static'
  }
})
```

A static target is a configured deployment target, so the build needs `RESUX_HALAL_REPORT_SIGNING_SECRET` set to at least 32 characters, exactly as the [step above](#set-the-report-signing-secret-before-the-first-deploy) describes. The static host serves the report files the build wrote, so the secret belongs in the build environment of that host.

With `deploy.target: 'static'`, `resux build` rewrites the `prerender` block of `nitro.config.ts` (it prints `Updated nitro.config.ts with N prerender routes for static target.`). It turns `crawlLinks` on and lists every page route without dynamic params, plus that route's payload file under `/__resux/route/payloads/`. Nitro then writes an `index.html` for each of those pages into `.output/public`. Pages with dynamic params are not listed. Add them to `prerender.routes` yourself.

Setting only `NITRO_PRESET=static` is not the same. In a scaffolded app that produces assets but no page HTML: the generated `nitro.config.ts` has `prerender: { crawlLinks: false, routes: [] }`, and the prerender block is only rewritten when the resolved deploy target is `static`. A static host then returns 404 for your pages. Set `deploy.target: 'static'`, or fill in `prerender.routes` yourself.

## Publish the app

The commands up to here write files. This section is the part that puts the app on the internet, for the two targets most projects start with: Vercel, which runs the server build, and a static host, which serves the prerendered build.

### Vercel, end to end

You need Node.js 22.19 or newer and a Vercel account (the free tier is enough). The build needs the report signing secret from [the step above](#set-the-report-signing-secret-before-the-first-deploy), because a prebuilt deploy signs the report on the machine that runs the build. The deployed function needs the same value again, in the Vercel project's own environment. That is a second setting, and the shell you build in is not it.

Point the app at the target in `resux.config.ts`:

```ts
export default defineResuxConfig({
  deploy: {
    target: 'vercel',
    nitroPreset: 'vercel'
  }
})
```

Then build:

```sh
RESUX_HALAL_REPORT_SIGNING_SECRET="<your secret>" npm run build
```

The build writes `.vercel/output` in the Build Output API format: `config.json` (version 3), the server function under `functions/`, and the static files under `static/`. Nitro prints `You can deploy this build using npx vercel deploy --prebuilt` when it finishes.

Sign in once, then link this directory to a Vercel project (the first link creates one):

```sh
npx vercel login
npx vercel link
```

Give the Vercel project the same secret before you deploy, in Project → Settings → Environment Variables, for the Production environment. `--prebuilt` uploads the build output and not the environment that produced it, so a project without the variable produces a function that starts, cannot check the signed Halal report, and answers every request with `500 FUNCTION_INVOCATION_FAILED`. The same build run in the shell that holds the variable, with `node .output/server/index.mjs`, serves normally, which is what makes a missing project variable look like a hosting fault. A variable added to the project later reaches the running function on the next deploy, not the current one.

Deploy the build that `resux build` wrote:

```sh
npx vercel deploy --prebuilt --prod
```

Do not run `vercel build` for a Resux app: it runs Vercel's own builder instead of `resux build`, and `--prebuilt` is what uploads the `.vercel/output` Resux already produced. The anonymous `npx vercel deploy --temporary` path does not take this output either: it fails with `Anonymous deployments must declare a size for every file` on a prebuilt upload, and without `--prebuilt` it runs Vercel's builder. Sign in first.

What success looks like: the command prints the production URL, `curl -I https://<your-project>.vercel.app/` answers `200` with `content-type: text/html`, and `/about` renders. Open the page and use a client control: the island or handler still works, which is the part a static host cannot do for you.

The deploy also hands a brotli-capable client the build's own `.br` copy of a static file instead of letting the edge compress the original again. The routes it writes match a request whose `Accept-Encoding` lists `br` and answer the `.br` file with `content-encoding: br`, the file's content type and `vary: accept-encoding`, for the css, html, js, mjs, json, map, svg, txt, wasm, webmanifest and xml files that have a `.br` written beside them. On a live deployment the client runtime chunk was 50,584 bytes from the build's copy against 60,619 bytes compressed at the edge, about 15% on script and stylesheet bytes. The routes count against Vercel's 1024-route limit: a deployment with more routes than that keeps the brotli ones that fit, and the rest fall back to the edge's own compression.

### A static host

With `deploy.target: 'static'` the build is a folder of files and any static host serves it:

```sh
RESUX_HALAL_REPORT_SIGNING_SECRET="<your secret>" npm run build
```

The pages are in `.output/public`, one `index.html` per prerendered route. Check it locally before uploading:

```sh
npx serve .output/public
```

`/` and `/about` must both answer. A route that 404s locally was not prerendered, and a host will 404 it too.

Two things surprise people here, and neither is a bug. A page whose path has dynamic params is not prerendered unless you list it in `prerender.routes`, so `/blog/some-post` 404s on a static host until you do; that is the same point the [static target section](#a-static-target) makes when it says dynamic params are not listed. And `/about` answers with a redirect to `/about/` on a plain file server, because the prerendered page is `about/index.html` in a directory and the server adds the trailing slash; `/about/` itself answers 200 with the page.

To publish that folder with Netlify:

```sh
npx netlify-cli login
npx netlify-cli deploy --prod --dir=.output/public
```

The first deploy asks which site to use; `npx netlify-cli sites:create` creates one first if you have none. With no account at all, https://app.netlify.com/drop takes the folder in the browser: drag `.output/public` onto the page, it prints a URL immediately, and claiming the site keeps it.

What success looks like: the host prints a URL, `curl -I https://<your-site>/` answers `200`, and `curl -I https://<your-site>/about` answers `301` to `/about/` - the prerendered page is `about/index.html` in a directory, so a plain file server adds the trailing slash - which then answers `200`. Follow the redirect (`curl -IL`) and the request ends at `200`; a `404` on either request means the folder you published is not the one with the pages in it.

## Generate deployment files

```sh
resux deploy . --preset node
resux deploy . --preset docker
resux deploy . --preset nitro
```

Overwrite framework-owned deployment files:

```sh
resux deploy . --preset docker --force
```

Review the resulting diff before committing.

## Node deployment

Build and runtime are often separate processes or machines. Configure the same private report secret in both environments:

```sh
npm ci

# Build environment
RESUX_HALAL_REPORT_SIGNING_SECRET='a-long-private-random-secret' \
  npm run build

# Runtime host/container environment — set it again here
RESUX_HALAL_REPORT_SIGNING_SECRET='a-long-private-random-secret' \
  HOST=0.0.0.0 PORT=3000 npm run start
```

Use a secret manager rather than writing the literal value into a script or shell history.

If the runtime host is started without the secret the build used, the server refuses to start rather than serve a report nothing in that process can check. The message names the two ways out: set the same secret the build used, or set `RESUX_HALAL_ALLOW_UNVERIFIABLE_REPORT=true` to serve the artifact anyway, which is the operator saying by name that nothing there can verify it. The same refusal applies to an expired report, a blocked verdict and a report whose contents no longer match its checksum; see [Halal report requirement](#halal-report-requirement).

Recommended runtime requirements:

- use the Node version required by the installed `resuxjs` package
- deploy `.output` and any runtime files referenced by the server
- provide `RESUX_HALAL_REPORT_SIGNING_SECRET` and other private variables at runtime
- keep writable cache directories available when runtime-generated media caching is enabled
- terminate TLS at a trusted proxy or configure the server appropriately

### A runtime image with no `npm install`

A built app needs no install at run time: the build already wrote everything the server imports. Three things go into the image, beside each other as they sit in the app root.

- `.output` - the public files, the server entry, and the packages the server imports, vendored into `.output/server/node_modules`.
- the app's `.resux` directory - the compiled server modules the entry loads at request time, and the Halal report the server checks when it boots.
- that vendored set at `node_modules`, copied out of `.output/server/node_modules`, because the app's compiled modules import `resuxjs` by name and resolve it from the app root.

```sh
mkdir image
cp -r .output .resux image/
cp -r .output/server/node_modules image/node_modules
cd image
RESUX_HALAL_REPORT_SIGNING_SECRET='a-long-private-random-secret' \
  node .output/server/index.mjs
```

`.output` on its own is not enough. Without `.resux` the entry has no compiled server modules to load and every request answers `500`, and without the vendored `node_modules` those modules cannot resolve `resuxjs`, which is the same `500` with a module-not-found message in the log. `.resux` also carries build caches you can leave out; what the server needs from it is `server/` and the two `halal-report.*` files.

The generated [Dockerfile](#docker-deployment) takes the other route: it copies the whole app and runs `npm prune --omit=dev`. That is the supported default, and this is a smaller recipe you own.

The deployed function carries the packages its server bundle reaches at request time: the app's own `resuxjs/<subpath>` imports are resolved to real files, the framework's lazy relative imports are followed, and a package that is kept brings its own dependencies with it. A library the framework uses only while building stays out unless the request path reaches it, and a route that imports `resuxjs/halal` carries the compiler that route needs. If the app loads a build-time library at run time on a path the build cannot see, name it in the app's own `dependencies`. [Benchmarks](/guide/benchmarks) has the before-and-after sizes.

## Docker deployment

Generate Docker files:

```sh
resux deploy . --preset docker
```

Build and run:

```sh
docker build -t resux-app .
docker run --rm \
  -p 3000:3000 \
  --env-file .env.production \
  resux-app
```

To sign the Halal report, the build needs the same secret the runtime gets. The generated `Dockerfile` mounts it as a BuildKit secret, and the mount is optional: a build without it still runs, unsigned, as described below. Write the secret to a file that is not committed, pass it for the build, then delete it:

```sh
printf '%s' "$RESUX_HALAL_REPORT_SIGNING_SECRET" > .halal-secret
docker build --secret id=resux_halal_report_signing_secret,src=./.halal-secret -t resux-app .
rm .halal-secret
```

A build without that secret succeeds only while report authentication is not enabled: with `policy.halalAI.requireAuthenticated` or `RESUX_HALAL_REPORT_REQUIRE_AUTHENTICATED` on, the build exits 1 before it writes a report. Otherwise it writes a report with an unauthenticated `sha256:` checksum; `resux start` and `resux preview` serve that artifact, and since 1.8.5 they warn that the report is not authenticated. A report whose contents no longer match its checksum is rejected. An unkeyed checksum cannot detect an edit that recomputes it, so it shows the file is intact, not that anyone signed it. What that report cannot do is prove who wrote it, and `resux deploy` still refuses it for that reason. Set the secret in the build and in the runtime before you deploy.

The generated `Dockerfile` runs `npm run build` and `npm run start`, so the project needs both scripts in its `package.json`. A scaffolded app already has them; a hand-written one that only calls `resux` directly fails at the first `RUN` until you add them.

The runtime stage copies the built app with `--chown=node:node`, then runs `RUN chown node:node /app`, then `USER node`, using the `node` user that `node:24-alpine` already provides. The copy's chown already covers everything inside the tree, including the halal guard at `.resux-nitro/plugins/resux-halal-guard.ts`. The second step covers the app directory itself: `WORKDIR` creates `/app` owned by root and `COPY --chown` does not chown the destination directory, so without it the framework's write of its temporary config next to `resux.config.ts` fails with `EACCES`, and the halalAI policy silently falls back to its defaults. If you replace the generated `Dockerfile` with your own, keep all three: `USER node` is what stops it running as root, and the two chowns cover different writes.

The runtime environment file or secret injection must include `RESUX_HALAL_REPORT_SIGNING_SECRET`. Do not copy development `.env` files or source-control credentials into the image. Use BuildKit/runtime secrets where appropriate.

### Vercel container builds

Vercel's container builder (buildah, as of December 2026) injects project environment variables into the running container rather than into the image build. Observed on 2026-12-09 on a live project: the container build wrote an unauthenticated report while the runtime held the real signing secret, so every cold start exited 1; switching the project to the Node builder and rebuilding the same commit served the site. A `Dockerfile` that reads the signing secret from a BuildKit secret, like the one generated above, therefore never sees it during `npm run build`. That is Vercel's behaviour rather than Resux's, and it is worth re-checking when Vercel changes how container builds receive environment variables.

The consequence in Resux terms: the build writes an unauthenticated checksum report, and `resux deploy` refuses that report, so a container build on Vercel does not produce an artifact the deployment verifier accepts.

Build with Vercel's Node builder instead, where the build step runs with the project's environment variables. Pin the target in `resux.config.ts`:

```ts
export default defineResuxConfig({
  deploy: {
    target: 'vercel',
    nitroPreset: 'vercel'
  }
})
```

or set `NITRO_PRESET=vercel` for the build. Give the project `RESUX_HALAL_REPORT_SIGNING_SECRET` as a build-time environment variable so the build can sign the report, and set the same value in the runtime environment.

## Nitro integration

```sh
resux deploy . --preset nitro
```

This writes integration files such as:

```txt
nitro.config.ts
.resux-nitro/handler.ts
```

The adapter wraps the Resux Node handler and maps production output into Nitro conventions. Route pages, API endpoints, and route payloads should remain uncached unless the application explicitly proves they are build-stable. Resux runtime and handler assets can use immutable caching because their names are build-specific.

Nitro prerender crawling is conservative by default to protect routes that depend on request state or resumable payload generation.

## Security headers

The production server enables default hardening headers, including policies such as:

- `x-content-type-options`
- `referrer-policy`
- `x-frame-options`
- `cross-origin-opener-policy`
- restrictive `permissions-policy`

Disable framework headers only when the hosting platform or reverse proxy owns the complete policy:

```sh
resux start . --no-security-headers
```

The flag stops the framework's own defaults. It does not remove headers the application sets itself: the default
template enables the `resux:security` module, which sets the same five headers as a route rule, so a project created
from it still sends them after the flag. Remove the module as well, or set the policy you want there. Either way,
verify the final public response headers—not only the application configuration.

## Halal report requirement

Production server startup and deployment verification require an authenticated Halal report. Build with a private signing secret of at least 32 characters:

```sh
export RESUX_HALAL_REPORT_SIGNING_SECRET="a-long-private-random-secret"
npm run build
```

The production server or deployment verifier must receive the same secret at runtime. A plain `sha256:` checksum is sufficient for local integrity checks but is not accepted as production authentication.

A build made without the secret writes a `sha256:` checksum report, which `resux start` and `resux preview` serve; since 1.8.5 they warn that the report is not authenticated. A serving process that itself requires an authenticated report, through `policy.halalAI.requireAuthenticated` or `RESUX_HALAL_REPORT_REQUIRE_AUTHENTICATED`, refuses that checksum report instead. A report whose contents no longer match its checksum is rejected, but an unkeyed checksum cannot detect an edit that recomputes it: whoever can write the report can also rewrite the checksum. `resux deploy` still refuses the report, because deployment verification requires authentication.

Since 1.8.5 a blocked verdict, an expired report, a checksum mismatch and a missing report are fatal at start, with two narrow exceptions. `RESUX_HALAL_ALLOW_UNVERIFIABLE_REPORT=true` serves a report whose HMAC this process cannot verify, which is how an expired report can still be served: nothing here can check it, and the flag is the operator saying so by name. A missing report is tolerated only when the artifact carries `halal-report.unscanned.json`, the record a compiler-API build writes when it scanned nothing, and report authentication is not enabled, meaning `RESUX_HALAL_REPORT_SIGNING_SECRET` is unset and `RESUX_HALAL_REPORT_REQUIRE_AUTHENTICATED` is not on. The marker is ignored whenever `halal-report.md` exists: an artifact that kept the markdown and lost the JSON lost its report after the build.

When a signed human approval is needed, also provide a separate review secret:

```sh
export RESUX_HALAL_REVIEW_SIGNING_SECRET="a-different-long-private-secret"
```

Never expose either secret to client runtime config or commit it to the repository. Read [Halal Core](/guide/halal-core).

## CI example

```yaml
name: Build Resux application

on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run check
      - run: npm run build
        env:
          RESUX_HALAL_REPORT_SIGNING_SECRET: ${{ secrets.RESUX_HALAL_REPORT_SIGNING_SECRET }}
          RESUX_HALAL_REVIEW_SIGNING_SECRET: ${{ secrets.RESUX_HALAL_REVIEW_SIGNING_SECRET }}
      - run: npm run inspect -- --json > resux-inspect.json
```

The deployment platform must also inject `RESUX_HALAL_REPORT_SIGNING_SECRET` into the production server runtime. Do not provide production secrets to untrusted fork pull requests.

## Inspect deployment output

```sh
resux inspect --json
resux inspect routes --json
resux inspect packages --json
resux inspect bundles --json
resux inspect seo --json
```

Capture inspect output as a CI artifact when you need to audit routes, server handlers, route rules, packages, feature flags, diagnostics, or SEO output.

## Caching guidance

- SSR pages, route payloads, authenticated responses, and APIs should default to `no-store` unless designed otherwise.
- Content-hashed Resux files (`/__resux/runtime/**`, which includes the hashed handler, plugin, middleware and island modules, and `/__resux/chunks/**`) can use long immutable caching. The fixed-name `/__resux/runtime-client.mjs`, `/__resux/client-enhancements.mjs` and the legacy `/__resux/handlers/**` style URLs stay `no-store` (hashed entry modules arrived in 1.4.6; 1.4.5 served them fixed-name and `no-store`).
- Route rules can configure cache-control for known-safe paths.
- Generated image transformations may use persistent or immutable caching.
- Never cache private responses at a shared CDN without a correct cache key and authorization design.

## Media dependencies

Image transformation uses `sharp`. Video transformation uses `ffmpeg` when requested.

```sh
export RESUX_FFMPEG_PATH=/usr/bin/ffmpeg
```

Confirm native dependencies exist in the final runtime image, not only in the build stage. See [Media and Optimization](/guide/media).

## Pre-deployment checklist

- `npm ci` succeeds from the committed lockfile.
- `resux check` passes.
- `resux build` succeeds with production secrets.
- The correct deploy target/preset is selected.
- The production runtime receives the same `RESUX_HALAL_REPORT_SIGNING_SECRET` used for the build.
- `node .output/server/index.mjs` starts successfully.
- `/__resux/health` responds successfully.
- SSR pages, APIs, route payloads, runtime assets, and media routes have the expected cache headers.
- Security headers are present at the public edge.
- Server-only runtime config is not present in browser payloads.
- Halal report verification succeeds.
- Native media dependencies are installed when used.
