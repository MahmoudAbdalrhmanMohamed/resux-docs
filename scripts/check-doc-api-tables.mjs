#!/usr/bin/env node
// Checks the API names the reference tables claim against the package that ships them.
//
// The import statements in the docs are already covered: every one of them resolves against the published package.
// The gap is a name written in a table cell rather than in an import, which is how `resuxjs/runtime/router` came to
// claim seven helpers when the subpath exports three - a reader following that row got an import failure, and no
// check noticed because nothing parsed the tables.
//
// So this parses them. A table row whose first cell is a backticked import specifier is a claim about that entry: every
// other backticked identifier in the row has to be exported by it, or be listed in the allowlist with a reason. The
// failure names the page, the line, the entry, and the nearest name the entry does export, so the fix is visible in
// the CI log.
//
// Usage: node scripts/check-doc-api-tables.mjs [--docs-root <dir>]
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { directoryFiles, fetchPublishedPackage, parseEntryExports, publicEntryTargets, singleLine } from './check-api-surface.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pinFile = path.join(repoRoot, 'scripts', 'framework-api-version.json')
const allowlistFile = path.join(repoRoot, 'scripts', 'doc-api-name-allowlist.json')

// Only pages that describe an API surface. A table of CSS properties or HTTP headers is not a claim about an export.
const scannedRoots = ['docs/reference', 'docs/guide', 'docs/media', 'docs/components', 'docs/fonts', 'docs/icons']

/** Identifiers that look like something you would import, as opposed to a filename, an option or a CSS property. */
const apiName = /^[A-Za-z_$][A-Za-z0-9_$]*$/

function looksLikeApiName(name) {
  if (!apiName.test(name) || name.length < 3) return false
  if (/^(use|define|create|render|resolve|read|get|set|is|has|should|can|normalize|navigate|preload|execute|with|to|from)[A-Z_]/.test(name)) return true
  // PascalCase: two humps or more, so `Map` and `Set` are excluded by the length check above but `ResuxApp` is not.
  return /^[A-Z][a-z0-9]+[A-Z]/.test(name)
}

/** Distance between two names, capped, used only to suggest a near miss. */
function distance(left, right) {
  const rows = left.length + 1
  const columns = right.length + 1
  const grid = Array.from({ length: rows }, (_, row) => [row, ...Array(columns - 1).fill(0)])
  for (let column = 1; column < columns; column += 1) grid[0][column] = column
  for (let row = 1; row < rows; row += 1) {
    for (let column = 1; column < columns; column += 1) {
      const substitution = grid[row - 1][column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1)
      grid[row][column] = Math.min(grid[row - 1][column] + 1, grid[row][column - 1] + 1, substitution)
    }
  }
  return grid[rows - 1][columns - 1]
}

function nearest(name, candidates) {
  let best = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const candidate of candidates) {
    const current = distance(name.toLowerCase(), candidate.toLowerCase())
    if (current < bestDistance) {
      bestDistance = current
      best = candidate
    }
  }
  return bestDistance <= Math.max(2, Math.floor(name.length / 3)) ? best : null
}

function markdownFiles(root) {
  const absolute = path.join(repoRoot, root)
  const found = []
  const walk = (directory) => {
    let entries
    try {
      entries = readdirSync(directory)
    } catch {
      return
    }
    for (const entry of entries) {
      const full = path.join(directory, entry)
      if (statSync(full).isDirectory()) walk(full)
      else if (entry.endsWith('.md')) found.push(full)
    }
  }
  walk(absolute)
  return found
}

/**
 * Table rows that make an API claim: `| `resuxjs/x` | ... `name` ... |`. Returns the specifier, the names, and the line.
 */
export function tableClaims(markdown) {
  const claims = []
  const lines = markdown.split(/\r?\n/)
  lines.forEach((line, index) => {
    if (!line.trim().startsWith('|')) return
    const cells = line.split('|').slice(1, -1).map((cell) => cell.trim())
    if (cells.length < 2) return
    const specifier = /^`([^`]+)`$/.exec(cells[0])
    if (!specifier || !specifier[1].startsWith('resuxjs')) return
    const names = []
    for (const cell of cells.slice(1)) {
      for (const match of cell.matchAll(/`([^`]+)`/g)) {
        const name = match[1].trim()
        if (looksLikeApiName(name)) names.push(name)
      }
    }
    if (names.length > 0) claims.push({ specifier: specifier[1], names, line: index + 1 })
  })
  return claims
}

async function main() {
  const rootIndex = process.argv.indexOf('--docs-root')
  const docsRoot = rootIndex === -1 ? repoRoot : path.resolve(process.argv[rootIndex + 1])
  const pin = JSON.parse(readFileSync(pinFile, 'utf8'))
  const version = process.env.RESUX_API_VERSION || pin.version
  const surfaceRoot = process.env.RESUX_API_ROOT
  const source = surfaceRoot
    ? { packageJson: JSON.parse(directoryFiles(surfaceRoot).read('package.json')), files: directoryFiles(surfaceRoot) }
    : await fetchPublishedPackage(pin.package, version)

  const targets = publicEntryTargets(source.packageJson)
  const exportsByEntry = new Map()
  for (const [specifier, target] of targets) {
    exportsByEntry.set(specifier, new Set(parseEntryExports(source.files.read(target))))
  }

  const allowlist = JSON.parse(readFileSync(allowlistFile, 'utf8'))
  const allowed = new Map(Object.entries(allowlist.names ?? {}).map(([name, reason]) => [name, reason]))

  const failures = []
  let checked = 0
  for (const root of scannedRoots) {
    for (const file of markdownFiles(root)) {
      const relative = path.relative(repoRoot, file)
      const text = readFileSync(file, 'utf8')
      for (const claim of tableClaims(text)) {
        const exported = exportsByEntry.get(claim.specifier)
        if (!exported) {
          failures.push(`${relative}:${claim.line} claims \`${claim.specifier}\`, which is not an entry point of ${pin.package}`)
          continue
        }
        for (const name of claim.names) {
          checked += 1
          if (exported.has(name)) continue
          // A Web or JavaScript platform type named in a cell (`ReadableStream`, `AbortSignal`) is not a claim that the
          // entry exports it, so the runtime's own globals are not failures.
          if (name in globalThis) continue
          if (allowed.has(name)) continue
          const suggestion = nearest(name, [...exported])
          const provided = [...exported].sort().map((entry) => `\`${entry}\``).join(', ')
          failures.push(
            `${relative}:${claim.line} says \`${claim.specifier}\` provides \`${name}\`, and it does not. `
            + (suggestion ? `Nearest export on that entry: \`${suggestion}\`.` : `That entry exports: ${provided}.`)
            + ' If the name is internal, add it to scripts/doc-api-name-allowlist.json with a one-line reason.'
          )
        }
      }
    }
  }

  if (failures.length > 0) {
    console.error(`Doc API table check failed against ${pin.package}@${version}:`)
    for (const failure of failures) console.error(singleLine(`  - ${failure}`))
    process.exitCode = 1
    return
  }
  console.log(`Doc API table check OK against ${pin.package}@${version}: ${checked} documented names across the reference tables are exported by the entry the row names.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
}
