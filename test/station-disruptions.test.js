// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { stationDisruptionSections } from '../src/lib/stationDisruptions.ts'

const NOW = Date.parse('2026-11-19T12:00:00Z')

/** Nur die Felder, die die Gliederung liest. @param {string} id @param {Record<string, unknown>} [o] @returns {any} */
function d(id, o = {}) {
  return {
    id, provider: 'wiener-linien', category_id: 1, is_news: false, is_stop_change: false, kind: 'disruption',
    title: id, start_time: '2026-11-19T10:00:00Z', impacts: [{ line: '26' }], affected_stations: [{ station_id: 1, name: 'Josef-Baumann-Gasse' }],
    related: [], ...o,
  }
}
const notice = (/** @type {string} */ id, /** @type {string|null} */ group, line = '25') =>
  d(id, { category_id: 3, title: `Ersatzbus hält ${id}`, impacts: [{ line }], stop_notice: group ? { group, mentioned_lines: ['25', '26'] } : null })

test('Josef-Baumann-Gasse: drei Baustellen, je eine Karte; Hinweise hängen an ihrer Meldung', () => {
  const gleisbau = d('gleisbau', { kind: 'construction', impacts: [{ line: '25' }, { line: '26' }, { line: '27' }] })
  const sanierung = d('sanierung', { kind: 'construction', impacts: [{ line: '26A' }] })
  const umleitung = d('umleitung', { kind: 'construction', is_stop_change: true, impacts: [{ line: '26A' }] })
  const unfall = d('unfall')
  const notices = [notice('h1', 'gleisbau'), notice('h2', 'gleisbau', '26'), notice('h3', 'gleisbau', '27'), notice('h4', 'gleisbau', 'N20')]
  const s = stationDisruptionSections([unfall, gleisbau, sanierung, umleitung, ...notices], [], NOW)
  assert.deepEqual(s.acute.map((x) => x.id), ['unfall'])
  assert.deepEqual(s.current.map((x) => x.id), ['gleisbau', 'sanierung', 'umleitung'])
  assert.equal(s.orphanBundles.length, 0)
  assert.equal(s.total, 4)
})

test('Hinweis ohne Meldung an der Haltestelle ist eine eigene Karte, geplante stehen getrennt', () => {
  const planned = d('silvester', { start_time: '2026-12-31T19:00:00Z' })
  const s = stationDisruptionSections([notice('h1', null)], [planned], NOW)
  assert.equal(s.orphanBundles.length, 1)
  assert.deepEqual(s.later.map((x) => x.id), ['silvester'])
  assert.equal(s.total, 2)
})
