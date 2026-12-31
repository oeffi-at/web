// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Städte und Adressform für server.js. Dieselben Werte stehen in
// src/lib/site/cities.ts und paths.ts; hier dupliziert, weil der
// Produktionsserver ohne `src/` läuft (docs/DEPLOYMENT.md).
// test/site-paths.test.js vergleicht beide Fassungen.
import { readFileSync } from 'node:fs'

export const CITY_KEYS = ['wien']
export const DEFAULT_CITY = 'wien'

/**
 * Adressform des Builds: `true`, wenn die Stadt im Pfad steht
 * (`öffi.at/wien/…`, Vorgabe seit dem Umzug). `pnpm build` schreibt sie nach
 * `build/site.json` (scripts/write-site-mode.mjs), damit Server und App nie
 * auseinanderlaufen. Fehlt die Datei, gilt die Vorgabe.
 * @param {string | URL} file
 */
export function readCityPaths(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8')).cityPaths !== false
  } catch {
    return true
  }
}

/**
 * Öffentlicher Pfad einer stadtbezogenen Seite, wie `cityPath` in
 * src/lib/site/paths.ts.
 * @param {string} path beginnt mit `/`, ohne Stadt
 * @param {boolean} cityPaths
 * @param {string} [city]
 */
export function cityPath(path, cityPaths, city = DEFAULT_CITY) {
  if (!cityPaths) return path
  if (path === '/') return `/${city}`
  return path.startsWith('/?') || path.startsWith('/#') ? `/${city}${path.slice(1)}` : `/${city}${path}`
}

/** Erstes Pfadsegment der stadtbezogenen Seiten, wie `CITY_SECTIONS` in src/lib/site/paths.ts. */
export const CITY_SECTIONS = ['', 'linien', 'linie', 'haltestelle', 'stoerung', 'archiv', 'statistik', 'betreiber', 'abfahrtsmonitor', 'verbindung']

/** Hauptadresse nach dem Umzug (`öffi.at`, als Punycode wie im Host-Header). */
export const MAIN_HOST = 'xn--ffi-rna.at'

/**
 * Frühere Adresse je Stadt (`wien.öffi.at`); vor dem Umzug die Adresse der App.
 * @type {Record<string, string>}
 */
export const CITY_HOSTS = { 'wien.xn--ffi-rna.at': 'wien' }

/**
 * Zusatz an allgemeinen Adressen, die von der früheren Stadt-Adresse kommen
 * (Ziel `öffi.at/hilfe?von=wien`). Vor dem Umzug leitete `öffi.at/hilfe`
 * dauerhaft (301) auf die Stadt-Adresse, und Browser merken sich das ohne
 * Ablauf. Ginge es von dort auf genau `öffi.at/hilfe` zurück,
 * drehte sich so ein Browser im Kreis. Mit dem Zusatz ist das Ziel eine
 * Adresse, die sich kein Browser gemerkt haben kann. Die App entfernt ihn nach
 * dem Laden wieder aus der Adresszeile (`withoutMoveMarker` in
 * src/lib/site/paths.ts).
 */
export const MOVE_MARKER = 'von'

/**
 * Wie lange Browser eine Weiterleitung zwischen den Adressen behalten dürfen
 * (`Cache-Control` der 301 in server.js). Ohne Angabe merken sie sich eine 301
 * unbegrenzt; eine spätere Änderung der Adressen käme bei früheren Besuchern
 * dann nie an.
 */
export const HOST_REDIRECT_MAX_AGE = 86400

/**
 * Was unter der früheren Stadt-Adresse nach dem Umzug ohne Weiterleitung
 * erreichbar bleibt: Einbettungen, die auf fremden Seiten als iframe laufen
 * (samt ihren Dateien unter `/_app/`), die Übergabe der gespeicherten Daten
 * (`/umzug.html`), Downloads, Lizenztexte und einzelne Dateien wie Icons.
 * Eine Weiterleitung würde bestehende iframes auf eine andere Herkunft
 * schicken und damit ihre Höhenanpassung und ihren Speicher brechen.
 */
