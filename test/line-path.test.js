// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { linePath, linePaths, metersBetween, roundCorners, traceLines } from '../src/lib/linePath.ts'
import { buildRouteMapGeoJson, DETAIL_ZOOM, lineLabel } from '../src/lib/routeMapData.ts'
import { createNetworkSource, FRESH_MS, MAX_STALE_MS, RETRY_MS, MAX_LINES, pickLines, readNetwork } from '../src/lib/server/lineParts.ts'
import { createTrackLoader, fetchLineTracks } from '../src/lib/api/line-parts.ts'

// Echte Daten der API (2027-01-01): Teilstücke aus /v1/map, Hauptverlauf aus /v1/lines/{line}/route.
const fixture = JSON.parse(readFileSync(new URL('./fixtures/line-parts.json', import.meta.url), 'utf8'))
const net = readNetwork(fixture.map)
/** @param {string} line */
const parts = (line) => net.lines.get(line)?.parts ?? []
/** @param {string} line @returns {[number, number][]} */
const coords = (line) => fixture.stops[line].map((/** @type {{lon: number, lat: number}} */ s) => [s.lon, s.lat])
/** @param {[number, number][]} points */
const length = (points) => points.slice(1).reduce((sum, p, i) => sum + metersBetween(points[i], p), 0)
/** Abstand eines Punkts zur gezeichneten Linie in Metern. @param {[number, number]} p @param {[number, number][]} line */
function offLine(p, line) {
  const k = Math.cos((p[1] * Math.PI) / 180)
  let best = Infinity
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const [dx, dy] = [(b[0] - a[0]) * k, b[1] - a[1]]
    const sq = dx * dx + dy * dy
    const t = sq === 0 ? 0 : Math.min(1, Math.max(0, ((p[0] - a[0]) * k * dx + (p[1] - a[1]) * dy) / sq))
    best = Math.min(best, metersBetween(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]))
  }
  return best
}

test('U1 und D folgen durchgehend ihrem Gleis, ohne Umwege', () => {
  for (const line of ['U1', 'D']) {
    const stops = coords(line)
    const hops = linePath(parts(line), stops)
    assert.equal(hops.length, stops.length - 1)
    assert.ok(hops.every((h) => h.known), line)
    for (let i = 1; i < hops.length; i++) assert.deepEqual(hops[i - 1].points.at(-1), hops[i].points[0])
    const ratio = length(hops.flatMap((h) => h.points)) / length(stops)
    assert.ok(ratio > 0.9 && ratio < 1.3, `${line}: ${ratio}`)
  }
})

test('Wo die Daten eine Lücke haben, bleibt die gerade Verbindung', () => {
  const gaps = linePath(parts('62'), coords('62')).filter((h) => !h.known)
  assert.ok(gaps.length > 0)
  assert.ok(gaps.every((h) => h.points.length === 2))
})

test('Gemeinsam gesuchte Varianten ergeben denselben Weg wie einzeln gesuchte', () => {
  const all = coords('D')
  const [whole, part] = linePaths(parts('D'), [all, all.slice(3, 9)])
  assert.equal(whole.length, all.length - 1)
  const single = linePath(parts('D'), all.slice(3, 9))
  assert.ok(Math.abs(length(part.flatMap((h) => h.points)) - length(single.flatMap((h) => h.points))) < 1)
})

test('Eine Haltestelle weitab der Strecke bleibt an ihrem Platz', () => {
  /** @type {[number, number][]} */
  const track = [[16.3, 48.2], [16.32, 48.2]]
  const far = /** @type {[number, number]} */ ([16.31, 48.203]) // rund 330 m daneben
  const hops = linePath([track], [[16.3, 48.2], far, [16.32, 48.2]])
  assert.deepEqual(hops[0].points.at(-1), far)
  assert.deepEqual(linePath([], [[16.3, 48.2], far]), [{ points: [[16.3, 48.2], far], known: false }])
  assert.deepEqual(linePath([track], [far]), [])
})

test('Karte: jeder Punkt der U1 liegt auf der Linie, auch Praterstern und Hauptbahnhof', () => {
  const stops = fixture.stops.U1
  const affectedIds = new Set([stops[4].id, stops[5].id])
  const straight = buildRouteMapGeoJson([{ lineName: 'U1', color: '#e3000f', stops, affectedIds }])
  const traced = buildRouteMapGeoJson([{ lineName: 'U1', color: '#e3000f', stops, affectedIds, track: { parts: parts('U1') } }])
  const line = /** @type {[number, number][]} */ (traced.lines.features[0].geometry.coordinates)
  for (const f of traced.stops.features) {
    const at = /** @type {[number, number]} */ (f.geometry.coordinates)
    assert.ok(offLine(at, line) < 1, f.properties?.name)
  }
  const hbf = stops.find((/** @type {{name: string}} */ s) => s.name === 'Hauptbahnhof')
  assert.ok(offLine([hbf.lon, hbf.lat], line) > 100, 'ohne Verschieben läge der Punkt daneben')
  const red = /** @type {[number, number][]} */ (traced.affectedLines.features[0].geometry.coordinates)
  assert.equal(traced.affectedLines.features.length, 1)
  assert.ok(red.every((p) => offLine(p, line) < 1))
  assert.deepEqual(traced.bounds, straight.bounds, 'der Ausschnitt springt nicht')
})

