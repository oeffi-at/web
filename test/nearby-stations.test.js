// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { formatStationDistance, geolocationErrorState, nearestStations } from '../src/lib/nearbyStations.ts'

/**
 * @param {number} id
 * @param {string} name
 * @param {number} lat
 * @param {number} lon
 * @returns {import('../src/lib/api/monitor').MonitorStationDirectoryEntry}
 */
const station = (id, name, lat, lon) => ({
  id,
  name,
  municipality: 'Wien',
  lat,
  lon,
  lines: ['U1'],
})

test('returns at most five stations within five kilometres, nearest first', () => {
  const origin = { lat: 48.2, lon: 16.37 }
  const candidates = [
    station(6, 'Zu weit', 48.3, 16.37),
    station(2, 'B', 48.201, 16.37),
    station(1, 'A', 48.201, 16.37),
    station(3, 'C', 48.202, 16.37),
    station(4, 'D', 48.203, 16.37),
    station(5, 'E', 48.204, 16.37),
    station(7, 'F', 48.205, 16.37),
  ]
  assert.deepEqual(nearestStations(origin, candidates).map((s) => s.id), [1, 2, 3, 4, 5])
})

test('rejects invalid coordinates and preserves no user location', () => {
  assert.deepEqual(nearestStations({ lat: Number.NaN, lon: 16.37 }, []), [])
})


test('includes the five-kilometre boundary and excludes anything beyond it', () => {
  const origin = { lat: 0, lon: 0 }
  /** @param {number} metres */
  const degreesForMetres = (metres) => metres / 6_371_000 * 180 / Math.PI
  const candidates = [
    station(1, 'Boundary', degreesForMetres(5_000), 0),
    station(2, 'Outside', degreesForMetres(5_001), 0),
  ]
  assert.deepEqual(nearestStations(origin, candidates).map((s) => s.id), [1])
})

test('uses name and then id as stable tie breakers and formats rounded distance', () => {
  const origin = { lat: 48.2, lon: 16.37 }
  const candidates = [
    station(3, 'Same', 48.201, 16.37),
    station(2, 'Same', 48.201, 16.37),
    station(1, 'Alpha', 48.201, 16.37),
  ]
  assert.deepEqual(nearestStations(origin, candidates).map((s) => s.id), [1, 2, 3])
  assert.equal(formatStationDistance(843), '840 m')
})


test('maps every browser geolocation error code to a distinct quiet state', () => {
  /** @param {number} code */
  const error = (code) => /** @type {Pick<GeolocationPositionError, 'code' | 'PERMISSION_DENIED' | 'TIMEOUT'>} */ (
    { code, PERMISSION_DENIED: 1, TIMEOUT: 3 }
  )
  assert.equal(geolocationErrorState(error(1)), 'denied')
  assert.equal(geolocationErrorState(error(3)), 'timeout')
  assert.equal(geolocationErrorState(error(2)), 'unavailable')
})
