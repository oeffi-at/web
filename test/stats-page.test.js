// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Störungsstatistik /statistik (oeffi-api ADR-0043, GET /v1/disruptions/stats).
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_STATS_RANGE, STATS_TYPES, bucketLabel, emptyStatsFilters, parseStatsParams, statsApiQuery, toStatsParams,
} from '../src/lib/statsQuery.ts'

/** @param {string} path */
const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf-8')
const pageSrc = read('../src/routes/[city=city]/statistik/+page.svelte')
const layoutSrc = read('../src/routes/+layout.svelte')
const sitemapSrc = read('../src/routes/sitemap.xml/+server.ts')
const openapi = JSON.parse(read('../openapi/openapi.json'))

const now = new Date('2026-11-05T10:20:30.456Z')
const lineIds = new Map([['18', 7], ['U6', 3], ['11A', 9]])

test('Adresse: Default-Zustand ergibt eine leere Adresse und umgekehrt', () => {
  assert.equal(toStatsParams(emptyStatsFilters()).toString(), '')
  assert.deepEqual(parseStatsParams(new URLSearchParams()), emptyStatsFilters())
})

test('Adresse: Hin- und Rückweg erhält Linien, Haltestelle, Arten und Zeitraum', () => {
  /** @type {import('../src/lib/statsQuery.ts').StatsFilters} */
  const filters = { lines: ['U6', '18'], station: { id: 60201234, name: 'Westbahnhof' }, types: ['planned', 'acute'], range: '3y' }
  const params = toStatsParams(filters)
  assert.equal(params.get('lines'), '18,U6')
  assert.equal(params.get('types'), 'acute,planned', 'feste Reihenfolge, unabhängig von der Auswahlreihenfolge')
  assert.deepEqual(parseStatsParams(params), {
    lines: ['18', 'U6'], station: { id: 60201234, name: null }, types: ['acute', 'planned'], range: '3y',
  })
})

test('Adresse: unbekannte Werte fallen still weg, alle Arten = kein Filter', () => {
  const parsed = parseStatsParams(new URLSearchParams('types=acute,foo&range=10y&station=abc'))
  assert.deepEqual(parsed.types, ['acute'])
  assert.equal(parsed.range, DEFAULT_STATS_RANGE)
  assert.equal(parsed.station, null)
  assert.deepEqual(parseStatsParams(new URLSearchParams(`types=${STATS_TYPES.join(',')}`)).types, [])
})

test('API-Anfrage: Zeitraum auf die Minute abgerundet, Default 90 Tage', () => {
  const query = statsApiQuery(emptyStatsFilters(), lineIds, now)
  assert.deepEqual(query, { from: '2026-08-07T10:20:00.000Z', to: '2026-11-05T10:20:00.000Z' })
})

test('API-Anfrage: 3 Jahre bleiben unter dem API-Maximum von 1098 Tagen', () => {
  const query = statsApiQuery({ ...emptyStatsFilters(), range: '3y' }, lineIds, now)
  assert.ok(query)
  const days = (Date.parse(query.to) - Date.parse(query.from)) / 86_400_000
  assert.ok(days <= 1098, `${days} Tage`)
})

test('API-Anfrage: Linien → IDs, Haltestelle, Arten', () => {
  const query = statsApiQuery(
    { lines: ['U6', '18', 'gibt-es-nicht'], station: { id: 5, name: null }, types: ['construction'], range: '30d' },
    lineIds,
    now,
  )
  assert.ok(query)
  assert.equal(query.line_ids, '3,7')
  assert.equal(query.station_id, 5)
  assert.equal(query.type, 'construction')
})

test('API-Anfrage: nur unbekannte Linien gewählt → keine Anfrage statt ungefiltert', () => {
  assert.equal(statsApiQuery({ ...emptyStatsFilters(), lines: ['X99'] }, lineIds, now), null)
})

test('Bucket-Beschriftung in Wiener Zeit', () => {
  // 2026-09-30T22:00Z ist der 1. Oktober, Mitternacht in Wien.
  assert.match(bucketLabel('2026-09-30T22:00:00.000Z', 'day', 'de-AT'), /^1\. Okt/)
  assert.match(bucketLabel('2026-09-30T22:00:00.000Z', 'month', 'de-AT'), /Okt.*2026/)
})

test('Vertrag: der API-Snapshot kennt GET /v1/disruptions/stats mit allen Filtern', () => {
  const params = openapi.paths['/v1/disruptions/stats'].get.parameters.map((/** @type {{ name: string }} */ p) => p.name)
  for (const name of ['line_ids', 'station_id', 'type', 'from', 'to']) assert.ok(params.includes(name), name)
  assert.deepEqual(openapi.components.schemas.NoticeType.enum, [...STATS_TYPES])
})

test('Seite zählt nur serverseitig und hält den Filterstand in der Adresse', () => {
  assert.match(pageSrc, /fetchDisruptionStats\(/)
  assert.doesNotMatch(pageSrc, /fetchAllDisruptionPages|fetchArchive/, 'kein Aggregieren im Client')
  assert.match(pageSrc, /toStatsParams\(filters\)/)
  assert.match(pageSrc, /parseStatsParams\(page\.url\.searchParams\)/)
})

test('Verlauf hat eine Tabellenansicht (nicht nur Farbe/Balken)', () => {
  assert.match(pageSrc, /<details[\s\S]*<table/)
})

test('Seite ist in der Hauptnavigation und in der Sitemap verlinkt, nicht im Footer', () => {
  assert.match(read('../src/lib/navItems.ts'), /href: '\/statistik'/)
  assert.equal((layoutSrc.match(/href="\/statistik"/g) ?? []).length, 0, 'Statistik steht bewusst nicht im Footer')
  assert.match(sitemapSrc, /'\/statistik\/'/)
})

test('Linienliste nicht ladbar + Linien in der Adresse: Fehler statt ewigem Ladezustand', () => {
  assert.match(pageSrc, /linesState === 'failed'[\s\S]{0,200}error = 'errors\.statsLoadFailed'/)
  assert.match(pageSrc, /linesState = 'failed'/)
})
