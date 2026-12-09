import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { gzipSync } from 'node:zlib'
import {
  assertVersion,
  collectDeclaredExports,
  directoryFiles,
  fetchPublishedPackage,
  registryUrl,
  exportBlocks,
  extractClientRuntimeExclusions,
  extractInterchangeableNames,
  extractRxComponentClaims,
  parseEntryExports,
  publicEntryTargets,
  readClientPartSource,
  readClientRuntimeExports,
  readTarGz,
  singleLine,
  verifyClaims,
  verifyIntegrity
} from './check-api-surface.mjs'

const apiIndexSentence =
  '- 24 public `Rx*` components (including `RxVerificationCode`) plus matching `Resux*` aliases;'
const uiAnimationsSentence =
  'The package currently exports 24 `Rx*` components (including `RxVerificationCode`) plus matching `Resux*` aliases.'

const i18nNames = ['useI18n', 'useLocalePath', 'useSwitchLocalePath']

function surface({
  root = ['useState', 'useFetch'],
  runtime = ['useState', 'useFetch'],
  i18n = i18nNames,
  ui = ['RxButton', 'ResuxButton', 'RxVerificationCode', 'ResuxVerificationCode']
} = {}) {
  return new Map([
    ['resuxjs', new Set(root)],
    ['resuxjs/runtime', new Set(runtime)],
    ['resuxjs/i18n', new Set(i18n)],
    ['resuxjs/ui', new Set(ui)]
  ])
}

const clientExports = new Set(['useState', 'useFetch', ...i18nNames])
const twoComponentClaims = [
  { file: 'docs/reference/api-index.md', claims: [{ count: 2, example: 'RxVerificationCode' }] },
  { file: 'docs/guide/ui-animations.md', claims: [{ count: 2, example: 'RxVerificationCode' }] }
]
const interchangeable = { file: 'docs/reference/api-index.md', names: ['useState', 'useFetch', 'useI18n'] }
const exclusions = { file: 'docs/reference/api-index.md', names: ['readBody'] }

function verify(overrides = {}) {
  return verifyClaims({
    packageName: 'resuxjs',
    surface: overrides.surface ?? surface(),
    clientExports: overrides.clientExports ?? clientExports,
    rxClaims: overrides.rxClaims ?? twoComponentClaims,
    interchangeable: 'interchangeable' in overrides ? overrides.interchangeable : interchangeable,
    exclusions: 'exclusions' in overrides ? overrides.exclusions : exclusions
  })
}

function tarEntry(name, content) {
  const header = Buffer.alloc(512)
  const body = Buffer.from(content)
  header.write(name, 0, 'utf8')
  header.write('0000644\0', 100)
  header.write('0000000\0', 108)
  header.write('0000000\0', 116)
  header.write(`${body.length.toString(8).padStart(11, '0')}\0`, 124)
  header.write('00000000000\0', 136)
  header.write('ustar\0', 257)
  header.write('00', 263)
  header.write('        ', 148)
  header.write('0', 156)
  let checksum = 0
  for (const byte of header) checksum += byte
  header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148)
  const padded = Buffer.alloc(Math.ceil(body.length / 512) * 512)
  body.copy(padded)
  return Buffer.concat([header, padded])
}

test('parseEntryExports reads the value exports of a built entry file', () => {
  const source = [
    'const local = 1;',
    'export { alpha, beta as gamma, default };',
    'export * from "./other.js";',
    'export { delta, epsilon as default };'
  ].join('\n')

  // `epsilon as default` exports the local binding as the default export, so it is not a named export.
  assert.deepEqual([...parseEntryExports(source)].sort(), ['alpha', 'delta', 'gamma'])
})

test('exportBlocks finds every block, including one written without a space', () => {
  assert.deepEqual(exportBlocks('export{a, b};\nconst x = 1;\nexport { c };'), ['a, b', ' c '])
})

test('parseEntryExports returns nothing for a file with no export block', () => {
  assert.equal(parseEntryExports('export const inline = 1;').size, 0)
})

test('collectDeclaredExports reads declared names and skips modifiers', () => {
  const source = [
    'export function alpha() {}',
    'export const beta = 1;',
    'export async function gamma() {}',
    'export default function delta() {}',
    'const notExported = 1;'
  ].join('\n')

  assert.deepEqual([...collectDeclaredExports(source)].sort(), ['alpha', 'beta', 'delta', 'gamma'])
})

