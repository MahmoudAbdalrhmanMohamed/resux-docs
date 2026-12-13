// The pages name the release through placeholders the build fills from the npm registry. This reads
// the built pages, which are what the Pages workflow uploads, and compares them with the registry
// again. A page that names a version npm is not serving, or a placeholder that reached the output,
// fails here instead of publishing. That check is the point: the site said 1.8.7 through four
// releases while every deploy was green, because nothing ever compared the page to the registry.
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fetchLatestVersion } from '../docs/.vitepress/published-versions.mjs'
import { htmlFiles } from './lib/html-pages.mjs'

const dist = path.resolve('docs/.vitepress/dist')

/** Each page, and the strings it has to carry once the version is filled in. */
const pageClaims = {
  'index.html': (versions) => [`Current release: ${versions.resux}`, `create-resuxjs@${versions.createResux}`],
  'guide/getting-started.html': (versions) => [versions.resux, `create-resuxjs@${versions.createResux}`],
  'reference/status.html': (versions) => [versions.resux, `create-resuxjs@${versions.createResux}`],
  'reference/release.html': (versions) => [`resuxjs@${versions.resux}`]
}

// The registry, always: this check exists to compare the site with what npm serves, so it must not
// follow the build's offline override. A run that sets one is a run whose pages nobody compared.
if (process.env.RESUX_DOCS_VERSION) {
  console.error(
    '[published-version] RESUX_DOCS_VERSION is set, so the build printed a version it did not read from the registry; unset it to check the site against what npm serves'
  )
  process.exit(1)
}

const versions = {
  resux: await fetchLatestVersion('resuxjs'),
  createResux: await fetchLatestVersion('create-resuxjs')
}
let problems = 0

for (const [page, claims] of Object.entries(pageClaims)) {
  let html
  try {
    html = await readFile(path.join(dist, page), 'utf8')
  } catch {
    problems += 1
    console.error(`[published-version] ${page} is missing from the build`)
    continue
  }
  for (const claim of claims(versions)) {
    if (!html.includes(claim)) {
      problems += 1
      console.error(`[published-version] ${page} does not say "${claim}"`)
    }
  }
}

for await (const file of htmlFiles(dist)) {
  const html = await readFile(file, 'utf8')
  const leftover = html.match(/%%[A-Z0-9_]+%%/)
  if (leftover) {
    problems += 1
    console.error(
      `[published-version] ${path.relative(dist, file).split(path.sep).join('/')} still contains ${leftover[0]}`
    )
  }
}

if (problems > 0) {
  console.error(
    `[published-version] ${problems} problem(s); the site has to name resuxjs@${versions.resux} and create-resuxjs@${versions.createResux}, which is what npm serves`
  )
  process.exit(1)
}

console.log(
  `[published-version] the built pages name resuxjs@${versions.resux} and create-resuxjs@${versions.createResux}, matching the npm registry, and no placeholder reached the output`
)
