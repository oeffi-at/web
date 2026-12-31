// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { countByModeBucket } from '../src/lib/modeCounts.ts'

/** @type {Map<string, import('../src/lib/lineModes.ts').ModeBucket>} */
const modes = new Map([
  ['U4', 'u_bahn'],
  ['43', 'tram'],
  ['44', 'tram'],
  ['13A', 'bus'],
  ['S45', 'rail'],
])
/** @param {(string | null)[]} lines */
const d = (...lines) => ({ impacts: lines.map((line) => ({ line })) })

test('counts each disruption once per mode, in fixed order', () => {
  assert.deepEqual(countByModeBucket([d('43', '44'), d('S45'), d('U4'), d('13A', '43')], modes), [
    { mode: 'u_bahn', count: 1 },
    { mode: 'tram', count: 2 },
    { mode: 'bus', count: 1 },
    { mode: 'rail', count: 1 },
  ])
})

test('leaves out modes without disruptions and unknown lines', () => {
  assert.deepEqual(countByModeBucket([d('99X'), d(null), d('U4')], modes), [{ mode: 'u_bahn', count: 1 }])
})

test('eine Gruppe aus mehreren Meldungen zählt je Verkehrsmittel einmal (Startseite: ein Eintrag je Gruppe)', () => {
  const entry = d('U4', 'U4', '43', '44')
  assert.deepEqual(countByModeBucket([entry], modes), [{ mode: 'u_bahn', count: 1 }, { mode: 'tram', count: 1 }])
})