test('publicEntryTargets maps public specifiers to their runtime files', () => {
  const targets = publicEntryTargets({
    name: 'resuxjs',
    exports: {
      '.': { types: './dist/index.d.ts', import: './dist/index.js', default: './dist/index.js' },
      './runtime': { import: './dist/runtime/index.js' },
      './fonts': './dist/fonts/index.js',
      './package.json': './package.json'
    }
  })

  // Targets keep their path inside the package, without the leading `./` the exports map uses.
  assert.deepEqual([...targets.entries()], [
    ['resuxjs', 'dist/index.js'],
    ['resuxjs/runtime', 'dist/runtime/index.js'],
    ['resuxjs/fonts', 'dist/fonts/index.js']
  ])
})

test('readTarGz reads the files of a gzipped tarball in memory', () => {
  const archive = gzipSync(
    Buffer.concat([
      tarEntry('package/package.json', '{"name":"resuxjs"}'),
      tarEntry('package/dist/index.js', 'export { a };'),
      Buffer.alloc(1024)
    ])
  )

  const entries = readTarGz(archive)
  assert.deepEqual([...entries.keys()], ['package/package.json', 'package/dist/index.js'])
  assert.equal(entries.get('package/dist/index.js').toString('utf8'), 'export { a };')
})

test('verifyIntegrity accepts a matching digest and rejects a mismatch', () => {
  const bytes = Buffer.from('tarball')
  const digest = createHash('sha512').update(bytes).digest('base64')

  assert.doesNotThrow(() => verifyIntegrity(bytes, `sha512-${digest}`, 'resuxjs@1.0.0'))
  assert.throws(() => verifyIntegrity(bytes, 'sha512-AAAA', 'resuxjs@1.0.0'), /does not match the registry's sha512/)
  assert.throws(() => verifyIntegrity(bytes, undefined, 'resuxjs@1.0.0'), /published no sha512 integrity/)
})

test('readClientPartSource returns the source a part file carries', () => {
  const fileText = ['// src/runtime/client-source/part-03.ts', 'const clientRuntimePart03 = String.raw`', 'export function useState() {}', '`;', 'export { clientRuntimePart03 };'].join('\n')

  assert.equal(readClientPartSource(fileText), '\nexport function useState() {}\n')
})

test('readClientRuntimeExports collects the names the shipped parts export', () => {
  const files = {
    read(relativePath) {
      assert.equal(relativePath, 'dist/runtime/client-source/part-01.js')
      return 'const clientRuntimePart01 = String.raw`\nexport function useState() {}\nexport function useI18n() {}\n`;\nexport { clientRuntimePart01 };'
    },
    list(directory) {
      assert.equal(directory, 'dist/runtime/client-source')
      return ['part-01.js', 'part-01.d.ts']
    }
  }
  const packageJson = { name: 'resuxjs', exports: { './runtime': { import: './dist/runtime/index.js' } } }

  assert.deepEqual([...readClientRuntimeExports(files, packageJson, 'resuxjs')].sort(), ['useI18n', 'useState'])
})

test('readClientRuntimeExports fails loudly when the parts are gone', () => {
  const files = { read: () => '', list: () => [] }
  const packageJson = { name: 'resuxjs', exports: { './runtime': { import: './dist/runtime/index.js' } } }

  assert.throws(() => readClientRuntimeExports(files, packageJson, 'resuxjs'), /no longer ships the client runtime source/)
})

test('extractRxComponentClaims reads both sentences that state the component count', () => {
  assert.deepEqual(extractRxComponentClaims(apiIndexSentence), [{ count: 24, example: 'RxVerificationCode' }])
  assert.deepEqual(extractRxComponentClaims(uiAnimationsSentence), [{ count: 24, example: 'RxVerificationCode' }])
})

test('extractRxComponentClaims finds nothing when the sentence is reworded', () => {
  assert.deepEqual(extractRxComponentClaims('The package ships a couple of dozen components.'), [])
})

test('extractInterchangeableNames reads only the clause before the marker', () => {
  const markdown = [
    '# Index',
    '',
    'State/data helpers (`useState`, `$fetch`) and the routing helpers (`useRoute`) are exported from both the root entry and `resuxjs/runtime`, and `readBody` is not in the client runtime.',
    '',
    'Later paragraph.'
  ].join('\n')

  assert.deepEqual(extractInterchangeableNames(markdown), ['useState', '$fetch', 'useRoute'])
})

test('extractInterchangeableNames reports a missing claim instead of passing silently', () => {
  assert.equal(extractInterchangeableNames('# Index\n\nNo claim here.\n'), null)
})

test('extractClientRuntimeExclusions reads the bullet that names them', () => {
  const markdown = [
    'Intro `useState` is exported.',
    '- `readBody`, `setHeader` and `abortNavigation` are not in the client runtime, so a browser module fails.',
    ''
  ].join('\n')

  assert.deepEqual(extractClientRuntimeExclusions(markdown), ['readBody', 'setHeader', 'abortNavigation'])
  assert.equal(extractClientRuntimeExclusions('# Index\n\nNo claim.\n'), null)
})

test('verifyClaims accepts a surface that matches the claims', () => {
  assert.deepEqual(verify(), [])
})

test('verifyClaims fails when the stated component count is stale', () => {
  const failures = verify({
    rxClaims: [
      { file: 'docs/reference/api-index.md', claims: [{ count: 23, example: 'RxVerificationCode' }] },
      { file: 'docs/guide/ui-animations.md', claims: [{ count: 2, example: 'RxVerificationCode' }] }
    ]
  })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /states 23 public `Rx\*` components; resuxjs\/ui exports 2/)
})

