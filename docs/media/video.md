# Video

`<ResuxVideo>` is Resux's first-party video template primitive. It can render useful server HTML, native or Resux custom controls, multiple sources/quality metadata, posters, loading strategies, and optional server transformation paths.

## Basic native-controls video

```vue
<ResuxVideo
  src="/media/intro.webm"
  poster="/media/intro-poster.webp"
  controls-mode="native"
  preload="metadata"
/>
```

Use native controls when they satisfy the product requirement. They come with mature browser keyboard, accessibility, fullscreen, volume, seeking, and media-state behavior without recreating all of that UI yourself.

## Multiple sources

The renderer accepts source records with `src`, optional `type`, and optional quality label metadata:

```vue
<ResuxVideo
  :sources="[
    { src: '/media/intro-1080.webm', type: 'video/webm', quality: '1080p' },
    { src: '/media/intro-720.mp4', type: 'video/mp4', quality: '720p' }
  ]"
  poster="/media/intro.webp"
  controls-mode="native"
/>
```

Use explicit MIME `type` values when serving multiple formats so the browser can avoid unnecessary probes.

## Poster

A poster gives SSR/initial paint a useful frame before video data arrives:

```vue
<ResuxVideo
  src="/media/demo.mp4"
  poster="/media/demo-poster.webp"
  preload="metadata"
/>
```

Optimize the poster as carefully as a normal image; on a video-heavy landing page it may become an important paint resource.

## Loading strategies

Four strategies are available through `load-strategy`, and each one also has the props it stands for:

| Strategy | Prop | Behavior |
| --- | --- | --- |
| `eager` | default | Begin video loading immediately: the SSR markup carries `src` and `preload="metadata"`. |
| `lazy` | `loading="lazy"` | Withhold `src` and hand the source over in `data-rx-lazy-src` with `preload="none"`, so the request waits for the runtime. |
| `visible` | `load-strategy="visible"` | The same hand-off as `lazy`: the source is withheld and taken when the video approaches the viewport. There is no separate prop, because `loading="lazy"` already means this. |
| `page-ready` | `defer-until-page-ready` | Keep the poster visible and hold the request until page load: `data-rx-video-defer-ready` plus `data-rx-video-ready-reveal`, alongside the lazy hand-off. |

```vue
<ResuxVideo
  src="/media/background.webm"
  poster="/media/background.webp"
  load-strategy="page-ready"
  muted
  playsinline
/>
```

`load-strategy` states the strategy once instead of combining `loading`, `lazy` and `defer-until-page-ready`. The value is read from the element and normalized, so `load-strategy="VISIBLE"` is the same as `visible`. A prop written on the element wins over the strategy, because it is the more specific statement: `load-strategy="eager" loading="lazy"` loads lazily. An unknown value warns with the four names and leaves the props to decide. `lazy` and `visible` are the same hand-off: the runtime loads the withheld source when the video approaches the viewport, through an `IntersectionObserver` with a default root margin of `320px 0px` and a threshold of `0` (set `root-margin` and `threshold` to change that).

Choose based on whether the video is immediately useful. A below-the-fold explainer should not compete with the page's LCP image, CSS, fonts, and critical JavaScript.

When `defer-until-page-ready` is enabled alongside a `poster`, Resux renders the `poster` attribute in the initial SSR HTML and keeps the poster visible (`data-rx-video-defer-ready` and `data-rx-video-ready-reveal`, the latter controlled by the `reveal-on-page-ready` prop, which defaults on for a deferred, priority or hero video) until both page load and video readiness complete, avoiding blank frames on hero videos.

For long pages, use `loading="lazy"` for below-the-fold videos and keep only genuinely above-the-fold/hero media eager. Do not mark an example as “eager” while also enabling lazy loading; that makes performance tests misleading.

## Controls modes

The documented control modes are:

```ts
type ResuxVideoControlsMode = 'custom' | 'native' | 'none'
```

### Native

Prefer this for reliability/accessibility unless you need a product-specific control surface.

```vue
<ResuxVideo src="/media/demo.mp4" controls-mode="native" />
```

### Custom

The runtime can render Resux custom controls including play/pause, seek, current/duration time, mute/volume, optional speed/quality controls, fullscreen, and optional interaction/skip zones according to configured props/runtime behavior.

The generated controls use native `<button>`/`<input type="range">` elements with labels such as `Play video`, `Seek video`, `Volume`, and `Toggle fullscreen`.

Custom controls require Resux client media JavaScript to synchronize against the native `<video>` element. Test keyboard interaction, range-input behavior, focus visibility, fullscreen errors, and mobile browser restrictions on your supported browser matrix.

### None

Use only when interaction is intentionally unavailable or provided elsewhere:

```vue
<ResuxVideo
  src="/media/ambient.webm"
  controls-mode="none"
  autoplay
  muted
  loop
  playsinline
/>
```

## Autoplay

Modern browsers generally restrict autoplay with sound. For decorative/ambient autoplay, combine:

```vue
<ResuxVideo autoplay muted loop playsinline controls-mode="none" />
```

Do not make essential information depend on autoplay succeeding. Respect user preferences and avoid unexpected audio.

## Preload

Native `preload` is a hint, not a guaranteed browser command. Common values are `none`, `metadata`, and `auto`.

For videos that are not immediately played, `preload="metadata"` can reduce the initial transfer compared with `auto`, but it can still fetch enough of the resource to compete for bandwidth and connections with critical page assets. Use `preload="none"` when you want to avoid an eager media fetch until playback/loading is requested.

