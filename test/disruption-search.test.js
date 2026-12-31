// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { matchesDisruptionSearch } from '../src/lib/disruptionSearch.ts'

const d = {
  title: 'U1: Gleisarbeiten',
  category: { id: 1, title: 'Störung Lang', title_en: 'Long disruption', short_name: null },
  impacts: [{ line: 'U1', precision: 'line' }, { line: null, precision: 'unknown' }],
}

test('findet über Titel, Kategorie und Linie, ohne Groß-/Kleinschreibung', () => {
  assert.equal(matchesDisruptionSearch(d, 'gleis'), true)
  assert.equal(matchesDisruptionSearch(d, 'störung lang'), true)
  assert.equal(matchesDisruptionSearch(d, 'long'), true)
  assert.equal(matchesDisruptionSearch(d, 'u1'), true)
  assert.equal(matchesDisruptionSearch(d, 'aufzug'), false)
})

test('durchsucht zusätzlich den angezeigten (übersetzten) Titel', () => {
  assert.equal(matchesDisruptionSearch(d, 'track works'), false)
  assert.equal(matchesDisruptionSearch(d, 'track works', 'U1: Track works'), true)
  assert.equal(matchesDisruptionSearch(d, 'gleis', 'U1: Track works'), true)
})

test('leerer Suchtext passt auf alles', () => {
  assert.equal(matchesDisruptionSearch(d, '  '), true)
})
