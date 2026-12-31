// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Homescreen-Hinweis (InstallHint.svelte), Manifest und Browserleistenfarbe.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import {
  DISMISS_DAYS, INSTALL_HINT_KEY, dismissedState, installPlatform, isHintExcludedPath, isHintSuppressed,
  isStandalone, parseInstallHintState, readInstallHintState, writeInstallHintState,
} from '../src/lib/installHint.ts'
import { THEME_COLOR, syncThemeColor } from '../src/lib/themeColor.ts'

/** @param {string} p */
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const DAY = 24 * 60 * 60 * 1000

test('Wegklicken blendet den Hinweis DISMISS_DAYS Tage aus, Installieren für immer', () => {
  const now = Date.UTC(2026, 10, 19)
  const state = dismissedState(now)
  assert.ok(isHintSuppressed(state, now + (DISMISS_DAYS - 1) * DAY))
  assert.ok(!isHintSuppressed(state, now + (DISMISS_DAYS + 1) * DAY))
  assert.ok(isHintSuppressed({ installed: true }, now + 10_000 * DAY))
  assert.ok(!isHintSuppressed(null, now))
  assert.ok(DISMISS_DAYS >= 60, 'nicht penetrant: lange Pause')
})

test('gespeicherter Wert: nur der eine Schlüssel, kaputte Werte zählen als nichts', () => {
  assert.equal(INSTALL_HINT_KEY, 'oeffi:install-hint', 'Präfix oeffi: → „Lokale Daten löschen" erfasst ihn')
  assert.deepEqual(parseInstallHintState('{"hiddenUntil":5}'), { hiddenUntil: 5 })
  assert.deepEqual(parseInstallHintState('{"installed":true}'), { installed: true })
  for (const raw of [null, '', '{', '"x"', '{"hiddenUntil":"5"}', 'null']) assert.equal(parseInstallHintState(raw), null, String(raw))
  const store = new Map()
  writeInstallHintState({ setItem: (k, v) => store.set(k, v) }, { installed: true })
  assert.deepEqual(readInstallHintState({ getItem: (k) => store.get(k) ?? null }), { installed: true })
  const throwing = { getItem() { throw new Error('privacy') }, setItem() { throw new Error('privacy') } }
  assert.equal(readInstallHintState(throwing), null)
  assert.doesNotThrow(() => writeInstallHintState(throwing, { installed: true }))
})

test('Plattform: Browser-Dialog, iOS (auch iPadOS), Android-Menü, sonst kein Hinweis', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15'
  const firefox = 'Mozilla/5.0 (Android 15; Mobile; rv:145.0) Gecko/145.0 Firefox/145.0'
  assert.equal(installPlatform(firefox, 5, true), 'prompt')
  assert.equal(installPlatform(iphone, 5, false), 'ios')
  assert.equal(installPlatform(ipad, 5, false), 'ios')
  assert.equal(installPlatform(ipad, 0, false), null, 'Mac ohne Touch')
  assert.equal(installPlatform(firefox, 5, false), 'android')
  assert.equal(installPlatform('Mozilla/5.0 (X11; Linux x86_64)', 0, false), null)
})

test('bereits als Web-App gestartet, Einbettungen und die Anleitung selbst: kein Hinweis', () => {
  /** @param {string} match */
  const mm = (match) => ({ matchMedia: (/** @type {string} */ q) => ({ matches: q === match }) })
  assert.ok(isStandalone(mm('(display-mode: standalone)')))
  assert.ok(isStandalone({ matchMedia: () => ({ matches: false }), navigator: { standalone: true } }))
  assert.ok(!isStandalone(mm('(display-mode: browser)')))
  assert.ok(isHintExcludedPath('/embed/stoerungen'))
  assert.ok(isHintExcludedPath('/hilfe/homescreen/'))
  assert.ok(!isHintExcludedPath('/'))
})

test('Hinweis: nur mobil, über der BottomNav, mit Anleitung und Schließen', () => {
  const hint = read('src/lib/components/InstallHint.svelte')
  assert.match(hint, /sm:hidden fixed/)
  assert.match(hint, /\[data-bottom-nav\]/)
  assert.match(read('src/lib/components/BottomNav.svelte'), /<nav data-bottom-nav/)
  assert.match(hint, /href="\/hilfe\/homescreen"/)
  assert.match(hint, /aria-label=\{t\('installHint.close'\)\}/)
  assert.match(hint, /if \(eligible && !isHintExcludedPath\(page\.url\.pathname\)\) event\.preventDefault\(\)/, 'Browser-Infoleiste nur unterdrücken, wo der eigene Hinweis erscheinen darf')
  assert.match(read('src/routes/+layout.svelte'), /<InstallHint \/>/)
  assert.match(read('src/routes/(site)/(pages)/datenschutz/+page.svx'), /<code>oeffi:install-hint<\/code>/)
})

test('Manifest: Name, Start, Standalone, Farben und Icons (auch maskierbar) vorhanden', () => {
  const manifest = JSON.parse(read('static/manifest.webmanifest'))
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.scope, '/')
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.theme_color.toUpperCase(), THEME_COLOR.light, 'wie theme-color hell')
  assert.match(read('src/routes/tokens.css'), new RegExp(`--background: ${manifest.background_color};`, 'i'), 'Splash wie der Seitenhintergrund')
  for (const purpose of ['any', 'maskable']) {
    for (const size of ['192x192', '512x512']) {
      const icon = manifest.icons.find((/** @type {{ purpose: string, sizes: string }} */ i) => i.purpose === purpose && i.sizes === size)
      assert.ok(icon, `${purpose} ${size}`)
      assert.ok(existsSync(new URL(`../static${icon.src}`, import.meta.url)), icon.src)
    }
  }
  const meta = read('src/lib/components/MetaTags.svelte')
  assert.match(meta, /<link rel="manifest" href="\/manifest.webmanifest">/)
  assert.match(meta, /apple-mobile-web-app-title/)
  assert.doesNotMatch(meta, /#0b2dff/i, 'alte blaue Fremdfarbe')
})

test('Browserleiste: System-Modus über media, Handwahl gilt für beide Tags', () => {
  const tags = [{ media: '(prefers-color-scheme: light)' }, { media: '(prefers-color-scheme: dark)' }].map((t) => ({
    ...t, content: '', getAttribute(/** @type {string} */ name) { return name === 'media' ? this.media : null }, setAttribute(/** @type {string} */ _n, /** @type {string} */ v) { this.content = v },
  }))
  const doc = { querySelectorAll: () => tags }
  syncThemeColor(doc, undefined)
  assert.deepEqual(tags.map((t) => t.content), [THEME_COLOR.light, THEME_COLOR.dark])
  syncThemeColor(doc, 'dark')
  assert.deepEqual(tags.map((t) => t.content), [THEME_COLOR.dark, THEME_COLOR.dark])
  syncThemeColor(doc, 'light')
  assert.deepEqual(tags.map((t) => t.content), [THEME_COLOR.light, THEME_COLOR.light])
})
