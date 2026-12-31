// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { buildSettingsFile, encodeSettingsCode, parseSettings, SETTINGS_FORMAT } from '../src/lib/settingsTransfer.ts'
import {
  clearRecent, countConfirmed, CURRENT_ID_SCHEME, FAVORITES_KEY, ID_SCHEME_KEY, isStoragePersisted, LAST_BACKUP_KEY, LOCALE_KEY, markBackedUp, mergeSettings, readLastBackup, readProfile, RECENT_KEY,
  requestPersistentStorage, THEME_KEY, writeProfile,
} from '../src/lib/localProfile.ts'
import { MY_LINES_KEY } from '../src/lib/myLines.ts'

function memoryStorage(/** @type {Record<string, string>} */ initial = {}) {
  const map = new Map(Object.entries(initial))
  return {
    map,
    getItem: (/** @type {string} */ k) => map.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void map.set(k, String(v)),
    removeItem: (/** @type {string} */ k) => void map.delete(k),
  }
}

const karlsplatz = { id: 60201468, name: 'Karlsplatz', municipality: 'Wien' }
const recent = [{ id: 60200246, name: 'Ring/Volkstheater U', municipality: 'Wien', viewedAt: '2026-12-12T08:00:00.000Z' }]

// Echte Sicherungen aus Version 1 (vor dem lokalen Konto), unverändert übernommen.
const V1_FILE = JSON.stringify({ format: SETTINGS_FORMAT, version: 1, exportedAt: '2026-12-05T10:00:00.000Z', myLines: ['U6', '13A'], favoriteStations: [karlsplatz] })
const V1_CODE = 'OEFFI1.eyJ2IjoxLCJsIjpbIjEzQSIsIlU2Il0sInMiOltbNjAyMDE0NjgsIldpZW4gTWl0dGUtTGFuZHN0cmHDn2UiLCJXaWVuIl1dfQ'

test('Datei aus Version 1 wird weiter gelesen und lässt Sprache, Design und Verlauf unberührt', () => {
  const parsed = parseSettings(V1_FILE)
  assert.deepEqual(parsed, { ok: true, settings: { myLines: ['13A', 'U6'], favoriteStations: [karlsplatz] } })
})

test('Code aus Version 1 wird weiter gelesen', () => {
  const parsed = parseSettings(V1_CODE)
  assert.deepEqual(parsed, { ok: true, settings: { myLines: ['13A', 'U6'], favoriteStations: [{ id: 60201468, name: 'Wien Mitte-Landstraße', municipality: 'Wien' }] } })
})

test('Datei und Code aus Version 2 (ohne Abschnitt je Stadt) werden weiter gelesen und gelten für Wien', () => {
  const v2File = JSON.stringify({ format: SETTINGS_FORMAT, version: 2, exportedAt: '2026-12-13T10:00:00.000Z', myLines: ['U6'], favoriteStations: [karlsplatz], locale: 'en', theme: 'dark', recentStations: recent })
  // Wie ihn die App bis 2026-12 erzeugt hat: {"v":2,"l":["U6"],"s":[[60201468,"Karlsplatz","Wien"]],"lo":"en","th":"dark"}
  const v2Code = 'OEFFI2.' + Buffer.from(JSON.stringify({ v: 2, l: ['U6'], s: [[karlsplatz.id, karlsplatz.name, karlsplatz.municipality]], lo: 'en', th: 'dark' })).toString('base64url')
  assert.deepEqual(parseSettings(v2File), { ok: true, settings: { myLines: ['U6'], favoriteStations: [karlsplatz], locale: 'en', theme: 'dark', recentStations: recent } })
  assert.deepEqual(parseSettings(v2Code), { ok: true, settings: { myLines: ['U6'], favoriteStations: [karlsplatz], locale: 'en', theme: 'dark' } })
})

test('Version 3 legt Linien, Haltestellen und Verlauf je Stadt ab; Sprache und Design gelten für alle', () => {
  const base = { myLines: ['U6'], favoriteStations: [karlsplatz], locale: /** @type {const} */ ('en'), theme: /** @type {const} */ ('dark') }
  const without = buildSettingsFile(base, new Date('2026-12-13T10:00:00Z'))
  assert.equal(without.version, 3)
  assert.equal(without.locale, 'en')
  assert.equal(without.theme, 'dark')
  assert.deepEqual(Object.keys(without.cities), ['wien'])
  assert.deepEqual(without.cities.wien, { myLines: ['U6'], favoriteStations: [karlsplatz] })
  assert.equal('myLines' in without, false)

  const withRecent = buildSettingsFile({ ...base, recentStations: recent })
  assert.deepEqual(withRecent.cities.wien.recentStations, recent)

  for (const input of [JSON.stringify(withRecent), encodeSettingsCode({ ...base, recentStations: recent })]) {
    const parsed = parseSettings(input)
    assert.deepEqual(parsed, { ok: true, settings: { myLines: ['U6'], favoriteStations: [karlsplatz], locale: 'en', theme: 'dark', recentStations: recent } })
  }
})

