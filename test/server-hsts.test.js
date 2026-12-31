// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Reine Textprüfung von server.js, wie test/karte-redirect.test.js: der
// Server lässt sich ohne Build nicht importieren.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const src = readFileSync(fileURLToPath(new URL('../server.js', import.meta.url)), 'utf-8')

test('HSTS wird vor der ersten Weiterleitung gesetzt, gilt also auch für Redirects und die Wartungsseite', () => {
  const hsts = src.indexOf("res.setHeader('Strict-Transport-Security'")
  const firstResponse = src.indexOf('res.writeHead(')
  assert.ok(hsts !== -1, 'HSTS-Header nicht gefunden')
  assert.ok(firstResponse !== -1)
  assert.ok(hsts < firstResponse, 'HSTS muss vor dem ersten writeHead stehen')
})
