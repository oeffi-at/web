// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Badner Bahn: kanonisch "WLB" (oeffi-api ADR-0048), frühere Schreibweisen
// "LB" (WL linien.csv) und "BB" bleiben als Fallback erkannt.
// lineModes.ts importiert Svelte-Icons und lässt sich unter `node --test`
// nicht laden; die Klassifikation wird deshalb am Quelltext geprüft.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { lineColor } from '../src/lib/lineColor.ts'

const lineModesSrc = readFileSync(fileURLToPath(new URL('../src/lib/lineModes.ts', import.meta.url)), 'utf-8')

test('classifyMonitorLineName treats every Badner Bahn spelling as tram (Regiotram)', () => {
  assert.match(lineModesSrc, /const BADNER_BAHN_NAMES = new Set\(\['WLB', 'LB', 'BB'\]\)/)
  assert.match(lineModesSrc, /BADNER_BAHN_NAMES\.has\(name\)\) return 'tram'/)
  assert.match(lineModesSrc, /tram: \['tram', 'badner_bahn'\]/)
  assert.doesNotMatch(lineModesSrc, /rail: \[[^\]]*'badner_bahn'/)
})

test('gives LB the Badner Bahn colour', () => {
  assert.equal(lineColor('LB'), lineColor('WLB'))
})
