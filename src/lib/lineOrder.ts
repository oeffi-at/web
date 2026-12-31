// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Einheitliche Linien-Reihenfolge für Karte, Umsteige-Badges und Linienschalter:
 * U-Bahn, Bahn, Tram, Bus — Nachtlinien immer am Ende, innerhalb einer Gruppe
 * natürliche Zahlenreihenfolge (2 vor 11, 13A nach 13). Bewusst ohne
 * `#lib/lineModes`-Import (Svelte-Icons sind unter `node --test` nicht ladbar):
 * Aufrufer übergeben `classifyMonitorLineName`/`isNightLine`.
 */

/** Spiegel von `ModeBucket` (lineModes.ts). */
export type LineBucket = 'u_bahn' | 'tram' | 'bus' | 'rail'

const BUCKET_ORDER: Record<LineBucket | 'unknown', number> = {
  u_bahn: 0,
  rail: 1,
  tram: 2,
  bus: 3,
  unknown: 4,
}

/** Nachtlinien nach allen Tageslinien, auch nach unbekannten. */
const NIGHT_RANK = 5

const collator = new Intl.Collator('de-AT', { numeric: true, sensitivity: 'base' })

export function sortLinesByType(
  lineNames: readonly string[],
  bucketOf: (lineName: string) => LineBucket | null,
  isNight: (lineName: string) => boolean,
): string[] {
  const unique = [...new Set(lineNames)]
  return unique
    .map((name, i) => ({
      name,
      i,
      rank: isNight(name) ? NIGHT_RANK : BUCKET_ORDER[bucketOf(name) ?? 'unknown'],
    }))
    .sort((a, b) => a.rank - b.rank || collator.compare(a.name, b.name) || a.i - b.i)
    .map((r) => r.name)
}
