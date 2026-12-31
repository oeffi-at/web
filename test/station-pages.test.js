// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** @param {string} path */
const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf-8')

const stationLoad = read('../src/routes/[city=city]/haltestelle/[station]/+page.server.ts')
const legacyLoad = read('../src/routes/[city=city]/abfahrtsmonitor/+page.server.ts')
const monitorPage = read('../src/routes/[city=city]/abfahrtsmonitor/+page.svelte')
const stationPage = read('../src/routes/[city=city]/haltestelle/[station]/+page.svelte')

test('canonical station and legacy bookmark loads use permanent 308 redirects', () => {
  assert.match(stationLoad, /redirect\(308, canonicalPath\)/)
  assert.match(legacyLoad, /redirect\(308, cityPath\(params\.city, stationPath\(details\.station\)\)\)/)
  assert.match(stationLoad, /error\(404, 'monitor_station_not_found'\)/)
  assert.match(stationLoad, /error\(503, 'monitor_station_fetch_failed'\)/)
  assert.match(stationPage, /\{#key data\.details\.station\.id\}/)
})

test('nearby mode asks only after a click and keeps coordinates out of requests and storage', () => {
  assert.match(monitorPage, /onclick=\{locateNearby\}/)
  assert.match(monitorPage, /navigator\.geolocation\.getCurrentPosition/)
  assert.match(monitorPage, /fetchMonitorStationDirectory\(\)/)
  assert.doesNotMatch(monitorPage, /fetchMonitorStationDirectory\([^)]*(?:latitude|longitude|coords)/)
  assert.doesNotMatch(monitorPage, /localStorage[\s\S]*(?:latitude|longitude|coords)/)
  for (const state of ['unsupported', 'denied', 'timeout', 'unavailable', 'error', 'empty']) {
    assert.match(monitorPage, new RegExp(`'${state}'`), `missing nearby state: ${state}`)
  }
})

test('every station page visit is recorded in the recent history after the id migration', () => {
  const stationMonitor = read('../src/lib/components/monitor/StationMonitor.svelte')
  assert.match(stationMonitor, /await migrateStoredStationIds\(resolveStoredStation\)[\s\S]*addRecentSearch\(details\.station\)/)
})

test('the sitemap lists canonical, slashless station URLs', () => {
  const sitemap = read('../src/routes/sitemap.xml/+server.ts')
  assert.match(sitemap, /loc\(escapeXml\(stationPath\(station\)\)\)/)
})

test('no internal source link uses the removed station query URL', () => {
  for (const path of [
    '../src/lib/components/GlobalSearch.svelte',
    '../src/lib/components/RouteMap.svelte',
    '../src/lib/components/line/LineRouteStopDepartures.svelte',
    '../src/lib/components/monitor/StationMonitor.svelte',
    '../src/routes/[city=city]/abfahrtsmonitor/+page.svelte',
  ]) {
    assert.doesNotMatch(read(path), /abfahrtsmonitor\?station=/, path)
  }
})
