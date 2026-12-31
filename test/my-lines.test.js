// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { affectsMyLines, MY_LINES_KEY, normalizeMyLines, readMyLines, toggleMyLine, writeMyLines } from '../src/lib/myLines.ts'
import { buildSettingsFile, encodeSettingsCode, parseSettings, SETTINGS_FORMAT } from '../src/lib/settingsTransfer.ts'

function memoryStorage() {
  /** @type {Map<string, string>} */
  const map = new Map()
  return {
    map,
    getItem: (/** @type {string} */ k) => map.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void map.set(k, String(v)),
    removeItem: (/** @type {string} */ k) => void map.delete(k),
  }
}

test('normalizeMyLines sortiert, entdoppelt und verwirft Unbrauchbares', () => {
  assert.deepEqual(normalizeMyLines(['U6', '13A', '2', 'U6', '', 42, '<script>', 'D']), ['2', '13A', 'D', 'U6'])
  assert.deepEqual(normalizeMyLines('U6'), [])
})

test('gemerkte Linien überleben Neuladen; leere Liste entfernt den Schlüssel', () => {
  const storage = memoryStorage()
  assert.deepEqual(readMyLines(storage), [])
  writeMyLines(toggleMyLine([], 'U6'), storage)
  assert.equal(storage.map.get(MY_LINES_KEY), '["U6"]')
  assert.deepEqual(readMyLines(storage), ['U6'])
  writeMyLines(toggleMyLine(readMyLines(storage), 'U6'), storage)
  assert.equal(storage.map.has(MY_LINES_KEY), false)
})

test('kaputter gespeicherter Wert ergibt eine leere Liste', () => {
  const storage = memoryStorage()
  storage.setItem(MY_LINES_KEY, '{nicht json')
  assert.deepEqual(readMyLines(storage), [])
})

test('affectsMyLines', () => {
  const mine = new Set(['U6'])
  assert.equal(affectsMyLines({ impacts: [{ line: 'U6' }] }, mine), true)
  assert.equal(affectsMyLines({ impacts: [{ line: null }, { line: '13A' }] }, mine), false)
})

const settings = {
  myLines: ['U6', '13A'],
  favoriteStations: [{ id: 60201468, name: 'Karlsplatz', municipality: 'Wien' }],
}

test('Export als Datei und Import auf einem anderen Gerät ergibt dieselben Einstellungen', () => {
  const file = buildSettingsFile(settings, new Date('2026-12-05T10:00:00Z'))
  assert.equal(file.format, SETTINGS_FORMAT)
  const parsed = parseSettings(JSON.stringify(file))
  assert.deepEqual(parsed, { ok: true, settings: { myLines: ['13A', 'U6'], favoriteStations: settings.favoriteStations, locale: null, theme: null } })
})

test('Export als Text-Code (auch mit Umlauten) und zurück', () => {
  const code = encodeSettingsCode({ ...settings, favoriteStations: [{ id: 1, name: 'Wien Mitte-Landstraße', municipality: 'Wien' }] })
  assert.match(code, /^OEFFI3\.[A-Za-z0-9_-]+$/)
  const parsed = parseSettings(`  ${code}\n`)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.ok && parsed.settings.favoriteStations[0].name, 'Wien Mitte-Landstraße')
})

test('ungültige Eingaben liefern einen Fehler statt Einstellungen', () => {
  assert.deepEqual(parseSettings(''), { ok: false, error: 'empty' })
  assert.deepEqual(parseSettings('hallo'), { ok: false, error: 'invalid' })
  assert.deepEqual(parseSettings('{"format":"x","version":1}'), { ok: false, error: 'invalid' })
  assert.deepEqual(parseSettings('OEFFI1.%%%'), { ok: false, error: 'invalid' })
  assert.deepEqual(parseSettings(JSON.stringify({ ...buildSettingsFile(settings), version: 99 })), { ok: false, error: 'newerVersion' })
  assert.deepEqual(parseSettings('x'.repeat(30_000)), { ok: false, error: 'tooLarge' })
})
