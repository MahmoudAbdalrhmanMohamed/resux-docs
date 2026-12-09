import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { gunzipSync } from 'node:zlib'

/**
 * The documentation makes claims about the published package: which composables the root
 * entry exports, that those names are interchangeable with `resuxjs/runtime` in browser
 * code, that three of them are not in the client runtime, and how many `Rx*` components
 * `resuxjs/ui` ships. Nothing checked those claims against the package itself, so they
 * went stale twice (#119: eight root composables described as subpath-only, and a
 * component count of 23 for 24 shipped components).
 *
 * This check downloads the published tarball from the npm registry, reads it in memory,
 * and verifies the claims the reference pages make about it: the value exports of every
 * public entry point, the client runtime's exports, and the component count. Nothing is
 * written to disk and no child process runs, so a compromised registry response can only
 * make the check fail, not change the machine.
 *
 * The artifact is read instead of the framework source because the artifact is what a
 * reader installs: the exports map, the entry files and the shipped symbol list are all
 * the package's, not the source tree's.
 */

const docsRoot = path.resolve('docs')
const pinFile = path.resolve('scripts/framework-api-version.json')
const registry = 'https://registry.npmjs.org'
const maxTarballBytes = 64 * 1024 * 1024
const fetchTimeoutMs = 30_000

const rxComponentMarker = '`Rx*` components'
const interchangeabilityMarker = 'are exported from both the root entry and'
const clientExclusionMarker = 'are not in the client runtime'
const i18nOnlyNames = ['useI18n', 'useLocalePath', 'useSwitchLocalePath']

/** Text safe to print: a response can carry newlines that would forge log lines. */
export function singleLine(value) {
  let output = ''
  for (const character of String(value)) {
    output += character === '\n' || character === '\r' ? ' ' : character
  }
  return output
}

function isSpace(character) {
  return character === ' ' || character === '\n' || character === '\t' || character === '\r'
}

function isIdentifierStart(character) {
  return character !== undefined && (character === '_' || character === '$' || /[A-Za-z]/.test(character))
}

function isIdentifierPart(character) {
  return character !== undefined && (isIdentifierStart(character) || /\d/.test(character))
}

function isDigit(character) {
  return character !== undefined && /\d/.test(character)
}

function isLetter(character) {
  return character !== undefined && /[A-Za-z]/.test(character)
}

function readIdentifier(source, start) {
  if (!isIdentifierStart(source[start])) return ''
  let end = start
  while (end < source.length && isIdentifierPart(source[end])) end += 1
  return source.slice(start, end)
}

/** The inner text of every `export { ... }` block in a built entry file. */
export function exportBlocks(source) {
  const blocks = []
  let cursor = 0
  while (cursor < source.length) {
    const at = source.indexOf('export', cursor)
    if (at === -1) break
    let next = at + 'export'.length
    while (next < source.length && isSpace(source[next])) next += 1
    if (source[next] !== '{') {
      cursor = next
      continue
    }
    const close = source.indexOf('}', next)
    if (close === -1) break
    blocks.push(source.slice(next + 1, close))
    cursor = close + 1
  }
  return blocks
}

/**
 * Value export names of one built entry file. Type-only declarations are not exports at
 * run time, and `x as default` is the default export rather than a named one.
 */
export function parseEntryExports(source) {
  const names = new Set()
  for (const block of exportBlocks(source)) {
    for (const entry of block.split(',')) {
      const trimmed = entry.trim()
      if (!trimmed) continue
      const asIndex = trimmed.indexOf(' as ')
      const exported = (asIndex === -1 ? trimmed : trimmed.slice(asIndex + ' as '.length)).trim()
      if (exported && exported !== 'default') names.add(exported)
    }
  }
  return names
}

/** The name an `export function|const|let|var|class` declaration at this offset declares. */
function declaredNameAt(source, at) {
  const keywords = ['function', 'const', 'let', 'var', 'class']
  const modifiers = ['async ', 'declare ', 'default ']
  let index = at + 'export '.length
  for (const modifier of modifiers) {
    if (source.startsWith(modifier, index)) index += modifier.length
  }
  for (const keyword of keywords) {
    if (!source.startsWith(keyword, index)) continue
    let nameStart = index + keyword.length
    while (nameStart < source.length && isSpace(source[nameStart])) nameStart += 1
    return readIdentifier(source, nameStart)
  }
  return ''
}

