// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Umzug der gespeicherten Daten von wien.öffi.at nach öffi.at/wien (Plan
// „Mehrere Städte“, T16): Prüfen und Übernehmen der Einträge, und die Seite
// der früheren Adresse.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import vm from 'node:vm'
import {
  HANDOVER_CLEARED_TYPE,
  HANDOVER_DONE_TYPE,
  HANDOVER_MAX_VALUE,
  HANDOVER_TYPE,
  applyHandover,
  handoverKeys,
  parseHandover,
  parseHandoverFragment,
} from '../src/lib/site/handover.ts'
import * as page from '../server/umzug-page.js'
import { CITIES } from '../src/lib/site/cities.ts'
import { CITY_HOSTS, MAIN_HOST } from '../server/site.js'

/** @param {Record<string, string>} [initial] */
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    /** @param {string} key */
    getItem: (key) => data.get(key) ?? null,
    /** @param {string} key @param {string} value */
    setItem: (key, value) => void data.set(key, value),
    /** @param {string} key */
    removeItem: (key) => void data.delete(key),
  }
}

/** @param {Record<string, unknown>} entries */
const message = (entries) => ({ type: HANDOVER_TYPE, version: 1, entries })

test('beide Seiten der Übergabe kennen dieselben Schlüssel, Nachrichtentypen und Grenzen', () => {
  assert.deepEqual(page.handoverKeys('wien'), handoverKeys('wien'))
  assert.equal(page.HANDOVER_TYPE, HANDOVER_TYPE)
  assert.equal(page.HANDOVER_DONE_TYPE, HANDOVER_DONE_TYPE)
  assert.equal(page.HANDOVER_CLEARED_TYPE, HANDOVER_CLEARED_TYPE)
  assert.equal(page.HANDOVER_MAX_VALUE, HANDOVER_MAX_VALUE)
  assert.ok(handoverKeys('wien').includes('oeffi:meine-linien'))
  assert.ok(handoverKeys('wien').includes('oeffi:wien:meine-linien'))
})

test('die frühere Adresse im Städte-Verzeichnis ist die, unter der der Server die Übergabe ausliefert', () => {
  for (const [host, city] of Object.entries(CITY_HOSTS)) {
    assert.equal(/** @type {Record<string, { legacyOrigin?: string }>} */ (CITIES)[city].legacyOrigin, `https://${host}`)
  }
})

test('Nachrichten in anderer Form werden verworfen', () => {
  for (const data of [null, 'x', 42, [], {}, { type: 'anders', version: 1, entries: {} }, { type: HANDOVER_TYPE, version: 2, entries: {} }, { type: HANDOVER_TYPE, version: 1 }, { type: HANDOVER_TYPE, version: 1, entries: [] }, { type: HANDOVER_TYPE, version: 1, entries: 'x' }]) {
    assert.equal(parseHandover(data, 'wien'), null)
  }
})

test('aus einer Nachricht bleiben nur bekannte Schlüssel mit Textwerten in erlaubter Größe', () => {
  assert.deepEqual(
    parseHandover(message({
      'oeffi:meine-linien': '["U6"]',
      'oeffi:locale': 'en',
      'oeffi:confirmed:123': '1',
      'oeffi:linz:meine-linien': '["1"]',
      'fremd': 'x',
      '__proto__': 'x',
      'oeffi:wien:monitor:favorites': 42,
      'oeffi:wien:monitor:recent': 'x'.repeat(HANDOVER_MAX_VALUE + 1),
    }), 'wien'),
    { 'oeffi:meine-linien': '["U6"]', 'oeffi:locale': 'en' },
  )
  assert.deepEqual(parseHandover(message({}), 'wien'), {})
})

