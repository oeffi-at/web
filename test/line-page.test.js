// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { hasLinePage } from '../src/lib/linePage.ts'

test('nur Linien mit Linienverlauf haben eine Linienseite', () => {
  assert.equal(hasLinePage({ has_route: true }), true)
  assert.equal(hasLinePage({ has_route: false }), false)
})

test('ohne das Feld (ältere API) bleibt die Linie verlinkbar', () => {
  assert.equal(hasLinePage({}), true)
})

test('lineHref: kein Link für Linien ohne Linienseite', async () => {
  const { lineHref } = await import('../src/lib/linePage.ts')
  const without = new Set(['S80'])
  assert.equal(lineHref('S80', without), undefined)
  assert.equal(lineHref('U4', without), '/linie/u4')
  assert.equal(lineHref('S80', new Set()), '/linie/s80')
})
