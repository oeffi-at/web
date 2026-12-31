// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildRouteMapGeoJson,
  sliceAroundRange,
  sliceAroundStation,
  pickLinesForStation,
  indexStops,
  zoomTier,
  ZOOM_TIERS,
} from '../src/lib/routeMapData.ts'

/** @param {number} id @param {number} [lon] */
const stop = (id, lon = 16 + id / 100) => ({ id, name: `S${id}`, lat: 48.2, lon })

test('Grundlinie verbindet alle Stops in Reihenfolge, Kanten zwischen betroffenen Stops sind rot', () => {
  const g = buildRouteMapGeoJson([
    { lineName: '11', color: '#c8102e', stops: [1, 2, 3, 4, 5].map((i) => stop(i)), affectedIds: new Set([2, 3, 4]) },
  ])
  assert.equal(g.lines.features.length, 1)
  assert.equal(g.lines.features[0].geometry.coordinates.length, 5)
  assert.equal(g.affectedLines.features.length, 2) // 2→3 und 3→4
  assert.deepEqual(
    g.stops.features.map((f) => f.properties?.affected),
    [false, true, true, true, false],
  )
})

test('ein einzelner betroffener Stop ergibt Marker, aber keine rote Kante', () => {
  const g = buildRouteMapGeoJson([
    { lineName: '11', color: '#c8102e', stops: [1, 2, 3].map((i) => stop(i)), affectedIds: new Set([2]) },
  ])
  assert.equal(g.affectedLines.features.length, 0)
  assert.equal(g.stops.features.filter((f) => f.properties?.affected).length, 1)
})

test('nicht zusammenhängende betroffene Stops werden nicht durch eine rote Kante überbrückt', () => {
  const g = buildRouteMapGeoJson([
    { lineName: '11', color: '#c8102e', stops: [1, 2, 3].map((i) => stop(i)), affectedIds: new Set([1, 3]) },
  ])
  assert.equal(g.affectedLines.features.length, 0)
})

test('geteilte Haltestellen werden nur einmal gezeichnet, Fokus und Label bleiben erhalten', () => {
  const g = buildRouteMapGeoJson(
    [
      { lineName: 'U6', color: '#9b6c42', stops: [stop(1), stop(2)], faded: true, labelled: false },
      { lineName: '11', color: '#c8102e', stops: [stop(2), stop(3)], faded: true, labelled: true },
    ],
    2,
  )
  assert.equal(g.stops.features.length, 3)
  const shared = g.stops.features.find((f) => f.properties?.id === 2)
  assert.equal(shared?.properties?.focus, true)
  assert.equal(shared?.properties?.labelled, true)
  assert.equal(g.lines.features.length, 2)
})

test('Stops ohne gültige Koordinaten werden ignoriert, leere Eingabe hat keine Bounds', () => {
  const g = buildRouteMapGeoJson([
    { lineName: '11', color: '#000', stops: [stop(1), { id: 2, name: 'x', lat: NaN, lon: 16 }] },
  ])
  assert.equal(g.stops.features.length, 1)
  assert.equal(g.lines.features.length, 0)
  assert.equal(buildRouteMapGeoJson([]).bounds, null)
})

test('Bounds umschließen alle Stops', () => {
  const g = buildRouteMapGeoJson([{ lineName: '11', color: '#000', stops: [stop(1, 16.1), stop(2, 16.3)] }])
  assert.deepEqual(g.bounds, [
    [16.1, 48.2],
    [16.3, 48.2],
  ])
})

test('sliceAroundRange / sliceAroundStation begrenzen an den Rändern', () => {
  const stops = [1, 2, 3, 4, 5, 6, 7].map((i) => stop(i))
  assert.deepEqual(sliceAroundRange(stops, 3, 4, 1).map((s) => s.id), [3, 4, 5, 6])
  assert.deepEqual(sliceAroundRange(stops, 0, 0, 2).map((s) => s.id), [1, 2, 3])
  assert.deepEqual(sliceAroundStation(stops, 7, 2).map((s) => s.id), [5, 6, 7])
  assert.deepEqual(sliceAroundStation(stops, 99, 2), [])
})

const bucket = (/** @type {string} */ n) =>
  /^U/.test(n) ? 'u_bahn' : /^S/.test(n) ? 'rail' : /^N?\d+[AB]$/.test(n) || /^N\d+$/.test(n) ? 'bus' : 'tram'
const isNight = (/** @type {string} */ n) => /^N\d+$/.test(n)

test('pickLinesForStation: U-Bahn vor Bahn vor Tram vor Bus, Nacht zuletzt, Deckel und Rest-Zähler', () => {
  const r = pickLinesForStation(['N25', '13A', '5', 'S1', 'U6', '5', '14A'], 4, bucket, isNight)
  assert.deepEqual(r.shown, ['U6', 'S1', '5', '13A'])
  assert.equal(r.hidden, 2)
})

test('pickLinesForStation: skip lädt die nächste Charge', () => {
  const lines = ['U1', 'U2', '5', '13A', 'N25']
  const first = pickLinesForStation(lines, 2, bucket, isNight)
  const next = pickLinesForStation(lines, 2, bucket, isNight, 2)
  assert.deepEqual(first.shown, ['U1', 'U2'])
  assert.deepEqual(next.shown, ['5', '13A'])
  assert.equal(next.hidden, 1)
  assert.deepEqual(pickLinesForStation(lines, 2, bucket, isNight, 4).shown, ['N25'])
})

test('zoomTier ordnet minZoom der größten nicht überschrittenen Stufe zu', () => {
  assert.equal(zoomTier(undefined), 0)
  assert.equal(zoomTier(11.5), 11.5)
  assert.equal(zoomTier(12.9), 11.5)
  assert.equal(zoomTier(20), ZOOM_TIERS[ZOOM_TIERS.length - 1])
})

test('abgeschwächte Segmente behalten ihre Linienfarbe; Tier und Fokus/Betroffen-Sichtbarkeit', () => {
  const g = buildRouteMapGeoJson(
    [
      { lineName: '5', color: '#e2001a', stops: [stop(1), stop(2), stop(3)], faded: true, minZoom: 13 },
      { lineName: 'U6', color: '#9b6c42', stops: [stop(3), stop(4)], faded: true, minZoom: 0 },
    ],
    2,
  )
  assert.equal(g.lines.features[0].properties?.color, '#e2001a')
  assert.equal(g.lines.features[0].properties?.faded, true)
  assert.equal(g.lines.features[0].properties?.tier, 13)
  const byId = (/** @type {number} */ id) => g.stops.features.find((f) => f.properties?.id === id)?.properties
  assert.equal(byId(1)?.tier, 13)
  assert.equal(byId(2)?.tier, 0) // Fokus bleibt immer sichtbar
  assert.equal(byId(3)?.tier, 0) // geteilt: kleinster Tier gewinnt
})

test('badges:false unterdrückt Marker-Badges, indexStops führt Umsteigelinien zusammen', () => {
  const segs = [
    { lineName: '5', color: '#000', stops: [{ ...stop(1), transfers: ['U1', '5'] }], badges: false },
    { lineName: '6', color: '#000', stops: [{ ...stop(1), transfers: ['U1', '6'] }] },
  ]
  const g = buildRouteMapGeoJson(segs)
  assert.equal(g.stops.features[0].properties?.badges, true) // ein Segment verlangt sie
  assert.equal(buildRouteMapGeoJson([segs[0]]).stops.features[0].properties?.badges, false)
  assert.deepEqual(indexStops(segs).get(1)?.transfers, ['U1', '5', '6'])
})
