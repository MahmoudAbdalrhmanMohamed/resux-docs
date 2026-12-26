# Configuration Reference

Create `resux.config.ts` in the application root:

```ts
export default defineResuxConfig({
  app: {
    head: {
      title: 'My Resux App',
      meta: [
        { name: 'description', content: 'A resumable application' }
      ],
      link: [
        { rel: 'icon', href: '/favicon.svg' }
      ],
      htmlAttrs: { lang: 'en' },
      bodyAttrs: { class: 'app-body' }
    }
  },
  css: ['/assets/css/main.css'],
  runtimeConfig: {
    databaseURL: process.env.DATABASE_URL,
    public: {
      appOrigin: 'https://example.com',
      apiBase: '/api'
    }
  },
  modules: ['resux:security'],
  routeRules: {
    '/old': { redirect: { to: '/', statusCode: 301 } }
  },
  deploy: {
    target: 'auto'
  }
})
```

The configuration object is intentionally extensible because modules can introduce their own top-level keys.

## Core build fields

| Field | Purpose |
| --- | --- |
| `builder` | The client/build pipeline. `'vite'` is the only value [`resolveResuxConfig()`](/reference/core#resolveresuxconfig) accepts |
| `serverBuilder` | The server build pipeline. `'nitro'` is the only value it accepts |
| `buildDir` | Change the default generated Resux build directory |
| `compatibilityDate` | Pin provider/runtime compatibility behavior: a calendar date in `YYYY-MM-DD`, refused if it is not one |
| `deploy` | Configure deployment target and Nitro preset |

Most applications should keep the default builders and build directory.

Six more top-level keys are read by the framework itself: `snapshot` ([what the browser keeps at load](/guide/snapshot-at-load)), `router` ([routing](/guide/routing)), `siteUrl` ([the origin the server knows as its own](#siteurl)), `islands` ([what a production build does when an island cannot be rendered on the server](#islands)), and `projectType` and `halalAI`, which are the Halal Core policy fields ([Halal Core](/guide/halal-core)). A key that belongs to a module, such as `seo`, `aeo`, `geo`, `image`, `video`, `i18n` or `icons`, is read by that module. Any other **key** is a warning rather than an error, because a config typo should not block a deploy. That rule covers keys only: a *value* outside a field's accepted set stops the build ([Configuration safety](#configuration-safety)).

## `siteUrl`

```ts
siteUrl: 'https://example.com'
```

Type: `string`

The origin your app is served from, for example `https://example.com`. The server reads it where it has to know its own origin: the image and video endpoints resolve a same-origin source or fallback against it, so with the field set a relative source resolves against the configured origin rather than the one the request names, and a request header cannot decide where the server fetches from. Set it to the origin alone. A path is dropped with a warning and the origin is what the server applies. The build stops on anything that is not an origin: a value that is not a string, an empty string, a value that is not an absolute `http` or `https` URL, one that carries credentials, and one that carries a query or a fragment. When it is unset the server falls back to the origin the request names, and a loopback target is allowed only for a dev server answering on the loopback interface. Set it, and the configured origin decides that carve-out instead: a production server that states its own loopback origin keeps the carve-out on that port, and nothing a request carries can widen it.

## `islands`

```ts
islands: {
  server: 'required'
}
```

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `server` | `'required'` or `'client-only'` | `'required'` | Whether this app's islands are rendered on the server. |

`'required'` builds an island renderer and stops the build when one cannot be produced, naming the islands: a page that renders server-side with its island silently gone is a substitution nobody asked for. `'client-only'` writes no island renderer at all, so every island is served as an empty container and mounted in the browser, and a build that would have failed the island server build has nothing to fail. The setting decides rendering, not a failure path: a build that says `'required'` and cannot compile an island stops rather than falling back to browser-only islands. Any other value stops the build and names the accepted ones, so a typo cannot quietly give you the default. A deploy refuses an artifact that declares islands and carries no renderer unless the build recorded this choice, so an app that means it says so here ([Deployment](/guide/deployment#islands-must-be-renderable-at-deploy-time)).

There is no `build` key in this file: the compiler's `BuildOptions.server` (`'bundle'` or `'modules'`) chooses how a build is produced, and it is an argument to `buildProject`, not configuration. See [Compiler API](/reference/compiler#server-what-a-build-writes).

## `app.head`

Global document defaults:

```ts
app: {
  head: {
    title: 'Resux App',
    meta: [
      { name: 'description', content: 'A resumable app' },
      { property: 'og:type', content: 'website' }
    ],
    link: [
      { rel: 'canonical', href: 'https://example.com' }
    ],
    script: [],
    style: [],
    noscript: [],
    htmlAttrs: { lang: 'en', dir: 'ltr' },
    bodyAttrs: { class: 'site' }
  }
}
```

Head entries from the app, modules, layouts, and pages are composed. Attribute objects are merged, while list fields such as `meta`, `link`, `script`, `style`, and `noscript` are accumulated.

Use `useHead()` and `useSeoMeta()` for request/page-specific values.

## `css`

Register global CSS files:

```ts
css: [
  '/assets/css/reset.css',
  '/assets/css/main.css'
]
```

Modules can add CSS with `addCss()`. Third-party package CSS can also be declared under `packages.css`.

## `runtimeConfig`

```ts
runtimeConfig: {
  secretToken: process.env.SECRET_TOKEN,
  databaseURL: process.env.DATABASE_URL,
  public: {
    appOrigin: process.env.APP_ORIGIN,
    apiBase: '/api'
  }
}
```

Rules:

- Only `runtimeConfig.public` is serialized to the browser.
- Private values are server-only and must not be read from client handlers.
- Values sent to the browser must be JSON-serializable.
- Runtime config merging blocks prototype-pollution keys such as `__proto__`, `prototype`, and `constructor`.
- A value read from an environment variable that is not set when the config loads is `undefined`, and a key whose value is `undefined` is left out of the config the build ships: the key is absent rather than empty, and the build does not warn about it.

For SSR internal URL resolution, Resux recognizes public origin keys including:

- `appOrigin`
- `appURL`
- `siteURL`
- `origin`

## `modules`

```ts
modules: [
  'resux:security',
  ['resux:performance', { assetMaxAge: 31536000 }],
  ['resuxjs/i18n', { defaultLocale: 'en' }],
  ['./modules/example.ts', { enabled: true }]
]
```

A module entry can be:

- a built-in alias
- a package name
- a local module path
- a tuple of module and options

Read [Modules and Route Rules](/guide/modules-route-rules) for all module-context methods.

## `routeRules`

```ts
routeRules: {
  '/old': {
    redirect: { to: '/new', statusCode: 301 }
  },
  '/admin/**': {
    headers: { 'x-robots-tag': 'noindex' },
    cache: false
  },
  '/assets/**': {
    cache: { maxAge: 31536000, swr: 86400 }
  },
  '/public-api/**': {
    cors: {
      origin: 'https://app.example.com',
      methods: ['GET', 'POST'],
      headers: ['content-type', 'authorization'],
      credentials: true
    }
  }
}
```

Supported rule behavior includes:

- response headers
- redirect string or `{ to, statusCode }`
- response status code
- `cache: false`, raw cache-control string, or `{ maxAge, swr }`
- CORS boolean or detailed configuration

Exact paths win over broader wildcard patterns. `/**` matches a path prefix and descendants.

## `deploy`

```ts
export default defineResuxConfig({
  deploy: {
    target: 'auto',
    nitroPreset: 'node-server'
  }
})
```

Supported Resux target names:

```ts
'auto' | 'node' | 'vercel' | 'netlify' | 'cloudflare' | 'static'
```

When `target` is `auto`, Resux can infer deployment behavior from explicit environment variables, provider variables, files such as `vercel.json` or `netlify.toml`, and package scripts. Pin the target when deterministic CI output is more important than automatic detection.

See [Deployment](/guide/deployment).

## `packages`

```ts
packages: {
  lazy: true,
  clientOnly: ['chart.js'],
  serverOnly: ['pg'],
  mode: {
    swiper: 'progressive'
  },
  css: {
    swiper: ['swiper/css']
  }
}
```

`mode` takes `'ssr'`, `'clientOnly'`, `'serverOnly'` or `'progressive'` for each package, and [Third-party Package Integration](/guide/package-integration#package-modes) says what each one decides. A value outside those four stops the build, naming the package, the value and the set.

Read [Third-party Package Integration](/guide/package-integration) before marking packages client-only or server-only.

## Images

```ts
image: {
  provider: 'resux',
  quality: 82,
  format: 'webp',
  cache: '7d',
  densities: [1, 2],
  providers: {
    cdn: {
      baseURL: 'https://cdn.example.com',
      modifiers: {
        quality: 80
      }
    }
  }
}
```

Use `useResuxImage()` or built-in media components to consume the settings. See [Media and Optimization](/guide/media).

## Videos

`video` is available for framework and module video configuration. Runtime video transformation supports MP4/WebM and requires `ffmpeg` when a transform is requested. Keep provider-specific settings documented with the module or application integration that consumes them.

## i18n

```ts
i18n: {
  defaultLocale: 'en',
  fallbackLocale: 'en',
  strategy: 'prefix_except_default',
  locales: [
    { code: 'en', name: 'English', dir: 'ltr' },
    { code: 'ar', name: 'العربية', dir: 'rtl' }
  ],
  messages: {
    en: () => import('./locales/en.json'),
    ar: () => import('./locales/ar.json')
  },
  seo: {
    hreflang: true
  }
}
```

Enable the corresponding module and read [i18n & Localization](/guide/i18n).

## A production-oriented example

```ts
export default defineResuxConfig({
  app: {
    head: {
      title: 'Store',
      meta: [{ name: 'description', content: 'Resumable storefront' }]
    }
  },
  runtimeConfig: {
    paymentSecret: process.env.PAYMENT_SECRET,
    public: {
      appOrigin: process.env.APP_ORIGIN,
      apiBase: '/api'
    }
  },
  modules: [
    'resux:security',
    ['resux:performance', { assetMaxAge: 31536000 }],
    ['resuxjs/icons', { lazy: true }],
    ['resuxjs/fonts', { strategy: 'preload' }]
  ],
  routeRules: {
    '/api/**': { cache: false },
    '/__resux/**': { headers: { 'x-content-type-options': 'nosniff' } }
  },
  packages: {
    clientOnly: ['chart.js'],
    diagnostics: true
  },
  deploy: {
    target: 'auto'
  }
})
```

## Configuration safety

- Never put secrets under `runtimeConfig.public`.
- Do not use user-controlled object keys to construct config fragments.
- Keep server-only packages out of client handlers.
- Review module code because modules execute during build.
- Prefer exact route rules for sensitive endpoints.
- Validate the final result with `resux inspect --json` and `resux check`.
- A value outside a field's accepted set stops the build, naming the field, the value and the set: `[resux] Unsupported builder "rollup". Resux supports "vite".` Absent is not a wrong value: `undefined` or `null` takes the field's default. Each set is documented where its field is: `builder`, `serverBuilder` and `compatibilityDate` on [Core API](/reference/core), `i18n.strategy` and `i18n.locales[].dir` on [i18n](/reference/i18n), `packages.mode` on [Third-party Package Integration](/guide/package-integration#package-modes), the font fields on [Font Configuration](/fonts/configuration), `halalAI.categories` actions on [Halal Core policy](/reference/halal), and `deploy.target` above. `projectType` is the exception: it is an open vocabulary and takes any string.