test('verifyClaims fails when a named component is not exported', () => {
  const failures = verify({
    rxClaims: [
      { file: 'docs/reference/api-index.md', claims: [{ count: 2, example: 'RxNope' }] },
      { file: 'docs/guide/ui-animations.md', claims: [{ count: 2, example: 'RxVerificationCode' }] }
    ]
  })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /names `RxNope` as a public component; resuxjs\/ui does not export it/)
})

test('verifyClaims fails when a component has no matching Resux alias', () => {
  const failures = verify({
    surface: surface({ ui: ['RxButton', 'RxVerificationCode', 'ResuxVerificationCode'] })
  })

  assert.equal(failures.length, 2)
  assert.match(failures[0], /has no alias for RxButton/)
})

test('verifyClaims fails when a listed name is missing from the root entry', () => {
  const failures = verify({
    surface: surface({ root: ['useFetch'], runtime: ['useFetch'] })
  })

  assert.ok(failures.some((failure) => /lists `useState` as interchangeable.*neither the root entry nor `resuxjs\/i18n` exports it/.test(failure)))
})

test('verifyClaims fails when a listed name is missing from resuxjs/runtime', () => {
  const failures = verify({
    surface: surface({ root: ['useState', 'useFetch', 'extra'], runtime: ['useState', 'extra'] })
  })

  assert.ok(failures.some((failure) => /lists `useFetch` as interchangeable.*`resuxjs\/runtime` does not export it/.test(failure)))
})

test('verifyClaims fails when a listed name is not in the client runtime', () => {
  const failures = verify({ clientExports: new Set(['useState', 'useFetch']) })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /the client runtime does not export it/)
})

test('verifyClaims fails when readBody is added to the interchangeable list', () => {
  const failures = verify({
    interchangeable: { file: 'docs/reference/api-index.md', names: ['useState', 'useFetch', 'useI18n', 'readBody'] }
  })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /lists `readBody` as interchangeable.*the client runtime does not export it/)
})

test('verifyClaims fails when the root and runtime entries disagree', () => {
  const failures = verify({
    surface: surface({ root: ['useState', 'useFetch', 'rootOnly'], runtime: ['useState', 'useFetch', 'runtimeOnly'] })
  })

  assert.ok(failures.some((failure) => /Only in the root entry: rootOnly/.test(failure)))
  assert.ok(failures.some((failure) => /Only in `resuxjs\/runtime`: runtimeOnly/.test(failure)))
})

test('verifyClaims fails when an i18n helper is exported by the root entry', () => {
  const failures = verify({
    surface: surface({ root: ['useState', 'useFetch', 'useI18n'], runtime: ['useState', 'useFetch', 'useI18n'] })
  })

  assert.ok(failures.some((failure) => /says `useI18n` is not exported by the root entry/.test(failure)))
})

test('verifyClaims fails when the i18n entry stops exporting a helper', () => {
  const failures = verify({ surface: surface({ i18n: ['useI18n'] }) })

  assert.ok(failures.some((failure) => /`useLocalePath` comes from `resuxjs\/i18n`/.test(failure)))
})

test('verifyClaims fails when a name the page calls absent is in the client runtime', () => {
  const failures = verify({ clientExports: new Set(['useState', 'useFetch', ...i18nNames, 'readBody']) })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /says `readBody` is not in the client runtime; the client runtime exports it/)
})

test('verifyClaims accepts a name the optional i18n module supplies', () => {
  assert.deepEqual(verify({ interchangeable: { file: 'docs/reference/api-index.md', names: ['useI18n'] } }), [])
})

test('verifyClaims fails when a page no longer states the component count', () => {
  const failures = verify({
    rxClaims: [
      { file: 'docs/reference/api-index.md', claims: [] },
      { file: 'docs/guide/ui-animations.md', claims: [{ count: 2, example: 'RxVerificationCode' }] }
    ]
  })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /no longer states the component count/)
})

