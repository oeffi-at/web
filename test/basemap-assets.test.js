// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// /karte ist entfallen, die Karten-Infrastruktur selbst
// (docs/BASEMAP.md) MUSS unangetastet bleiben — RouteMap.svelte (über
// ContextMapCard.svelte) wird an drei Stellen eingebettet (Störungsdetail,
// Abfahrtsmonitor, Linienseite) und braucht dieselben Assets wie vorher /karte. Reine FS-/Textprüfung,
// kein Browser nötig, also CI-tauglich.
import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { CITIES } from '../src/lib/site/cities.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const ROUTE_MAP_PATH = `${ROOT}src/lib/components/RouteMap.svelte`
const MAP_STYLE_PATH = `${ROOT}src/lib/mapStyle.ts`
const VITE_CONFIG_PATH = `${ROOT}vite.config.ts`

test('MapLibre-Vendor-Dateien sind beide vorhanden (Worker + sein relativer Import)', () => {
  // docs/BASEMAP.md: ein ?url-Import nur der Worker-Datei reicht nicht, Vite
  // verfolgt deren internen relativen Import von maplibre-gl-shared.mjs nicht
  // mit — beide müssen als eigenständige, committete Dateien vorliegen.
  for (const file of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
    assert.ok(existsSync(`${ROOT}static/vendor/maplibre/${file}`), `${file} fehlt`)
  }
})

test('MapLibre-Vendor-Dateien sind byte-identisch mit der installierten maplibre-gl-Version', () => {
  // Issue #111: Main-Thread (aus node_modules gebündelt) und Worker (aus
  // static/vendor) müssen exakt dieselbe Version haben, sonst scheitert die
  // Worker-Kommunikation („can't deserialize unregistered class …“ bzw.
  // „Worker failed to load“). Nach jedem Versionsbump die Dateien neu kopieren
  // (static/vendor/maplibre/README.md).
  for (const file of ['maplibre-gl-worker.mjs', 'maplibre-gl-shared.mjs']) {
    const vendored = readFileSync(`${ROOT}static/vendor/maplibre/${file}`)
    const installed = readFileSync(`${ROOT}node_modules/maplibre-gl/dist/${file}`)
    assert.ok(vendored.equals(installed), `static/vendor/maplibre/${file} passt nicht zur installierten maplibre-gl-Version`)
  }
})

test('Basemap-Sprites (Light+Dark, inkl. @2x) sind vorhanden', () => {
  for (const flavor of ['light', 'dark']) {
    for (const suffix of ['', '@2x']) {
      for (const ext of ['json', 'png']) {
        const path = `${ROOT}static/basemap/sprites/${flavor}${suffix}.${ext}`
        assert.ok(existsSync(path), `${path} fehlt`)
      }
    }
  }
})

test('Basemap-Fontstacks (Regular/Medium/Italic) mit den drei Unicode-Bereichen sind vorhanden', () => {
  // 0-255 (Latin-1/Umlaute), 256-511 (Latin Extended-A), 8192-8447 (allgemeine
  // Interpunktion) — für deutsche Straßen-/Ortsnamen (docs/BASEMAP.md).
  for (const font of ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic']) {
    for (const range of ['0-255', '256-511', '8192-8447']) {
      const path = `${ROOT}static/basemap/fonts/${font}/${range}.pbf`
      assert.ok(existsSync(path), `${path} fehlt`)
    }
  }
})

test('die Grundkarte jeder Stadt ist committed', () => {
  for (const city of Object.values(CITIES)) {
    assert.match(city.map.tiles, /^\/basemap\/[a-z-]+\.pmtiles$/)
    assert.ok(existsSync(`${ROOT}static${city.map.tiles}`), `${city.map.tiles} fehlt`)
  }
})

test('der Startausschnitt jeder Stadt liegt im Bereich ihrer Grundkarte', () => {
  for (const city of Object.values(CITIES)) {
    const { bounds, center, zoom, minZoom } = city.map
    const [[west, south], [east, north]] = bounds
    assert.ok(west < east && south < north, `${city.key}: bounds sind [[West, Süd], [Ost, Nord]]`)
    assert.ok(center[0] > west && center[0] < east, `${city.key}: Länge des Startpunkts außerhalb`)
    assert.ok(center[1] > south && center[1] < north, `${city.key}: Breite des Startpunkts außerhalb`)
    assert.ok(zoom >= minZoom, `${city.key}: Startzoom unter der Untergrenze`)
  }
})

test('Wien: Kartenausschnitt wie vor dem Städte-Verzeichnis', () => {
  assert.deepEqual(CITIES.wien.map, {
    tiles: '/basemap/vienna.pmtiles',
    bounds: [
      [15.8, 47.8],
      [17.0, 48.6],
    ],
    center: [16.373, 48.208],
    zoom: 11,
    minZoom: 9,
  })
})

test('RouteMap.svelte registriert das pmtiles-Protokoll und setzt Worker/Glyphs/Sprite explizit', () => {
  const component = readFileSync(ROUTE_MAP_PATH, 'utf-8')
  const style = readFileSync(MAP_STYLE_PATH, 'utf-8')
  assert.match(component, /setWorkerUrl/, 'MapLibre-Worker muss explizit gesetzt werden (nicht die eigene URL-Erratung)')
  assert.match(component, /addProtocol\(\s*['"]pmtiles['"]/, 'pmtiles-Protokoll muss registriert sein')
  assert.match(style, /glyphs:/, 'glyphs muss im Style-Objekt gesetzt sein — sonst verwirft MapLibre den kompletten Style')
  assert.match(style, /sprite:/, 'sprite muss im Style-Objekt gesetzt sein')
})

test('die alte Netz-Karte (DisruptionMap/ContextMap) ist entfernt', () => {
  for (const file of ['DisruptionMap.svelte', 'ContextMap.svelte']) {
    assert.ok(!existsSync(`${ROOT}src/lib/components/${file}`), `${file} darf nicht zurückkehren`)
  }
})

test('CSP erlaubt keinen externen Tile-/Style-Host (vite.config.ts)', () => {
  const src = readFileSync(VITE_CONFIG_PATH, 'utf-8')
  assert.match(src, /worker-src/, 'worker-src muss gesetzt sein (MapLibre-Worker als blob:)')
  assert.match(src, /'self'/, 'connect-src/worker-src müssen mindestens self erlauben')
  // Keine bekannten externen Tile-Provider-Hosts (Mapbox/MapTiler/OSM-Tile-CDN) im CSP.
  for (const forbidden of ['tile.openstreetmap.org', 'api.mapbox.com', 'api.maptiler.com']) {
    assert.doesNotMatch(src, new RegExp(forbidden), `kein externer Tile-Host (${forbidden}) im CSP erwartet`)
  }
})
