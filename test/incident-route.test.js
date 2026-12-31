// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// deckt die fachliche Korrektur des gemeldeten Fehlers
// ("3 betroffene Haltestellen im Text, nur 1 Marker im Diagramm") ab.
// Konvention wie test/other-lines.test.js: node:test, assert/strict,
// handgebaute Minimal-Fixtures mit JSDoc-Casts, keine Framework-Abhängigkeit.
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  resolveIncidentRoute,
  directionOptions,
  shouldOfferDirectionSwitcher,
  resolveIncidentRoutes,
  diagramHighlightIds,
  affectedSummary,
} from '../src/lib/incidentRoute.ts'

// ── Fixture-Builder ────────────────────────────────────────────────────

/**
 * @param {number} id
 * @param {string} name
 * @param {string[]} dirs
 * @returns {import('../src/lib/incidentRoute.ts').AffectedStationLike}
 */
function st(id, name, dirs) {
  return { station_id: id, name, directions: dirs }
}

/**
 * @param {number} id
 * @param {string} name
 * @param {number} order
 * @param {number} [lat]
 * @param {number} [lon]
 * @returns {import('../src/lib/incidentRoute.ts').RouteStopLike}
 */
function stop(id, name, order, lat = 48, lon = 16) {
  return { station_id: id, name, order, lat, lon }
}

/**
 * @param {string} id
 * @param {import('../src/lib/incidentRoute.ts').RouteStopLike[]} stops
 * @param {boolean} [ambiguous]
 * @returns {import('../src/lib/incidentRoute.ts').RouteVariantLike}
 */
function variant(id, stops, ambiguous = false) {
  return { id, label: null, ambiguous, stops }
}

/**
 * @param {string} code
 * @param {import('../src/lib/incidentRoute.ts').RouteVariantLike[]} variants
 * @returns {import('../src/lib/incidentRoute.ts').RouteDirectionLike}
 */
function dir(code, variants) {
  return { code, label: code, from: null, to: null, variants }
}

/**
 * @param {import('../src/lib/incidentRoute.ts').RouteDirectionLike[]} directions
 * @returns {import('../src/lib/incidentRoute.ts').RouteLike}
 */
function route(...directions) {
  return { directions }
}

// ── A. Abdeckung (die Regression) ──────────────────────────────────────

test('1 Station → 1 Marker', () => {
  const affected = [st(1, 'A', ['H'])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.placed.length, 1)
  assert.equal(res.coverage, 'full')
  assert.equal(diagramHighlightIds(res).size, 1)
})

test('REGRESSION: 3 Stationen auf einer Variante → alle 3 werden platziert', () => {
  const affected = [st(1, 'A', ['H']), st(2, 'B', ['H']), st(3, 'C', ['H'])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.resolvedCount, 3)
  assert.equal(res.coverage, 'full')
  assert.deepEqual(res.unplaced, [])
  assert.equal(diagramHighlightIds(res).size, 3)
})

test('3 Stationen über zwei Richtungscodes verteilt lösen trotzdem gemeinsam auf', () => {
  // A nur für H gemeldet, B nur für R, C für beide — alle drei sind
  // tatsächliche Stops der H-Variante. Der alte, direktionale Vorfilter
  // hätte B verloren.
  const affected = [st(1, 'A', ['H']), st(2, 'B', ['R']), st(3, 'C', ['H', 'R'])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.resolvedCount, 3)
  const b = res.placed.find((p) => p.station_id === 2)
  assert.equal(b?.directionConfirmed, false)
  const a = res.placed.find((p) => p.station_id === 1)
  assert.equal(a?.directionConfirmed, true)
})

test('Station nur auf Variante 2 → Variante 2 wird gewählt', () => {
  const affected = [st(1, 'A', ['H']), st(2, 'B', ['H']), st(3, 'C', ['H'])]
  const v1 = variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1)])
  const v2 = variant('v2', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])
  const r = route(dir('H', [v1, v2]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.rendering?.variantId, 'v2')
  assert.equal(res.resolvedCount, 3)
})

test('Abdeckung schlägt Richtungsübereinstimmung', () => {
  const affected = [st(1, 'A', ['H']), st(2, 'B', []), st(3, 'C', [])]
  const hDir = dir('H', [variant('vh', [stop(1, 'A', 0)])])
  const rDir = dir('R', [variant('vr', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])])
  const res = resolveIncidentRoute(affected, route(hDir, rDir))
  assert.equal(res.rendering?.directionCode, 'R')
  assert.equal(res.resolvedCount, 3)
})

