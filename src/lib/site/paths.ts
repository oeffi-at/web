// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Adressen je Stadt. Stadtbezogene Seiten (Startseite, Linien, Haltestellen,
 * Meldungen, Archiv, Statistik, Betreiber, Abfahrtsmonitor) liegen in den
 * Routen unter `[city=city]/…`. Nach außen steht die Stadt nur dann im Pfad,
 * wenn der Schalter `CITY_PATHS` an ist; sonst bildet `reroute` (src/hooks.ts)
 * die Adressen ohne Stadt intern auf die Stadt-Routen ab.
 *
 * Ohne `$app`-Importe, damit `node --test` die Datei direkt lädt.
 */
import { CITY_PATHS, DEFAULT_CITY, SITE, isCityKey, type CityKey, type Site } from './cities.ts'

/** Erstes Pfadsegment der stadtbezogenen Seiten; `''` ist die Startseite. */
export const CITY_SECTIONS: ReadonlySet<string> = new Set([
  '', 'linien', 'linie', 'haltestelle', 'stoerung', 'archiv', 'statistik', 'betreiber', 'abfahrtsmonitor', 'verbindung',
])

function firstSegment(pathname: string): string {
  return pathname.split('/')[1] ?? ''
}

/**
 * Öffentlicher Pfad einer stadtbezogenen Seite. `path` beginnt mit `/` und
 * nennt die Seite ohne Stadt (`/linie/u6`, `/` für die Startseite); Query und
 * Fragment bleiben erhalten.
 */
export function cityPath(city: CityKey, path: string, cityPaths: boolean = CITY_PATHS): string {
  if (!cityPaths) return path
  if (path === '/') return `/${city}`
  // `/?modes=tram`, `/#top`: Startseite der Stadt mit Query oder Fragment
  if (path.startsWith('/?') || path.startsWith('/#')) return `/${city}${path.slice(1)}`
  return `/${city}${path}`
}

/** Wie `cityPath`, lässt aber Pfade allgemeiner Seiten (`/hilfe`, `/einbetten`) unverändert. */
export function sitePath(city: CityKey, path: string, cityPaths: boolean = CITY_PATHS): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path
  return CITY_SECTIONS.has(firstSegment(path.split(/[?#]/)[0])) ? cityPath(city, path, cityPaths) : path
}

/**
 * Pfad einer öffentlichen Adresse ohne Stadt (`/wien/linie/u6` → `/linie/u6`,
 * `/wien` → `/`), zum Vergleichen mit Pfaden wie in der Navigation.
 */
export function pathWithoutCity(pathname: string, cityPaths: boolean = CITY_PATHS): string {
  if (!cityPaths || !isCityKey(firstSegment(pathname))) return pathname
  return '/' + pathname.split('/').slice(2).join('/')
}

/** Absolute Adresse eines öffentlichen Pfads, für Canonicals, Sitemaps und geteilte Links. */
export function canonicalUrl(path: string, site: Site = SITE): string {
  return site.origin + path
}

/** Wie `MOVE_MARKER` in server/site.js; test/site-paths.test.js vergleicht beide. */
export const MOVE_MARKER = 'von'

/**
 * Adresse ohne den Zusatz `?von=<stadt>`, den die frühere Stadt-Adresse beim
 * Weiterleiten allgemeiner Seiten anhängt (server/site.js), oder `null`, wenn
 * er fehlt. Der Zusatz gehört nicht in Lesezeichen und geteilte Links.
 */
export function withoutMoveMarker(url: URL): string | null {
  if (!isCityKey(url.searchParams.get(MOVE_MARKER) ?? '')) return null
  const params = new URLSearchParams(url.search)
  params.delete(MOVE_MARKER)
  const query = params.toString()
  return url.pathname + (query ? `?${query}` : '') + url.hash
}

/**
 * Für `reroute`: Pfad der Route zu einer öffentlichen Adresse, oder
 * `undefined`, wenn die Adresse schon die Route ist.
 *
 * Schalter aus: `/linie/u6` → `/wien/linie/u6`. Adressen mit Stadt gibt es
 * dann nach außen nicht; sie führen auf eine Route, die es nicht gibt (404),
 * damit keine Seite unter zwei Adressen erreichbar ist.
 */
export function routePathname(pathname: string, cityPaths: boolean = CITY_PATHS): string | undefined {
  if (cityPaths) return undefined
  const first = firstSegment(pathname)
  if (isCityKey(first)) return `/-${pathname}`
  if (CITY_SECTIONS.has(first)) return pathname === '/' ? `/${DEFAULT_CITY}` : `/${DEFAULT_CITY}${pathname}`
  return undefined
}
