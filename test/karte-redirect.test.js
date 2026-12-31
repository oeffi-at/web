// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// /karte ist als eigenständige Seite entfallen, alte
// Links/Bookmarks müssen serverseitig weitergeleitet werden (docs/DEPLOYMENT.md). Reine Textprüfung von server.js — kein laufender Server nötig, server.js
// selbst kann hier nicht sinnvoll importiert werden (startet sofort einen
// echten HTTP-Listener und importiert build/handler.js, das erst nach einem
// Build existiert).
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const SERVER_PATH = fileURLToPath(new URL('../server.js', import.meta.url))
const src = readFileSync(SERVER_PATH, 'utf-8')

test('server.js enthält einen /karte-Redirect-Block', () => {
  assert.match(src, /url\.pathname === '\/karte'/)
})

test('der /karte-Redirect-Block liegt vor dem generischen handler(req, res)-Aufruf', () => {
  // adapter-nodes Static-Middleware liefert vorgerenderte Seiten aus, bevor
  // src/hooks.server.ts überhaupt greift — Vorfilter-Logik muss deshalb vor
  // dem ersten `handler(` im Dateiverlauf stehen (docs/DEPLOYMENT.md),
  // sonst würde eine bereits ausgelieferte Static-Antwort (hier: 404, da die
  // Route nicht mehr existiert) den Redirect nie erreichen.
  const redirectIndex = src.indexOf("url.pathname === '/karte'")
  const handlerCallIndex = src.indexOf('handler(req, res)')
  assert.ok(redirectIndex !== -1, 'Redirect-Block nicht gefunden')
  assert.ok(handlerCallIndex !== -1, 'handler(req, res)-Aufruf nicht gefunden')
  assert.ok(redirectIndex < handlerCallIndex, 'Redirect muss vor dem handler-Aufruf stehen')
})

test('der Redirect unterscheidet ?lines= (→ /linie/<slug>) von jedem anderen Fall (→ /)', () => {
  const start = src.indexOf("url.pathname === '/karte'")
  const blockEnd = src.indexOf('return res.end()', start)
  const block = src.slice(start, blockEnd)
  assert.match(block, /searchParams\.get\('lines'\)/)
  assert.match(block, /\/linie\//)
  assert.match(block, /301/)
})

test('Mehrfachauswahlen und leere Linienwerte fallen auf die Startseite zurück', () => {
  const start = src.indexOf("url.pathname === '/karte'")
  const blockEnd = src.indexOf('return res.end()', start)
  const block = src.slice(start, blockEnd)
  assert.match(block, /\.trim\(\)/, 'Whitespace muss vor der Prüfung entfernt werden')
  assert.match(block, /\/\^\[a-z0-9\]\+\$\/i\.test\(normalizedLineName\)/, 'nur reale alphanumerische Liniennamen dürfen weitergeleitet werden')
  assert.match(block, /:\s*'\/'/, 'ungültige Werte müssen auf / zurückfallen')
})

test('kein Import von #lib/lineSlug (bzw. $lib) oder src/ im Redirect-Block (produktiver Deploy läuft ohne src/)', () => {
  // docs/DEPLOYMENT.md: der Betrieb braucht nur build/, server/, server.js
  // — ein Import aus src/ würde dort mit MODULE_NOT_FOUND abstürzen.
  assert.doesNotMatch(src, /from ['"][#$]lib/)
  assert.doesNotMatch(src, /from ['"]\.\/src\//)
})