test('Stadt-Einträge landen unter den Schlüsseln der Stadt, auch aus der Form ohne Stadt', () => {
  const storage = memoryStorage()
  const result = applyHandover(storage, { 'oeffi:meine-linien': '["U6"]', 'oeffi:wien:monitor:favorites': '[1]', 'oeffi:locale': 'en', 'mode-watcher-mode': 'dark' }, 'wien')
  assert.deepEqual(result, { imported: 4, complete: true })
  assert.deepEqual(Object.fromEntries(storage.data), { 'oeffi:wien:meine-linien': '["U6"]', 'oeffi:wien:monitor:favorites': '[1]', 'oeffi:locale': 'en', 'mode-watcher-mode': 'dark' })
})

test('hat die frühere Adresse beide Schlüsselformen, gilt die mit Stadt', () => {
  const storage = memoryStorage()
  applyHandover(storage, { 'oeffi:meine-linien': '["alt"]', 'oeffi:wien:meine-linien': '["neu"]' }, 'wien')
  assert.equal(storage.getItem('oeffi:wien:meine-linien'), '["neu"]')
})

test('was unter der neuen Adresse schon gemerkt ist, bleibt; Sprache und Darstellung werden übernommen', () => {
  const storage = memoryStorage({ 'oeffi:wien:meine-linien': '["13A"]', 'oeffi:locale': 'de-AT', 'mode-watcher-mode': 'system' })
  const result = applyHandover(storage, { 'oeffi:wien:meine-linien': '["U6"]', 'oeffi:locale': 'en', 'mode-watcher-mode': 'system' }, 'wien')
  assert.deepEqual(result, { imported: 1, complete: true })
  assert.equal(storage.getItem('oeffi:wien:meine-linien'), '["13A"]')
  assert.equal(storage.getItem('oeffi:locale'), 'en')
})

test('schlägt das Schreiben fehl, gilt die Übernahme als unvollständig (die frühere Adresse behält ihre Daten)', () => {
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } }
  assert.deepEqual(applyHandover(full, { 'oeffi:meine-linien': '["U6"]' }, 'wien'), { imported: 0, complete: false })
  const forgetful = { getItem: () => null, setItem: () => {} }
  assert.deepEqual(applyHandover(forgetful, { 'oeffi:meine-linien': '["U6"]' }, 'wien'), { imported: 0, complete: false })
})

test('der Rückfall-Link trägt dieselbe Nachricht im Fragment', () => {
  const hash = '#umzug=' + encodeURIComponent(JSON.stringify(message({ 'oeffi:meine-linien': '["U6","Währinger Straße"]' })))
  assert.deepEqual(parseHandoverFragment(hash, 'wien'), { 'oeffi:meine-linien': '["U6","Währinger Straße"]' })
  for (const other of ['', '#top', '#umzug=', '#umzug=%7B', '#umzug=%E0%A4%A']) assert.equal(parseHandoverFragment(other, 'wien'), null)
})

// ── Seite der früheren Adresse ──────────────────────────────────────────

/** Führt das Skript der Seite in einer nachgebauten Browser-Umgebung aus. */
function runPage({ stored = {}, framed = true } = {}) {
  const { html } = page.umzugPage('wien')
  const js = /<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? ''
  const storage = memoryStorage(stored)
  /** @type {{ data: any, target: string }[]} */
  const posted = []
  /** @type {((event: { origin: string, data: unknown }) => void)[]} */
  const listeners = []
  const link = { href: '', textContent: '' }
  const parent = { postMessage: (/** @type {any} */ data, /** @type {string} */ target) => void posted.push({ data, target }) }
  /** @type {Record<string, unknown>} */
  const window = { addEventListener: (/** @type {string} */ _type, /** @type {any} */ fn) => void listeners.push(fn) }
  window.parent = framed ? parent : window
  vm.runInNewContext(js, { window, localStorage: storage, document: { getElementById: () => link }, encodeURIComponent, JSON })
  return { storage, posted, listeners, link }
}

