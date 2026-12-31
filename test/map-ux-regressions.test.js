// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** @param {string} path */
const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf-8')
const routeMap = read('../src/lib/components/RouteMap.svelte')
const card = read('../src/lib/components/ContextMapCard.svelte')
const stop = read('../src/lib/components/line/LineRouteStop.svelte')
const monitor = read('../src/lib/components/monitor/StationMonitor.svelte')
const incidentPage = read('../src/routes/[city=city]/stoerung/[id]/+page.svelte')
const incidentLoad = read('../src/routes/[city=city]/stoerung/[id]/+page.ts')
const archive = read('../src/routes/[city=city]/archiv/+page.svelte')

test('die Karte passt den Kartenausschnitt an die Route an und zeichnet kein Netz', () => {
  assert.match(routeMap, /fitBounds\(geo\.bounds/)
  assert.doesNotMatch(routeMap, /network/i, 'kein Netz-Layer/-Quelle mehr')
})

test('der MapLibre-Chunk wird erst beim Aufklappen geladen', () => {
  assert.match(card, /await import\('#lib\/components\/RouteMap\.svelte'\)/)
  assert.doesNotMatch(card, /^\s*import RouteMap/m)
})

test('ein fehlgeschlagener MapLibre-Chunk kann beim erneuten Aufklappen nachgeladen werden', () => {
  assert.match(card, /catch \(e\)[\s\S]*opened = false[\s\S]*mapInitError = 'init'/)
  assert.match(card, /mapInitError = null[\s\S]*await import/)
})

test('Multi-Line-Störungen wählen initial die Route mit der höchsten Stationsabdeckung', () => {
  assert.match(incidentLoad, /Promise\.all\(lineNames\.map/)
  assert.match(incidentLoad, /resolveIncidentRoutes\(d\.affected_stations, fetched\)\.best/)
})

test('fehlgeschlagene Incident-Routen werden nicht als erfolgreich geladen gecacht', () => {
  assert.match(incidentPage, /r\.line === line && r\.route/)
  assert.doesNotMatch(incidentPage, /extraLineRoutes = \[\.\.\.extraLineRoutes, \{ line, route: null \}\]/)
})

test('das Archiv schließt den gesamten gewählten Endtag ein', () => {
  assert.match(archive, /dateRange\.end\.add\(\{ days: 1 \}\).*getTime\(\) - 1/)
})

test('der Transfer-Expander liegt außerhalb des Stations-Buttons', () => {
  const outerButtonEnd = stop.indexOf('</button>')
  const transfers = stop.indexOf('<LineRouteTransfers')
  assert.ok(outerButtonEnd !== -1 && transfers > outerButtonEnd)
})

test('der Abfahrtsmonitor lädt die Karten-Routen erst beim Aufklappen und verwirft veraltete Antworten', () => {
  assert.match(monitor, /onOpen=\{\(\) => loadMapSegments\(\)\}/)
  assert.match(monitor, /const token = \+\+mapLoadToken/)
  assert.match(monitor, /if \(token !== mapLoadToken\) return/)
})

test('ein Ladefehler der Monitor-Karte lässt sich per "Erneut versuchen" wiederholen', () => {
  assert.match(monitor, /mapErrorKey = 'map\.routeLoadError'/)
  assert.match(card, /t\('map\.retry'\)/)
})

test('die Karte bleibt im Bereich mit Kartenmaterial', () => {
  assert.match(routeMap, /maxBounds: cityMap\.bounds/)
  assert.match(routeMap, /minZoom: cityMap\.minZoom/)
  assert.match(routeMap, /const cityMap: CityMap = CITIES\[currentCity\(\)\]\.map/)
})

test('Stationen sind klickbar: Popover mit Abfahrten-Button bzw. Link auf den Monitor', () => {
  assert.match(routeMap, /new maplibregl\.Popup\(/)
  assert.match(routeMap, /map\.on\('click'/)
  assert.match(routeMap, /onStationSelect\(stop\)/)
  assert.match(routeMap, /link\.href = cityHref\(stationPath\(stop\)\)/)
  assert.match(monitor, /onStationSelect=\{\(stop\) => void goto\(cityHref\(stationPath\(stop\)\)\)\}/)
})

test('Vollbild: CSS-Overlay mit Esc, Fokusfalle und Größennachzug der Karte', () => {
  assert.match(card, /fixed inset-0/)
  assert.match(card, /e\.key === 'Escape'/)
  assert.match(card, /t\('map\.fullscreen'\)/)
  assert.match(routeMap, /new ResizeObserver/)
})

test('Linien-Badges: Typ-Reihenfolge, klickbares "+N", Zoom-abhängige Sichtbarkeit', () => {
  assert.match(routeMap, /sortLinesByType\(names, classifyMonitorLineName, isNightLine\)/)
  assert.match(routeMap, /more\.addEventListener\('click'/)
  assert.match(routeMap, /BADGE_MIN_ZOOM/)
  assert.match(routeMap, /ZOOM_TIERS/)
  assert.match(read('../src/lib/components/line/LineRouteTransfers.svelte'), /sortLinesByType/)
})

test('Monitor: kreuzende Linien vollständig, blass, in Chargen nachladbar', () => {
  assert.match(monitor, /faded: true/)
  assert.match(monitor, /MAP_BATCH/)
  assert.match(monitor, /onShowMore=\{\(\) => loadMapSegments\(true\)\}/)
  assert.doesNotMatch(monitor, /sliceAroundStation/, 'keine ±2-Ausschnitte mehr')
  assert.match(card, /t\('map\.showMoreLines'/)
})
