# Troubleshooting

A message that begins with `[resux] Warning:` has an entry in the [compiler warnings reference](/reference/compiler-warnings) with what fires it and what to do about it. A message that begins with `Error` stopped the build.

## Run the standard diagnostic sequence

```sh
node --version
npm install
resux prepare
resux check --json
resux inspect build --json
resux build --debug
```

Node must satisfy the framework engine requirement. `--trace-build` adds nothing to a build: it logs the dev and preview asset path.

## Unsupported template or SFC syntax

Symptoms:

- `ResuxCompileError`
- unknown directive errors
- unsupported style language/module/src errors
- unsafe handler capture errors

Actions:

1. Compare the component with [Template Syntax](/guide/template-syntax).
2. Move browser-library behavior into a client enhancement or Vue island.
3. Keep normal component styles as plain CSS.
4. Reduce handler captures to serializable or browser-safe values.

## A handler works on SSR but not after clicking

Run:

```sh
resux inspect bundles --json
```

Check that the handler is discoverable, its imports are browser-compatible, and the state it uses was serialized.

## A package appears in the wrong bundle

```sh
resux inspect packages --json
```

Configure `packages.mode`, `clientOnly`, `serverOnly`, or a progressive adapter.

## Internal API fetch fails during SSR

Set a public app origin or use `$fetch`:

```ts
runtimeConfig: {
  public: { appOrigin: 'https://example.com' }
}
```

## `useFetch` access is incorrect

`useFetch` returns an async-data resource:

```ts
const result = await useFetch('/api/status')
console.log(result.data.value)
console.log(result.pending.value)
console.log(result.error.value)
```

## Image transforms return 501

Verify that `sharp` is installed and loadable in the server runtime. Check the requested format and source response.

## Video transforms return 501

Install `ffmpeg` or set:

```sh
export RESUX_FFMPEG_PATH=/absolute/path/to/ffmpeg
```

## Production start or deploy rejects the Halal report

Set `RESUX_HALAL_REPORT_SIGNING_SECRET` before the production build and use the same secret during production verification. Rebuild after changing the key.

This also covers `resux start` or `resux preview` printing `Preview rejected: Report integrity check is invalid or the report has been modified` after a local `resux build`, which has three causes: the report's contents no longer match its checksum, so something rewrote the report after the build; the build ran without `RESUX_HALAL_REPORT_SIGNING_SECRET` while this process has one or requires report authentication, so a plain checksum report cannot satisfy the HMAC this process wants; or the secret here differs from the build's, so this process cannot verify the signature. Export the same secret (at least 32 characters) for the build and for `start` or `preview` and rebuild, or run `node .output/server/index.mjs` for a local check.

## Every request answers 500 FUNCTION_INVOCATION_FAILED on a serverless deploy

The function starts and then refuses the Halal report, because the platform's runtime environment has no `RESUX_HALAL_REPORT_SIGNING_SECRET`. A build made with the secret writes an HMAC-signed report, only that secret can check it, and a process without it refuses the artifact rather than serve a report nothing there can verify. The refusal is printed to the function's log and names the variable and the remedy; the HTTP response says only `500 FUNCTION_INVOCATION_FAILED`.

Setting the variable in the shell that ran the build does not reach the function. A prebuilt deploy such as `npx vercel deploy --prebuilt --prod` uploads the build output, and the function takes its environment from the project. The same build therefore serves normally under `node .output/server/index.mjs` in that shell and fails every request on the host.

Set the variable in the platform's environment for the production environment, at least 32 characters, with the same value the build used, then deploy again. On Vercel that is Project → Settings → Environment Variables, and a variable added to a project reaches the running function on the next deploy. [Deployment](/guide/deployment#set-the-report-signing-secret-before-the-first-deploy) has the build and runtime settings side by side.

The same rule holds on Netlify, where the site's environment variables reach the build and the deployed functions: set the value there rather than in the shell that runs the deploy, and deploy again after changing it. A function that never receives the secret fails every request on either host, and the response a visitor sees is the host's own wording, not this framework's.

## Review-required project cannot build

Generate the request:

```sh
resux halal submit-review
```

The current framework does not send it automatically. Obtain a valid signed approval file, place it at the project root, then run:

```sh
resux halal verify-review
```

## Generated files are missing

```sh
resux check --fix
resux prepare
```

Do not hand-edit `.resux` output.

## Dev changes are not visible

Check terminal build errors and run with `--debug` to keep the stack. `--trace-build` logs the dev and preview asset path rather than the compiler, so it will not say why a build failed. Restart only after resolving syntax or watcher exclusions. Generated and dependency directories are intentionally ignored by the source watcher.

## Developing against a local build

To build an app against a local checkout of the framework, install the checkout as a real directory:

```sh
npm install --install-links /path/to/resux
```

or pack it and install the tarball:

```sh
npm pack /path/to/resux
npm install ./resuxjs-<version>.tgz
```

Do not use `npm link`, a hand-made symlink, or a plain `npm install /path/to/resux` for `node_modules/resuxjs`. All three leave a symlink there: `npm link` and a hand-made symlink point at the checkout, and a plain `npm install <path>` creates one too, because npm links a local folder as a file dependency (`node_modules/resuxjs` becomes a symlink to the checkout), unlike `--install-links`. With a symlink the Nitro step inlines the framework runtime instead of keeping it external, and that is the step where the build dies. On a 1.9 GB machine the build died with exit 137 after node's RSS passed 1.2 GB, and the log showed esbuild transforming `dist/runtime/index.js` (`"import.meta" is not available in the configured target environment ("es2019" + 1 override)`). On a machine with more memory the same build may finish instead, slowly, and produce a server bundle carrying its own copy of the framework runtime. "It may work on a bigger box" is a real possibility, not a safe assumption.

Why it happens: the generated server entry imports `resuxjs/runtime` by bare specifier, and by default Nitro externalizes a package when the resolved absolute path sits inside a `node_modules` directory. A symlinked package resolves to the checkout's own `dist/`, which has no `node_modules` segment, so Nitro bundles the runtime into the server output. Setting `externals.external` for `resuxjs` does not change that, and Nitro 2.14 has no `preserveSymlinks` option.

`npm install --install-links <path>` and the tarball install both copy real files under `node_modules`, so the runtime stays external and the build behaves like a registry install.

Measured on 1.13.3 with Node 22.24 and npm 10.9.9, a minimal app and `resux build`: a registry install built in 9.9 s, `--install-links` in 9.8 s and a tarball install in 9.6 s, each with a 174,869 B server entry at `.output/server/index.mjs`, and each served the page.

## Route does not match

```sh
resux inspect routes
```

Verify file naming, dynamic segment placement, middleware result, localized route strategy, and route-rule redirects. `resux inspect routes` shows what the compiler matched.
