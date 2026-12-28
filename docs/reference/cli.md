# CLI Reference

The `resuxjs` package installs these binaries:

- `resuxjs`
- `resux`
- `create-resux`
- `create-resuxjs`

Use `resux` in project scripts and either create binary for scaffolding.

## Command overview

```sh
resux init [project-dir] [options]
resux dev [app-root] [options]
resux prepare [app-root] [options]
resux build [app-root] [options]
resux compile [app-root] [options]
resux preview [app-root] [options]
resux start [app-root] [options]
resux inspect [app-root] [target] [options]
resux check [app-root] [options]
resux deploy [app-root] [options]
resux halal <command> [app-root] [options]
```

When `app-root` is omitted, Resux uses the current directory. At startup, the CLI automatically loads `.env.local` and `.env` from `app-root` (`.env.local` takes precedence over `.env`, existing environment variables are preserved, `export ` prefixes and unquoted `#` inline comments are stripped, and `VITE_*` keys are deferred to Vite's mode-aware `.env.<mode>` loader).

## `init`

Create a new application:

```sh
npx create-resuxjs@latest my-app
npx resuxjs@latest init my-app
```

Common options:

| Option | Purpose |
| --- | --- |
| `--template <name>` | Select `minimal`, `default`, `full`, `i18n`, `pwa`, `media`, `package-compatibility`, or `dashboard` |
| `--features <list>` | Enable comma-separated optional starter features such as `i18n,pwa` |
| `--hreflang` | Enable i18n alternate-language links when creating an i18n starter |
| `--install` / `--no-install` | Enable or skip dependency installation |
| `--package-manager <pm>` / `--pm <pm>` | Select npm, pnpm, yarn, or bun for generated instructions |
| `--force` | Replace an existing target directory after safety checks |
| `-y`, `--yes` | Accept defaults |

`--force` is intentionally blocked for dangerous targets such as the current working directory, its ancestors, the filesystem root, and the user home directory.

## `dev`

Prepare generated files, compile the application, start Vite middleware, serve SSR pages and APIs, and rebuild after source changes.

```sh
resux dev
resux dev . --host 0.0.0.0 --port 4000
resux dev . --open
```

Development uses `.resux/vite-client` and a development event channel at `/__resux/dev-events`.

## `prepare`

Generate framework types and integration directories without starting a server:

```sh
resux prepare
```

This is suitable for post-install hooks, editors, CI preparation, and type checking.

## `build`

Create the lower-level Resux output and production Nitro output:

```sh
resux build
```

Important generated directories:

```txt
.resux/
.resux-nitro/
.nitro/
.output/
```

The production server entry is normally:

```sh
node .output/server/index.mjs
```

Every command that writes refuses a directory that is not a Resux project, before it writes anything: `dev`, `build`, `compile`, `prepare`, `preview`, `start`, `deploy` and `check --fix`. A directory counts as a Resux project when it has `resuxjs` in `package.json`, a `resux.config.ts` / `.mjs` / `.js`, or a `.resux` build output. The message names each marker that is missing, and nothing in the directory is touched. `resux check` is the command that reports the same gaps without writing.

A deployment build needs `RESUX_HALAL_REPORT_SIGNING_SECRET` (at least 32 characters), and the built artifact needs the same value in its environment when it starts. `resux check` warns about that before the build runs; see [Halal Core](/guide/halal-core) and [deployment](/guide/deployment).

## `compile`

Run the lower-level compiler/build pipeline without treating the result as a complete provider deployment:

```sh
resux compile
```

Use `build` for normal applications. `compile` is mainly useful for framework development and advanced integrations.

## `preview`

Serve a built application for local verification:

```sh
resux preview
resux preview . --host 0.0.0.0 --port 4000
```

Preview validates the on-disk Halal report integrity before serving. It serves the precompressed `.br` and `.gz` copies the build wrote beside each static file, choosing the encoding the request's `Accept-Encoding` gives the highest quality to (brotli when the two tie) and sending `vary: Accept-Encoding`; a request with a `Range` header gets the plain file, because a byte range is a range of the file on disk.

Preview serves the files the build wrote into `.output/public` as well as the app's `public/` directory, so the `sitemap.xml`, `robots.txt` and `llms.txt` a build generated answer locally instead of 404. `public/` is searched first, so a project that writes its own copy keeps it. `llms-full.txt` answers wherever the build writes it, which is every target that prerenders pages; a server target produces it per request, so a preview of that target does not answer it yet.

## `start`

Start the production Node server:

```sh
resux start
PORT=3000 resux start . --host 0.0.0.0
```

Production startup requires an authenticated Halal report when Halal Core production enforcement is active. Static files and `/__resux/` assets are served the same way as in preview: `br` first, then `gzip`, against the build's precompressed copies, with `vary: Accept-Encoding` on the response.

Security headers are enabled by default. Disable them only when a trusted reverse proxy owns the policy:

```sh
resux start . --no-security-headers
```

## `inspect`

Inspect generated routes, packages, bundles, SEO data, server handlers, middleware, route rules, features, and diagnostics:

```sh
resux inspect
resux inspect --json
resux inspect routes
resux inspect packages
resux inspect bundles --json
resux inspect seo --json
```

JSON output is useful for CI artifacts and automated checks.

## `check`

Validate project structure and generated integration files:

```sh
resux check
resux check --json
resux check --fix
```

`--fix` can regenerate supported framework-owned files. Review the resulting diff before committing it.

`check` also warns, before a build enforces them, about the environment requirements a deployment carries: it resolves the deploy target the way `resux build` does, and for a production target it reports a missing `RESUX_HALAL_REPORT_SIGNING_SECRET` or one shorter than the 32 characters the build requires. The warning names both moments the secret is needed: the build that signs the Halal report, and the start that verifies it.

`--ai-delivery` adds the AI delivery report: what a crawler that does not run JavaScript receives from each page of the build.

```sh
resux check --ai-delivery
resux check --json --ai-delivery
```

It reads the `.output/public` directory of the last build, so run `resux build` first. On a target that renders per request there is no build-time HTML, and the report says so. With `--json` the same data arrives as an `aiDelivery` field. The command does not load the app config, so the line naming the crawlers that document they may ignore `robots.txt` is always printed. The columns are described under [the delivery report](/reference/geo#the-delivery-report).

## `deploy`

Generate or refresh deployment support files:

```sh
resux deploy . --preset node
resux deploy . --preset docker
resux deploy . --preset nitro
resux deploy . --preset docker --force
```

| Preset | Generated result |
| --- | --- |
| `node` | Node deployment instructions and project integration |
| `docker` | Dockerfile, `.dockerignore`, and deployment instructions |
| `nitro` | `nitro.config.ts`, `.resux-nitro/handler.ts`, and deployment instructions |

Deployment guard validation runs before deployment output is accepted.

## Halal Core commands

```sh
resux halal check
resux halal report
resux halal explain
resux halal submit-review
resux halal verify-review
```

- `check` evaluates the project and prints the status.
- `report` generates machine-readable and human-readable reports.
- `explain` explains the detected categories and reasons.
- `submit-review` creates `halal-review-request.json`; it does **not** currently upload or email it automatically.
- `verify-review` verifies a local signed `halal-review-approval.json`.

See [Halal Core](/guide/halal-core) for the status model, report signing, secrets, and review process.

## Shared server and diagnostic options

| Option | Purpose |
| --- | --- |
| `-p`, `--port <port>` | Set the listening port |
| `--host <host>` | Set the listening host |
| `--open` | Open the development URL where supported |
| `--https` | Enable HTTPS where supported by the command |
| `--debug` | Enable additional diagnostic output |
| `--trace-build` | Log the dev and preview asset path: a `[resux:trace-build]` line when a preview needs a rebuild for a missing asset, and one when an asset request resolves to another file. It does not trace compiler or build behaviour |
| `--json` | Print JSON output for `inspect` or `check`; `resux check --json` prints the check report too |
| `--security-headers` | Serve the framework's default production security headers, including in dev |
| `--no-security-headers` | Stop the framework's default security headers; headers an app module or the config sets are still sent (the default template's `resux:security` module sets the same five) |
| `--force` | Overwrite supported generated files |
| `--fix` | Repair supported generated files during checks |
| `-v`, `--version` | Print the installed Resux version |
| `-h`, `--help` | Show command help |

## Recommended project scripts

```json
{
  "scripts": {
    "prepare": "resux prepare",
    "dev": "resux dev",
    "build": "resux build",
    "preview": "resux preview",
    "start": "resux start",
    "inspect": "resux inspect",
    "check": "resux check"
  }
}
```
