import assert from 'node:assert/strict'
import test from 'node:test'
import {
  extractInterchangeableNames,
  extractRxComponentClaims,
  parseEntryExports,
  publicEntryTargets,
  verifyClaims
} from './check-api-surface.mjs'

const apiIndexSentence =
  '- 24 public `Rx*` components (including `RxVerificationCode`) plus matching `Resux*` aliases;'
const uiAnimationsSentence =
  'The package currently exports 24 `Rx*` components (including `RxVerificationCode`) plus matching `Resux*` aliases.'

function surface({
  root = ['useState', 'useFetch'],
  runtime = ['useState', 'useFetch'],
  i18n = ['useI18n'],
  ui = ['RxButton', 'ResuxButton', 'RxVerificationCode', 'ResuxVerificationCode']
} = {}) {
  return new Map([
    ['resuxjs', new Set(root)],
    ['resuxjs/runtime', new Set(runtime)],
    ['resuxjs/i18n', new Set(i18n)],
    ['resuxjs/ui', new Set(ui)]
  ])
}

const twoComponentClaims = [
  { file: 'docs/reference/api-index.md', claims: [{ count: 2, example: 'RxVerificationCode' }] },
  { file: 'docs/guide/ui-animations.md', claims: [{ count: 2, example: 'RxVerificationCode' }] }
]
const interchangeable = { file: 'docs/reference/api-index.md', names: ['useState', 'useFetch', 'useI18n'] }

function verify(overrides = {}) {
  return verifyClaims({
    packageName: 'resuxjs',
    surface: overrides.surface ?? surface(),
    rxClaims: overrides.rxClaims ?? twoComponentClaims,
    interchangeable: 'interchangeable' in overrides ? overrides.interchangeable : interchangeable
  })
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

test('parseEntryExports returns nothing for a file with no export statement', () => {
  assert.equal(parseEntryExports('export const inline = 1;').size, 0)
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

  assert.deepEqual([...targets.entries()], [
    ['resuxjs', './dist/index.js'],
    ['resuxjs/runtime', './dist/runtime/index.js'],
    ['resuxjs/fonts', './dist/fonts/index.js']
  ])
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
  assert.match(failures[0], /docs\/reference\/api-index\.md states 23 public `Rx\*` components; resuxjs\/ui exports 2/)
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
    surface: surface({ root: ['useFetch'], runtime: ['useState', 'useFetch'] })
  })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /lists `useState` as exported from the root entry; the published root entry does not export it/)
})

test('verifyClaims fails when a listed name is missing from resuxjs/runtime', () => {
  const failures = verify({
    surface: surface({ runtime: ['useState'] })
  })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /lists `useFetch` as exported from both the root entry and `resuxjs\/runtime`; `resuxjs\/runtime` does not export it/)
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

test('verifyClaims fails when the interchangeability claim is gone', () => {
  assert.match(verify({ interchangeable: null })[0], /no longer states which names are/)
})

test('verifyClaims fails when the interchangeability claim lists nothing', () => {
  const failures = verify({ interchangeable: { file: 'docs/reference/api-index.md', names: [] } })

  assert.equal(failures.length, 1)
  assert.match(failures[0], /lists no identifiers/)
})
