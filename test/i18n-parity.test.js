// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// de-AT.ts und en.ts müssen exakt dieselben Schlüssel-
// Pfade tragen. `en.ts` ist zwar als `Dictionary = typeof de` typisiert
// (TypeScript würde eine fehlende/zusätzliche Property beim `pnpm check`
// melden) — aber `pnpm test` (der einzige CI-Schritt, .github/workflows/ci.yml)
// läuft ohne `pnpm check`, die TS-Prüfung ist also keine tatsächliche
// CI-Absicherung. Dieser Test schließt genau diese Lücke unabhängig vom
// Compiler.
import assert from 'node:assert/strict'
import test from 'node:test'

import de from '../src/lib/i18n/de-AT.ts'
import en from '../src/lib/i18n/en.ts'

/** Rekursive Liste aller Blatt-Schlüsselpfade eines verschachtelten String-
    Wörterbuchs, z. B. "disruption.affectedStationsPartial".
    @param {object} obj
    @param {string} [prefix]
    @returns {string[]} */
function leafPaths(obj, prefix = '') {
  const paths = []
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      paths.push(...leafPaths(/** @type {object} */ (value), path))
    } else {
      paths.push(path)
    }
  }
  return paths
}

const dePaths = new Set(leafPaths(de))
const enPaths = new Set(leafPaths(en))

test('en.ts hat keine Schlüssel, die de-AT.ts fehlen (kein toter/vergessener Key nur in einer Sprache)', () => {
  const onlyInEn = [...enPaths].filter((p) => !dePaths.has(p))
  assert.deepEqual(onlyInEn, [], `Nur in en.ts vorhanden: ${onlyInEn.join(', ')}`)
})

test('de-AT.ts hat keine Schlüssel, die en.ts fehlen (keine vergessene Übersetzung)', () => {
  const onlyInDe = [...dePaths].filter((p) => !enPaths.has(p))
  assert.deepEqual(onlyInDe, [], `Nur in de-AT.ts vorhanden: ${onlyInDe.join(', ')}`)
})

test('beide Wörterbücher haben mindestens einen plausiblen Umfang (über 200 Schlüssel)', () => {
  // Grobe Plausibilitätsprüfung gegen ein kaputtes/leeres Import-Ergebnis,
  // das beide obigen Tests sonst fälschlich als "identisch" (beide leer)
  // durchwinken würde.
  assert.ok(dePaths.size > 200, `zu wenige Schlüssel in de-AT.ts (${dePaths.size}) — Import fehlgeschlagen?`)
  assert.equal(dePaths.size, enPaths.size)
})
