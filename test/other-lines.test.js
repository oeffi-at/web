// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { otherLinesAlongRoute } from '../src/lib/otherLines.ts'

// Minimal-Fixture: nur die Felder, die otherLinesAlongRoute tatsächlich
// liest (transfers je Stop, stops je Variante, variants je Richtung) —
// der reale MonitorLineRouteStop/-Direction-Typ hat mehr Felder, die hier
// nicht gebraucht werden (gleiche Kurzfixture-Konvention wie
// notice-types.test.js's baseDisruption()).
/** @param {string[]} transfers */
function stop(transfers) {
  return /** @type {import('../src/lib/api/lines.ts').MonitorLineRouteStop} */ ({ transfers })
}

/** @param {ReturnType<typeof stop>[][]} variantsStops */
function direction(...variantsStops) {
  return /** @type {import('../src/lib/api/lines.ts').MonitorLineRouteDirection} */ ({
    variants: variantsStops.map((stops) => ({ stops })),
  })
}

test('collects transfers across all stops of all variants and directions', () => {
  const directions = [
    direction([stop(['U1', 'U2']), stop(['63A'])]),
    direction([stop(['U6'])]),
  ]
  const result = otherLinesAlongRoute(directions, 'U4')
  assert.deepEqual(result, ['63A', 'U1', 'U2', 'U6'])
})

test('excludes the current line itself even if it appears in a transfer list', () => {
  const directions = [direction([stop(['U4', 'U1'])])]
  const result = otherLinesAlongRoute(directions, 'U4')
  assert.deepEqual(result, ['U1'])
})

test('deduplicates a line seen at multiple stations/directions', () => {
  const directions = [
    direction([stop(['U1']), stop(['U1'])]),
    direction([stop(['U1'])]),
  ]
  const result = otherLinesAlongRoute(directions, 'U4')
  assert.deepEqual(result, ['U1'])
})

test('returns an empty array when no stop has any transfers', () => {
  const directions = [direction([stop([]), stop([])])]
  assert.deepEqual(otherLinesAlongRoute(directions, 'U4'), [])
})

test('sorts the result (German locale)', () => {
  const directions = [direction([stop(['N60', '10A', 'U1', '2'])])]
  const result = otherLinesAlongRoute(directions, 'U4')
  assert.deepEqual(result, [...result].sort((a, b) => a.localeCompare(b, 'de')))
})
