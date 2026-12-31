// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Liniensuche der globalen Suche (#lib/lineSearch.ts): Klarnamen für die
// Badner Bahn ("WLB", oeffi-api ADR-0048), tolerante Schreibweisen, Rang.
import assert from 'node:assert/strict'
import test from 'node:test'

import { compactSearchText, lineSearchRank, searchLines } from '../src/lib/lineSearch.ts'

const lines = [
  { name: 'WLB', mode: { slug: 'badner_bahn', label: 'Badner Bahn' } },
  { name: 'U6', mode: null },
  { name: 'D', mode: null },
  { name: '1', mode: null },
  { name: '10', mode: null },
  { name: '41A', mode: null },
  { name: '2', mode: null },
  { name: 'N6', mode: null },
]
/** @param {string} q @param {number} [limit] */
const names = (q, limit = 5) => searchLines(lines, q, limit).map((l) => l.name)

test('finds the Badner Bahn by its plain names', () => {
  for (const q of ['baden', 'Baden', 'badner bahn', 'Badner', 'badener bahn', 'Lokalbahn', 'wiener lokalbahnen', 'wlb']) {
    assert.deepEqual(names(q), ['WLB'], q)
  }
})

test('also recognizes older spellings without mode', () => {
  assert.equal(lineSearchRank({ name: 'LB', mode: null }, 'baden'), 3)
  assert.equal(lineSearchRank({ name: 'BB' }, 'Badner Bahn'), 3)
})

test('ignores case, spaces and punctuation in line names', () => {
  assert.deepEqual(names('u 6'), ['U6'])
  assert.deepEqual(names('U-6'), ['U6'])
  assert.deepEqual(names('41a'), ['41A'])
})

test('single characters find single-character lines, by prefix only', () => {
  assert.deepEqual(names('d'), ['D'])
  assert.deepEqual(names('1'), ['1', '10'])
  assert.deepEqual(names('2'), ['2'])
})

test('ranks exact, prefix, contains, then aliases', () => {
  assert.equal(lineSearchRank({ name: 'U6' }, 'u6'), 0)
  assert.equal(lineSearchRank({ name: 'U6' }, 'u'), 1)
  assert.equal(lineSearchRank({ name: '41A' }, '1a'), 2)
  assert.equal(lineSearchRank({ name: 'WLB', mode: null }, 'baden'), 3)
  assert.equal(lineSearchRank({ name: 'WLB', mode: null }, 'ba'), null)
})

test('normalizes umlauts in both spellings', () => {
  assert.equal(compactSearchText('Schönbrunn'), compactSearchText('Schoenbrunn'))
  assert.equal(compactSearchText('Groß-Enzersdorf'), 'grossenzersdorf')
})

test('shows the plain name next to the Badner Bahn', async () => {
  const { lineSearchLabel } = await import('../src/lib/lineSearch.ts')
  assert.equal(lineSearchLabel('WLB'), 'Badner Bahn')
  assert.equal(lineSearchLabel('U6'), null)
})
