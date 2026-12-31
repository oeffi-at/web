// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'

/** @type {Map<string, string>} */
const store = new Map()
globalThis.localStorage = /** @type {Storage} */ (/** @type {unknown} */ ({
  /** @param {string} k */
  getItem: (k) => store.get(k) ?? null,
  /** @param {string} k @param {string} v */
  setItem: (k, v) => void store.set(k, String(v)),
}))

const { migrateStoredStationIds, getFavorites, getRecentSearches } = await import('../src/lib/monitorHistory.ts')

/** @param {number} id @param {string} name */
const ref = (id, name) => ({ id, name, municipality: 'Wien' })
beforeEach(() => store.clear())

test('löst alte IDs über Name+Gemeinde neu auf, verwirft Unauflösbares, setzt die Marke', async () => {
  store.set('oeffi:wien:monitor:favorites', JSON.stringify([ref(1085614251, 'Ring/Volkstheater U'), ref(5, 'Weg')]))
  store.set('oeffi:wien:monitor:recent', JSON.stringify([{ ...ref(1085614251, 'Ring/Volkstheater U'), viewedAt: 'T' }]))
  const resolve = /** @param {{ name: string }} r */ async (r) => (r.name === 'Weg' ? null : ref(60200246, r.name))
  await migrateStoredStationIds(resolve)
  assert.deepEqual(getFavorites().map((f) => f.id), [60200246])
  assert.deepEqual(getRecentSearches().map((f) => [f.id, f.viewedAt]), [[60200246, 'T']])
  assert.equal(store.get('oeffi:wien:monitor:idScheme'), 'diva-1')
})

test('läuft nur einmal', async () => {
  store.set('oeffi:wien:monitor:idScheme', 'diva-1')
  store.set('oeffi:wien:monitor:favorites', JSON.stringify([ref(1, 'X')]))
  await migrateStoredStationIds(async () => assert.fail('darf nicht aufgerufen werden'))
  assert.deepEqual(getFavorites().map((f) => f.id), [1])
})

test('Resolver-Fehler: nichts ändern, Marke nicht setzen', async () => {
  store.set('oeffi:wien:monitor:favorites', JSON.stringify([ref(1, 'X')]))
  await migrateStoredStationIds(async () => { throw new Error('offline') })
  assert.deepEqual(getFavorites().map((f) => f.id), [1])
  assert.equal(store.has('oeffi:wien:monitor:idScheme'), false)
})
