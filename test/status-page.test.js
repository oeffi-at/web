// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { STATUS_PAGE_URL, isStatusPath } from '../server/status-page.js'

test('/status mit und ohne Schrägstrich leitet weiter, Unterpfade nicht', () => {
  assert.equal(isStatusPath('/status'), true)
  assert.equal(isStatusPath('/status/'), true)
  assert.equal(isStatusPath('/status/x'), false)
  assert.equal(isStatusPath('/statusseite'), false)
})

test('Server und Frontend nennen dieselbe Statusseite', () => {
  const frontend = readFileSync('src/lib/statusPage.ts', 'utf8')
  assert.ok(frontend.includes(`'${STATUS_PAGE_URL}'`))
})

test('die alte Statusseite ist weg und alle Verweise zeigen auf die Subdomain', () => {
  for (const file of [
    'src/routes/+layout.svelte',
    'src/lib/components/ErrorPage.svelte',
    'src/lib/components/help/HelpArticleBody.svelte',
    'src/routes/(site)/hilfe/+page.svelte',
  ]) {
    const src = readFileSync(file, 'utf8')
    assert.doesNotMatch(src, /href="\/status"|'\/status'/, file)
    assert.match(src, /STATUS_PAGE_URL/, file)
  }
  assert.match(readFileSync('src/error.html', 'utf8'), new RegExp(`href="${STATUS_PAGE_URL}"`))
  assert.doesNotMatch(readFileSync('src/routes/sitemap.xml/+server.ts', 'utf8'), /'\/status\/'/)
})

test('server.js leitet /status vorläufig (307) weiter, nicht dauerhaft', () => {
  const server = readFileSync('server.js', 'utf8')
  assert.match(server, /isStatusPath\(url\.pathname\)\) \{\n\s+res\.writeHead\(307, \{ Location: STATUS_PAGE_URL/)
})