For below-the-fold lazy/visible video, avoid `preload="auto"` unless you intentionally want the media payload to compete for early bandwidth. `metadata` is a useful middle ground when duration/dimensions are valuable before playback; `none` is the lowest-bandwidth choice.

## Serverless generated-video caching

Resux `0.3.10` fixes cached generated video/image delivery on stateless serverless runtimes such as Vercel, AWS Lambda, and Netlify-style functions.

On a long-running local Node server, generated media may use the existing generated-media cache path. On stateless serverless runtimes, the deployed application filesystem is not a writable persistent cache. Resux therefore keeps the public generated-media URL contract but routes cached generated requests through the stateless transform handlers (`/__resux/video` and `/__resux/image`) and lets the browser/CDN cache the result for the requested TTL.

That means applications should **not** add a project-side script that writes generated media into the deployed `public` directory just to make Vercel work. Keep the behavior framework-owned and use a supported Resux release.

For a cached generated video, successful serverless responses include public/shared-cache headers derived from the requested cache duration. Vercel deployments also receive `Vercel-CDN-Cache-Control`, allowing the transform result to be reused at the edge instead of recomputed on every request.

```vue
<ResuxVideo
  src="/media/demo.mp4"
  format="mp4"
  :quality="80"
  cache="1d"
  controls-mode="native"
/>
```

For static source files that do not need transformation, serve them directly from `public/` or object/CDN storage. Do not route an unchanged MP4 through the transform endpoint: direct static delivery is cheaper, keeps byte/range requests and seeking in the hosting/CDN layer, improves edge-cache reuse, and avoids making an application function buffer or proxy unchanged video bytes.

## Captions and subtitles

The safest baseline is native `<track>` content inside the video composition when the template API allows child markup for your case:

```vue
<ResuxVideo src="/media/talk.mp4" controls-mode="native">
  <track
    kind="captions"
    src="/media/talk.en.vtt"
    srclang="en"
    label="English"
    default
  />
</ResuxVideo>
```

Test the generated output for your exact template version. Captions should represent speech and relevant sound; subtitles alone may not be sufficient for deaf/hard-of-hearing users.

## Accessibility

- Prefer native controls for the broadest default semantics.
- Supply captions for spoken/audio content.
- Provide a text alternative/transcript when appropriate.
- Never autoplay audible media unexpectedly.
- Ensure custom control labels remain meaningful as state changes (play vs pause, mute vs unmute).
- Test keyboard-only seeking/volume/fullscreen flows.
- Ensure focus does not disappear when custom controls hide/show.
- Avoid rapid motion/flashing and respect reduced-motion/user preferences in surrounding UI.

## Video transformations

Resux's server video path supports transformed MP4/WebM output and optional target vertical quality/resolution behavior. Transformation requires FFmpeg.

A requested video value follows the same rule as the image endpoint: it is honoured exactly or refused, never silently replaced.

| parameter | accepted |
| --- | --- |
| `f` / `format` | `mp4`, `webm` |
| `q` / `quality` | `144`-`4320` (a trailing `p`, as in `720p`, is accepted) |

A `cache` value follows the same rule as on the image endpoint: `false`, `0` or `off` answers `cache-control: no-store`, a number of seconds or a duration answers `public, max-age=<seconds>`, and absent keeps the endpoint default (a year-long `immutable` for a transformed response, one day otherwise).

A reserved parameter the endpoint cannot honour, such as `w=100`, `h=100`, `fit=cover`, `fallback=/other.mp4` or `original=/other.mp4`, answers `400 Unsupported video parameter "w". Accepted parameters: src (or url), f (or format), q (or quality), cache (or c).` The video endpoint has no resize, crop or fallback path, so the answer cannot claim one.

An unsupported format such as `f=avi` answers `400 Unsupported video format "avi". Available formats: mp4, webm.` instead of serving MP4 bytes as if the conversion had happened. A quality outside the range answers `400` rather than being clamped. Refusals carry `cache-control: no-store`. The `<ResuxVideo>` renderer applies the same rule at build time: an unsupported `format` or an out-of-range `quality` fails the build.

```sh
export RESUX_FFMPEG_PATH=/absolute/path/to/ffmpeg
```

When `RESUX_FFMPEG_PATH` is absent, the runtime can attempt to find `ffmpeg` on `PATH`. If a requested transform needs FFmpeg and no usable binary is available, treat that as a deployment error rather than silently assuming transformation succeeded.

## Remote video security

The same server-proxy concerns as images apply, often with much larger payloads. Remote sources go through the framework's outbound guard ([Outbound fetches](/guide/security-caching#outbound-fetches)): resolved and refused if private, the connection pinned to the address that was checked, every redirect checked again. A video source is capped at 256 MiB, and a body over the cap is a refusal with a message rather than a partial file.

- restrict allowed remote origins;
- block private/metadata network targets;
- configure timeouts and maximum sizes;
- avoid user-controlled credential-bearing URLs;
- use CDN/object storage for public delivery;
- do not transcode untrusted arbitrary inputs without resource controls.

## SSR / resumability / client behavior

`ResuxVideo` is handled by the Resux renderer, so initial video/poster/source/control structure can be in SSR output. Loading strategies and custom controls can then be progressively enhanced by Resux's client media runtime. It does not require wrapping the entire player in a Vue island just to use first-party media behavior.

A third-party player library may still require a [client enhancement or Vue island](/guide/integration-cookbook) depending on that library's architecture.

## Related

- [Images](./images.md)
- [Image Optimization](./optimization.md)
- [Integration Cookbook](/guide/integration-cookbook)
- [Security and Caching](/guide/security-caching)
