// The site states which release is current and prints install snippets that name it. Those numbers
// were typed into the pages, so they went stale in silence: the home page said 1.8.7 while npm served
// 1.11.1, and every deploy stayed green because nothing compared the page to the registry. The build
// now reads the version from the npm registry, so a page cannot name a release npm is not serving.
//
// The registry is the source rather than a version field in this repository: this repository does not
// depend on resuxjs, so a field here would be one more literal to keep in step, and the number a
// reader gets from `npm install resuxjs` is the one the page has to match. If the registry cannot be
// read the build fails, because the only alternative is printing a number nobody verified.
const registry = 'https://registry.npmjs.org'
const fetchTimeoutMs = 20_000
const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

/** A version string safe to print, and one the registry could actually have published. */
export function assertStableVersion(value, label) {
  if (typeof value !== 'string' || !stableVersion.test(value)) {
    throw new Error(`${label} is not a stable semver version: ${String(value)}`)
  }
  return value
}

/** The version npm resolves for a package's `latest` tag. */
export async function fetchLatestVersion(packageName, { fetchImpl = fetch, timeoutMs = fetchTimeoutMs } = {}) {
  const label = `${packageName}@latest`
  const url = `${registry}/${encodeURIComponent(packageName)}/latest`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetchImpl(url, {
      signal: controller.signal,
      headers: { accept: 'application/json' }
    })
    if (!response.ok) {
      throw new Error(`the npm registry answered HTTP ${response.status} for ${label} (${url})`)
    }
    const document = await response.json()
    return assertStableVersion(document && document.version, label)
  } finally {
    clearTimeout(timer)
  }
}

/**
 * The versions the pages print. `RESUX_DOCS_VERSION` exists for a build with no network (a laptop on a
 * train); it is not a fallback, it is a visible override that says so, and CI never sets it. The
 * published-pages check compares the built pages against the registry again, so an override that
 * reached CI would fail there rather than ship.
 */
export async function loadPublishedVersions(options = {}) {
  const override = process.env.RESUX_DOCS_VERSION
  if (override) {
    const version = assertStableVersion(override, 'RESUX_DOCS_VERSION')
    console.warn(
      `[docs] RESUX_DOCS_VERSION=${version} overrides the registry, so these pages print a version this build did not verify.`
    )
    return { resux: version, createResux: version }
  }

  try {
    const [resux, createResux] = await Promise.all([
      fetchLatestVersion('resuxjs', options),
      fetchLatestVersion('create-resuxjs', options)
    ])
    return { resux, createResux }
  } catch (error) {
    throw new Error(
      `the docs build could not read the published version, and it will not print one it could not verify: ${error && error.message ? error.message : error}`
    )
  }
}