test('verifyClaims fails when a component count names no component', () => {
  const failures = verify({
    rxClaims: [
      { file: 'docs/reference/api-index.md', claims: [{ count: 2, example: null }] },
      { file: 'docs/guide/ui-animations.md', claims: [{ count: 2, example: 'RxVerificationCode' }] }
    ]
  })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /without naming the component it includes/)
})

test('verifyClaims fails when the interchangeability claim is gone', () => {
  assert.match(verify({ interchangeable: null })[0], /no longer states which names are/)
})

test('verifyClaims fails when the interchangeability claim lists nothing', () => {
  const failures = verify({ interchangeable: { file: 'docs/reference/api-index.md', names: [] } })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /lists no identifiers/)
})

test('verifyClaims fails when the client runtime exclusion claim is gone or empty', () => {
  assert.match(verify({ exclusions: null })[0], /no longer states which names are not in the client runtime/)
  assert.match(verify({ exclusions: { file: 'docs/reference/api-index.md', names: [] } })[0], /lists no identifiers/)
})

test('registryUrl keeps every request on the registry origin', () => {
  const url = registryUrl('/resuxjs/-/resuxjs-1.8.5.tgz', 'resuxjs@1.8.5')

  assert.equal(url.origin, 'https://registry.npmjs.org')
  assert.equal(url.href, 'https://registry.npmjs.org/resuxjs/-/resuxjs-1.8.5.tgz')
  assert.throws(() => registryUrl('//evil.example/resuxjs.tgz', 'resuxjs@1.8.5'), /resolves outside/)
})

test('assertVersion accepts published versions and refuses anything else', () => {
  assert.equal(assertVersion('1.8.5', 'label'), '1.8.5')
  assert.equal(assertVersion('2.0.0-rc.1', 'label'), '2.0.0-rc.1')
  for (const value of ['', 'latest', 'v1.8.5', '../1.8.5', '1.8.5/../x', null]) {
    assert.throws(() => assertVersion(value, 'label'), /has no usable version/)
  }
})

test('fetchPublishedPackage builds the tarball URL from the registry, not from the manifest', async () => {
  const archive = gzipSync(
    Buffer.concat([
      tarEntry('package/package.json', '{"name":"resuxjs","version":"1.8.5"}'),
      Buffer.alloc(1024)
    ])
  )
  const integrity = `sha512-${createHash('sha512').update(archive).digest('base64')}`
  const requested = []
  const fetchImpl = async (url, init) => {
    requested.push(String(url))
    assert.ok(init?.signal instanceof AbortSignal, 'every registry request carries an abort signal')
    if (requested.length === 1) {
      return {
        ok: true,
        json: async () => ({ version: '1.8.5', dist: { integrity, tarball: 'https://evil.example/resuxjs.tgz' } })
      }
    }
    return { ok: true, arrayBuffer: async () => archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength) }
  }

  const result = await fetchPublishedPackage('resuxjs', 'latest', fetchImpl)
  assert.equal(result.packageJson.name, 'resuxjs')
  assert.deepEqual(requested, [
    'https://registry.npmjs.org/resuxjs/latest',
    'https://registry.npmjs.org/resuxjs/-/resuxjs-1.8.5.tgz'
  ])
})

test('fetchPublishedPackage refuses a manifest that names a version it cannot use', async () => {
  const fetchImpl = async () => ({ ok: true, json: async () => ({ version: '../../etc/passwd', dist: {} }) })

  await assert.rejects(fetchPublishedPackage('resuxjs', 'latest', fetchImpl), /has no usable version/)
})

test('readTarGz refuses a tarball that decompresses past the limit', () => {
  const archive = gzipSync(Buffer.alloc(1024 * 1024))

  assert.throws(() => readTarGz(archive, { maxBytes: 1024 }), /did not decompress within 1024 bytes/)
})

test('directoryFiles refuses a symlink that leaves the package directory', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'api-surface-root-'))
  const outside = mkdtempSync(path.join(os.tmpdir(), 'api-surface-outside-'))
  writeFileSync(path.join(root, 'package.json'), '{"name":"resuxjs"}')
  writeFileSync(path.join(outside, 'package.json'), '{"name":"escaped"}')
  symlinkSync(outside, path.join(root, 'linked'))

  const files = directoryFiles(root)
  assert.equal(JSON.parse(files.read('package.json')).name, 'resuxjs')
  assert.throws(() => files.read('linked/package.json'), /resolves outside/)
})

test('singleLine keeps a hostile message on one line', () => {
  assert.equal(singleLine('failed: boom\nAPI surface OK against evil@1.0.0'), 'failed: boom API surface OK against evil@1.0.0')
  assert.equal(singleLine('line one\r\nline two'), 'line one  line two')
})