/** Names declared with `export function|const|let|var|class` in a source file. */
export function collectDeclaredExports(source, names = new Set()) {
  let cursor = 0
  while (cursor < source.length) {
    const at = source.indexOf('export ', cursor)
    if (at === -1) break
    const name = declaredNameAt(source, at)
    if (name) names.add(name)
    cursor = at + 'export '.length
  }
  return names
}

/** The runtime file behind every public specifier in an exports map. */
export function publicEntryTargets(packageJson) {
  const targets = new Map()
  for (const [key, value] of Object.entries(packageJson.exports ?? {})) {
    if (key === './package.json') continue
    const target = typeof value === 'string' ? value : value.import ?? value.default ?? value.types
    if (typeof target !== 'string') continue
    const specifier = key === '.' ? packageJson.name : `${packageJson.name}/${key.slice(2)}`
    targets.set(specifier, target.startsWith('./') ? target.slice(2) : target)
  }
  return targets
}

function readTarString(header, start, length) {
  const slice = header.subarray(start, start + length)
  const end = slice.indexOf(0)
  return (end === -1 ? slice : slice.subarray(0, end)).toString('utf8').trim()
}

/** The regular files of a gzipped tarball, read in memory and keyed by their path in the archive. */
export function readTarGz(buffer, { maxBytes = maxTarballBytes } = {}) {
  let archive
  try {
    archive = gunzipSync(buffer, { maxOutputLength: maxBytes })
  } catch (error) {
    throw new Error(`the tarball did not decompress within ${maxBytes} bytes: ${error.message}`)
  }
  const entries = new Map()
  let offset = 0
  while (offset + 512 <= archive.length) {
    const header = archive.subarray(offset, offset + 512)
    const name = readTarString(header, 0, 100)
    if (!name) break
    const prefix = readTarString(header, 345, 155)
    const size = Number.parseInt(readTarString(header, 124, 12), 8) || 0
    const type = String.fromCodePoint(header[156] || 48)
    const dataStart = offset + 512
    if (type === '0' || type === '\u0000') {
      entries.set(prefix ? `${prefix}/${name}` : name, archive.subarray(dataStart, dataStart + size))
    }
    offset = dataStart + Math.ceil(size / 512) * 512
  }
  return entries
}

export function verifyIntegrity(buffer, integrity, label) {
  const expected = typeof integrity === 'string' ? integrity.split('-')[1] : undefined
  if (!expected) throw new Error(`the registry published no sha512 integrity for ${label}`)
  const actual = createHash('sha512').update(buffer).digest('base64')
  if (actual !== expected) {
    throw new Error(`the downloaded ${label} does not match the registry's sha512 integrity`)
  }
}

function tarballFiles(entries, label) {
  return {
    read(relativePath) {
      const entry = entries.get(`package/${relativePath}`)
      if (!entry) throw new Error(`${relativePath} is not in the ${label} tarball.`)
      return entry.toString('utf8')
    },
    list(directory) {
      const prefix = `package/${directory}/`
      return [...entries.keys()]
        .filter((key) => key.startsWith(prefix) && !key.slice(prefix.length).includes('/'))
        .map((key) => key.slice(prefix.length))
    }
  }
}

export function directoryFiles(root) {
  const resolvedRoot = realpathSync(path.resolve(root))
  const resolveInside = (relativePath) => {
    // realpath first, so a symlink inside the checkout cannot point a read outside it.
    const absolute = realpathSync(path.resolve(resolvedRoot, relativePath))
    if (absolute !== resolvedRoot && !absolute.startsWith(`${resolvedRoot}${path.sep}`)) {
      throw new Error(`${relativePath} resolves outside ${resolvedRoot}.`)
    }
    return absolute
  }
  return {
    read(relativePath) {
      return readFileSync(resolveInside(relativePath), 'utf8')
    },
    list(directory) {
      return readdirSync(resolveInside(directory)).filter((entry) => entry.endsWith('.js'))
    }
  }
}

/** Every public specifier of the package mapped to the value exports its entry file declares. */
export function readSurface(files, packageJson) {
  const surface = new Map()
  for (const [specifier, target] of publicEntryTargets(packageJson)) {
    surface.set(specifier, parseEntryExports(files.read(target)))
  }
  return surface
}

/** The source text a `part-*.js` file carries inside its `String.raw` template. */
export function readClientPartSource(fileText) {
  const marker = 'String.raw`'
  const start = fileText.indexOf(marker)
  if (start === -1) return ''
  const bodyStart = start + marker.length
  const end = fileText.lastIndexOf('`')
  if (end <= bodyStart) return ''
  return fileText.slice(bodyStart, end)
}

