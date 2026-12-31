// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Linienfarben wie im GTFS-Fahrplan der Wiener Linien (routes.txt).
import assert from 'node:assert/strict'
import test from 'node:test'
import { lineColor, lineTextColor } from '../src/lib/lineColor.ts'

test('Farben wie route_color der Wiener Linien', () => {
  assert.equal(lineColor('U1'), '#e3000f')
  assert.equal(lineColor('U2'), '#a862a4')
  assert.equal(lineColor('U3'), '#ef7c00')
  assert.equal(lineColor('U4'), '#319f49')
  assert.equal(lineColor('U6'), '#9d6830')
  assert.equal(lineColor('5'), '#c00808')
  assert.equal(lineColor('D'), '#c00808')
  assert.equal(lineColor('13A'), '#0a295d')
  assert.equal(lineColor('N25'), '#0a295d')
})

test('Schrift weiß, Nachtbusse gelb (route_text_color)', () => {
  for (const line of ['U1', 'U3', 'U4', '5', '13A', 'NJ']) assert.equal(lineTextColor(line), '#ffffff', line)
  assert.equal(lineTextColor('N25'), '#ffed00')
})
