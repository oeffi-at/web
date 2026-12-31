// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { maintenanceHtml } from '../server/maintenance-page.js'
import { STATUS_PAGE_URL } from '../server/status-page.js'

test('maintenance works without scripts and preserves the current URL for retry', () => {
  const html = maintenanceHtml()
  assert.match(html, /Kurzer Halt für Wartungsarbeiten/)
  assert.match(html, /href="\/error.css"/)
  assert.match(html, /href="">Erneut versuchen/)
  assert.doesNotMatch(html, /<script|href="\/status"/)
  // Die Statusseite läuft auf einem eigenen Host und bleibt während der Wartung erreichbar.
  assert.ok(html.includes(`href="${STATUS_PAGE_URL}"`))
})

test('a custom maintenance message is escaped and blank overrides use the default', () => {
  const html = maintenanceHtml('<script>alert("test")</script> & text')
  assert.match(html, /&lt;script&gt;alert\(&quot;test&quot;\)&lt;\/script&gt; &amp; text/)
  assert.doesNotMatch(html, /<script>/)
  assert.equal(maintenanceHtml('  '), maintenanceHtml())
})
