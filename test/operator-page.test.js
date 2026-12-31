// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { operatorCounts, operatorPath, OPERATOR_WEBSITES } from '../src/lib/operatorPage.ts'

const NOW = Date.parse('2026-12-05T10:00:00Z')

/** @param {Partial<import('../src/lib/types/index.js').Disruption>} over */
const d = (over) =>
  /** @type {import('../src/lib/types/index.js').Disruption} */ (
    /** @type {unknown} */ ({
      id: over.id ?? 'x',
      status: 'active',
      kind: 'disruption',
      is_news: false,
      is_stop_change: false,
      is_campaign: false,
      start_time: '2026-12-05T09:00:00Z',
      end_time: null,
      category: { id: 1, name: 'Störung', slug: 'stoerung' },
      ...over,
    })
  )

test('operatorCounts zählt akute Störungen und Meldungsarten, Aktionen nicht', () => {
  const counts = operatorCounts(
    [
      d({ id: 'a' }),
      d({ id: 'b', kind: 'elevator' }),
      d({ id: 'c', kind: 'construction' }),
      d({ id: 'k', is_campaign: true }),
      d({ id: 'p', start_time: '2026-12-06T09:00:00Z' }),
    ],
    NOW,
  )
  assert.equal(counts.total, 4)
  assert.equal(counts.acute, 1)
  assert.deepEqual(
    counts.byType.map((b) => b.type),
    counts.byType.map((b) => b.type).filter((t, i, all) => all.indexOf(t) === i),
  )
  assert.equal(counts.byType.find((b) => b.type === 'elevator')?.count, 1)
  assert.equal(counts.byType.find((b) => b.type === 'construction')?.count, 1)
})

test('operatorCounts ohne Meldungen', () => {
  assert.deepEqual(operatorCounts([], NOW), { total: 0, acute: 0, byType: [] })
})

test('operatorPath und Websites', () => {
  assert.equal(operatorPath('wiener-linien'), '/betreiber/wiener-linien')
  assert.equal(operatorPath('a b'), '/betreiber/a%20b')
  assert.match(OPERATOR_WEBSITES.oebb, /^https:\/\//)
})

test('operatorCounts: Haltestellenhinweise zählen nicht als akute Störung', () => {
  const hint = d({ id: 'h', provider: 'wiener-linien', category_id: 3, stop_notice: { group: 'x', mentioned_lines: ['1'] } })
  const counts = operatorCounts([d({ id: 'x' }), hint], NOW)
  assert.equal(counts.total, 2)
  assert.equal(counts.acute, 1)
})