test('Karte: liegt eine Haltestelle auf zwei Linien weit auseinander, hat nah herangezoomt jede Linie ihren Punkt', () => {
  const hbf = fixture.stops.U1.find((/** @type {{name: string}} */ s) => s.name === 'Hauptbahnhof')
  const g = buildRouteMapGeoJson(
    ['U1', '18'].map((lineName) => ({ lineName, color: '#000', stops: fixture.stops[lineName], track: { parts: parts(lineName) }, faded: true, labelled: false })),
    hbf.id,
  )
  const dots = g.stops.features.filter((f) => f.properties?.id === hbf.id)
  assert.equal(dots.length, 2)
  assert.deepEqual(dots.map((f) => f.properties?.tier), [0, DETAIL_ZOOM], 'von weitem nur ein Punkt')
  assert.deepEqual(dots.map((f) => [f.properties?.focus, f.properties?.labelled, f.properties?.extra]), [[true, true, false], [false, false, true]])
  assert.deepEqual(dots.map((f) => f.properties?.lines), ['U1', '18'], 'an jedem Punkt steht, was dort hält')
  const others = g.stops.features.filter((f) => f.properties?.id !== hbf.id)
  assert.ok(others.length > 0 && others.every((f) => f.properties?.lines === undefined), 'sonst genügt der Name')
})

test('Karte: Linien an einem Punkt sind sortiert, nur einmal genannt und ab fünf gekürzt', () => {
  const near = { id: 1, name: 'Knoten', lat: 48.2, lon: 16.3 }
  const far = { ...near, lat: 48.201 } // rund 110 m daneben
  const seg = (/** @type {string} */ lineName, /** @type {typeof near} */ stop) => ({ lineName, color: '#000', stops: [stop] })
  const g = buildRouteMapGeoJson([seg('11', near), seg('U1', far), seg('6', near), seg('11', near)], null, (names) => [...names].sort((a, b) => Number(a) - Number(b)))
  assert.deepEqual(g.stops.features.map((f) => f.properties?.lines), ['6, 11', 'U1'])
  assert.equal(lineLabel(['1', '6', '11', '18']), '1, 6, 11, 18')
  assert.equal(lineLabel(['1', '6', '11', '18', 'O']), '1, 6, 11 +2')
})

test('Lücken einer Linie folgen den Gleisen anderer Linien derselben Art', () => {
  /** @type {[number, number][]} */
  const stops = [[16.3, 48.2], [16.31, 48.2], [16.32, 48.2], [16.33, 48.2]]
  /** @type {[number, number][]} */
  const own = [[16.3, 48.2], [16.31, 48.2]]
  /** Anderes Gleis mit Knick, am Anfang 11 m neben der eigenen Strecke. @type {[number, number][]} */
  const other = [[16.31, 48.2001], [16.315, 48.202], [16.32, 48.2], [16.33, 48.2]]
  const [[hops]] = traceLines([{ track: { parts: [own], shared: [own, other] }, routes: [stops] }])
  assert.ok(hops.every((h) => h.known))
  assert.deepEqual(hops[1].points[0], own[1], 'die Haltestelle bleibt auf der eigenen Strecke')
  assert.ok(hops[1].points.some((p) => p.join() === other[1].join()), 'folgt dem Knick')
  for (let i = 1; i < hops.length; i++) assert.deepEqual(hops[i - 1].points.at(-1), hops[i].points[0])
  // Ohne gemeinsame Gleise bleibt die Lücke gerade.
  assert.deepEqual(traceLines([{ track: { parts: [own] }, routes: [stops] }])[0][0].map((h) => h.known), [true, false, false])
})

test('Ecken werden zu Kurven, Anfang und Ende bleiben', () => {
  /** @type {[number, number][]} */
  const corner = [[16.3, 48.2], [16.31, 48.2], [16.31, 48.21]]
  const curve = roundCorners(corner)
  assert.deepEqual([curve[0], curve.at(-1)], [corner[0], corner[2]])
  const off = Math.min(...curve.map((p) => metersBetween(p, corner[1])))
  assert.ok(off > 8 && off < 12.5, `${off} m neben der Ecke`)
  // Gerade Strecken und einzelne Abschnitte bleiben, wie sie sind.
  assert.deepEqual(roundCorners([[16.3, 48.2], [16.31, 48.2], [16.32, 48.2]]), [[16.3, 48.2], [16.31, 48.2], [16.32, 48.2]])
  assert.deepEqual(roundCorners([[16.3, 48.2], [16.3, 48.2]]), [[16.3, 48.2], [16.3, 48.2]])
})

