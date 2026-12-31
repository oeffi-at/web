// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { summaryToDisruption } from '../src/lib/overviewSummary.ts'
import { createOverviewSource, FRESH_MS, MAX_STALE_MS } from '../src/lib/server/overviewSource.ts'

const summary = {
  id: 'u6-2026-12-04-k7m3x',
  provider: 'wiener-linien',
  kind: 'disruption',
  title: 'U6: Betriebsstörung',
  description: 'Unregelmäßige <Intervalle>.\n\nZweiter Absatz',
  translations: { en: { title: 'U6: Disruption', description: 'Irregular intervals.', provenance: {} } },
  incident: { id: 'u6-2026-12-04-k7m3x', title: 'Betriebsstörung', full_title: 'U6: Betriebsstörung', lines: ['U6'], status: 'active', start_time: null, end_time: null },
  impacts: [{ line: 'U6', precision: 'line' }],
}

test('summaryToDisruption: behält alle Felder, ergänzt die fehlenden neutral', () => {
  const d = summaryToDisruption(/** @type {any} */ (summary))
  assert.equal(d.title, summary.title)
  assert.deepEqual(d.impacts, summary.impacts)
  assert.equal(d.description_html, '<p>Unregelmäßige &lt;Intervalle&gt;.</p><p>Zweiter Absatz</p>')
  assert.equal(d.translations.en?.description_html, '<p>Irregular intervals.</p>')
  assert.equal(d.incident?.id, summary.incident.id)
  assert.deepEqual(d.incident?.disruptions, [])
  assert.equal(d.source_url, null)
  assert.equal(d.confirmation_count, 0)
})

function fakeApi() {
  /** @type {(string | null)[]} */
  const calls = []
  let mode = 'ok'
  let version = 1
  /** @param {string} _url @param {{ headers: Record<string, string> }} init */
  const fetchFn = async (_url, init) => {
    calls.push(init.headers['if-none-match'] ?? null)
    if (mode === 'down') throw new Error('down')
    const etag = `W/"v${version}"`
    if (init.headers['if-none-match'] === etag) return new Response(null, { status: 304 })
    return new Response(JSON.stringify({ data: { version } }), { status: 200, headers: { etag } })
  }
  return { calls, fetchFn: /** @type {typeof fetch} */ (/** @type {unknown} */ (fetchFn)), setMode: (/** @type {string} */ m) => (mode = m), bump: () => version++ }
}

test('overview source: teilt einen Stand für FRESH_MS, fragt danach mit If-None-Match', async () => {
  let now = 0
  const api = fakeApi()
  const get = createOverviewSource({ apiBase: 'https://api.test/', now: () => now })

  const [a, b] = await Promise.all([get(api.fetchFn), get(api.fetchFn)])
  assert.equal(api.calls.length, 1, 'gleichzeitige Anfragen teilen sich einen Abruf')
  assert.deepEqual(a, b)
  assert.deepEqual(a?.overview, { version: 1 })

  now = FRESH_MS - 1
  await get(api.fetchFn)
  assert.equal(api.calls.length, 1, 'innerhalb von FRESH_MS kein neuer Abruf')

  now = FRESH_MS
  const same = await get(api.fetchFn)
  assert.deepEqual(api.calls, [null, 'W/"v1"'])
  assert.deepEqual(same?.overview, { version: 1 })
  assert.equal(same?.confirmedAt, FRESH_MS)

  api.bump()
  now = 2 * FRESH_MS
  assert.deepEqual((await get(api.fetchFn))?.overview, { version: 2 })
})

test('overview source: bei API-Ausfall der letzte Stand (stale), nach MAX_STALE_MS nichts', async () => {
  let now = 0
  const api = fakeApi()
  const get = createOverviewSource({ apiBase: 'https://api.test', now: () => now })
  const originalError = console.error
  console.error = () => {}
  try {
    assert.equal((await get(api.fetchFn))?.stale, false)
    api.setMode('down')
    now = FRESH_MS
    const stale = await get(api.fetchFn)
    assert.equal(stale?.stale, true)
    assert.deepEqual(stale?.overview, { version: 1 })
    now = MAX_STALE_MS + 1
    assert.equal(await get(api.fetchFn), null)
  } finally {
    console.error = originalError
  }
})

test('overview source: ohne Stand fragt sie nach einem Fehlschlag erst nach FRESH_MS wieder', async () => {
  let now = 0
  const api = fakeApi()
  api.setMode('down')
  const get = createOverviewSource({ apiBase: 'https://api.test', now: () => now })
  const originalError = console.error
  console.error = () => {}
  try {
    assert.equal(await get(api.fetchFn), null)
    now = FRESH_MS - 1
    assert.equal(await get(api.fetchFn), null)
    assert.equal(api.calls.length, 1)
    api.setMode('ok')
    now = FRESH_MS
    assert.deepEqual((await get(api.fetchFn))?.overview, { version: 1 })
  } finally {
    console.error = originalError
  }
})

test('overview source: bei Ausfall mit altem Stand fragt sie erst nach FRESH_MS wieder', async () => {
  let now = 0
  const api = fakeApi()
  const get = createOverviewSource({ apiBase: 'https://api.test', now: () => now })
  const originalError = console.error
  console.error = () => {}
  try {
    await get(api.fetchFn)
    api.setMode('down')
    now = FRESH_MS
    assert.equal((await get(api.fetchFn))?.stale, true)
    assert.equal(api.calls.length, 2)

    // Hängt die API (Timeout 4 s), dürfen nicht alle Besucher darauf warten.
    now = 2 * FRESH_MS - 1
    const again = await get(api.fetchFn)
    assert.equal(again?.stale, true)
    assert.equal(again?.confirmedAt, 0)
    assert.equal(api.calls.length, 2, 'kein neuer Versuch innerhalb von FRESH_MS nach dem Fehlschlag')

    api.setMode('ok')
    now = 2 * FRESH_MS
    const fresh = await get(api.fetchFn)
    assert.equal(fresh?.stale, false)
    assert.equal(api.calls.length, 3)
  } finally {
    console.error = originalError
  }
})
