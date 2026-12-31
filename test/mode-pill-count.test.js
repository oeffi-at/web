// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { countsOnModePill } from '../src/lib/modePillCount.ts'

const NOW = Date.parse('2026-11-15T12:00:00Z')

/** @param {Record<string, unknown>} overrides */
function d(overrides = {}) {
  return /** @type {any} */ ({
    provider: 'wiener-linien',
    category_id: 2,
    kind: 'disruption',
    is_news: false,
    is_stop_change: false,
    start_time: '2026-11-15T11:00:00Z',
    ...overrides,
  })
}

test('zählt akute Störungen und Haltestellenhinweise', () => {
  assert.equal(countsOnModePill(d(), NOW), true)
  assert.equal(countsOnModePill(d({ category_id: 3 }), NOW), true)
  // Ein Hinweis zählt auch, wenn die Quelle ihn als Bauarbeit einordnet.
  assert.equal(countsOnModePill(d({ category_id: 3, kind: 'construction' }), NOW), true)
})

test('zählt keine Aufzüge, Bauarbeiten, Haltestellenänderungen und Ankündigungen', () => {
  assert.equal(countsOnModePill(d({ kind: 'elevator' }), NOW), false)
  assert.equal(countsOnModePill(d({ kind: 'construction' }), NOW), false)
  assert.equal(countsOnModePill(d({ is_stop_change: true }), NOW), false)
  assert.equal(countsOnModePill(d({ is_news: true }), NOW), false)
  assert.equal(countsOnModePill(d({ start_time: '2026-11-16T08:00:00Z' }), NOW), false, 'Beginn in der Zukunft')
})
