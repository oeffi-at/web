// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Adressen der Share-Bilder (src/routes/og/...). Absolut und als Punycode,
 * weil nicht jeder Crawler internationalisierte Domains in og:image auflöst.
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei laden kann.
 */
import { SITE } from './site/cities.ts'

export const OG_ORIGIN = SITE.originAscii

/**
 * Version der Bildgestaltung (card.ts). Bei jeder sichtbaren Änderung am
 * Layout hochzählen: Sie steckt in allen Bild-URLs, damit Crawler und
 * Browser-Caches (bis 1 Tag) das neue Design sofort abrufen.
 */
export const OG_DESIGN_VERSION = 'd2'

/** Versionsstempel aus einem Zeitstempel, damit Crawler nach Änderungen neu laden. */
export function ogVersion(stamp: string | null | undefined): string {
  if (!stamp) return '0'
  const ms = Date.parse(stamp)
  return Number.isNaN(ms) ? '0' : Math.floor(ms / 1000).toString(36)
}

export function disruptionOgImage(id: string, lastChangedAt: string | null | undefined): string {
  return `${OG_ORIGIN}/og/stoerung/${encodeURIComponent(id)}.png?v=${OG_DESIGN_VERSION}.${ogVersion(lastChangedAt)}`
}

export function stationOgImage(id: number): string {
  return `${OG_ORIGIN}/og/haltestelle/${id}.png?v=${OG_DESIGN_VERSION}`
}
