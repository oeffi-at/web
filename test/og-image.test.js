// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { disruptionCard, stationCard, titleFontSize, visibleLines, MAX_BADGES, OG_WIDTH, OG_HEIGHT } from '../src/lib/server/og/card.ts'
import { OgCache } from '../src/lib/server/og/cache.ts'
import { disruptionOgImage, stationOgImage, ogVersion, OG_ORIGIN, OG_DESIGN_VERSION } from '../src/lib/ogImage.ts'
import { RenderBudget } from '../src/lib/server/og/budget.ts'

/** @param {string} p */
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8')

/** @typedef {import('../src/lib/server/og/card.ts').OgNode} OgNode */

/** Alle Textknoten eines satori-Baums.
    @param {OgNode | string | undefined} node
    @returns {string[]} */
function texts(node) {
  if (typeof node === 'string') return [node]
  const c = node?.props?.children
  if (c === undefined || c === null) return []
  return (Array.isArray(c) ? c : [c]).flatMap((x) => texts(/** @type {OgNode | string} */ (x)))
}
/** @param {OgNode | string | undefined} node
    @param {(n: OgNode) => boolean} pred
    @returns {OgNode[]} */
function find(node, pred) {
  if (typeof node === 'string' || !node) return []
  const c = node.props?.children
  return [...(pred(node) ? [node] : []), ...(c === undefined ? [] : (Array.isArray(c) ? c : [c]).flatMap((x) => find(/** @type {OgNode | string} */ (x), pred)))]
}

const base = {
  title: 'Verkehrsunfall',
  typeLabel: 'Akute Störung',
  categoryLabel: 'Rettungseinsatz',
  accent: '#ff5268',
  iconPaths: ['M12 9v4'],
  statusLabel: 'Aktiv',
  lines: [{ name: 'U6', color: '#9b6c42' }],
  attribution: 'Datenquelle: Stadt Wien – data.wien.gv.at',
  logo: 'data:image/svg+xml;base64,AAAA',
}

test('Share-Bild-Format ist 1200×630 (summary_large_image)', () => {
  assert.equal(OG_WIDTH, 1200)
  assert.equal(OG_HEIGHT, 630)
})

test('Störungskarte: Typ, Kategorie, Status, Titel, Linien, Marke und Quellenvermerk', () => {
  const node = disruptionCard(base)
  const all = texts(node)
  for (const s of ['Akute Störung', '· Rettungseinsatz', 'Aktiv', 'Verkehrsunfall', 'U6', 'Datenquelle: Stadt Wien – data.wien.gv.at']) assert.ok(all.includes(s), s)
  assert.equal(find(node, (/** @type {OgNode} */ n) => n.type === 'img' && n.props.src === base.logo).length, 1)
  assert.equal(find(node, (/** @type {OgNode} */ n) => n.type === 'path').length, 1)
  // Akzentbalken in der Typfarbe
  assert.ok(find(node, (/** @type {OgNode} */ n) => n.props.style?.background === '#ff5268').length >= 1)
  // Kategorie gleich Typ → nicht doppelt
  assert.ok(!texts(disruptionCard({ ...base, categoryLabel: 'Akute Störung' })).includes('· Akute Störung'))
  // ohne Logo: Textmarke
  assert.ok(texts(disruptionCard({ ...base, logo: null })).includes('öffi.at'))
})

test('Lange Titel werden kleiner gesetzt und auf drei Zeilen begrenzt', () => {
  assert.ok(titleFontSize('x'.repeat(120)) < titleFontSize('x'.repeat(80)))
  assert.ok(titleFontSize('x'.repeat(80)) < titleFontSize('kurz'))
  const [title] = find(disruptionCard(base), (/** @type {OgNode} */ n) => n.props.children === 'Verkehrsunfall')
  assert.equal(title.props.style?.lineClamp, 3)
})

test('Viele Linien: höchstens MAX_BADGES Badges plus „+N"', () => {
  const lines = Array.from({ length: MAX_BADGES + 3 }, (_, i) => ({ name: String(i + 1), color: '#c8102e' }))
  assert.deepEqual(visibleLines(lines).hidden, 3)
  const all = texts(stationCard({ name: 'Schwedenplatz', kicker: 'Haltestelle · Live-Abfahrten', lines, attribution: base.attribution, logo: null }))
  assert.ok(all.includes('+3'))
  assert.ok(!all.includes(String(MAX_BADGES + 1)))
  // Ohne Linien keine leere Badge-Zeile
  assert.equal(find(disruptionCard({ ...base, lines: [] }), (/** @type {OgNode} */ n) => n.props.style?.flexWrap === 'wrap').length, 0)
})

