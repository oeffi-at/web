// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { stationAlertScopeKey, stationScopedAlert } from '../src/lib/stationAlertScope.ts'

/**
 * @param {'line' | 'stations' | 'unresolved'} location_scope
 * @param {Array<{ station_id: number, name: string, directions: string[] }>} affected_stations
 * @returns {Pick<import('../src/lib/types').Disruption, 'location_scope' | 'affected_stations'>}
 */
const disruption = (location_scope, affected_stations = []) => ({ location_scope, affected_stations })

test('keeps line-wide, exact and unresolved station scopes distinct', () => {
  assert.equal(stationAlertScopeKey(disruption('line'), 1), 'monitor.alertScopeLine')
  assert.equal(
    stationAlertScopeKey(disruption('stations', [{ station_id: 1, name: 'A', directions: [] }]), 1),
    'monitor.alertScopeStation',
  )
  assert.equal(stationAlertScopeKey(disruption('unresolved'), 1), 'monitor.alertScopeUnresolved')
  assert.equal(
    stationAlertScopeKey(disruption('stations', [{ station_id: 2, name: 'B', directions: [] }]), 1),
    'monitor.alertScopeUnresolved',
  )
})

test('stationScopedAlert picks only a notice assigned to exactly this station (e.g. a platform closure)', () => {
  const lineWide = { id: 'a', ...disruption('line') }
  const elsewhere = { id: 'b', ...disruption('stations', [{ station_id: 2, name: 'B', directions: ['1'] }]) }
  const here = { id: 'c', ...disruption('stations', [{ station_id: 1, name: 'Neue Donau', directions: ['1'] }]) }
  assert.equal(stationScopedAlert([lineWide, elsewhere, here], 1)?.id, 'c')
  assert.equal(stationScopedAlert([lineWide, elsewhere], 1), undefined)
  assert.equal(stationScopedAlert([], 1), undefined)
})