// ── B. Tie-Breaking ─────────────────────────────────────────────────────

test('gleiche Abdeckung → Richtungsübereinstimmung entscheidet', () => {
  const affected = [st(1, 'A', ['H'])]
  const hDir = dir('H', [variant('vh', [stop(1, 'A', 0)])])
  const rDir = dir('R', [variant('vr', [stop(1, 'A', 0)])])
  const res = resolveIncidentRoute(affected, route(rDir, hDir))
  assert.equal(res.rendering?.directionCode, 'H')
})

test('gleiche Abdeckung und Übereinstimmung → engere Spannweite entscheidet', () => {
  const affected = [st(1, 'A', []), st(2, 'B', [])]
  const wide = variant('wide', [stop(1, 'A', 0), stop(9, 'X', 1), stop(9, 'X', 2), stop(2, 'B', 3)])
  const tight = variant('tight', [stop(1, 'A', 0), stop(2, 'B', 1)])
  const res = resolveIncidentRoute(affected, route(dir('H', [wide, tight])))
  assert.equal(res.rendering?.variantId, 'tight')
})

test('vollständige Gleichheit → Dokumentreihenfolge, stabil über mehrere Aufrufe', () => {
  const affected = [st(1, 'A', [])]
  const v1 = variant('v1', [stop(1, 'A', 0)])
  const v2 = variant('v2', [stop(1, 'A', 0)])
  const r = route(dir('H', [v1, v2]))
  const res1 = resolveIncidentRoute(affected, r)
  const res2 = resolveIncidentRoute(affected, r)
  assert.equal(res1.rendering?.variantId, 'v1')
  assert.deepEqual(res1, res2)
})

test('preferDirectionCode greift, wenn diese Richtung Abdeckung hat', () => {
  const affected = [st(1, 'A', [])]
  const hDir = dir('H', [variant('vh', [stop(1, 'A', 0)])])
  const rDir = dir('R', [variant('vr', [stop(1, 'A', 0)])])
  const res = resolveIncidentRoute(affected, route(hDir, rDir), { preferDirectionCode: 'R' })
  assert.equal(res.rendering?.directionCode, 'R')
})

test('preferDirectionCode ohne Abdeckung wird ignoriert', () => {
  const affected = [st(1, 'A', [])]
  const hDir = dir('H', [variant('vh', [stop(1, 'A', 0)])])
  const rDir = dir('R', [variant('vr', [stop(9, 'Z', 0)])])
  const res = resolveIncidentRoute(affected, route(hDir, rDir), { preferDirectionCode: 'R' })
  assert.equal(res.rendering?.directionCode, 'H')
})

// ── C. Nie stillschweigend verwerfen ────────────────────────────────────

test('Station auf keiner Variante → reason "not-on-route", coverage "partial"', () => {
  const affected = [st(1, 'A', []), st(2, 'B', []), st(9, 'Ghost', [])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.totalAffected, 3)
  assert.equal(res.resolvedCount, 2)
  assert.equal(res.coverage, 'partial')
  assert.deepEqual(res.unplaced, [{ station_id: 9, name: 'Ghost', reason: 'not-on-route' }])
})

test('Station nur auf mehrdeutiger Variante → reason "ambiguous-variant-only", Rest rendert weiter', () => {
  const affected = [st(1, 'A', []), st(9, 'Ambig', [])]
  const good = variant('v1', [stop(1, 'A', 0)])
  const ambig = variant('v2', [stop(1, 'A', 0), stop(9, 'Ambig', 1)], true)
  const res = resolveIncidentRoute(affected, route(dir('H', [good, ambig])))
  assert.equal(res.rendering?.variantId, 'v1')
  assert.equal(res.resolvedCount, 1)
  assert.deepEqual(res.unplaced, [{ station_id: 9, name: 'Ambig', reason: 'ambiguous-variant-only' }])
})

test('alle Varianten mehrdeutig → kein Rendering, aber Namen/Anzahl vollständig berichtet', () => {
  const affected = [st(1, 'A', []), st(2, 'B', [])]
  const ambig = variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1)], true)
  const res = resolveIncidentRoute(affected, route(dir('H', [ambig])))
  assert.equal(res.rendering, null)
  assert.equal(res.totalAffected, 2)
  assert.equal(res.coverage, 'none')
  assert.equal(res.unplaced.length, 2)
  assert.ok(res.unplaced.every((u) => u.reason === 'ambiguous-variant-only'))
})

