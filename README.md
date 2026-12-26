# Resux Documentation

This repository contains the official documentation site for **Resux**, a resumable web framework with Vue-like single-file components, server rendering, file-based routing, and an HTML-first runtime model.

Resux 0.4 is the current **stable** line. The current release is **0.4.0**. Resux is still pre-1.0, so APIs may change between minor releases.

## Start here

- [Getting Started](docs/guide/getting-started.md)
- [Framework Tour](docs/guide/framework-tour.md)
- [Project Status](docs/reference/status.md)
- [API Reference](docs/reference/api-index.md)
- [Examples](docs/examples/index.md)

The site also includes dedicated guides for UI components, images and video, fonts, icons, i18n, routing, data fetching, Vue islands, deployment, security, and troubleshooting.

## Documentation principles

The framework source, package exports, and tests are the source of truth. The docs should explain the public behavior developers can actually use, including important limits and runtime costs, without copying features from other frameworks that Resux does not implement.

When possible, pages should answer practical questions: what the feature does, when to use it, where it runs, how to configure it, and what to watch out for.

## Local development

```sh
npm ci
npm run dev
```

Build and validate the site with:

```sh
npm run build
npm run check:navigation
npm run check:framework-parity
```

## Deployment

The [documentation site](https://resux-docs.vercel.app/) is built with VitePress. Vercel builds from `main` at the root URL. GitHub Pages still serves the `/resux-docs/` site so existing links work, with page canonicals pointing to Vercel.

`npm run build` builds for GitHub Pages. `RESUX_DOCS_TARGET=vercel npm run build` builds for Vercel. No domain or DNS configuration is needed. Both sites read the stable package versions from npm during the build.

The existing `Deploy docs to GitHub Pages` workflow is also the post-release rebuild entry point. On manual or scheduled runs it uses the repository Actions secret `DOCS_VERCEL_DEPLOY_HOOK` to rebuild the Vercel production branch, then checks the version served on Vercel. Pushes to `main` already deploy there through Vercel's Git integration.