test('Server gibt nur die gefragten Linien weiter, Gleise anderer Linien nur für dieselbe Art', () => {
  const u1 = pickLines(net, ['U1', 'U1', 'gibtsnicht'])
  assert.deepEqual([Object.keys(u1.lines), Object.keys(u1.shared)], [['U1'], []])
  const tram = pickLines(net, ['D', 'U1'])
  assert.deepEqual(Object.keys(tram.shared), ['tram'])
  assert.ok((tram.shared.tram?.length ?? 0) > parts('D').length)
  const names = Array.from({ length: 60 }, (_, i) => `${i}`)
  const many = { lines: new Map(names.map((n) => [n, { parts: [], kind: null }])), shared: { tram: [], bus: [] } }
  assert.equal(Object.keys(pickLines(many, names).lines).length, MAX_LINES)
  assert.equal(readNetwork(null).lines.size, 0)
  assert.equal(readNetwork({ data: { network: { features: [null, {}, { properties: { name: 'X' }, geometry: { type: 'Point', coordinates: [1, 2] } }] } } }).lines.size, 0)
})

test('Ohne Antwort des Servers bleibt die Karte bei geraden Verbindungen', async () => {
  /** @type {string[]} */
  const urls = []
  const answer = (/** @type {Response} */ r) => /** @type {typeof fetch} */ (async (url) => { urls.push(String(url)); return r })
  const body = { lines: { U1: { parts: [], kind: null }, 2: { parts: [], kind: 'tram' } }, shared: { tram: [[[1, 2]]] } }
  assert.deepEqual(await fetchLineTracks(['U1', '2'], answer(Response.json(body))), { U1: { parts: [], shared: undefined }, 2: { parts: [], shared: [[[1, 2]]] } })
  assert.deepEqual(urls, ['/strecken.json?linie=2&linie=U1'])
  assert.deepEqual(await fetchLineTracks(['U1'], answer(new Response('', { status: 503 }))), {})
  assert.deepEqual(await fetchLineTracks(['U1'], answer(Response.json({}))), {})
  assert.deepEqual(await fetchLineTracks(['U1'], /** @type {typeof fetch} */ (async () => { throw new TypeError('offline') })), {})
  assert.deepEqual(await fetchLineTracks([], answer(Response.json({}))), {})
  assert.equal(urls.length, 3)
})

test('Fehlt eine Linie in der Antwort, fragt nur sie der nächste Aufruf erneut', async () => {
  /** @type {string[]} */
  const urls = []
  const known = { U1: { parts: [], kind: null } }
  /** @type {Record<string, unknown>[]} */
  const answers = [known, {}, { 2: { parts: [], kind: null } }]
  const load = createTrackLoader(/** @type {typeof fetch} */ (async (url) => { urls.push(String(url)); return Response.json({ lines: answers.shift(), shared: {} }) }))
  assert.deepEqual(Object.keys(await load(['U1', '2', 'U1'])), ['U1'])
  assert.deepEqual(await load(['U1', '2']), {})
  assert.deepEqual(Object.keys(await load(['U1', '2'])), ['2'])
  assert.deepEqual(await load(['U1', '2']), {})
  assert.deepEqual(urls, ['/strecken.json?linie=2&linie=U1', '/strecken.json?linie=2', '/strecken.json?linie=2'])
})

test('Fällt die API aus, fragt der Server höchstens einmal je Minute und nutzt das letzte Netz weiter', async (t) => {
  const log = t.mock.method(console, 'error', () => {})
  let time = 1_000
  let calls = 0
  let answer = () => new Response('', { status: 503 })
  const get = createNetworkSource({ apiBase: 'https://api.example/', now: () => time, fetchFn: async (url) => { assert.equal(url, 'https://api.example/v1/map'); calls++; return answer() } })

  assert.deepEqual(await Promise.all([get(), get()]), [null, null])
  assert.equal(await get(), null)
  assert.deepEqual([calls, log.mock.callCount()], [1, 1])

  // Ein Netz ohne Linien zählt als Fehlschlag.
  answer = () => Response.json({ data: { network: { features: [] } } })
  time += RETRY_MS
  assert.equal(await get(), null)
  assert.equal(await get(), null)
  assert.equal(calls, 2)

  answer = () => Response.json({ data: { network: { features: [{ properties: { name: 'X', mode: 'tram' }, geometry: { type: 'MultiLineString', coordinates: [[[1, 2], [3, 4]]] } }] } } })
  time += RETRY_MS
  assert.deepEqual([...(await get())?.lines.keys() ?? []], ['X'])
  time += FRESH_MS - 1
  await get()
  assert.equal(calls, 3)

  answer = () => { throw new TypeError('offline') }
  time += 1
  assert.ok((await get())?.lines.has('X'), 'das letzte Netz gilt weiter')
  await get()
  assert.equal(calls, 4)
  time += MAX_STALE_MS
  assert.equal(await get(), null)
})
