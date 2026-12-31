// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Gemeinsames Basiskarten-Setup für RouteMap.svelte (vormals Teil von
 * DisruptionMap.svelte). Details zu Basemap, Glyphs/Sprites und Worker:
 * docs/BASEMAP.md.
 */
import type { StyleSpecification, LayerSpecification, SourceSpecification } from 'maplibre-gl'
import type { CityMap } from './site/cities.ts'

/** Protomaps-Sprite-Basis (MapLibre hängt `.json`/`.png` bzw. `@2x` selbst an); Light/Dark haben eigene Dateien. */
export const BASEMAP_SPRITE_PATH = '/basemap/sprites/'

/**
 * MapLibre baut die Worker-URL sonst relativ zu seinem eigenen (gehashten)
 * Chunk und landet im 404 — gleiche Begründung wie in docs/BASEMAP.md. Die
 * Worker- und die Shared-Datei liegen unverändert unter static/vendor/maplibre/.
 */
export const MAPLIBRE_WORKER_PATH = '/vendor/maplibre/maplibre-gl-worker.mjs'

/**
 * MapLibre bekommt den Style immer als Objekt, nie als URL — ohne Style-URL
 * kann es keinen root-relativen `sprite`-Pfad auflösen ("must be absolute"),
 * `glyphs` bekommt aus Konsistenzgründen denselben absoluten Pfad.
 */
export function absoluteAssetUrl(path: string): string {
  return typeof location !== 'undefined' ? `${location.origin}${path}` : path
}

export function isDarkMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Basemap-Style (Light/Dark) plus die übergebenen eigenen Quellen und Layer.
 * Die Grundkarte ist eine selbstgehostete Vector-Basemap (Protomaps-Schema als
 * PMTiles-Einzeldatei, same-origin unter static/basemap/) statt externer
 * Kartenkacheln; welche Datei, steht je Stadt in `cities.ts` (`map.tiles`).
 * Fehlt die Datei (404), rendert MapLibre die Basemap-Ebene einfach leer,
 * Route und Haltestellen bleiben davon unberührt.
 * `lang: 'de'` lässt @protomaps/basemaps Text-Label-Layer anhängen, die
 * zwingend `glyphs`/`sprite` im Style voraussetzen — fehlen sie, verwirft
 * MapLibre den KOMPLETTEN Style ('load' feuert nie, graue Karte).
 */
export function buildStyle(
  basemaps: typeof import('@protomaps/basemaps') | null,
  own: { sources: Record<string, SourceSpecification>; layers: LayerSpecification[] },
  cityMap: Pick<CityMap, 'tiles'>,
): StyleSpecification {
  const dark = isDarkMode()
  const flavor = basemaps ? (dark ? basemaps.DARK : basemaps.LIGHT) : null
  const basemapLayers = (basemaps && flavor ? basemaps.layers('basemap', flavor, { lang: 'de' }) : []) as LayerSpecification[]

  return {
    version: 8,
    glyphs: absoluteAssetUrl('/basemap/fonts/{fontstack}/{range}.pbf'),
    sprite: absoluteAssetUrl(`${BASEMAP_SPRITE_PATH}${dark ? 'dark' : 'light'}`),
    sources: {
      ...(basemaps
        ? {
            basemap: {
              type: 'vector' as const,
              url: `pmtiles://${cityMap.tiles}`,
              // ODbL verlangt sichtbare Attribution für OSM-Daten; MapLibre
              // zieht den Text der AttributionControl aus genau diesem Feld.
              attribution:
                '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-Mitwirkende, © <a href="https://github.com/protomaps/basemaps" target="_blank" rel="noopener">Protomaps</a>',
            },
          }
        : {}),
      ...own.sources,
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': dark ? '#1c1f26' : '#eef1f5' } },
      // Basemap unterhalb der eigenen Route.
      ...basemapLayers,
      ...own.layers,
    ],
  }
}
