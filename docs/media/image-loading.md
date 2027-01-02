# How ResuxImg loads images

This page explains exactly when a `<ResuxImg>` image is loaded by the browser and when Resux takes over. It is the reference for the `loading`, `lazy`, `root-margin`, `threshold`, `placeholder` and `fallback-src` props.

The short version: **by default Resux emits a normal `<img loading="lazy">` and lets the browser decide when to fetch it.** No script is involved for that image, and a page whose images are all like this ships no runtime script at all.

## The two paths

`<ResuxImg>` resolves to one of three behaviours.

| Path | When it is used | What the HTML contains |
| --- | --- | --- |
| Native lazy | `loading="lazy"` (or `lazy`) and none of the runtime-lazy inputs below | Real `src`, `srcset`, `sizes`, `loading="lazy"`. No `data-resux-img`. No script. |
| Runtime lazy | `loading="lazy"` plus `placeholder`, `placeholder-class`, `placeholder-style`, `fallback-src`/`fallback`, `root-margin`, or `threshold` | A placeholder source plus `data-rx-lazy-*` attributes; Resux's `IntersectionObserver` swaps in the real source when the image approaches the viewport. |
| Runtime attached | `priority`, an explicit non-lazy `loading`, or a runtime input without an explicit `loading="lazy"` | Real `src`, `data-resux-img="loading"`, `data-resux-loading="true"`; the runtime enhances the image. |

The rule in the renderer is: a lazy image only becomes runtime-managed when it needs something native loading cannot do. Placeholders, fallback sources, a custom root margin and a custom threshold are those things.

One case is easy to miss. An image that carries a placeholder, a fallback source, `root-margin` or `threshold` but no explicit `loading="lazy"` keeps the default `loading="lazy"` and its real `src`, so the browser still defers the fetch, but the runtime is attached anyway (`data-resux-img="loading"`), which costs the client script without giving you the observer. If you want the deferred runtime path, pass `loading="lazy"` explicitly.

```vue
<!-- Native: the browser loads it, no script -->
<ResuxImg src="/images/card.jpg" alt="Card" loading="lazy" />

<!-- Runtime: a placeholder and a custom margin need Resux -->
<ResuxImg
  src="/images/card.jpg"
  alt="Card"
  loading="lazy"
  placeholder="blur"
  root-margin="200px 0px"
/>
```

## What the browser does with native lazy loading

`loading="lazy"` is a hint. The browser chooses the distance from the viewport at which it starts fetching, and it does not tell the page what that distance was.

Chrome's published thresholds are **1250px on fast connections (4G) and 2500px on slower connections (3G or lower)**, measured from the viewport ([web.dev: browser-level image lazy loading](https://web.dev/articles/browser-level-image-lazy-loading)). Other browsers decide on their own schedule and do not publish equivalent numbers.

Two consequences you should design for:

- **Images can load before the reader reaches them.** A tall card grid where every image sits within roughly one to two screens of the viewport will see most of its images requested on first paint. That is the browser doing its job, not a bug.
- **You cannot pin the moment.** If the fetch has to happen at an exact point, use `root-margin` and `threshold`, which switch that image to Resux's observer.

## Taking control with root-margin and threshold

Setting `root-margin` or `threshold` (with `loading="lazy"`) moves that image onto Resux's `IntersectionObserver`:

```vue
<ResuxImg
  src="/images/far.jpg"
  alt="Far below the fold"
  loading="lazy"
  root-margin="600px 0px"
  threshold="0.25"
/>
```

- `root-margin` defaults to `0px 0px` on the runtime path; a positive bottom value starts loading earlier.
- `threshold` is clamped to `0..1` and defaults to `0`.

On this path the runtime marks the image `data-resux-img="idle"` until the source is taken, then moves it to `loading` and finally `loaded`. Observers are shared: images whose `root-margin` and `threshold` resolve to the same pair use one `IntersectionObserver`, so changing either value on one image creates a separate observer rather than changing the existing one.

