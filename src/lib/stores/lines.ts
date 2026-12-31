// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { fetchLines } from '#lib/api/disruptions.js'
import { hasLinePage } from '#lib/linePage.js'

/**
 * Namen der Linien ohne Linienseite (z. B. S-Bahn, `has_route === false`,
 * oeffi-api). Für Linien-Badges außerhalb der Linienübersicht: sie sollen
 * nicht auf ein 404 verlinken — auch nicht im serverseitig gerenderten HTML,
 * das Suchmaschinen lesen.
 *
 * Das Ergebnis bleibt 10 Minuten im Modul. Es sind Referenzdaten, für alle
 * Besucher gleich, also auch zwischen SSR-Anfragen teilbar. Ein Fehlschlag
 * wird nicht abgelegt und liefert eine leere Liste: die Links bleiben dann
 * wie bisher stehen.
 */
const TTL_MS = 10 * 60_000
let cached: { names: string[]; expiresAt: number } | null = null
let pending: Promise<string[]> | null = null

export function loadLinesWithoutPage(fetchFn: typeof fetch = fetch): Promise<string[]> {
  if (cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.names)
  pending ??= fetchLines(fetchFn)
    .then((lines) => {
      const names = lines.filter((line) => !hasLinePage(line)).map((line) => line.name)
      cached = { names, expiresAt: Date.now() + TTL_MS }
      return names
    })
    .catch(() => [])
    .finally(() => {
      pending = null
    })
  return pending
}
