import assert from 'node:assert/strict'
import test from 'node:test'
import { tableClaims } from './check-doc-api-tables.mjs'

test('a row whose first cell is a resuxjs entry claims every API name in it', () => {
  const claims = tableClaims([
    '| Entry | Exports |',
    '| --- | --- |',
    '| `resuxjs/runtime/router` | `navigateClient`, `normalizeClientPath` |',
    '| `resuxjs/runtime/streaming` | streams, as `ReadableStream` |',
  ].join('\n'))
  assert.equal(claims.length, 2)
  assert.equal(claims[0].specifier, 'resuxjs/runtime/router')
  assert.deepEqual(claims[0].names, ['navigateClient', 'normalizeClientPath'])
  assert.equal(claims[0].line, 3)
  assert.deepEqual(claims[1].names, ['ReadableStream'])
})

test('a row that does not start with an import specifier makes no claim', () => {
  const claims = tableClaims([
    '| Option | Type | Default |',
    '| --- | --- | --- |',
    '| `runtimeConfig.public.image` | `string` | `null` |',
    '| `resuxjs/runtime/router` | see the guide |',
  ].join('\n'))
  assert.equal(claims.length, 0)
})

test('filenames, options and prose in a cell are not read as export names', () => {
  // A row whose cells name no API-shaped identifier is not a claim, so it never reaches the export check.
  const claims = tableClaims('| `resuxjs/kit` | `example.server.ts`, `image`, `build` |')
  assert.equal(claims.length, 0)
})