test('im iframe schickt die Seite ihre Einträge ausschließlich an die Hauptadresse', () => {
  const { posted } = runPage({ stored: { 'oeffi:meine-linien': '["U6"]', 'oeffi:wien:monitor:favorites': '[1]', 'oeffi:confirmed:9': '1', 'fremd': 'x' } })
  assert.equal(posted.length, 1)
  assert.equal(posted[0].target, `https://${MAIN_HOST}`)
  assert.deepEqual(JSON.parse(JSON.stringify(posted[0].data)), message({ 'oeffi:wien:monitor:favorites': '[1]', 'oeffi:meine-linien': '["U6"]' }))
  assert.deepEqual(parseHandover(JSON.parse(JSON.stringify(posted[0].data)), 'wien'), { 'oeffi:wien:monitor:favorites': '[1]', 'oeffi:meine-linien': '["U6"]' })
})

test('die Seite löscht ihre Einträge erst nach der Bestätigung der Hauptadresse und nur die übergebenen', () => {
  const { storage, posted, listeners } = runPage({ stored: { 'oeffi:meine-linien': '["U6"]', 'oeffi:confirmed:9': '1' } })
  assert.equal(listeners.length, 1)
  listeners[0]({ origin: 'https://example.org', data: { type: HANDOVER_DONE_TYPE } })
  listeners[0]({ origin: `https://${MAIN_HOST}`, data: { type: 'anders' } })
  listeners[0]({ origin: `https://${MAIN_HOST}`, data: null })
  assert.equal(storage.getItem('oeffi:meine-linien'), '["U6"]', 'fremde Herkunft oder andere Nachricht löscht nichts')
  listeners[0]({ origin: `https://${MAIN_HOST}`, data: { type: HANDOVER_DONE_TYPE } })
  assert.equal(storage.getItem('oeffi:meine-linien'), null)
  assert.equal(storage.getItem('oeffi:confirmed:9'), '1')
  assert.deepEqual(JSON.parse(JSON.stringify(posted.at(-1))), { data: { type: HANDOVER_CLEARED_TYPE }, target: `https://${MAIN_HOST}` })
})

test('direkt aufgerufen schickt die Seite nichts und bietet die Einträge als Link an', () => {
  const { posted, link } = runPage({ stored: { 'oeffi:meine-linien': '["U6"]' }, framed: false })
  assert.equal(posted.length, 0)
  const url = new URL(link.href)
  assert.equal(url.origin, `https://${MAIN_HOST}`)
  assert.deepEqual(parseHandoverFragment(url.hash, 'wien'), { 'oeffi:meine-linien': '["U6"]' })
  assert.equal(runPage({ framed: false }).link.href, '', 'ohne Einträge bleibt der Link, wie er im HTML steht')
})

test('die CSP der Seite erlaubt genau ihr Skript und das Einbetten nur durch die Hauptadresse', () => {
  const { html, csp } = page.umzugPage('wien')
  const js = /<script>([\s\S]*)<\/script>/.exec(html)?.[1] ?? ''
  assert.ok(csp.includes(`script-src 'sha256-${createHash('sha256').update(js).digest('base64')}'`))
  assert.ok(csp.includes(`frame-ancestors https://${MAIN_HOST}`))
  assert.ok(csp.includes("default-src 'none'"))
  assert.doesNotMatch(csp, /unsafe-inline|\*/)
})

test('server.js liefert die Seite nur nach dem Umzug und nur unter der früheren Adresse einer Stadt', () => {
  const src = readFileSync(new URL('../server.js', import.meta.url), 'utf8')
  assert.match(src, /if \(CITY_PATHS && url\.pathname === '\/umzug\.html' && Object\.hasOwn\(CITY_HOSTS, host\)\)/)
  assert.match(src, /'Content-Security-Policy': csp/)
})

test('die App startet die Übernahme nur unter der Hauptadresse und prüft Herkunft und Absender jeder Nachricht', () => {
  const src = readFileSync(new URL('../src/lib/site/handoverClient.ts', import.meta.url), 'utf8')
  assert.match(src, /if \(!CITY_PATHS \|\| !legacyOrigin\) return/)
  assert.match(src, /location\.origin !== SITE\.originAscii/)
  assert.match(src, /if \(event\.origin !== legacyOrigin \|\| event\.source !== frame\.contentWindow\) return/)
})