/** The names the browser client runtime exports, read from the parts the package ships. */
export function readClientRuntimeExports(files, packageJson, packageName) {
  const runtimeTarget = publicEntryTargets(packageJson).get(`${packageName}/runtime`)
  if (!runtimeTarget) {
    throw new Error(`${packageName}/runtime is no longer a public entry point.`)
  }
  const directory = path.posix.join(path.posix.dirname(runtimeTarget), 'client-source')
  const parts = files
    .list(directory)
    .filter((entry) => entry.startsWith('part-') && entry.endsWith('.js'))
    .sort()
  if (parts.length === 0) {
    throw new Error(
      `The package no longer ships the client runtime source in ${directory}, so the browser half of the interchangeability claim cannot be checked.`
    )
  }
  const names = new Set()
  for (const part of parts) {
    const source = readClientPartSource(files.read(`${directory}/${part}`))
    collectDeclaredExports(source, names)
    for (const name of parseEntryExports(source)) names.add(name)
  }
  return names
}

function lastIntegerBefore(text) {
  let end = text.length
  while (end > 0 && !isDigit(text[end - 1])) end -= 1
  let start = end
  while (start > 0 && isDigit(text[start - 1])) start -= 1
  if (start === end) return null
  return Number(text.slice(start, end))
}

function firstBacktickedIdentifier(text) {
  const open = text.indexOf('`')
  if (open === -1) return null
  const close = text.indexOf('`', open + 1)
  if (close === -1) return null
  const candidate = text.slice(open + 1, close)
  return readIdentifier(candidate, 0) === candidate ? candidate : null
}

/** The `N ... Rx* components (including `RxName`)` sentences a page states. */
export function extractRxComponentClaims(markdown) {
  const claims = []
  let index = markdown.indexOf(rxComponentMarker)
  while (index !== -1) {
    const count = lastIntegerBefore(markdown.slice(Math.max(0, index - 40), index))
    const example = firstBacktickedIdentifier(markdown.slice(index + rxComponentMarker.length, index + 160))
    claims.push({ count, example })
    index = markdown.indexOf(rxComponentMarker, index + rxComponentMarker.length)
  }
  return claims
}

function identifiersBefore(markdown, marker, paragraphBreak) {
  const markerIndex = markdown.indexOf(marker)
  if (markerIndex === -1) return null
  const breakIndex = markdown.lastIndexOf(paragraphBreak, markerIndex)
  const start = breakIndex === -1 ? 0 : breakIndex + paragraphBreak.length
  const names = []
  let index = markdown.indexOf('`', start)
  while (index !== -1 && index < markerIndex) {
    const close = markdown.indexOf('`', index + 1)
    if (close === -1 || close > markerIndex) break
    const candidate = markdown.slice(index + 1, close)
    if (candidate && readIdentifier(candidate, 0) === candidate && !names.includes(candidate)) {
      names.push(candidate)
    }
    index = markdown.indexOf('`', close + 1)
  }
  return names
}

/**
 * The identifiers the api-index lists as exported from both the root entry and
 * `resuxjs/runtime`. Only the clause before the marker is read, because the rest of the
 * paragraph names other things (config keys, compiler rewrites, the specifier itself).
 */
export function extractInterchangeableNames(markdown) {
  return identifiersBefore(markdown, interchangeabilityMarker, '\n\n')
}

/** The identifiers a page says are not in the client runtime. */
export function extractClientRuntimeExclusions(markdown) {
  return identifiersBefore(markdown, clientExclusionMarker, '\n')
}

function verifyComponentClaims(packageName, surface, rxClaims) {
  const failures = []
  const ui = surface.get(`${packageName}/ui`)
  if (!ui) return [`${packageName}/ui is no longer a public entry point, so the component claims cannot be checked.`]
  const components = [...ui].filter((name) => /^Rx[A-Z]/.test(name))
  const aliased = new Set(components.filter((name) => ui.has(`Resux${name.slice(2)}`)))
  const unaliased = components.filter((name) => !aliased.has(name))

  for (const { file, claims } of rxClaims) {
    if (claims.length === 0) {
      failures.push(
        `${file} no longer states the component count this check verifies ("N public \`Rx*\` components (including \`RxName\`)"). Update the check if the wording changed on purpose.`
      )
      continue
    }
    for (const claim of claims) {
      if (claim.count !== components.length) {
        failures.push(
          `${file} states ${claim.count} public \`Rx*\` components; ${packageName}/ui exports ${components.length} (${components.join(', ')}).`
        )
      }
      if (!claim.example) {
        failures.push(`${file} states a component count without naming the component it includes.`)
      } else if (!components.includes(claim.example)) {
        failures.push(
          `${file} names \`${claim.example}\` as a public component; ${packageName}/ui does not export it.`
        )
      }
    }
    if (unaliased.length > 0) {
      failures.push(
        `${file} promises a matching \`Resux*\` alias for every component; ${packageName}/ui has no alias for ${unaliased.join(', ')}.`
      )
    }
  }
  return failures
}

