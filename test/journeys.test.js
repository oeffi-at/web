// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Verbindungssuche (oeffi-api ADR-0056): Adresse der Suche, Wiener Zeit, Anzeige.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatJourneyDuration,
  journeyKey,
  mergeJourneys,
  journeyChips,
  journeyClock,
  journeyDisrupted,
  journeySearchQuery,
  parseJourneySearch,
  endpointRef,
  endpointQuery,
  roundCoordinate,
  samePlace,
  viennaWallClock,
  viennaWallClockToIso,
} from '../src/lib/journeys.ts'

test('liest die Suche aus der Adresse und verwirft Ungültiges', () => {
  assert.deepEqual(parseJourneySearch(new URLSearchParams('von=1198&nach=1095&zeit=2026-12-21T09:00&ankunft=1')), {
    from: { kind: 'station', id: 1198 },
    to: { kind: 'station', id: 1095 },
    time: '2026-12-21T09:00',
    arriveBy: true,
  })
  assert.deepEqual(parseJourneySearch(new URLSearchParams('von=abc&nach=-3&zeit=morgen')), {
    from: null,
    to: null,
    time: null,
    arriveBy: false,
  })
})

test('schreibt die Suche zurück, „ankunft“ nur mit Zeit', () => {
  /** @type {import('../src/lib/journeys.ts').EndpointRef} */
  const a = { kind: 'station', id: 1198 }
  /** @type {import('../src/lib/journeys.ts').EndpointRef} */
  const b = { kind: 'station', id: 1095 }
  assert.equal(journeySearchQuery({ from: a, to: b, time: null, arriveBy: true }), '?von=1198&nach=1095')
  assert.equal(
    journeySearchQuery({ from: a, to: b, time: '2026-12-21T09:00', arriveBy: true }),
    '?von=1198&nach=1095&zeit=2026-12-21T09%3A00&ankunft=1',
  )
  assert.equal(journeySearchQuery({ from: null, to: null, time: null, arriveBy: false }), '')
})

test('rechnet Wiener Ortszeit in ISO mit Offset um, auch im Sommer', () => {
  assert.equal(viennaWallClockToIso('2026-12-21T09:00'), '2026-12-21T09:00:00+01:00')
  assert.equal(viennaWallClockToIso('2026-07-01T09:00'), '2026-07-01T09:00:00+02:00')
  assert.equal(viennaWallClockToIso('gestern'), null)
  assert.equal(viennaWallClock(Date.parse('2026-12-21T08:00:00Z')), '2026-12-21T09:00')
})

test('Uhrzeit aus der API-Zeit, unabhängig von der Zeitzone des Geräts', () => {
  assert.equal(journeyClock('2026-12-21T08:58:00+01:00'), '08:58')
})

test('Dauer in Minuten und Stunden', () => {
  const units = { minutes: 'Min.', hours: 'Std.' }
  assert.equal(formatJourneyDuration(9, units), '9 Min.')
  assert.equal(formatJourneyDuration(60, units), '1 Std.')
  assert.equal(formatJourneyDuration(145, units), '2 Std. 25 Min.')
})

test('Kurzform: Linien und Fußwege, Störung je Fahrt', () => {
  /** @type {import('../src/lib/journeys.ts').LegLike[]} */
  const legs = [
    { type: 'walk', line: null, duration_minutes: 4, disruption_ids: [] },
    { type: 'transit', line: 'U1', duration_minutes: 9, disruption_ids: ['u1-x'] },
    { type: 'walk', line: null, duration_minutes: 0, disruption_ids: [] },
    { type: 'transit', line: 'S7', duration_minutes: 15, disruption_ids: [] },
  ]
  assert.deepEqual(journeyChips(legs), [
    { kind: 'walk', minutes: 4 },
    { kind: 'line', line: 'U1', disrupted: true },
    { kind: 'line', line: 'S7', disrupted: false },
  ])
  assert.equal(journeyDisrupted(legs), true)
  assert.equal(journeyDisrupted(legs.slice(3)), false)
})

test('Verbindungen: gleiche Zeiten über andere Linien bleiben getrennt, Doppelte fallen weg', () => {
  /** @type {(dep: string, arr: string, ...lines: string[]) => import('../src/lib/journeys.ts').JourneyLike} */
  const j = (dep, arr, ...lines) => ({
    departure: { time_planned: dep },
    arrival: { time_planned: arr },
    legs: lines.map((line) => (line === '~' ? { type: 'walk', line: null } : { type: 'transit', line })),
  })
  const a = j('2026-12-20T08:00:00+01:00', '2026-12-20T08:20:00+01:00', 'U1', '~', 'U4')
  const b = j('2026-12-20T08:00:00+01:00', '2026-12-20T08:20:00+01:00', 'U2', 'U4')
  const c = j('2026-12-20T08:10:00+01:00', '2026-12-20T08:30:00+01:00', 'U1', '~', 'U4')
  assert.notEqual(journeyKey(a), journeyKey(b))
  assert.deepEqual(mergeJourneys([a, b], [b, c, c]), [a, b, c])
  assert.deepEqual(mergeJourneys([], [a, a]), [a])
})

test('Orte: Koordinate mit Namen in der Adresse, gerundet; eigener Standort nie', () => {
  const parsed = parseJourneySearch(new URLSearchParams('von=48.208512,16.372145&von_name=Stephansplatz 3&nach=1x,2'))
  assert.deepEqual(parsed.from, { kind: 'coordinate', lat: 48.2085, lon: 16.3721, name: 'Stephansplatz 3' })
  assert.equal(parsed.to, null)
  assert.equal(parseJourneySearch(new URLSearchParams('von=95,16')).from, null)

  /** @type {import('../src/lib/journeys.ts').PlaceChoice} */
  const address = { kind: 'coordinate', lat: 48.208512, lon: 16.372145, name: 'Stephansplatz 3', locality: 'Wien', own: false }
  /** @type {import('../src/lib/journeys.ts').PlaceChoice} */
  const own = { ...address, name: 'Mein Standort', own: true }
  /** @type {import('../src/lib/journeys.ts').PlaceChoice} */
  const station = { kind: 'station', id: 60201040, name: 'Praterstern', municipality: 'Wien' }
  assert.equal(
    journeySearchQuery({ from: endpointRef(address), to: endpointRef(station), time: null, arriveBy: false }),
    '?von=48.2085%2C16.3721&von_name=Stephansplatz+3&nach=60201040',
  )
  assert.equal(endpointRef(own), null)
  assert.deepEqual(endpointQuery('from', own), { from_lat: 48.2085, from_lon: 16.3721 })
  assert.deepEqual(endpointQuery('to', station), { to_station: 60201040 })
  assert.equal(roundCoordinate(16.37215), 16.3722)
  assert.equal(samePlace(address, own), true)
  assert.equal(samePlace(address, station), false)
})

test('Verbindungssuche steht in der Sitemap und im Menü', async () => {
  const { readFileSync } = await import('node:fs')
  const read = (/** @type {string} */ path) => readFileSync(new URL(path, import.meta.url), 'utf8')
  assert.match(read('../src/routes/sitemap.xml/+server.ts'), /path: '\/verbindung\/'/)
  assert.match(read('../src/lib/navItems.ts'), /href: '\/verbindung'/)
})
