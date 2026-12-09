import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * The documentation makes claims about symbols and counts in the published package:
 * which composables the root entry exports, and how many `Rx*` components `resuxjs/ui`
 * ships. Nothing checked those claims against the package itself, so they went stale
 * twice (#119: eight root composables described as subpath-only, and a component count
 * of 23 for 24 shipped components).
 *
 * This check downloads the published package, reads the value exports of every public
 * entry point from its built entry files, and verifies the claims the reference pages
 * make about them. It reads the published artifact rather than the framework source
 * because the source is not what a reader installs.
 */

const docsRoot = path.resolve('docs')
const pinFile = path.resolve('scripts/framework-api-version.json')

const rxClaimPattern = /(\d+)\s+(?:public\s+)?`Rx\*`\s+components?\s+\(including\s+`([A-Za-z_$][\w$]*)`\)/g
const interchangeabilityMarker = 'are exported from both the root entry and'

/** Value export names of one built entry file. Type-only declarations are not exports at run time. */
export function parseEntryExports(source) {
  const names = new Set()
  for (const statement of source.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of statement[1].split(',')) {
      const trimmed = part.trim()
      if (!trimmed) continue
      const exported = trimmed.split(/\s+as\s+/).pop().trim()
      if (exported && exported !== 'default') names.add(exported)
    }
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
    targets.set(specifier, target)
  }
  return targets
}

/** Every public specifier of an unpacked package mapped to the value exports its entry file declares. */
export function readSurface(packageRoot) {
  const packageJson = JSON.parse(readFileSync(path.join(packageRoot, 'package.json'), 'utf8'))
  const surface = new Map()
  for (const [specifier, target] of publicEntryTargets(packageJson)) {
    const entryFile = path.join(packageRoot, target)
    if (!existsSync(entryFile)) {
      throw new Error(`${specifier} points at ${target}, which the package does not contain.`)
    }
    surface.set(specifier, parseEntryExports(readFileSync(entryFile, 'utf8')))
  }
  return { packageJson, surface }
}

/** The `N ... Rx* components (including `RxName`)` sentences a page states. */
export function extractRxComponentClaims(markdown) {
  const claims = []
  for (const match of markdown.matchAll(rxClaimPattern)) {
    claims.push({ count: Number(match[1]), example: match[2] })
  }
  return claims
}

/**
 * The identifiers the api-index lists as exported from both the root entry and
 * `resuxjs/runtime`. Only the clause before the marker is read, because the rest of the
 * paragraph names other things (config keys, compiler rewrites, the specifier itself).
 */
export function extractInterchangeableNames(markdown) {
  const markerIndex = markdown.indexOf(interchangeabilityMarker)
  if (markerIndex === -1) return null
  const paragraphBreak = markdown.lastIndexOf('\n\n', markerIndex)
  const start = paragraphBreak === -1 ? 0 : paragraphBreak + 2
  const names = []
  for (const match of markdown.slice(start, markerIndex).matchAll(/`([A-Za-z_$][\w$]*)`/g)) {
    if (!names.includes(match[1])) names.push(match[1])
  }
  return names
}

export function verifyClaims({ packageName, surface, rxClaims, interchangeable }) {
  const failures = []
  const root = surface.get(packageName)
  const runtime = surface.get(`${packageName}/runtime`)
  const i18n = surface.get(`${packageName}/i18n`)
  const ui = surface.get(`${packageName}/ui`)

  if (!root || !runtime || !ui) {
    throw new Error(
      `The published package no longer exports ${packageName}, ${packageName}/runtime and ${packageName}/ui, so the claims this check verifies cannot be read.`
    )
  }

  for (const { file, claims } of rxClaims) {
    if (claims.length === 0) {
      failures.push(
        `${file} no longer states the component count this check verifies ("N public \`Rx*\` components (including \`RxName\`)"). Update the check if the wording changed on purpose.`
      )
      continue
    }

    const components = [...ui].filter((name) => /^Rx[A-Z]/.test(name))
    for (const claim of claims) {
      if (claim.count !== components.length) {
        failures.push(
          `${file} states ${claim.count} public \`Rx*\` components; ${packageName}/ui exports ${components.length} (${components.join(', ')}).`
        )
      }
      if (!components.includes(claim.example)) {
        failures.push(
          `${file} names \`${claim.example}\` as a public component; ${packageName}/ui does not export it.`
        )
      }
    }

    const aliases = components.filter((name) => !ui.has(`Resux${name.slice(2)}`))
    if (aliases.length > 0) {
      failures.push(
        `${file} promises a matching \`Resux*\` alias for every component; ${packageName}/ui has no alias for ${aliases.join(', ')}.`
      )
    }
  }

  if (!interchangeable) {
    failures.push(
      `The api-index no longer states which names are "exported from both the root entry and \`${packageName}/runtime\`". Update the check if the wording changed on purpose.`
    )
    return failures
  }

  if (interchangeable.names.length === 0) {
    failures.push(
      `The api-index clause about names exported from both the root entry and \`${packageName}/runtime\` lists no identifiers, so the check would pass without verifying anything.`
    )
    return failures
  }

  for (const name of interchangeable.names) {
    // The i18n helpers are supplied by the optional module and reach the client runtime
    // through it, so the i18n entry is where the package exports them from.
    if (!root.has(name) && i18n?.has(name)) continue

    if (!root.has(name)) {
      failures.push(
        `${interchangeable.file} lists \`${name}\` as exported from the root entry; the published root entry does not export it.`
      )
      continue
    }

    if (!runtime.has(name)) {
      failures.push(
        `${interchangeable.file} lists \`${name}\` as exported from both the root entry and \`${packageName}/runtime\`; \`${packageName}/runtime\` does not export it.`
      )
    }
  }

  return failures
}