test('Station nur auf einer unterlegenen Variante → reason "other-variant"', () => {
  const affected = [st(1, 'A', []), st(2, 'B', []), st(3, 'C', [])]
  const winner = variant('winner', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])
  const loser = variant('loser', [stop(1, 'A', 0), stop(9, 'D', 1)])
  const res = resolveIncidentRoute([...affected, st(9, 'D', [])], route(dir('H', [winner, loser])))
  const d = res.unplaced.find((u) => u.station_id === 9)
  assert.equal(d?.reason, 'other-variant')
})

// ── D. Kontiguität ───────────────────────────────────────────────────────

test('lückenlose Indizes → contiguous, rangeLabel "A → C"', () => {
  const affected = [st(1, 'A', []), st(2, 'B', []), st(3, 'C', [])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.contiguous, true)
  assert.equal(res.rangeLabel, 'A → C')
  assert.deepEqual(res.orderBounds, { first: 0, last: 2 })
})

test('Lücke im Index → kein rangeLabel, Fokus spannt trotzdem first..last', () => {
  const affected = [st(1, 'A', []), st(3, 'C', [])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.contiguous, false)
  assert.equal(res.rangeLabel, null)
  assert.equal(res.rendering?.focus.fromIndex, 0)
  assert.equal(res.rendering?.focus.toIndex, 2)
})

test('Einzelstation → kein rangeLabel', () => {
  const affected = [st(1, 'A', [])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.contiguous, false)
  assert.equal(res.rangeLabel, null)
})

test('Schleifenlinie (station_id doppelt in der Variante) → contiguous immer false', () => {
  const affected = [st(1, 'A', []), st(2, 'B', [])]
  // A und B tauchen beide zweimal in derselben Variante auf (Ringlinie).
  const r = route(
    dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(1, 'A', 2), stop(2, 'B', 3)])]),
  )
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.contiguous, false)
})

test('nicht-dichte order-Werte auf benachbarten Stops → trotzdem contiguous (Index, nicht Arithmetik)', () => {
  const affected = [st(1, 'A', []), st(2, 'B', [])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 10), stop(2, 'B', 20)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.contiguous, true)
})

// ── E. Fokusfenster ───────────────────────────────────────────────────

test('Fokusfenster = first..last ± contextStops, an beiden Enden geclampt', () => {
  const affected = [st(3, 'D', [])]
  const stops = [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'D', 2), stop(4, 'E', 3), stop(5, 'F', 4)]
  const r = route(dir('H', [variant('v1', stops)]))
  const res = resolveIncidentRoute(affected, r, { contextStops: 1 })
  assert.equal(res.rendering?.focus.fromIndex, 1)
  assert.equal(res.rendering?.focus.toIndex, 3)

  // Am Rand: contextStops 3 bei Index 0 muss bei 0 geclampt bleiben.
  const affectedEdge = [st(1, 'A', [])]
  const resEdge = resolveIncidentRoute(affectedEdge, r, { contextStops: 3 })
  assert.equal(resEdge.rendering?.focus.fromIndex, 0)
})

test('contextStops: 0 → exakt first..last', () => {
  const affected = [st(1, 'A', []), st(3, 'D', [])]
  const stops = [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'D', 2)]
  const res = resolveIncidentRoute(affected, route(dir('H', [variant('v1', stops)])), { contextStops: 0 })
  assert.equal(res.rendering?.focus.fromIndex, 0)
  assert.equal(res.rendering?.focus.toIndex, 2)
})

test('rendering.stops ist das unangetastete volle Variantenarray', () => {
  const affected = [st(2, 'B', [])]
  const stops = [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2), stop(4, 'D', 3)]
  const res = resolveIncidentRoute(affected, route(dir('H', [variant('v1', stops)])))
  assert.equal(res.rendering?.stops.length, stops.length)
  assert.deepEqual(res.rendering?.stops, stops)
})

// ── F. Multi-Line ────────────────────────────────────────────────────

test('zwei Linien → die mit mehr platzierten Stationen gewinnt, all meldet beide', () => {
  const affected = [st(1, 'A', []), st(2, 'B', []), st(3, 'C', [])]
  const routeU1 = route(dir('H', [variant('v1', [stop(1, 'A', 0)])]))
  const routeU2 = route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])]))
  const { best, all } = resolveIncidentRoutes(affected, [
    { line: 'U1', route: routeU1 },
    { line: 'U2', route: routeU2 },
  ])
  assert.equal(best?.line, 'U2')
  assert.equal(all.length, 2)
})

