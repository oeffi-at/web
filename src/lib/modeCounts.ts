// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { ModeBucket } from './lineModes.js'

export const MODE_ORDER: readonly ModeBucket[] = ['u_bahn', 'tram', 'bus', 'rail']

/**
 * Wie viele Meldungen je Verkehrsmittel betroffen sind — für die Zähler im
 * Kopf des roten Akut-Blocks (Startseite, Haltestelle, Linie). Eine Meldung
 * mit Linien zweier Verkehrsmittel (z. B. 43 und 44A) zählt bei beiden, eine
 * mit mehreren Linien desselben Verkehrsmittels einmal. Linien ohne bekannte
 * Zuordnung zählen nirgends. Nur Verkehrsmittel mit mindestens einer Meldung,
 * in fester Reihenfolge.
 */
export function countByModeBucket(
  items: ReadonlyArray<{ impacts: ReadonlyArray<{ line: string | null }> }>,
  lineModeByName: ReadonlyMap<string, ModeBucket>,
): Array<{ mode: ModeBucket; count: number }> {
  const counts = new Map<ModeBucket, number>()
  for (const item of items) {
    const modes = new Set<ModeBucket>()
    for (const impact of item.impacts) {
      const mode = impact.line ? lineModeByName.get(impact.line) : undefined
      if (mode) modes.add(mode)
    }
    for (const mode of modes) counts.set(mode, (counts.get(mode) ?? 0) + 1)
  }
  return MODE_ORDER.filter((mode) => counts.has(mode)).map((mode) => ({ mode, count: counts.get(mode)! }))
}
