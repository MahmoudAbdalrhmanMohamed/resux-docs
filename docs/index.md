---
layout: home

title: Resux Documentation
titleTemplate: false

hero:
  name: Resux
  text: Build fast, resumable web applications.
  tagline: Learn Resux with practical guides, examples, API reference, and clear explanations of how the framework behaves in the browser and on the server.
  image:
    src: /logo.svg
    alt: Resux logo
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: Framework Tour
      link: /guide/framework-tour
    - theme: alt
      text: API Reference
      link: /reference/api-index

features:
  - icon: SSR
    title: Server-rendered by default
    details: Build routes, layouts, metadata, data loading, and application UI around server-rendered HTML.
  - icon: RESUME
    title: Resume when needed
    details: Resux can keep browser startup small and load interaction code only when a page actually needs it.
  - icon: ROUTE
    title: Full application framework
    details: Routing, middleware, server APIs, plugins, modules, route rules, and deployment are part of the same framework.
  - icon: UI
    title: Clear client boundaries
    details: Use normal Resux components for the default runtime model and Vue islands when you intentionally need a Vue-owned client boundary.
  - icon: MEDIA
    title: Built-in asset tooling
    details: Images, responsive sources, video, fonts, icons, preloading, and optimization have dedicated APIs and guides.
  - icon: SOURCE
    title: Docs tied to the real framework
    details: Public APIs and examples are checked against the framework source, package exports, and tests.
---

<div class="resux-home-section">
  <p class="resux-home-eyebrow">Stable release</p>
  <h2 class="resux-home-title">Current release: %%RESUX_VERSION%%</h2>
  <p class="resux-home-lead">Resux 1.x is the current stable release and follows Semantic Versioning. Changes are documented in the changelog. Pin your version and test upgrades before using it in an important production system.</p>

  <div class="resux-home-grid">
    <a class="resux-home-card" href="./reference/status">
      <span class="resux-card-kicker">Status</span>
      <strong>Project status</strong>
      <span>See what is validated today, what can still change, and how to evaluate Resux safely.</span>
    </a>
    <a class="resux-home-card" href="./reference/release">
      <span class="resux-card-kicker">Releases</span>
      <strong>Stable and prerelease channels</strong>
      <span>Learn how the npm latest and next channels are used and how prerelease publishing works.</span>
    </a>
  </div>
</div>

<div class="resux-home-section">
  <p class="resux-home-eyebrow">Start building</p>
  <h2 class="resux-home-title">Pick the path that matches what you need.</h2>
  <p class="resux-home-lead">You do not need to read the documentation from top to bottom. Start with a task and move into the deeper architecture only when you need it.</p>

  <div class="resux-home-grid">
    <a class="resux-home-card" href="./guide/getting-started">
      <span class="resux-card-kicker">New project</span>
      <strong>Create your first app</strong>
      <span>Install Resux, generate a project, run the dev server, and build your first interactive page.</span>
    </a>
    <a class="resux-home-card" href="./guide/framework-tour">
      <span class="resux-card-kicker">Overview</span>
      <strong>Tour the framework</strong>
      <span>See how routing, rendering, resumability, data, server APIs, plugins, media, and deployment fit together.</span>
    </a>
    <a class="resux-home-card" href="./components/">
      <span class="resux-card-kicker">UI</span>
      <strong>Explore UI components</strong>
      <span>Browse the optional component package, props, events, slots, accessibility notes, and runtime boundaries.</span>
    </a>
    <a class="resux-home-card" href="./media/">
      <span class="resux-card-kicker">Assets</span>
      <strong>Images and video</strong>
      <span>Use responsive images, optimization, placeholders, preload strategies, and video tooling.</span>
    </a>
    <a class="resux-home-card" href="./reference/api-index">
      <span class="resux-card-kicker">Reference</span>
      <strong>Look up an API</strong>
      <span>Find package exports, composables, runtime APIs, compiler APIs, UI, i18n, Kit, Node, and configuration.</span>
    </a>
    <a class="resux-home-card" href="./guide/troubleshooting">
      <span class="resux-card-kicker">Help</span>
      <strong>Troubleshoot a problem</strong>
      <span>Work through common development, build, runtime, package, media, and deployment issues.</span>
    </a>
  </div>
