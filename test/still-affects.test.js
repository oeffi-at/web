// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { stillAffectsApplies } from '../src/lib/stillAffects.ts'

const NOW = Date.parse('2026-11-19T12:00:00Z')

/** @param {Record<string, unknown>} overrides */
function d(overrides = {}) {
  return /** @type {any} */ ({
    kind: 'disruption',
    is_news: false,
    is_stop_change: false,
    start_time: '2026-11-19T11:00:00Z',
    elevator_notice: null,
    ...overrides,
  })
}

test('akute Störung: „Betrifft mich noch“ wird angeboten', () => {
  assert.equal(stillAffectsApplies(d(), NOW), true)
})

test('Bauarbeiten, Haltestellenänderung, News und geplante Meldungen: nicht', () => {
  assert.equal(stillAffectsApplies(d({ kind: 'construction' }), NOW), false)
  assert.equal(stillAffectsApplies(d({ is_stop_change: true }), NOW), false)
  assert.equal(stillAffectsApplies(d({ is_news: true }), NOW), false)
  assert.equal(stillAffectsApplies(d({ start_time: '2026-11-20T08:00:00Z' }), NOW), false)
})

test('Aufzug: nur bei einer Störung, nicht bei Wartung oder unbekannt', () => {
  assert.equal(stillAffectsApplies(d({ kind: 'elevator', elevator_notice: 'outage' }), NOW), true)
  assert.equal(stillAffectsApplies(d({ kind: 'elevator', elevator_notice: 'maintenance' }), NOW), false)
  assert.equal(stillAffectsApplies(d({ kind: 'elevator', elevator_notice: null }), NOW), false)
  assert.equal(stillAffectsApplies(d({ kind: 'elevator', elevator_notice: undefined }), NOW), false)
})