test('route: null für einen Kandidaten wirft nicht, der andere gewinnt', () => {
  const affected = [st(1, 'A', [])]
  const routeU2 = route(dir('H', [variant('v1', [stop(1, 'A', 0)])]))
  assert.doesNotThrow(() => {
    const { best } = resolveIncidentRoutes(affected, [
      { line: 'U1', route: null },
      { line: 'U2', route: routeU2 },
    ])
    assert.equal(best?.line, 'U2')
  })
})

test('alle Kandidaten null → best ist null', () => {
  const affected = [st(1, 'A', [])]
  const { best, all } = resolveIncidentRoutes(affected, [
    { line: 'U1', route: null },
    { line: 'U2', route: undefined },
  ])
  assert.equal(best, null)
  assert.equal(all.length, 2)
  assert.ok(all.every((a) => a.resolution.coverage === 'none'))
})

// ── H. Edge Cases (Route/Eingabe) ────────────────────────────────────────

test('leere affected_stations → rendering null, coverage none', () => {
  const res = resolveIncidentRoute([], route(dir('H', [variant('v1', [stop(1, 'A', 0)])])))
  assert.equal(res.rendering, null)
  assert.equal(res.totalAffected, 0)
  assert.equal(res.coverage, 'none')
})

test('route null/undefined → alle Stationen "not-on-route"', () => {
  const affected = [st(1, 'A', [])]
  const resNull = resolveIncidentRoute(affected, null)
  const resUndef = resolveIncidentRoute(affected, undefined)
  for (const res of [resNull, resUndef]) {
    assert.equal(res.rendering, null)
    assert.deepEqual(res.unplaced, [{ station_id: 1, name: 'A', reason: 'not-on-route' }])
  }
})

test('route.directions: [] → wie fehlende Route', () => {
  const affected = [st(1, 'A', [])]
  const res = resolveIncidentRoute(affected, { directions: [] })
  assert.equal(res.rendering, null)
  assert.equal(res.coverage, 'none')
})

test('doppelte station_id in affected_stations wird dedupliziert', () => {
  const affected = [st(1, 'A', ['H']), st(1, 'A', ['R'])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0)])]))
  const res = resolveIncidentRoute(affected, r)
  assert.equal(res.totalAffected, 1)
})

// ── I. Richtungsschalter ────────────────────────────────────────────────

test('shouldOfferDirectionSwitcher: false bei identischer Stationsmenge je Richtung', () => {
  const affected = [st(1, 'A', [])]
  const hDir = dir('H', [variant('vh', [stop(1, 'A', 0)])])
  const rDir = dir('R', [variant('vr', [stop(1, 'A', 0)])])
  const opts = directionOptions(affected, route(hDir, rDir))
  assert.equal(shouldOfferDirectionSwitcher(opts), false)
})

test('shouldOfferDirectionSwitcher: true bei unterschiedlichen Mengen', () => {
  const affected = [st(1, 'A', []), st(2, 'B', [])]
  const hDir = dir('H', [variant('vh', [stop(1, 'A', 0), stop(2, 'B', 1)])])
  const rDir = dir('R', [variant('vr', [stop(1, 'A', 0)])])
  const opts = directionOptions(affected, route(hDir, rDir))
  assert.equal(shouldOfferDirectionSwitcher(opts), true)
})

test('directionOptions: Richtungen ohne jede Abdeckung fehlen im Ergebnis', () => {
  const affected = [st(1, 'A', [])]
  const hDir = dir('H', [variant('vh', [stop(1, 'A', 0)])])
  const rDir = dir('R', [variant('vr', [stop(9, 'Z', 0)])])
  const opts = directionOptions(affected, route(hDir, rDir))
  assert.equal(opts.length, 1)
  assert.equal(opts[0].code, 'H')
})

// ── J. affectedSummary ───────────────────────────────────────────────

test('affectedSummary: total ist immer die volle Anzahl, orderedNames vollständig', () => {
  const affected = [st(1, 'A', []), st(2, 'B', []), st(9, 'Ghost', [])]
  const r = route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1)])]))
  const res = resolveIncidentRoute(affected, r)
  const summary = affectedSummary(affected, res)
  assert.equal(summary.total, 3)
  assert.equal(summary.resolved, 2)
  assert.equal(summary.partial, true)
  assert.equal(summary.orderedNames.length, 3)
  assert.deepEqual(summary.notOnRouteNames, ['Ghost'])
})