Only the images you configure this way pay for the observer. The rest stay native. A managed lazy image also no longer brings the runtime with the page: the inline bootstrap watches it and loads the runtime when the image approaches the viewport, so a page whose only client work is one of these requests no JavaScript until then. Where `IntersectionObserver` is missing or refuses the options the element carries, the runtime loads at once instead, so the image is never left unloaded.

## What each choice costs

The numbers below come from two builds of this repository: Resux main at `3916f1941ddd2c6ae6de638246a1df7100c4094b` (native lazy path included, from #330) and, for the "before" row, `1f9e5f9` (the commit #330 landed on top of). Both use the `site-types` fixture, which renders the same pages through the framework.

| Page | HTML | gzip | Inline JS | External scripts |
| --- | --- | --- | --- | --- |
| `/portfolio`, every image native lazy (`3916f19`) | 13,852 B | 2,642 B | 0 B | 0 |
| `/portfolio` before #330 (`1f9e5f9`) | 20,388 B | 3,758 B | 0 B | 1 |
| `/docs`, images that still need the runtime (`3916f19`) | 16,907 B | 4,865 B | 4,317 B | 0 |

So a page whose images are all native lazy ships no image runtime and no script tag: 6,536 B less HTML than the same page before #330. A page that keeps the runtime path pays the inline bootstrap (4,317 B here), and fetches the client chunks below when the runtime loads.

The emitted client chunks for the runtime path, from a production build (`resux build`) of `3916f19`:

| Chunk | Raw | gzip -9 | Brotli (as emitted) |
| --- | --- | --- | --- |
| `runtime-client-*.mjs` | 167,545 B | 52,389 B | 45,687 B |
| `media-*.mjs` | 41,061 B | 9,469 B | 8,439 B |

Those chunks are shared: once a page loads them, other routes reuse them. They are the cost of the runtime path, not a per-image cost.

To reproduce:

```sh
# per-route HTML, gzip, inline JS and external script counts
npm run test:site-types

# emitted client chunk sizes (raw / gzip -9); the build also writes .gz and .br siblings,
# and resux start and resux preview serve them to a client that accepts the encoding
# run this in a project that renders at least one runtime-path image
resux build
for f in .vercel/output/static/__resux/chunks/*.mjs; do
  printf '%s raw=%s gzip=%s\n' "$(basename "$f")" "$(stat -c %s "$f")" "$(gzip -9 -c "$f" | wc -c)"
done
```

The "before" row is the same fixture on `git checkout 1f9e5f9`, with `npm ci && npm run build` first so the fixture links the built framework from that commit.

## Decision guide

**Keep native loading (no extra props)** when:

- the images are below the fold and a fetch one to two screens early is fine;
- you want the page to ship no runtime script for its images;
- you have nothing to swap in before the image arrives.

**Set `root-margin` (and optionally `threshold`)** when:

- the exact start of loading matters, for example a long article where you want images fetched much earlier, or a carousel where you want them fetched later;
- you are already paying for the runtime on that image for another reason.

**Add `placeholder` or `fallback-src`** when you need something on screen before the image arrives. Those inputs put the image on the runtime path by design.

**Use `priority`** for the likely Largest Contentful Paint image. A priority image is eager and runtime-managed, it defaults `fetchpriority` to `high`, and it defaults `preload` to on, which adds a `<link rel="preload" as="image">` entry to the page head.

## Checking a page

Open the page source, not the devtools DOM:

- Native lazy image: `<img src=... loading="lazy">` with no `data-resux-img` attribute.
- Runtime lazy image: `data-rx-lazy-image="true"`, `data-rx-lazy-src`, and a placeholder `src`.
- Runtime eager image: `data-resux-img="loading"` and `data-resux-loading="true"`.

If a page shows no `data-resux-img` and no script tag, its images are being loaded entirely by the browser.

## Related

- [Images](./images.md)
- [Responsive Images](./responsive-images.md)
- [Image Optimization](./optimization.md)
