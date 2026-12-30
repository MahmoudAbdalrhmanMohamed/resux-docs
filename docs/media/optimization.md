# Image Optimization

Resux's default image provider generates transformation URLs served from `/__resux/image`. The image runtime supports dimensions, quality, format, fit, provider modifiers, optional generated-cache metadata, and responsive URL generation.

## `useResuxImage()`

`useResuxImage()` returns the same style of image URL builder used by the template renderer.

```ts
const image = useResuxImage()

const hero = image('/images/hero.jpg', {
  width: 1200,
  height: 675,
  quality: 82,
  format: 'webp',
  fit: 'cover',
  cache: '7d'
})
```

### Signature

```ts
function useResuxImage(): ResuxImageBuilder

type ResuxImageBuilder = (
  src: string,
  options?: UseResuxImageOptions
) => string
```

### `UseResuxImageOptions`

| Property | Type | Description |
| --- | --- | --- |
| `provider` | `string` | Provider/config key. |
| `modifiers` | `ResuxImageModifiers` | Additional merged provider modifiers. |
| `width` | `number` | Requested transform width. |
| `height` | `number` | Requested transform height. |
| `quality` | `number` | Requested output quality. |
| `fit` | `ResuxImageFit` | Resize fit. |
| `format` | `string` | Requested output format. |
| `cache` | `ResuxImageCacheInput` | Cache duration/policy input. |

`ResuxImageFit` is:

```ts
type ResuxImageFit =
  | 'cover'
  | 'contain'
  | 'fill'
  | 'inside'
  | 'outside'
```

`ResuxImageModifiers` also allows provider-specific string/number/boolean keys. `format: false` and `quality: false` are recognized as explicit disabling values when modifiers are normalized.

## Global configuration

```ts
export default defineResuxConfig({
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
})
```

The resolved modifier order allows provider defaults and global quality/format to be combined with per-call options/modifiers; more specific call values override the broader defaults.

## Provider URL behavior

- A provider name is matched regardless of case, so `provider: 'CDN'` finds the `cdn` key in `providers` on the server as it already did in the browser.
- Provider `resux` defaults to `/__resux/image`.
- Provider `vercel` defaults to `/_vercel/image`.
- A configured provider can supply `baseURL`.
- Provider base URLs containing a `{src}` token are handled as source templates by the builder.

Do not assume an arbitrary third-party CDN understands Resux query names. A custom base URL/provider must match the transformation contract expected by that service.

## Transformation bounds

The built-in server path validates image transformation inputs. A value you supply explicitly is honoured exactly or refused with a `400` and a message naming the value and the accepted set. It is never clamped into range and never replaced by a default, so an answer that comes back `200` is the transform you asked for. Defaults apply only when the value is absent.

| parameter | accepted |
| --- | --- |
| `w` / `width` | `1`-`8192` |
| `h` / `height` | `1`-`8192` |
| `q` / `quality` | `1`-`100` |
| `fit` / `mode` | `cover`, `contain`, `fill`, `inside`, `outside` |
| `f` / `format` | `webp`, `avif`, `png`, `jpeg`, `gif` |
| `cache` / `c` | seconds (`86400`), a duration (`30m`, `12h`, `7d`), or `true`/`false` |

The `cache` value sets the lifetime of the media response itself, on the transform endpoint as well as on the generated one:

- `false`, `0` or `off` answers `cache-control: no-store`.
- A number of seconds or a duration answers `public, max-age=<seconds>`, so `cache=3600` answers `max-age=3600` and `cache=7d` answers `max-age=604800`.
- `true` uses the framework's one-day default.
- Absent, the endpoint keeps its default: a year-long `immutable` for a transformed response, one day otherwise.