function verifyEntryParity(packageName, surface) {
  const failures = []
  const root = surface.get(packageName)
  const runtime = surface.get(`${packageName}/runtime`)
  const i18n = surface.get(`${packageName}/i18n`)
  if (!root || !runtime) {
    return [`The published package no longer exports ${packageName} and ${packageName}/runtime.`]
  }

  const onlyRoot = [...root].filter((name) => !runtime.has(name))
  const onlyRuntime = [...runtime].filter((name) => !root.has(name))
  if (onlyRoot.length > 0 || onlyRuntime.length > 0) {
    failures.push(
      `The api-index says the root entry and \`${packageName}/runtime\` carry the same names. Only in the root entry: ${onlyRoot.join(', ') || 'none'}. Only in \`${packageName}/runtime\`: ${onlyRuntime.join(', ') || 'none'}.`
    )
  }

  for (const name of i18nOnlyNames) {
    if (root.has(name) || runtime.has(name)) {
      failures.push(
        `The api-index says \`${name}\` is not exported by the root entry or \`${packageName}/runtime\`; one of them exports it now.`
      )
    }
    if (!i18n?.has(name)) {
      failures.push(`The api-index says \`${name}\` comes from \`${packageName}/i18n\`; that entry no longer exports it.`)
    }
  }
  return failures
}

function verifyInterchangeability(packageName, surface, clientExports, interchangeable) {
  if (!interchangeable) {
    return [
      `The api-index no longer states which names are "exported from both the root entry and \`${packageName}/runtime\`". Update the check if the wording changed on purpose.`
    ]
  }
  if (interchangeable.names.length === 0) {
    return [
      `The api-index clause about names exported from both the root entry and \`${packageName}/runtime\` lists no identifiers, so the check would pass without verifying anything.`
    ]
  }

  const root = surface.get(packageName)
  const runtime = surface.get(`${packageName}/runtime`)
  const i18n = surface.get(`${packageName}/i18n`)
  const failures = []

  for (const name of interchangeable.names) {
    const reasons = []
    if (!clientExports.has(name)) reasons.push('the client runtime does not export it')
    if (!root.has(name) && !i18n?.has(name)) {
      reasons.push(`neither the root entry nor \`${packageName}/i18n\` exports it`)
    }
    if (root.has(name) && !runtime.has(name)) reasons.push(`\`${packageName}/runtime\` does not export it`)
    if (reasons.length > 0) {
      failures.push(
        `${interchangeable.file} lists \`${name}\` as interchangeable between the root entry and \`${packageName}/runtime\` in browser code: ${reasons.join('; ')}.`
      )
    }
  }
  return failures
}

function verifyClientRuntimeExclusions(clientExports, exclusions) {
  if (!exclusions) {
    return ['The api-index no longer states which names are not in the client runtime. Update the check if the wording changed on purpose.']
  }
  if (exclusions.names.length === 0) {
    return ['The api-index clause about names that are not in the client runtime lists no identifiers, so the check would pass without verifying anything.']
  }
  const failures = []
  for (const name of exclusions.names) {
    if (clientExports.has(name)) {
      failures.push(
        `${exclusions.file} says \`${name}\` is not in the client runtime; the client runtime exports it.`
      )
    }
  }
  return failures
}

export function verifyClaims({ packageName, surface, clientExports, rxClaims, interchangeable, exclusions }) {
  return [
    ...verifyComponentClaims(packageName, surface, rxClaims),
    ...verifyEntryParity(packageName, surface),
    ...verifyInterchangeability(packageName, surface, clientExports, interchangeable),
    ...verifyClientRuntimeExclusions(clientExports, exclusions)
  ]
}

/** A registry path resolved against the fixed registry origin, refused if it leaves it. */
export function registryUrl(pathname, label) {
  const url = new URL(pathname, registry)
  if (url.origin !== new URL(registry).origin) {
    throw new Error(`${label} resolves outside ${registry}, so the check refuses to download it`)
  }
  return url
}

