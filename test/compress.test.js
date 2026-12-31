// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'

import { compressResponse, preferredEncoding } from '../src/lib/server/compress.ts'

const html = '<!doctype html>' + '<li>Meldung</li>'.repeat(500)
const req = (/** @type {string | null} */ accept, method = 'GET') =>
  new Request('http://x/', { method, headers: accept ? { 'accept-encoding': accept } : {} })
const page = (body = html, type = 'text/html; charset=utf-8') => new Response(body, { headers: { 'content-type': type } })

test('preferredEncoding: br vor gzip, q=0 zählt nicht', () => {
  assert.equal(preferredEncoding('gzip, deflate, br'), 'br')
  assert.equal(preferredEncoding('gzip'), 'gzip')
  assert.equal(preferredEncoding('br;q=0, gzip'), 'gzip')
  assert.equal(preferredEncoding(null), null)
})

test('komprimiert HTML mit Brotli bzw. gzip, Inhalt bleibt gleich', async () => {
  const br = await compressResponse(req('br, gzip'), page())
  assert.equal(br.headers.get('content-encoding'), 'br')
  assert.match(br.headers.get('vary') ?? '', /Accept-Encoding/)
  assert.equal(brotliDecompressSync(Buffer.from(await br.arrayBuffer())).toString(), html)

  const gz = await compressResponse(req('gzip'), page())
  assert.equal(gz.headers.get('content-encoding'), 'gzip')
  assert.equal(gunzipSync(Buffer.from(await gz.arrayBuffer())).toString(), html)
})

test('lässt kleine, fremde, schon komprimierte und HEAD-Antworten in Ruhe', async () => {
  assert.equal((await compressResponse(req('br'), page('<p>kurz</p>'))).headers.get('content-encoding'), null)
  assert.equal((await compressResponse(req('br'), page(html, 'image/png'))).headers.get('content-encoding'), null)
  const already = new Response(html, { headers: { 'content-type': 'text/html', 'content-encoding': 'gzip' } })
  assert.equal(await compressResponse(req('br'), already), already)
  assert.equal((await compressResponse(req('br', 'HEAD'), page())).headers.get('content-encoding'), null)
  assert.equal((await compressResponse(req(null), page())).headers.get('content-encoding'), null)
})

test('komprimiert auch XML (Sitemaps)', async () => {
  const xml = '<?xml version="1.0"?><urlset>' + '<url><loc>https://x/</loc></url>'.repeat(200) + '</urlset>'
  for (const type of ['application/xml', 'text/xml; charset=utf-8', 'application/rss+xml']) {
    const res = await compressResponse(req('br'), page(xml, type))
    assert.equal(res.headers.get('content-encoding'), 'br', type)
    assert.equal(brotliDecompressSync(Buffer.from(await res.arrayBuffer())).toString(), xml)
  }
})
