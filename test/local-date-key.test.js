// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { localDateKey } from '../src/lib/localDateKey.ts'

// Diese lokale Tageslogik ist genau die Kategorie von Fehler, die die
// entfernte "noch 1 Tag"-Berechnung auf der Störungsdetailseite hatte
// (Math.ceil auf rohen Millisekunden statt Kalendertag-Vergleich) — hier
// korrekt implementiert und von der neuen Archiv-Datumsgruppierung
// (Phase 4) sowie den Zeitraum-Presets (app.svelte.ts) verwendet.

test('formats year, month and day zero-padded as yyyy-mm-dd', () => {
  assert.equal(localDateKey(new Date(2026, 8, 6)), '2026-09-06') // Monat 8 = September (0-indiziert)
  assert.equal(localDateKey(new Date(2026, 0, 1)), '2026-01-01')
})

test('two timestamps on the same calendar day (e.g. 22:39 and 23:46) produce the same key', () => {
  const start = new Date(2026, 8, 6, 22, 39)
  const end = new Date(2026, 8, 6, 23, 46)
  assert.equal(localDateKey(start), localDateKey(end))
})

test('uses local time, not UTC — a time just after local midnight stays on that local day', () => {
  // 00:30 lokal ist am Vortag in UTC+ Zeitzonen mit hoher Offset, aber
  // localDateKey() muss den lokalen Kalendertag liefern, nicht UTC.
  const justAfterMidnight = new Date(2026, 8, 6, 0, 30)
  assert.equal(localDateKey(justAfterMidnight), '2026-09-06')
})

test('different days produce different keys', () => {
  const today = new Date(2026, 8, 6, 23, 59)
  const tomorrow = new Date(2026, 8, 7, 0, 1)
  assert.notEqual(localDateKey(today), localDateKey(tomorrow))
})