test('OgCache verdrängt den am längsten nicht benutzten Eintrag', () => {
  const c = new OgCache(2)
  c.set('a', new Uint8Array([1]))
  c.set('b', new Uint8Array([2]))
  c.get('a')
  c.set('c', new Uint8Array([3]))
  assert.equal(c.size, 2)
  assert.ok(c.get('a'))
  assert.equal(c.get('b'), undefined)
})

test('Bild-URLs: absolut, Punycode, Version aus last_changed_at', () => {
  assert.equal(OG_ORIGIN, 'https://xn--ffi-rna.at')
  assert.equal(ogVersion(null), '0')
  assert.equal(ogVersion('kaputt'), '0')
  assert.notEqual(ogVersion('2026-10-31T10:00:00Z'), ogVersion('2026-10-31T10:05:00Z'))
  // Design-Version in jeder Bild-URL: neues Layout → neue URL, auch für Haltestellen.
  assert.match(disruptionOgImage('abc-1', '2026-10-31T10:00:00Z'), new RegExp(`^https://xn--ffi-rna\\.at/og/stoerung/abc-1\\.png\\?v=${OG_DESIGN_VERSION}\\.[0-9a-z]+$`))
  assert.equal(stationOgImage(1002), `https://xn--ffi-rna.at/og/haltestelle/1002.png?v=${OG_DESIGN_VERSION}`)
})

test('Seiten binden das Share-Bild ein; Endpunkte rendern dynamisch', () => {
  const meta = read('src/lib/components/MetaTags.svelte')
  assert.match(meta, /property="og:image" content=\{image\}/)
  assert.match(meta, /name="twitter:card" content="summary_large_image"/)
  assert.match(meta, /og:image:width" content="1200"/)
  const incident = read('src/routes/[city=city]/stoerung/[id]/+page.svelte')
  assert.match(incident, /disruptionOgImage\(d\.id, d\.last_changed_at\)/)
  assert.match(incident, /image=\{ogImage\}/)
  assert.match(incident, /image: \[ogImage\]/)
  assert.match(read('src/routes/[city=city]/haltestelle/[station]/+page.svelte'), /image=\{stationOgImage\(data\.details\.station\.id\)\}/)
  for (const route of ['src/routes/og/stoerung/[id].png/+server.ts', 'src/routes/og/haltestelle/[id].png/+server.ts']) {
    const src = read(route)
    assert.match(src, /export const prerender = false/, route)
    assert.match(src, /renderOgPng\(/, route)
  }
})

test('Renderer: WASM statt nativem Binding, Laufzeitpakete in dependencies', () => {
  const pkg = JSON.parse(read('package.json'))
  for (const dep of ['satori', '@resvg/resvg-wasm']) assert.ok(pkg.dependencies[dep], `${dep} muss in dependencies (Produktions-node_modules)`)
  assert.equal(pkg.dependencies['@resvg/resvg-js'], undefined)
  const render = read('src/lib/server/og/render.ts')
  assert.match(render, /@resvg\/resvg-wasm\/index_bg\.wasm/)
  assert.match(render, /inter-latin-700-normal\.woff\?inline/)
})

test('Render-Budget: höchstens N gleichzeitig und M je Zeitfenster, danach 503', () => {
  let now = 0
  const budget = new RenderBudget({ maxPerWindow: 3, windowMs: 60_000, maxConcurrent: 2, now: () => now })
  const a = budget.tryAcquire()
  const b = budget.tryAcquire()
  assert.ok(a && b)
  assert.equal(budget.tryAcquire(), null, 'zwei laufen schon')
  a()
  a() // doppelte Freigabe zählt nicht doppelt
  const c = budget.tryAcquire()
  assert.ok(c)
  c?.()
  b()
  assert.equal(budget.tryAcquire(), null, 'drei je Fenster verbraucht')
  now = 59_000
  assert.equal(budget.retryAfterSeconds(), 1)
  now = 60_000
  assert.ok(budget.tryAcquire(), 'neues Fenster')

  // Kapazitätsplanung: Das Budget gilt je Prozess — so dokumentiert.
  assert.match(read('docs/DEPLOYMENT.md'), /Das Budget \(wie der LRU\) gilt \*\*je Node-Prozess\*\*/)
  for (const route of ['src/routes/og/stoerung/[id].png/+server.ts', 'src/routes/og/haltestelle/[id].png/+server.ts']) {
    const src = read(route)
    assert.match(src, /const release = ogRenderBudget\.tryAcquire\(\)\s+if \(!release\) return busyResponse\(ogRenderBudget\.retryAfterSeconds\(\)\)/, route)
    assert.match(src, /finally \{\s+release\(\)/, route)
  }
})

test('Lizenzseite führt die Bibliotheken der Share-Bilder (MPL-2.0)', () => {
  assert.match(read('src/routes/(site)/(pages)/lizenzen/+page.svx'), /\| satori, resvg \(WASM\) — Share-Bilder \| MPL-2\.0 \|/)
})
