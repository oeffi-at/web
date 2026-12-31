// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Stadt im Seitentitel (Plan „Mehrere Städte“, T15).
import test from 'node:test'
import assert from 'node:assert/strict'
import { cityTitle } from '../src/lib/site/titles.ts'

test('ohne Stadt im Pfad bleibt der Titel, wie er ist', () => {
  for (const form of /** @type {const} */ (['disruption', 'station', 'section'])) {
    assert.equal(cityTitle('Störungsarchiv', 'Wien', form, false), 'Störungsarchiv')
  }
  // Vorgabe seit dem Umzug: Stadt im Pfad.
  assert.equal(cityTitle('Störungsarchiv', 'Wien', 'section'), 'Störungsarchiv Wien')
})

test('mit Stadt im Pfad nennt der Titel die Stadt in der Form der Seite', () => {
  assert.equal(cityTitle('U6: Rettungseinsatz (03.12.2026)', 'Wien', 'disruption', true), 'U6: Rettungseinsatz (03.12.2026) – Störungen in Wien')
  assert.equal(cityTitle('Karlsplatz', 'Wien', 'station', true), 'Karlsplatz – Abfahrten in Wien')
  assert.equal(cityTitle('Störungsarchiv', 'Wien', 'section', true), 'Störungsarchiv Wien')
  assert.equal(cityTitle('Hauptplatz', 'Linz', 'station', true), 'Hauptplatz – Abfahrten in Linz')
})
