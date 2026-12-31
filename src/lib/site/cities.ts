// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Städte-Verzeichnis: die einzige Stelle, an der Adressen und Stadtnamen fest
 * stehen (Plan „Mehrere Städte unter öffi.at/<stadt>“). Alles andere liest von
 * hier: Canonicals, Sitemaps, Links, Seitenname.
 *
 * Ohne `$app`- und `#lib`-Importe, damit `node --test` und `vite.config.ts`
 * die Datei direkt laden. `server/site.js` hält dieselben Werte für
 * `server.js`, das in Produktion ohne `src/` läuft; ein Test vergleicht beide.
 */

/** Die Marke, gleich für alle Städte. */
export const BRAND = 'öffi.at'

export interface City {
  /** Erstes Pfadsegment (`/wien/…`) und Schlüssel im Browser-Speicher. */
  key: string
  /** Anzeigename. */
  name: string
  /** Grundkarte und Startausschnitt der Karten dieser Stadt. */
  map: CityMap
  /**
   * Frühere Adresse der Stadt als Subdomain (Punycode, wie `location.origin`).
   * Von dort holt die App nach dem Umzug einmalig die im Browser gespeicherten
   * Daten (`./handover.ts`). Fehlt bei Städten, die nie eine eigene Adresse hatten.
   */
  legacyOrigin?: string
}

export interface CityMap {
  /** PMTiles-Datei der Grundkarte, same-origin unter `static/basemap/` (docs/BASEMAP.md). */
  tiles: string
  /**
   * Bereich `[[West, Süd], [Ost, Nord]]`, für den die Datei Kartenmaterial
   * enthält (BBox der Erzeugung laut docs/BASEMAP.md, leicht gepolstert; der
   * PMTiles-Header nennt eine größere, die konservative gilt). Die Karte lässt
   * sich nicht darüber hinaus schwenken oder herauszoomen.
   */
  bounds: [[number, number], [number, number]]
  /** Startausschnitt `[Länge, Breite]`, bis die Karte auf ihre Linie oder Haltestelle zoomt. */
  center: [number, number]
  /** Zoom des Startausschnitts. */
  zoom: number
  /** Absolute Untergrenze beim Herauszoomen; `bounds` greift je nach Kartengröße meist schon früher. */
  minZoom: number
}

export const CITIES = {
  wien: {
    key: 'wien',
    name: 'Wien',
    legacyOrigin: 'https://wien.xn--ffi-rna.at',
    map: {
      tiles: '/basemap/vienna.pmtiles',
      bounds: [
        [15.8, 47.8],
        [17.0, 48.6],
      ],
      center: [16.373, 48.208],
      zoom: 11,
      minZoom: 9,
    },
  },
} as const satisfies Record<string, City>

export type CityKey = keyof typeof CITIES

/** Gilt, wo eine Seite keine Stadt nennt (allgemeine Seiten, alte Adressen). */
export const DEFAULT_CITY: CityKey = 'wien'

export function isCityKey(value: string): value is CityKey {
  return Object.hasOwn(CITIES, value)
}

/**
 * Schalter für die Adressform.
 * - an (seit dem Umzug, Vorgabe): `öffi.at/wien/linie/u6`.
 * - aus: `wien.öffi.at/linie/u6`, die Stadt steckt in der Subdomain. Nur noch
 *   als Rückweg, mit `VITE_CITY_PATHS=false` beim Build.
 */
export const CITY_PATHS: boolean =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_CITY_PATHS !== 'false'

export interface Site {
  /** Seitenname in Titel und `og:site_name`: die Marke, in beiden Adressformen. */
  name: string
  /** Öffentliche Adresse für Canonicals und sichtbare Links (Unicode). */
  origin: string
  /** Dieselbe Adresse als Punycode, wo nur ASCII geht (SvelteKit `paths.origin`, OG-Bilder). */
  originAscii: string
}

export function siteFor(cityPaths: boolean): Site {
  return cityPaths
    ? { name: BRAND, origin: 'https://öffi.at', originAscii: 'https://xn--ffi-rna.at' }
    : { name: BRAND, origin: 'https://wien.öffi.at', originAscii: 'https://wien.xn--ffi-rna.at' }
}

export const SITE: Site = siteFor(CITY_PATHS)