</div>

<div class="resux-home-section">
  <p class="resux-home-eyebrow">Install</p>
  <h2 class="resux-home-title">Create a Resux project.</h2>
  <p class="resux-home-lead">Resux requires Node.js <code>&gt;=22.19.0</code>.</p>
</div>

Stable channel:

```sh
npx create-resuxjs@latest my-app
```

Prereleases, when one is published. `next` moves to every published release, stable or prerelease, so it is never behind `latest` and points at a prerelease while one is out; `npm view create-resuxjs dist-tags` shows where it points today.

```sh
npx create-resuxjs@next my-app
```

For a repeatable setup, pin the exact version:

```sh
npx create-resuxjs@%%CREATE_RESUX_VERSION%% my-app
```

<div class="resux-home-section">
  <p class="resux-home-eyebrow">Learn the runtime</p>
  <h2 class="resux-home-title">Understand what happens from request to interaction.</h2>
  <p class="resux-home-lead">Resux starts from server-rendered HTML and adds browser execution only where the application needs it. The architecture guides explain compilation, rendering, serialized state, resumable handlers, routing, and Vue islands without hiding the trade-offs.</p>

  <div class="resux-home-grid">
    <a class="resux-home-card" href="./guide/architecture-deep-dive">
      <span class="resux-card-kicker">Architecture</span>
      <strong>Architecture deep dive</strong>
      <span>Follow the framework from source files through build output, SSR, and browser runtime behavior.</span>
    </a>
    <a class="resux-home-card" href="./guide/resumability-deep-dive">
      <span class="resux-card-kicker">Runtime</span>
      <strong>Resumability</strong>
      <span>Learn how handlers and client work are connected to server-rendered output.</span>
    </a>
    <a class="resux-home-card" href="./guide/vue-islands">
      <span class="resux-card-kicker">Vue</span>
      <strong>Vue islands</strong>
      <span>Use Vue deliberately when a feature needs a Vue-owned client runtime boundary.</span>
    </a>
  </div>
</div>

<div class="resux-home-section">
  <p class="resux-home-eyebrow">Live proof &amp; showcase</p>
  <h2 class="resux-home-title">See it running, not just described.</h2>
  <p class="resux-home-lead">The measurement page reports what your own browser downloaded and ran, and the sites below are built with Resux in production. NŪN is a demonstration, not client work.</p>

  <div class="resux-home-grid">
    <a class="resux-home-card" href="https://resux-js-proof.vercel.app/measure">
      <span class="resux-card-kicker">Proof</span>
      <strong>Measure this in your browser</strong>
      <span>Every number comes from your browser's own performance entries: the JavaScript each page transferred, the runtime cost at page load, and whether the resume marker was set.</span>
    </a>
    <a class="resux-home-card" href="https://nun-studio.vercel.app">
      <span class="resux-card-kicker">Showcase</span>
      <strong>NŪN storefront</strong>
      <span>A demo store with filters, sorts, dynamic product pages, a server-priced cart, promotions and checkout.</span>
    </a>
    <a class="resux-home-card" href="https://miqyas-vitals.vercel.app">
      <span class="resux-card-kicker">Showcase</span>
      <strong>Miqyas Web Vitals</strong>
      <span>A live SEO auditor and speed budget calculator.</span>
    </a>
    <a class="resux-home-card" href="https://khatwa-lms.vercel.app">
      <span class="resux-card-kicker">Showcase</span>
      <strong>Khatwa Academy</strong>
      <span>An interactive learning platform, built with Resux.</span>
    </a>
    <a class="resux-home-card" href="https://qalam-press.vercel.app">
      <span class="resux-card-kicker">Showcase</span>
      <strong>Qalam Press</strong>
      <span>A journal site, built with Resux.</span>
    </a>
    <a class="resux-home-card" href="https://resux-lab.vercel.app/">
      <span class="resux-card-kicker">Showcase</span>
      <strong>Resux Lab</strong>
      <span>The framework's own test bench, with a live page behind each documented example.</span>
    </a>
  </div>
</div>

<div style="height: 56px"></div>
