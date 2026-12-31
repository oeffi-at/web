// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Stadt der gerade angezeigten Seite und Links dorthin. Für Komponenten;
 * `load`-Funktionen nehmen `params.city` und `cityPath()` aus `./paths.ts`.
 */
import { page } from '$app/state'
import { t, tMeta } from '#lib/i18n/index.js'
import { CITY_PATHS, DEFAULT_CITY, isCityKey, type CityKey } from './cities.ts'
import { cityPath, pathWithoutCity, sitePath } from './paths.ts'
import { cityTitle, type CityTitleForm } from './titles.ts'

/** Stadt der Route; auf allgemeinen Seiten (Hilfe, Einstellungen, Einbettungen) die Standardstadt. */
export function currentCity(): CityKey {
  const city = page.params?.city
  return typeof city === 'string' && isCityKey(city) ? city : DEFAULT_CITY
}

/** Link auf eine stadtbezogene Seite der aktuellen Stadt: `cityHref('/linie/u6')`. */
export function cityHref(path: string): string
export function cityHref(path: string | undefined): string | undefined
export function cityHref(path: string | undefined): string | undefined {
  return path === undefined ? undefined : cityPath(currentCity(), path)
}

/** Wie `cityHref`, lässt aber allgemeine Seiten (`/hilfe`, `/einbetten`) unverändert. Für gemischte Listen wie die Navigation. */
export function siteHref(path: string): string {
  return sitePath(currentCity(), path)
}

/** Pfad der aktuellen Seite ohne Stadt, zum Vergleichen mit `/linien`, `/haltestelle/…`. */
export function currentPath(): string {
  return pathWithoutCity(page.url.pathname)
}

/**
 * Text der aktuellen Stadt aus dem Block `city.<stadt>` der Sprachdateien:
 * `cityText('linesSubtitle')`. `cityTextMeta` liefert wie `tMeta` immer die
 * deutsche Fassung (Titel, Beschreibungen, JSON-LD).
 */
export function cityText(key: string, params?: Record<string, string | number>): string {
  return t(`city.${currentCity()}.${key}`, params)
}
export function cityTextMeta(key: string, params?: Record<string, string | number>): string {
  return tMeta(`city.${currentCity()}.${key}`, params)
}

/** Name der aktuellen Stadt für den Platzhalter `{{city}}`: `t('home.heading', { city: cityName() })`. */
export function cityName(): string {
  return cityText('name')
}
export function cityNameMeta(): string {
  return cityTextMeta('name')
}

/** Seitentitel mit der aktuellen Stadt, sobald sie im Pfad steht (`./titles.ts`). */
export function cityPageTitle(title: string, form: CityTitleForm): string {
  return cityTitle(title, cityNameMeta(), form)
}

/**
 * Stadt, deren Logo die Kopfzeile zeigt. Auf Seiten einer Stadt diese Stadt.
 * Auf allgemeinen Seiten `null` (neutrales Logo), sobald die Stadt im Pfad
 * steht; bis dahin gehört die ganze Adresse zu einer Stadt und zeigt ihr Logo.
 */
export function logoCity(): CityKey | null {
  const city = page.params?.city
  if (typeof city === 'string' && isCityKey(city)) return city
  return CITY_PATHS ? null : DEFAULT_CITY
}