test('Code ohne Verlauf trägt keinen Verlauf; Sprache und Design fehlen, wenn nie gewählt', () => {
  const code = encodeSettingsCode({ myLines: [], favoriteStations: [], locale: null, theme: null })
  assert.match(code, /^OEFFI3\./)
  assert.deepEqual(parseSettings(code), { ok: true, settings: { myLines: [], favoriteStations: [], locale: null, theme: null } })
})

test('Version 3 ohne Abschnitt für die Stadt ist nicht brauchbar, statt die Listen still zu leeren', () => {
  const file = { ...buildSettingsFile({ myLines: ['U6'], favoriteStations: [] }), cities: { linz: { myLines: ['1'], favoriteStations: [] } } }
  assert.deepEqual(parseSettings(JSON.stringify(file)), { ok: false, error: 'invalid' })
  const code = 'OEFFI3.' + Buffer.from(JSON.stringify({ v: 3, c: { linz: { l: ['1'], s: [] } } })).toString('base64url')
  assert.deepEqual(parseSettings(code), { ok: false, error: 'invalid' })
  for (const cities of [null, [], 'wien', { wien: [] }, { constructor: {} }]) {
    assert.deepEqual(parseSettings(JSON.stringify({ ...file, cities })), { ok: false, error: 'invalid' })
  }
})

test('unbekannte Werte für Sprache, Design und Verlauf fallen weg', () => {
  const file = { ...buildSettingsFile({ myLines: [], favoriteStations: [] }), locale: 'fr', theme: 'pink', cities: { wien: { myLines: [], favoriteStations: [], recentStations: [{ ...karlsplatz, viewedAt: 'gestern' }, 'x'] } } }
  assert.deepEqual(parseSettings(JSON.stringify(file)), { ok: true, settings: { myLines: [], favoriteStations: [], locale: null, theme: null, recentStations: [] } })
})

test('Code oder Datei aus einer neueren Version wird abgelehnt', () => {
  assert.deepEqual(parseSettings('OEFFI4.e30'), { ok: false, error: 'newerVersion' })
  assert.deepEqual(parseSettings(JSON.stringify({ ...buildSettingsFile({ myLines: [], favoriteStations: [] }), version: 4 })), { ok: false, error: 'newerVersion' })
  assert.deepEqual(parseSettings('OEFFI3.e30'), { ok: false, error: 'invalid' })
  assert.deepEqual(parseSettings('OEFFI2.e30'), { ok: false, error: 'invalid' })
})

test('readProfile liest alle Schlüssel, kaputte Werte ergeben Leeres', () => {
  const storage = memoryStorage({
    [MY_LINES_KEY]: '["U6"]',
    [FAVORITES_KEY]: JSON.stringify([karlsplatz]),
    [RECENT_KEY]: JSON.stringify(recent),
    [LOCALE_KEY]: 'en',
    [THEME_KEY]: 'system',
  })
  assert.deepEqual(readProfile(storage), { myLines: ['U6'], favoriteStations: [karlsplatz], recentStations: recent, locale: 'en', theme: 'system' })
  assert.deepEqual(readProfile(memoryStorage({ [FAVORITES_KEY]: '{kaputt', [LOCALE_KEY]: 'xx' })), { myLines: [], favoriteStations: [], recentStations: [], locale: null, theme: null })
})

test('Sichern, alles löschen, einlesen: das Profil ist wieder da', () => {
  const source = memoryStorage({ [MY_LINES_KEY]: '["13A","U6"]', [FAVORITES_KEY]: JSON.stringify([karlsplatz]), [RECENT_KEY]: JSON.stringify(recent), [LOCALE_KEY]: 'en', [THEME_KEY]: 'dark' })
  const code = encodeSettingsCode(readProfile(source))
  const target = memoryStorage()
  const parsed = parseSettings(code)
  assert.equal(parsed.ok, true)
  writeProfile(parsed.ok ? parsed.settings : { myLines: [], favoriteStations: [] }, target)
  assert.deepEqual(readProfile(target), readProfile(source))
  assert.equal(target.map.get(ID_SCHEME_KEY), CURRENT_ID_SCHEME)
})

