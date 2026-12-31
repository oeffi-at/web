// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Texte je Stadt (Plan „Mehrere Städte“, T7b): Jede Stadt aus dem Verzeichnis
// hat in beiden Sprachen denselben, vollständigen Satz an Texten, und
// allgemeine Texte mit {{city}} nennen keine Stadt mehr im Wortlaut.
import test from 'node:test'
import assert from 'node:assert/strict'
import de from '../src/lib/i18n/de-AT.ts'
import en from '../src/lib/i18n/en.ts'
import { CITIES } from '../src/lib/site/cities.ts'

const REQUIRED = ['name', 'homeTitle', 'homeMetaDescription', 'archiveMetaDescription', 'statsMetaDescription', 'linesMetaTitle', 'linesMetaDescription', 'linesSubtitle', 'operatorsMetaTitle', 'operatorsMetaDescription']

test('jede Stadt hat alle Stadttexte in beiden Sprachen', () => {
  for (const [name, dict] of /** @type {[string, { city: Record<string, Record<string, string>> }][]} */ ([['de-AT', de], ['en', en]])) {
    assert.deepEqual(Object.keys(dict.city).sort(), Object.keys(CITIES).sort(), `${name}: Städte im Block city`)
    for (const city of Object.keys(CITIES)) {
      assert.deepEqual(Object.keys(dict.city[city]).sort(), [...REQUIRED].sort(), `${name}: city.${city}`)
      for (const key of REQUIRED) assert.ok(dict.city[city][key].trim().length > 0, `${name}: city.${city}.${key}`)
    }
  }
  assert.equal(de.city.wien.name, CITIES.wien.name)
})

test('Texte mit {{city}} nennen die Stadt nicht zusätzlich im Wortlaut', () => {
  /** @type {(obj: object, path?: string) => [string, string][]} */
  const walk = (obj, path = '') => Object.entries(obj).flatMap(([k, v]) => (typeof v === 'string' ? [[`${path}${k}`, v]] : walk(v, `${path}${k}.`)))
  for (const dict of [de, en]) {
    const withCity = walk(dict).filter(([, text]) => text.includes('{{city}}'))
    assert.ok(withCity.length >= 9)
    for (const [path, text] of withCity) assert.doesNotMatch(text, /\bWien\b|\bVienna\b/, path)
  }
})
