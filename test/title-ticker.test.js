// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Laufschrift im Tab-Titel, solange der Tab im Hintergrund ist.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { TITLE_TICKER_SEPARATOR, startTickSource, startTitleTicker, tickerFrame, tickerText } from '../src/lib/titleTicker.ts'

test('tickerFrame rückt ringförmig weiter, Umlaute bleiben ganz', () => {
  const loop = 'Störung' + TITLE_TICKER_SEPARATOR
  assert.doesNotMatch(tickerFrame('Hilfe – wien.öffi.at', 3), / /, 'nur geschützte Leerzeichen (document.title kürzt normale)')
  assert.equal(tickerFrame('Störung', 0), loop)
  assert.equal(tickerFrame('Störung', 1), loop.slice(1) + loop.slice(0, 1))
  assert.equal(tickerFrame('Störung', [...loop].length), loop, 'nach einer Runde wieder am Anfang')
  assert.ok(tickerFrame('öffi 🚋', 5).includes('🚋'), 'Emoji wird nicht zerteilt')
  assert.match(TITLE_TICKER_SEPARATOR, /\*/, 'Stern wie bei den U-Bahn-Anzeigern')
})

test('startTitleTicker: läuft nur im Hintergrund, stellt den Titel wieder her', async () => {
  /** @type {Map<string, () => void>} */
  const listeners = new Map()
  const doc = {
    title: 'Hilfe · öffi.at',
    hidden: false,
    addEventListener: (/** @type {string} */ type, /** @type {() => void} */ fn) => listeners.set(type, fn),
    removeEventListener: (/** @type {string} */ type) => listeners.delete(type),
  }
  const win = { matchMedia: () => ({ matches: false }) }
  const stop = startTitleTicker(/** @type {any} */ (doc), /** @type {any} */ (win))
  doc.hidden = true
  listeners.get('visibilitychange')?.()
  await new Promise((r) => setTimeout(r, 800))
  assert.notEqual(doc.title, 'Hilfe · öffi.at', 'läuft im Hintergrund')
  doc.hidden = false
  listeners.get('visibilitychange')?.()
  assert.equal(doc.title, 'Hilfe · öffi.at', 'beim Zurückkehren wieder der normale Titel')
  stop()
  assert.equal(listeners.size, 0)
})

test('startTitleTicker: nichts bei „Bewegung reduzieren"', () => {
  const doc = { title: 'X', hidden: true, addEventListener: () => assert.fail('kein Listener'), removeEventListener: () => {} }
  startTitleTicker(/** @type {any} */ (doc), /** @type {any} */ ({ matchMedia: () => ({ matches: true }) }))()
  assert.equal(doc.title, 'X')
})

test('Layout startet die Laufschrift nicht in Einbettungen', () => {
  const layout = readFileSync(new URL('../src/routes/+layout.svelte', import.meta.url), 'utf-8')
  const mount = layout.slice(layout.indexOf('onMount(() => {'))
  assert.ok(mount.indexOf("startsWith('/embed/')) return") < mount.indexOf('startTitleTicker('))
})

test('tickerText stellt die Durchsage mit Emoji vor den Titel', () => {
  assert.equal(tickerText('Abfahrten', 'Zug fährt ein'), `🚇 Zug fährt ein${TITLE_TICKER_SEPARATOR}Abfahrten`)
  assert.equal(tickerText('Abfahrten'), 'Abfahrten')
})

test('startTickSource: Takt kommt aus dem Worker, Stopp beendet ihn', () => {
  /** @type {any[]} */
  const workers = []
  class FakeWorker {
    /** @param {string} url */
    constructor(url) {
      this.url = url
      /** @type {unknown[]} */
      this.posted = []
      this.terminated = false
      workers.push(this)
    }
    /** @param {unknown} message */
    postMessage(message) {
      this.posted.push(message)
    }
    terminate() {
      this.terminated = true
    }
  }
  /** @type {string[]} */
  const revoked = []
  const win = {
    Worker: FakeWorker,
    Blob,
    URL: { createObjectURL: () => 'blob:tick', revokeObjectURL: (/** @type {string} */ url) => revoked.push(url) },
  }
  let ticks = 0
  const stop = startTickSource(/** @type {any} */ (win), () => ticks++, 350)

  assert.equal(workers.length, 1)
  assert.deepEqual(workers[0].posted, [350])
  workers[0].onmessage()
  workers[0].onmessage()
  assert.equal(ticks, 2)

  stop()
  assert.equal(workers[0].terminated, true)
  assert.deepEqual(revoked, ['blob:tick'])
})

test('startTickSource: ohne Worker läuft der Timer im Fenster', async () => {
  let ticks = 0
  const stop = startTickSource(/** @type {any} */ ({}), () => ticks++, 5)
  await new Promise((resolve) => setTimeout(resolve, 40))
  stop()
  assert.ok(ticks >= 2)
  const after = ticks
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.equal(ticks, after)
})