test('Import aus Version 1 überschreibt Sprache, Design und Verlauf nicht', () => {
  const storage = memoryStorage({ [LOCALE_KEY]: 'en', [THEME_KEY]: 'dark', [RECENT_KEY]: JSON.stringify(recent), [MY_LINES_KEY]: '["D"]' })
  const parsed = parseSettings(V1_FILE)
  assert.equal(parsed.ok, true)
  if (parsed.ok) writeProfile(parsed.settings, storage)
  assert.deepEqual(readProfile(storage), { myLines: ['13A', 'U6'], favoriteStations: [karlsplatz], recentStations: recent, locale: 'en', theme: 'dark' })
})

test('Verlauf: doppelte Haltestellen bleiben einmal, mit dem Zeitpunkt des ersten Eintrags', () => {
  const file = { ...buildSettingsFile({ myLines: [], favoriteStations: [] }), cities: { wien: { myLines: [], favoriteStations: [], recentStations: [recent[0], { ...recent[0], viewedAt: '2026-01-01T00:00:00.000Z' }] } } }
  const parsed = parseSettings(JSON.stringify(file))
  assert.deepEqual(parsed.ok && parsed.settings.recentStations, recent)
})

const emptyProfile = { myLines: [], favoriteStations: [], recentStations: [], locale: null, theme: null }

test('Zusammenführen behält Bestehendes, ergänzt Neues ohne Doppelte', () => {
  const current = { ...emptyProfile, myLines: ['U6', 'D'], favoriteStations: [karlsplatz], locale: /** @type {const} */ ('de-AT') }
  const incoming = { myLines: ['U6', '13A'], favoriteStations: [{ ...karlsplatz, name: 'Karlsplatz (anders)' }, recent[0]], locale: /** @type {const} */ ('en'), theme: /** @type {const} */ ('dark') }
  assert.deepEqual(mergeSettings(current, incoming), {
    myLines: ['13A', 'D', 'U6'],
    favoriteStations: [karlsplatz, { id: recent[0].id, name: recent[0].name, municipality: 'Wien' }],
    locale: 'de-AT',
    theme: 'dark',
  })
})

test('Zusammenführen: Verlauf nur, wenn die Sicherung einen hat, neueste zuerst', () => {
  const older = { ...karlsplatz, viewedAt: '2026-12-01T08:00:00.000Z' }
  assert.equal('recentStations' in mergeSettings({ ...emptyProfile, recentStations: [older] }, { myLines: [], favoriteStations: [] }), false)
  const merged = mergeSettings({ ...emptyProfile, recentStations: [older] }, { myLines: [], favoriteStations: [], recentStations: recent })
  assert.deepEqual(merged.recentStations?.map((s) => s.id), [recent[0].id, karlsplatz.id])
})

test('Zeitpunkt der letzten Sicherung', () => {
  const storage = memoryStorage()
  assert.equal(readLastBackup(storage), null)
  markBackedUp(new Date('2026-12-13T20:00:00Z'), storage)
  assert.equal(storage.map.get(LAST_BACKUP_KEY), '2026-12-13T20:00:00.000Z')
  assert.equal(readLastBackup(storage)?.toISOString(), '2026-12-13T20:00:00.000Z')
  assert.equal(readLastBackup(memoryStorage({ [LAST_BACKUP_KEY]: 'gestern' })), null)
})

test('Dauerhaft speichern: fragt nur, wenn nötig, und verträgt fehlende API', async () => {
  let asked = 0
  const manager = (/** @type {boolean} */ already, /** @type {boolean} */ answer) => ({ persisted: async () => already, persist: async () => (asked++, answer) })
  assert.equal(await requestPersistentStorage(manager(true, false)), true)
  assert.equal(asked, 0)
  assert.equal(await requestPersistentStorage(manager(false, false)), false)
  assert.equal(asked, 1)
  assert.equal(await requestPersistentStorage({}), null)
  assert.equal(await isStoragePersisted({ persisted: async () => { throw new Error('x') } }), null)
  assert.equal(await isStoragePersisted(manager(true, true)), true)
})

test('weitere Daten: bestätigte Störungen zählen, Verlauf leeren', () => {
  const storage = memoryStorage({ 'oeffi:confirmed:a': '1', 'oeffi:confirmed:b': '1', [RECENT_KEY]: JSON.stringify(recent), [MY_LINES_KEY]: '["U6"]' })
  const keyed = Object.assign(storage, { get length() { return storage.map.size }, key: (/** @type {number} */ i) => [...storage.map.keys()][i] ?? null })
  assert.equal(countConfirmed(keyed), 2)
  clearRecent(keyed)
  assert.equal(storage.map.has(RECENT_KEY), false)
  assert.equal(storage.map.get(MY_LINES_KEY), '["U6"]')
})
