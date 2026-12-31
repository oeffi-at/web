// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { MonitorLineRouteDirection } from '#lib/types/index.js'

/**
 * "Andere Linien hier" (PR6) — sammelt alle Umsteigelinien, die entlang
 * einer Linie an irgendeiner Station bedient werden, dedupliziert und ohne
 * die aktuelle Linie selbst (kann in `transfers` auftauchen, wenn eine
 * Station von mehreren Varianten/Richtungen derselben Linie bedient wird).
 * Nutzt ausschließlich bereits vorhandene Daten (`stop.transfers`, schon von
 * den Umsteige-Badges im Netzplan selbst verwendet) — keine neue
 * Backend-Fläche nötig.
 */
export function otherLinesAlongRoute(
  directions: MonitorLineRouteDirection[],
  currentLine: string,
): string[] {
  const found = new Set<string>()
  for (const direction of directions) {
    for (const variant of direction.variants) {
      for (const stop of variant.stops) {
        for (const transfer of stop.transfers) {
          if (transfer !== currentLine) found.add(transfer)
        }
      }
    }
  }
  return [...found].sort((a, b) => a.localeCompare(b, 'de'))
}
