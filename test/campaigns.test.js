// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { campaignEntries, isCampaign } from '../src/lib/campaigns.ts'

/** @param {string} id @param {string} title @param {number[]} stations @param {boolean} [campaign] */
const d = (id, title, stations, campaign = true) => ({
  id,
  provider: 'wiener-linien',
  title,
  is_campaign: campaign,
  affected_stations: stations.map((station_id) => ({ station_id })),
})

test('campaignEntries: ein Eintrag je Aktionstext, Haltestellen zusammengezählt', () => {
  const entries = campaignEntries([
    d('kein-platz-fuer-gewalt-2026-11-25-2', 'Kein Platz für\nGewalt\n', [1, 2, 3]),
    d('kein-platz-fuer-gewalt-2026-11-25', 'Kein Platz für ---- Gewalt ----', [3, 4]),
    d('u6-2026-11-30-k7m3x', 'U6: Betriebsstörung', [5], false),
  ])
  assert.deepEqual(entries, [
    { id: 'kein-platz-fuer-gewalt-2026-11-25-2', provider: 'wiener-linien', title: 'Kein Platz für Gewalt', stationCount: 4 },
  ])
})

test('campaignEntries: ohne Kennzeichnung (ältere API) keine Aktion', () => {
  /** @type {import('../src/lib/campaigns.ts').CampaignInput} */
  const old = { id: 'a', provider: 'wiener-linien', title: 'Frohe Weihnachten', affected_stations: [] }
  assert.equal(isCampaign(old), false)
  assert.deepEqual(campaignEntries([old]), [])
})

test('campaignEntries: verschiedene Texte bleiben getrennt', () => {
  const entries = campaignEntries([d('a', 'Frohe Weihnachten', [1]), d('b', 'Kein Platz für Gewalt', [1])])
  assert.deepEqual(entries.map((e) => e.title), ['Frohe Weihnachten', 'Kein Platz für Gewalt'])
})
