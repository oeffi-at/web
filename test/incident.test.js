// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { incidentEnd, incidentIsActive, incidentMembers, incidentOf, incidentTextBlocks } from '../src/lib/incident.ts'

// oeffi-api ADR-0047: mehrere WL-Meldungen zu einem Ereignis bilden einen
// Vorfall. Jede Meldungsseite zeigt den Vorfall, die offene Meldung markiert.

const NOW = new Date('2026-12-03T12:00:00Z')

/** @param {Partial<import('../src/lib/types/index.ts').IncidentMember>} m */
function member(m) {
  return /** @type {import('../src/lib/types/index.ts').IncidentMember} */ ({
    id: 'x',
    title: 'x',
    description: '',
    status: 'active',
    lines: [],
    start_time: '2026-12-03T10:00:00Z',
    first_seen_at: '2026-12-03T10:00:00Z',
    deleted_at: null,
    effective_end_time: null,
    ...m,
  })
}

/** @param {import('../src/lib/types/index.ts').IncidentMember[]} disruptions */
function incident(disruptions) {
  return /** @type {import('../src/lib/types/index.ts').Incident} */ ({
    id: disruptions[0]?.id ?? 'x',
    title: 'Rettungseinsatz',
    full_title: '2, 5, 12: Rettungseinsatz',
    lines: ['2', '5', '12'],
    status: 'active',
    start_time: '2026-12-03T10:00:00Z',
    end_time: null,
    disruptions,
  })
}

const RETTUNG = incident([
  member({ id: '2-5-12-rettungseinsatz-2026-12-03', title: '2, 5, 12: Rettungseinsatz', lines: ['12', '2', '5'] }),
  member({ id: '2-rettungseinsatz-2026-12-03', title: '2: Rettungseinsatz', lines: ['2'] }),
  member({ id: '5-rettungseinsatz-2026-12-03', title: '5: Rettungseinsatz', lines: ['5'], status: 'deleted' }),
  member({ id: '12-rettungseinsatz-2026-12-03', title: '12: Rettungseinsatz', lines: ['12'], effective_end_time: '2026-12-03T11:00:00Z' }),
])

test('incidentOf: nur Vorfälle mit mindestens zwei Meldungen, auch ohne Feld', () => {
  assert.equal(incidentOf({ incident: RETTUNG }), RETTUNG)
  assert.equal(incidentOf({ incident: null }), null)
  assert.equal(incidentOf({}), null)
  assert.equal(incidentOf({ incident: incident([member({ id: 'a' })]) }), null)
})

test('incidentMembers: Reihenfolge der API, offene Meldung markiert, Ende erkannt', () => {
  const view = incidentMembers(RETTUNG, '5-rettungseinsatz-2026-12-03', NOW)
  assert.deepEqual(
    view.map((v) => [v.member.id, v.current, v.ended]),
    [
      ['2-5-12-rettungseinsatz-2026-12-03', false, false],
      ['2-rettungseinsatz-2026-12-03', false, false],
      ['5-rettungseinsatz-2026-12-03', true, true],
      ['12-rettungseinsatz-2026-12-03', false, true],
    ],
  )
})

test('incidentIsActive: aktiv, solange eine Meldung läuft', () => {
  assert.equal(incidentIsActive(RETTUNG, NOW), true)
  const ended = incident(RETTUNG.disruptions.map((m) => ({ ...m, status: /** @type {const} */ ('deleted') })))
  assert.equal(incidentIsActive(ended, NOW), false)
})

test('incidentEnd: spätestes erwartetes Ende der laufenden Meldungen, sonst unbekannt', () => {
  assert.equal(incidentEnd(RETTUNG, NOW), null)
  const planned = incident([
    member({ id: 'a', effective_end_time: '2026-12-03T13:00:00Z' }),
    member({ id: 'b', effective_end_time: '2026-12-03T14:00:00Z' }),
    member({ id: 'c', status: 'deleted' }),
  ])
  assert.equal(incidentEnd(planned, NOW), '2026-12-03T14:00:00Z')
  const over = { ...planned, end_time: '2026-12-03T11:30:00Z', disruptions: planned.disruptions.map((m) => ({ ...m, status: /** @type {const} */ ('deleted') })) }
  assert.equal(incidentEnd(over, NOW), '2026-12-03T11:30:00Z')
})

// Live 20.11.2026, 25/26 Polizeieinsatz: je Linie derselbe Satz mit anderem Präfix.
test('incidentTextBlocks: gleicher Text ohne Linienpräfix wird ein Block mit allen Linien', () => {
  const inc = {
    ...incident([
      member({ id: 'j', lines: ['25', '26'], status: 'deleted', description: 'Linie 25: Fahrtbehinderung in Richtung Aspern. Linie 26: Fahrtbehinderung in Richtung Kagran U.' }),
      member({ id: 'a', lines: ['25'], description: 'Linie 25: Nach einer Fahrtbehinderung kommt es zu unterschiedlichen Intervallen.' }),
      member({ id: 'b', lines: ['26'], start_time: '2026-12-03T09:59:00Z', description: 'Linie 26: Nach einer Fahrtbehinderung kommt es zu unterschiedlichen Intervallen.' }),
      member({ id: 'c', lines: ['13A'], description: 'Linien 13A: Unregelmäßige Intervalle in beiden Richtungen.' }),
    ]),
    lines: ['13A', '25', '26'],
  }
  const { running, ended } = incidentTextBlocks(inc, NOW)
  assert.deepEqual(
    running.map((b) => [b.lines, b.text, b.start, b.ids]),
    [
      [['25', '26'], 'Nach einer Fahrtbehinderung kommt es zu unterschiedlichen Intervallen.', '2026-12-03T09:59:00Z', ['a', 'b']],
      [['13A'], 'Unregelmäßige Intervalle in beiden Richtungen.', '2026-12-03T10:00:00Z', ['c']],
    ],
  )
  // Ein Text mit Abschnitten je Linie bleibt ganz.
  assert.deepEqual(ended.map((b) => [b.lines, b.text]), [[['25', '26'], 'Linie 25: Fahrtbehinderung in Richtung Aspern. Linie 26: Fahrtbehinderung in Richtung Kagran U.']])
})
