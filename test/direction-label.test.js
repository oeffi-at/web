// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { directionDisplayLabel } from '../src/lib/directionLabel.ts'
import de from '../src/lib/i18n/de-AT.ts'
import en from '../src/lib/i18n/en.ts'

const text = {
  /** @param {string} to */
  towards: (to) => `Richtung ${to}`,
  /** @param {number} n */
  fallback: (n) => `Richtung ${n}`,
}

test('nennt die Endstation, wenn das Backend sie liefert', () => {
  assert.equal(directionDisplayLabel({ label: 'Ottakring → Simmering', to: 'Simmering' }, 0, text), 'Richtung Simmering')
})

test('ohne Endstation: Backend-Label, dann nummerierter Ersatz statt rohem Richtungscode', () => {
  assert.equal(directionDisplayLabel({ label: 'A → B', to: null }, 0, text), 'A → B')
  assert.equal(directionDisplayLabel({ label: 'A → B', to: '  ' }, 0, text), 'A → B')
  assert.equal(directionDisplayLabel({ label: null }, 0, text), 'Richtung 1')
  assert.equal(directionDisplayLabel({ label: null }, 1, text), 'Richtung 2')
})

test('Richtungstexte kommen aus den Sprachdateien, keine Hin-/Rückrichtung im UI', () => {
  assert.equal(de.line.directionTowards, 'Richtung {{to}}')
  assert.equal(en.line.directionTowards, 'Towards {{to}}')
  assert.equal(de.line.diagramHeading, 'Fahrtrichtung {{direction}}')
  const switcher = readFileSync(new URL('../src/lib/components/line/LineDirectionSwitcher.svelte', import.meta.url), 'utf8')
  assert.match(switcher, /towards: \(to\) => t\('line\.directionTowards', \{ to \}\)/)
  const page = readFileSync(new URL('../src/routes/[city=city]/linie/[slug]/+page.svelte', import.meta.url), 'utf8')
  assert.match(page, /towards: to => t\('line\.diagramHeading', \{ direction: to \}\)/)
  // Richtungslose Varianten erscheinen auf der Linienseite gar nicht (ADR-0038).
  assert.doesNotMatch(page, /support\.unassigned/)
  for (const dict of [JSON.stringify(de), JSON.stringify(en)]) assert.doesNotMatch(dict, /Hinrichtung|Rückrichtung/)
})
