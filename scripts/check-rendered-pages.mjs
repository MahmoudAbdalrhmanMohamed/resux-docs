// A page that renders blank while the build passes is a broken page, and nothing in the build says so:
// VitePress catches an exception thrown during the server render, logs it, and writes the page anyway.
// guide/state did exactly that - title, edit link and pager, no content - and shipped that way.
//
// This reads the built pages and fails when the page content container came out empty. It names the
// page, the source it came from and how much text survived, so the next person does not have to
// rediscover that the cause was a template expression in the page rather than anything in the build.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

const distDir = path.resolve(process.argv[2] ?? 'docs/.vitepress/dist')
const docsDir = path.resolve(process.argv[3] ?? 'docs')
// Every page in the docs carries at least a paragraph; the shortest real page has over a thousand
// characters of text. Anything under this is a page whose body did not render.
const minimumTextCharacters = 200
// Files that are not pages: GitHub Pages' 404 and a search-engine verification stub.
const notPages = new Set(['404.html'])

function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else if (entry.endsWith('.html')) out.push(full)
  }
  return out
}

/** The text inside the element whose class contains vp-doc, found by walking div nesting rather than a regex. */
function contentText(html) {
  const marker = html.indexOf('class="vp-doc')
  if (marker < 0) return null
  const start = html.lastIndexOf('<', marker)
  const divTag = /<(\/?)div\b/g
  divTag.lastIndex = start
  let depth = 0
  let match
  while ((match = divTag.exec(html)) !== null) {
    if (match[1] === '') depth += 1
    else {
      depth -= 1
      if (depth === 0) {
        const inner = html.slice(start, match.index + match[0].length)
        return inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
      }
    }
  }
  return null
}

/** docs/guide/state.html -> docs/guide/state.md, so the failure points at the file to fix. */
function sourceFor(pageFile) {
  const relative = path.relative(distDir, pageFile)
  const withoutHtml = relative.replace(/index\.html$/, '').replace(/\.html$/, '')
  return path.join(path.relative(process.cwd(), docsDir), `${withoutHtml}.md`)
}

const failures = []
let checked = 0
for (const pageFile of walk(distDir).sort()) {
  const relative = path.relative(distDir, pageFile)
  if (notPages.has(relative) || path.basename(relative).startsWith('google')) continue
  // The trailing-slash copy of a page is the same render as the flat file; report the flat one only.
  if (relative.endsWith(`${path.sep}index.html`)) continue
  const html = readFileSync(pageFile, 'utf8')
  const text = contentText(html)
  checked += 1
  if (text === null) {
    failures.push(`${path.relative(process.cwd(), pageFile)} (from ${sourceFor(pageFile)}): the page has no content container at all`)
    continue
  }
  if (text.length < minimumTextCharacters) {
    failures.push(
      `${path.relative(process.cwd(), pageFile)} (from ${sourceFor(pageFile)}): the content container rendered ${text.length} characters of text, under the ${minimumTextCharacters} a real page carries`
    )
  }
}

if (failures.length > 0) {
  console.error(`[check-rendered-pages] ${failures.length} of ${checked} pages rendered without their content:`)
  for (const failure of failures) console.error(`  ${failure}`)
  console.error(
    'A page that renders blank while the build passes is a broken page. Look for an exception during the server render in the build log - a template expression in the markdown is the usual cause - rather than in the layout.'
  )
  process.exit(1)
}

console.log(`[check-rendered-pages] ${checked} pages rendered their content`)
