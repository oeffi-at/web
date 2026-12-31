// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Speicher je Stadt (Plan „Mehrere Städte“, T11): Die bisherigen Einträge
// ohne Stadt im Schlüssel werden einmalig übernommen, ohne dass etwas
// verloren geht oder doppelt entsteht.
import test from 'node:test'
import assert from 'node:assert/strict'
import { cityStorageKey, migrateCityStorage } from '../src/lib/cityStorage.ts'
import { MY_LINES_KEY, readMyLines } from '../src/lib/myLines.ts'
import { FAVORITES_KEY, ID_SCHEME_KEY, RECENT_KEY, readProfile } from '../src/lib/localProfile.ts'

/** @param {Record<string, string>} initial @param {{ failOn?: string, dropWrites?: boolean }} [options] */
function memoryStorage(initial = {}, options = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    /** @param {string} key */
    getItem: (key) => map.get(key) ?? null,
    /** @param {string} key @param {string} value */
    setItem: (key, value) => {
      if (options.failOn === key) throw new Error('QuotaExceededError')
      if (!options.dropWrites) map.set(key, value)
    },
    /** @param {string} key */
    removeItem: (key) => void map.delete(key),
  }
}

const karlsplatz = { id: 60201468, name: 'Karlsplatz', municipality: 'Wien' }
const legacy = () => ({
  'oeffi:meine-linien': '["13A","U6"]',
  'oeffi:monitor:favorites': JSON.stringify([karlsplatz]),
  'oeffi:monitor:recent': JSON.stringify([{ ...karlsplatz, viewedAt: '2026-12-01T10:00:00.000Z' }]),
  'oeffi:monitor:idScheme': 'diva-1',
  'oeffi:locale': 'en',
  'oeffi:install-hint': '{"installed":true}',
  'oeffi:confirmed:u6-2026-12-04-k7m3x': '1',
  'mode-watcher-mode': 'dark',
})

test('Schlüssel je Stadt', () => {
  assert.equal(cityStorageKey('meine-linien'), 'oeffi:wien:meine-linien')
  assert.equal(MY_LINES_KEY, 'oeffi:wien:meine-linien')
  assert.equal(FAVORITES_KEY, 'oeffi:wien:monitor:favorites')
  assert.equal(RECENT_KEY, 'oeffi:wien:monitor:recent')
  assert.equal(ID_SCHEME_KEY, 'oeffi:wien:monitor:idScheme')
})

test('bestehende Linien, Favoriten und Verlauf sind nach der Übernahme unverändert da', () => {
  const storage = memoryStorage(legacy())
  assert.equal(migrateCityStorage(storage), 4)
  assert.deepEqual(readMyLines(storage), ['13A', 'U6'])
  const profile = readProfile(storage)
  assert.deepEqual(profile.favoriteStations, [karlsplatz])
  assert.equal(profile.recentStations.length, 1)
  assert.equal(storage.map.get(ID_SCHEME_KEY), 'diva-1')
  for (const old of ['oeffi:meine-linien', 'oeffi:monitor:favorites', 'oeffi:monitor:recent', 'oeffi:monitor:idScheme']) assert.equal(storage.map.has(old), false, old)
})

test('allgemeine Einträge (Sprache, Darstellung, Homescreen-Hinweis, Bestätigungen) bleiben, wo sie sind', () => {
  const storage = memoryStorage(legacy())
  migrateCityStorage(storage)
  assert.equal(storage.map.get('oeffi:locale'), 'en')
  assert.equal(storage.map.get('mode-watcher-mode'), 'dark')
  assert.equal(storage.map.get('oeffi:install-hint'), '{"installed":true}')
  assert.equal(storage.map.get('oeffi:confirmed:u6-2026-12-04-k7m3x'), '1')
})

test('zweiter Start übernimmt nichts doppelt und überschreibt keine neueren Daten', () => {
  const storage = memoryStorage(legacy())
  migrateCityStorage(storage)
  storage.setItem(MY_LINES_KEY, '["U1"]')
  assert.equal(migrateCityStorage(storage), 0)
  assert.equal(storage.map.get(MY_LINES_KEY), '["U1"]')
  // Rest einer früheren Übernahme (alter Schlüssel noch da, neuer schon befüllt): der neue gewinnt.
  storage.setItem('oeffi:meine-linien', '["D"]')
  assert.equal(migrateCityStorage(storage), 0)
  assert.equal(storage.map.get(MY_LINES_KEY), '["U1"]')
  assert.equal(storage.map.has('oeffi:meine-linien'), false)
})

test('Abbruch mitten in der Übernahme verliert nichts, der nächste Start setzt fort', () => {
  const broken = memoryStorage(legacy(), { failOn: FAVORITES_KEY })
  assert.equal(migrateCityStorage(broken), 3)
  assert.equal(broken.map.get('oeffi:monitor:favorites'), JSON.stringify([karlsplatz]), 'alter Eintrag bleibt stehen')
  assert.equal(broken.map.has(FAVORITES_KEY), false)

  const healed = memoryStorage(Object.fromEntries(broken.map))
  assert.equal(migrateCityStorage(healed), 1)
  assert.deepEqual(readProfile(healed).favoriteStations, [karlsplatz])
  assert.equal(healed.map.has('oeffi:monitor:favorites'), false)
})

test('schreibt der Browser nicht wirklich (Privacy-Modus), bleibt der alte Eintrag stehen', () => {
  const storage = memoryStorage(legacy(), { dropWrites: true })
  assert.equal(migrateCityStorage(storage), 0)
  assert.equal(storage.map.get('oeffi:meine-linien'), '["13A","U6"]')
})

test('ohne Speicher (Server, gesperrter Zugriff) passiert nichts', () => {
  assert.equal(migrateCityStorage(undefined), 0)
})