function downloadPublishedPackage({ directory, packageName, version }) {
  let report
  try {
    report = execFileSync('npm', ['pack', `${packageName}@${version}`, '--pack-destination', directory, '--json'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8'
    })
  } catch (error) {
    throw new Error(`npm could not download ${packageName}@${version}: ${describePackFailure(error)}`)
  }

  const tarball = JSON.parse(report)[0]?.filename
  if (!tarball || !existsSync(path.join(directory, tarball))) {
    throw new Error(`npm pack reported success but wrote no tarball for ${packageName}@${version}.`)
  }
  return path.join(directory, tarball)
}

function describePackFailure(error) {
  try {
    const parsed = JSON.parse(error.stdout ?? '')
    if (parsed?.error?.summary) return parsed.error.summary
  } catch {
    // npm printed something other than its JSON report; fall back to the plain streams.
  }
  return (error.stderr?.toString().trim() || error.message).split('\n')[0]
}

function main() {
  const pin = JSON.parse(readFileSync(pinFile, 'utf8'))
  const packageName = pin.package
  const version = process.env.RESUX_API_VERSION || pin.version
  const surfaceRoot = process.env.RESUX_API_ROOT
  let downloadDirectory
  let packageRoot = surfaceRoot ? path.resolve(surfaceRoot) : undefined

  try {
    if (!packageRoot) {
      downloadDirectory = mkdtempSync(path.join(os.tmpdir(), 'resux-api-surface-'))
      const tarball = downloadPublishedPackage({ directory: downloadDirectory, packageName, version })
      execFileSync('tar', ['-xzf', tarball, '-C', downloadDirectory], { stdio: 'inherit' })
      packageRoot = path.join(downloadDirectory, 'package')
    }

    const { packageJson, surface } = readSurface(packageRoot)
    if (packageJson.name !== packageName) {
      throw new Error(
        `Expected to read ${packageName}, but the package at ${packageRoot} is ${packageJson.name}.`
      )
    }

    const rxClaims = ['reference/api-index.md', 'guide/ui-animations.md'].map((relativePath) => ({
      file: `docs/${relativePath}`,
      claims: extractRxComponentClaims(readFileSync(path.join(docsRoot, relativePath), 'utf8'))
    }))

    const apiIndex = 'docs/reference/api-index.md'
    const names = extractInterchangeableNames(readFileSync(path.join(docsRoot, 'reference/api-index.md'), 'utf8'))
    const failures = verifyClaims({
      packageName,
      surface,
      rxClaims,
      interchangeable: names === null ? null : { file: apiIndex, names }
    })

    if (failures.length > 0) {
      console.error(`API surface check failed against ${packageJson.name}@${packageJson.version}:`)
      for (const failure of failures) {
        console.error(`  - ${failure}`)
      }
      process.exit(1)
    }

    const components = [...(surface.get(`${packageName}/ui`) ?? [])].filter((name) => /^Rx[A-Z]/.test(name))
    const exportCount = [...surface.values()].reduce((total, names) => total + names.size, 0)
    console.log(
      `API surface OK against ${packageJson.name}@${packageJson.version}: ${surface.size} public entry points, ${exportCount} value exports, ${components.length} \`Rx*\` components, ${names.length} names verified as exported from both the root entry and \`${packageName}/runtime\`.`
    )
  } catch (error) {
    console.error(`API surface check could not run: ${error.message}`)
    process.exit(1)
  } finally {
    if (downloadDirectory) {
      rmSync(downloadDirectory, { recursive: true, force: true })
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
}
