import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { htmlFiles } from './lib/html-pages.mjs'

const canonical = 'https://resux-docs.vercel.app/'
const hosts = new Map([
  ['pages', 'https://mahmoudabdalrhmanmohamed.github.io/resux-docs/'],
  ['vercel', canonical]
])
const site = hosts.get(process.argv[2])
assert.ok(site, 'Pass pages or vercel to select the build under test')
const dist = path.resolve('docs/.vitepress/dist')
const read = (file) => readFile(path.join(dist, file), 'utf8')
const base = new URL(site).pathname

const expected = new Set()
for await (const file of htmlFiles(dist)) {
  const name = path.relative(dist, file).replaceAll(path.sep, '/')
  if (name === '404.html' || /^google[\da-f]+(?:\.html|\/index\.html)$/.test(name)) continue
  // Slash copies name the same canonical URL as their root-level .html file. Actual section indexes
  // (built from index.md) are listed in the sitemap as section/ and have no sibling section.html.
  const flat = name.replace(/\/index\.html$/, '.html')
  const isCopy = flat !== name && await read(flat).then(() => true, (error) => {
    if (error.code !== 'ENOENT') throw error
    return false
  })
  const route = (isCopy ? flat : name).replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')
  const html = await read(name)
  const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((match) => match[1])
  assert.deepEqual(canonicals, [new URL(route, canonical).href], `${name}: canonical URL`)
  assert.ok(html.includes(`href="${base}logo-mark.svg"`), `${name}: icon path`)
  assert.ok(html.includes(`href="${base}assets/`), `${name}: asset path`)
  expected.add(new URL(route, site).href)
}

const sitemap = await read('sitemap.xml')
const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
assert.ok(expected.size > 0, 'No pages found')
assert.equal(listed.length, new Set(listed).size, 'Duplicate sitemap URLs')
assert.deepEqual(new Set(listed), expected, 'Sitemap must list exactly the pages on this host and base path')
const robots = await read('robots.txt')
assert.deepEqual(robots.match(/^Sitemap: .+$/gm), [`Sitemap: ${site}sitemap.xml`])
assert.ok(await read('logo-mark.svg'))
console.log(`[deploy-host] ${site}: ${listed.length} sitemap URLs, matching canonicals, assets and robots.txt`)