/** A version the registry could have published, checked before it goes into a URL. */
export function assertVersion(value, label) {
  const allowed = new Set(['.', '-', '+'])
  const valid =
    typeof value === 'string' &&
    value.length > 0 &&
    isDigit(value[0]) &&
    [...value].every((character) => isDigit(character) || isLetter(character) || allowed.has(character))
  if (!valid) throw new Error(`${label} has no usable version: ${String(value)}`)
  return value
}

export async function fetchPublishedPackage(packageName, version, fetchImpl = fetch) {
  const label = `${packageName}@${version}`
  const signal = AbortSignal.timeout(fetchTimeoutMs)
  const encodedName = encodeURIComponent(packageName)
  const metadataUrl = registryUrl('/' + encodedName + '/' + encodeURIComponent(version), label)
  const metadataResponse = await fetchImpl(metadataUrl, { signal })
  if (!metadataResponse.ok) {
    throw new Error(`the npm registry returned HTTP ${metadataResponse.status} for ${label}`)
  }
  const metadata = await metadataResponse.json()
  const resolvedVersion = assertVersion(metadata.version, label)
  // The tarball URL is built from the registry origin, the package name and the validated
  // version, never read out of the manifest: a rewritten manifest cannot move the download.
  const bareName = packageName.slice(packageName.lastIndexOf('/') + 1)
  const tarballUrl = registryUrl(
    '/' + encodedName + '/-/' + encodeURIComponent(bareName + '-' + resolvedVersion) + '.tgz',
    label
  )
  const tarballResponse = await fetchImpl(tarballUrl, { signal })
  if (!tarballResponse.ok) {
    throw new Error(`the npm registry returned HTTP ${tarballResponse.status} for the ${label} tarball`)
  }
  const bytes = Buffer.from(await tarballResponse.arrayBuffer())
  verifyIntegrity(bytes, metadata.dist.integrity, label)
  const files = tarballFiles(readTarGz(bytes), label)
  return { packageJson: JSON.parse(files.read('package.json')), files }
}

function readDocs(relativePath) {
  return readFileSync(path.join(docsRoot, relativePath), 'utf8')
}

async function main() {
  const pin = JSON.parse(readFileSync(pinFile, 'utf8'))
  const packageName = pin.package
  const version = process.env.RESUX_API_VERSION || pin.version
  const surfaceRoot = process.env.RESUX_API_ROOT
  const source = surfaceRoot
    ? { packageJson: JSON.parse(directoryFiles(surfaceRoot).read('package.json')), files: directoryFiles(surfaceRoot) }
    : await fetchPublishedPackage(packageName, version)

  if (source.packageJson.name !== packageName) {
    throw new Error(`Expected to read ${packageName}, but the package read is ${source.packageJson.name}.`)
  }

  const surface = readSurface(source.files, source.packageJson)
  const clientExports = readClientRuntimeExports(source.files, source.packageJson, packageName)
  const apiIndex = 'docs/reference/api-index.md'
  const interchangeableNames = extractInterchangeableNames(readDocs('reference/api-index.md'))
  const exclusionNames = extractClientRuntimeExclusions(readDocs('reference/api-index.md'))

  const failures = verifyClaims({
    packageName,
    surface,
    clientExports,
    rxClaims: ['reference/api-index.md', 'guide/ui-animations.md'].map((relativePath) => ({
      file: `docs/${relativePath}`,
      claims: extractRxComponentClaims(readDocs(relativePath))
    })),
    interchangeable:
      interchangeableNames === null ? null : { file: apiIndex, names: interchangeableNames },
    exclusions: exclusionNames === null ? null : { file: apiIndex, names: exclusionNames }
  })

  if (failures.length > 0) {
    console.error(`API surface check failed against ${source.packageJson.name}@${source.packageJson.version}:`)
    for (const failure of failures) console.error(singleLine(`  - ${failure}`))
    process.exitCode = 1
    return
  }

  const components = [...(surface.get(`${packageName}/ui`) ?? [])].filter((name) => /^Rx[A-Z]/.test(name))
  const exportCount = [...surface.values()].reduce((total, names) => total + names.size, 0)
  console.log(singleLine(
    `API surface OK against ${source.packageJson.name}@${source.packageJson.version}: ${surface.size} public entry points, ${exportCount} value exports, ${clientExports.size} client runtime exports, ${components.length} \`Rx*\` components, ${interchangeableNames.length} names verified as interchangeable between the root entry and \`${packageName}/runtime\`, ${exclusionNames.length} names verified as absent from the client runtime.`
  ))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await main()
  } catch (error) {
    console.error(singleLine(`API surface check could not run: ${error.message}`))
    process.exitCode = 1
  }
}
