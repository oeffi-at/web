// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { lineNameToSlug } from '../src/lib/lineSlug.ts'

// Reale, per Live-Audit gegen steige.csv/linien.csv geprüfte Liniennamen
// (oeffi-api docs/adr/0025) — alle 192 sind reine Großbuchstaben-/Zahlen-
// Kombinationen ohne Sonderzeichen und ohne Kollision nach Kleinschreibung.
const REAL_LINE_NAMES = ['U4', 'U1', '41A', 'N25', 'N24', 'D', 'O', '63A', 'S45', '1', '71']

test('lowercases a plain Wiener-Linien name', () => {
  assert.equal(lineNameToSlug('U4'), 'u4')
  assert.equal(lineNameToSlug('41A'), '41a')
  // Badner Bahn unter ihrem früheren Namen (oeffi-api ADR-0048).
  assert.equal(lineNameToSlug('LB'), 'wlb')
  assert.equal(lineNameToSlug('WLB'), 'wlb')
})

test('trims incidental whitespace', () => {
  assert.equal(lineNameToSlug('  N25  '), 'n25')
})

test('is idempotent — slugging an already-lowercase name changes nothing further', () => {
  for (const name of REAL_LINE_NAMES) {
    const slug = lineNameToSlug(name)
    assert.equal(lineNameToSlug(slug), slug)
  }
})

test('every real line name produces a distinct slug — no collisions after lowercasing', () => {
  const slugs = REAL_LINE_NAMES.map(lineNameToSlug)
  assert.equal(new Set(slugs).size, REAL_LINE_NAMES.length)
})

test('round-trips back to the canonical uppercase form via a plain toUpperCase()', () => {
  // Die eigentliche Auflösung passiert im Backend (case-insensitiv), aber
  // dieser Test dokumentiert die Annahme, auf der lineSlug.ts beruht: für
  // alle heute real vorkommenden Namen ist upper(lower(name)) === name.
  for (const name of REAL_LINE_NAMES) {
    assert.equal(lineNameToSlug(name).toUpperCase(), name)
  }
})

test('redirects the former Badner Bahn slug lb to wlb (oeffi-api ADR-0048)', async () => {
  const { redirectedLineSlug } = await import('../src/lib/lineSlug.ts')
  assert.equal(redirectedLineSlug('lb'), 'wlb')
  assert.equal(redirectedLineSlug('LB'), 'wlb')
  assert.equal(redirectedLineSlug('wlb'), null)
  assert.equal(redirectedLineSlug('u4'), null)
})