const KEPT_PREFIXES = ['/embed/', '/_app/', '/basemap/', '/vendor/', '/downloads/', '/licenses/']
const KEPT_FILES = new Set(['/embed.js', '/umzug.html', '/robots.txt'])
const ROOT_ASSET = /^\/[^/]+\.(svg|png|ico|css|webmanifest|html)$/i

/** @param {string} pathname */
function keptOnCityHost(pathname) {
  return KEPT_FILES.has(pathname) || KEPT_PREFIXES.some((prefix) => pathname.startsWith(prefix)) || ROOT_ASSET.test(pathname)
}

/**
 * Weiterleitung zwischen den Adressen der App, oder `null`, wenn die Anfrage
 * unter diesem Host beantwortet wird. Unbekannte Hosts (localhost, Vorschau)
 * werden nie weitergeleitet.
 *
 * Vor dem Umzug (`cityPaths` aus): `öffi.at` und `www.öffi.at` leiten auf
 * `wien.öffi.at` weiter.
 *
 * Nach dem Umzug (`cityPaths` an): `www.öffi.at` leitet auf `öffi.at`,
 * `wien.öffi.at/<pfad>` mit genau einer 301 auf `öffi.at/wien/<pfad>`
 * (stadtbezogene Seiten) bzw. `öffi.at/<pfad>?von=wien` (allgemeine Seiten,
 * siehe `MOVE_MARKER`). Frühere Adressen ohne Stadt unter `öffi.at` und
 * `www.öffi.at` führen zur ersten Stadt.
 *
 * @param {string} host Host-Header, klein geschrieben, ohne Port
 * @param {URL} url Pfad und Query der Anfrage
 * @param {boolean} cityPaths
 * @returns {string | null} absolute Zieladresse
 */
export function hostRedirect(host, url, cityPaths) {
  const { pathname, search } = url
  if (!cityPaths) {
    return host === MAIN_HOST || host === `www.${MAIN_HOST}` ? `https://wien.${MAIN_HOST}${pathname}${search}` : null
  }
  const first = pathname.split('/')[1] ?? ''
  // Uralte Adressen (`/?id=…`, `/?archive=1`, `/karte`) löst server.js unter
  // der Hauptadresse auf; hier bleiben Pfad und Query deshalb unverändert.
  const legacy = pathname === '/karte' || (pathname === '/' && (url.searchParams.has('id') || url.searchParams.get('archive') === '1'))
  const citySection = !legacy && CITY_SECTIONS.includes(first)

  // Hauptadresse und `www`: Vor dem Umzug führten `öffi.at/linie/u6` und
  // `www.öffi.at/linie/u6` zur ersten Stadt. Solche Adressen ohne Stadt
  // bleiben gültig und führen dorthin. Die Startadresse `/` nicht: sie gehört
  // keiner Stadt (src/routes/+server.ts).
  if (host === MAIN_HOST || host === `www.${MAIN_HOST}`) {
    const moved = citySection && first !== '' ? cityPath(pathname, true, DEFAULT_CITY) : pathname
    return host === MAIN_HOST && moved === pathname ? null : `https://${MAIN_HOST}${moved}${search}`
  }
  if (!Object.hasOwn(CITY_HOSTS, host)) return null
  if (keptOnCityHost(pathname)) return null
  const city = CITY_HOSTS[host]
  if (citySection) return `https://${MAIN_HOST}${cityPath(pathname, true, city)}${search}`
  // Adresse bleibt gleich, nur der Host wechselt: Zusatz gegen die Schleife
  // (siehe MOVE_MARKER). Adressen, die die Stadt schon nennen, gab es vor dem
  // Umzug nicht, sie brauchen ihn nicht.
  const marked = CITY_KEYS.includes(first) || url.searchParams.has(MOVE_MARKER) ? search : `${search ? `${search}&` : '?'}${MOVE_MARKER}=${city}`
  return `https://${MAIN_HOST}${pathname}${marked}`
}