// ── K. Invarianten über eine Fixture-Tabelle ────────────────────────────

const INVARIANT_CASES = [
  { name: '1 Station voll', affected: [st(1, 'A', [])], route: route(dir('H', [variant('v1', [stop(1, 'A', 0)])])) },
  {
    name: '3 Stationen voll',
    affected: [st(1, 'A', []), st(2, 'B', []), st(3, 'C', [])],
    route: route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2)])])),
  },
  {
    name: 'partial (1 nicht auf Route)',
    affected: [st(1, 'A', []), st(9, 'Ghost', [])],
    route: route(dir('H', [variant('v1', [stop(1, 'A', 0)])])),
  },
  { name: 'route null', affected: [st(1, 'A', [])], route: null },
  { name: 'keine Stationen', affected: [], route: route(dir('H', [variant('v1', [stop(1, 'A', 0)])])) },
  {
    name: 'alle mehrdeutig',
    affected: [st(1, 'A', []), st(2, 'B', [])],
    route: route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1)], true)])),
  },
  {
    name: 'gestreute Indizes',
    affected: [st(1, 'A', []), st(4, 'D', [])],
    route: route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(3, 'C', 2), stop(4, 'D', 3)])])),
  },
  {
    name: 'Schleife',
    affected: [st(1, 'A', []), st(2, 'B', [])],
    route: route(dir('H', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1), stop(1, 'A', 2)])])),
  },
]

test('Invarianten gelten für jede Fixture', () => {
  for (const c of INVARIANT_CASES) {
    const res = resolveIncidentRoute(c.affected, c.route)
    const total = new Set(c.affected.map((s) => s.station_id)).size

    assert.equal(res.placed.length + res.unplaced.length, res.totalAffected, `${c.name}: placed+unplaced`)
    assert.equal(res.totalAffected, total, `${c.name}: totalAffected`)
    assert.equal(res.resolvedCount, res.placed.length, `${c.name}: resolvedCount`)
    assert.equal(diagramHighlightIds(res).size, res.placed.length, `${c.name}: highlightIds`)

    const summary = affectedSummary(c.affected, res)
    assert.equal(summary.total, total, `${c.name}: summary.total`)
    assert.equal(summary.orderedNames.length, total, `${c.name}: orderedNames.length`)

    const placedIds = new Set(res.placed.map((p) => p.station_id))
    const unplacedIds = new Set(res.unplaced.map((u) => u.station_id))
    assert.equal([...placedIds].filter((id) => unplacedIds.has(id)).length, 0, `${c.name}: disjoint`)

    if (res.rendering) {
      for (const p of res.placed) {
        assert.ok(p.index >= 0 && p.index < res.rendering.stops.length, `${c.name}: index in bounds`)
        assert.equal(res.rendering.stops[p.index].station_id, p.station_id, `${c.name}: index points to same station`)
      }
      if (res.indexBounds) {
        assert.ok(res.rendering.focus.fromIndex <= res.indexBounds.first, `${c.name}: focus covers first`)
        assert.ok(res.rendering.focus.toIndex >= res.indexBounds.last, `${c.name}: focus covers last`)
      }
    }
  }
})

// ── ADR-0033: Richtungscodes sind opak ("1"/"2"/leer statt "H"/"R") ────

test('ADR-0033: Codes "1"/"2" — Tie-Break über den gemeldeten Code, kein Filter', () => {
  const affected = [st(1, 'A', ['2']), st(2, 'B', ['2'])]
  const d1 = dir('1', [variant('v1', [stop(1, 'A', 0), stop(2, 'B', 1)])])
  const d2 = dir('2', [variant('v2', [stop(2, 'B', 0), stop(1, 'A', 1)])])
  const res = resolveIncidentRoute(affected, route(d1, d2))
  assert.equal(res.rendering?.directionCode, '2')
  assert.equal(res.placed.length, 2)
})

test('ADR-0033: leerer Richtungscode bleibt platzierbar', () => {
  const affected = [st(1, 'A', [''])]
  const res = resolveIncidentRoute(affected, route(dir('', [variant('v1', [stop(1, 'A', 0)])])))
  assert.equal(res.placed.length, 1)
  assert.equal(res.rendering?.directionCode, '')
})