One case overrides whatever `cache` asks for: a fetch that carried a credential, meaning the visitor's own cookie or the deployment's automation bypass secret, is answered `cache-control: no-store` with `x-resux-cache: bypass`, and nothing is written to the generated-media cache. The bytes such a fetch produced belong to one visitor, while the transform URL is the same for everyone. [Images on a deployment that requires a login](./protected-deployments.md#what-a-credentialed-answer-is-not-allowed-to-do) has the reason and what it costs.

A response served from the generated-media cache answers the value the request asks for, not the lifetime left on the stored entry: a URL stored with a one-hour lifetime answers `cache=7d` on the hit with `public, max-age=604800` and `x-resux-cache: hit`. The stored entry keeps its own expiry, so the file can be regenerated before that max-age is up; the URL is keyed by the transform, so a regenerated file is the same transform.

A fallback served instead of a failed transform keeps its own short lifetime, described under [Images](./images.md).

Three cases are refused rather than resolved:

- A value outside the accepted set, such as `w=99999` or `fit=coverr`.
- Both names of a pair carrying two different values, such as `f=png&format=webp`.
- A query key one keystroke away from a reserved key, such as `qulity=80`, which answers with a suggestion instead of silently becoming a no-op modifier.

Every refusal carries `cache-control: no-store`, so a shared cache cannot keep serving a bad answer after the URL is fixed. Query keys that are not reserved are passed through as provider modifiers, unchanged.

The renderer applies the same rule at build time. A template whose media props can never be honoured, such as `format="tiff"`, `fit="coverr"` or `width="99999"`, fails the build. A value that still works but is quietly adjusted, such as a non-integer width that gets rounded or a `densities` entry that gets dropped, prints a warning and builds.

The implementation uses `sharp` for real image transformations. When a requested transform cannot be performed, Resux refuses rather than silently claiming that an untouched original satisfies the requested output.

## Sharp deployment requirement

If your production path uses Resux image transformation, install a Sharp build compatible with the deployment OS/architecture. A development machine's native package result is not proof that a serverless/edge deployment has the same binary support.

Test the production target declared in your Resux deployment configuration.

A deploy that recorded image use but carries none of the optimizer's packages warns and names them, and says to add them as direct dependencies of the app or to set `public-hoist-pattern[]` entries for them in `.npmrc`. Every request that asks for a transform - a width, a height, a quality or a format - then answers `501` (an image that names a `fallback` gets the fallback bytes instead), a request that asks for none is served unchanged with the source bytes, and an app whose image URLs are built for another provider never reaches the endpoint.

## Cache input

The cache option accepts:

```ts
type ResuxImageCacheInput =
  | boolean
  | string
  | number
  | {
      maxAge?: number | string
      expiresIn?: number | string
      ttl?: number | string
    }
```

Duration strings used by the current media path include values such as:

```txt
30m
12h
7d
2w
```

Generated image cache metadata can record the transform key, creation/expiry timestamps, source, generated path, modifier settings, and source-file modification details where available.

Generated caches are build/runtime artifacts; do not commit them unless your deployment process explicitly treats them as deployable artifacts.

## Stateless serverless cache behavior

Starting with Resux `0.3.10`, cached generated image and video URLs are safe on stateless serverless runtimes such as Vercel, AWS Lambda, and Netlify-style functions.

A deployed function filesystem must not be treated as a writable persistent media cache. On those runtimes, Resux keeps the public hashed generated-media URL contract but internally routes cached generated requests through the stateless `/__resux/image` or `/__resux/video` transform handler. The requested cache duration is then expressed in browser/shared-cache headers, including provider-specific CDN headers where supported.

For example, `cache="7d"` results in a seven-day public/shared-cache TTL for a successful generated response rather than trying to create a persistent generated file under the deployed application directory. `cache: true` uses the framework's one-day default cache lifetime; numeric values are seconds, and duration strings such as `30m`, `12h`, `7d`, and `2w` are converted to positive TTLs.

Resux emits the requested TTL in these headers for successful stateless generated-media responses:

```txt
Cache-Control: public, max-age=<seconds>, s-maxage=<seconds>
X-Resux-Cache: stateless
CDN-Cache-Control: public, max-age=<seconds>
Vercel-CDN-Cache-Control: public, max-age=<seconds>
```

`X-Resux-Cache` says where the response came from:

| Value | Meaning |
| --- | --- |
| `hit` | Served from the generated-media cache on disk; `max-age` is the time left on the stored entry. |
| `miss` | A cache lifetime was requested and nothing was stored yet, so the response was generated now and stored. |
| `bypass` | No cache lifetime was requested, or the fetch carried a credential, so nothing is stored and the response is `no-store`. |
| `stateless` | Generated on a stateless serverless runtime with no writable media cache; the requested lifetime is expressed in the cache headers instead. |

`Cache-Control` and `X-Resux-Cache` describe the general Resux response behavior. `CDN-Cache-Control` and `Vercel-CDN-Cache-Control` are provider-specific cache hints and only affect deployments that recognize them; `Vercel-CDN-Cache-Control` is intended for Vercel. Other providers may ignore unsupported CDN-specific headers.

Do not add app-level scripts that copy, write, or patch generated media into a Vercel function's `public` directory. If serverless generated media fails because of filesystem writes, fix or upgrade the framework runtime instead.

Static, unchanged files are a different case: keep them in `public/` or dedicated object/CDN storage and let the hosting platform serve them directly. Only use the generated transform endpoints when you actually need resizing, reformatting, quality changes, or video transformation.

## Remote-source security

`/__resux/image` can cause server-side network access for remote inputs. This is a security boundary, not just a performance feature. Remote sources are fetched through the framework's outbound guard ([Outbound fetches](/guide/security-caching#outbound-fetches)): the address is resolved and refused if it is private, the connection goes to the address that was checked, and every redirect is checked again. An image source is capped at 32 MiB, and a body over the cap is a refusal with a message rather than a partial file.

Production guidance:

- allow only trusted remote origins at the application/reverse-proxy layer;
- block private-network/metadata endpoints from user-controlled URLs;
- enforce request and response size limits;
- enforce timeouts;
- never put credentials in image source URLs;
- apply CDN caching for public high-volume transformed assets;
- validate provider base URLs and CSP/network policies.

The guard is the framework's own control; it does not replace the infrastructure-level ones in that list.

## Performance checklist

- Declare width and height.
- Use `sizes` that matches layout.
- Prefer modern formats only when your transform/deployment path supports them.
- Tune quality visually; do not automatically set 100.
- Keep LCP images eager/high priority; lazy-load below-the-fold media.
- Cache immutable transformations for long periods when source versioning makes that safe.
- Avoid transforming the same source into excessive near-identical widths.
- Put public immutable transformed output behind a CDN where appropriate.
- Serve unchanged static images/video directly instead of sending them through a transformation function.
- On serverless, rely on CDN/shared-cache headers rather than runtime filesystem persistence.

## Related

- [Images](./images.md)
- [Responsive Images](./responsive-images.md)
- [Video](./video.md)
- [Security and Caching](/guide/security-caching)
