// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Stadt im Seitentitel (Plan „Mehrere Städte“, T15). Solange die ganze
 * Adresse zu einer Stadt gehört (Stadt als Subdomain), nennt der Titel sie nicht
 * eigens. Steht die Stadt im Pfad (`öffi.at/wien/…`), braucht ein Titel wie
 * „Störungsarchiv“ oder „Karlsplatz“ die Stadt, sonst sind die Seiten zweier
 * Städte in Suchergebnissen nicht zu unterscheiden.
 *
 * Titel sind wie bei `tMeta` immer deutsch. Seiten, deren Titel die Stadt
 * schon nennt (Startseite, Linien, Betreiber), rufen das hier nicht auf.
 *
 * Ohne `$app`-Importe, damit `node --test` die Datei direkt lädt.
 */
import { CITY_PATHS } from './cities.ts'

/**
 * - `disruption`: einzelne Meldung, „U6: Rettungseinsatz – Störungen in Wien“
 * - `station`: Haltestelle, „Karlsplatz – Abfahrten in Wien“
 * - `section`: Bereich, „Störungsarchiv Wien“
 */
export type CityTitleForm = 'disruption' | 'station' | 'section'

export function cityTitle(title: string, cityName: string, form: CityTitleForm, cityPaths: boolean = CITY_PATHS): string {
  if (!cityPaths) return title
  if (form === 'disruption') return `${title} – Störungen in ${cityName}`
  if (form === 'station') return `${title} – Abfahrten in ${cityName}`
  return `${title} ${cityName}`
}
