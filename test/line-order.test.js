// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { sortLinesByType } from '../src/lib/lineOrder.ts'

const bucket = (/** @type {string} */ n) =>
  /^U/.test(n) ? 'u_bahn' : /^S/.test(n) || n === 'BB' ? 'rail' : /^N?\d+[A-Z]$/.test(n) || /^N\d+$/.test(n) ? 'bus' : /^\d+$/.test(n) ? 'tram' : null
const isNight = (/** @type {string} */ n) => /^N\d+$/.test(n)

test('Typ-Reihenfolge: U-Bahn, Bahn, Tram, Bus', () => {
  assert.deepEqual(sortLinesByType(['13A', '5', 'S1', 'U6'], bucket, isNight), ['U6', 'S1', '5', '13A'])
})

test('Nachtlinien stehen immer am Ende, auch nach unbekannten Linien', () => {
  assert.deepEqual(sortLinesByType(['N25', '13A', 'X?', 'U1', 'N6'], bucket, isNight), ['U1', '13A', 'X?', 'N6', 'N25'])
})

test('natürliche Zahlenreihenfolge innerhalb einer Gruppe, Duplikate entfallen', () => {
  assert.deepEqual(sortLinesByType(['11', '2', '18', '2', '5'], bucket, isNight), ['2', '5', '11', '18'])
  assert.deepEqual(sortLinesByType(['13B', '2A', '13A'], bucket, isNight), ['2A', '13A', '13B'])
})

test('Eingabe bleibt unverändert', () => {
  const input = ['5', 'U1']
  sortLinesByType(input, bucket, isNight)
  assert.deepEqual(input, ['5', 'U1'])
})

test('visibleSwitcherLines: gewählte Linie bleibt sichtbar und ersetzt die letzte', async () => {
  const { visibleSwitcherLines } = await import('../src/lib/lineSwitcher.ts')
  const sorted = ['U1', 'U2', '5', '13A', '14A', 'N25']
  assert.deepEqual(visibleSwitcherLines(sorted, 'U2', 4), ['U1', 'U2', '5', '13A'])
  assert.deepEqual(visibleSwitcherLines(sorted, 'N25', 4), ['U1', 'U2', '5', 'N25'])
  assert.deepEqual(visibleSwitcherLines(sorted, null, 4), ['U1', 'U2', '5', '13A'])
  assert.deepEqual(visibleSwitcherLines(sorted, 'unbekannt', 4), ['U1', 'U2', '5', '13A'])
})
