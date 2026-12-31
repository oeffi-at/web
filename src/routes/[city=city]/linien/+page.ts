// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageLoad } from './$types'
import { fetchLines } from '#lib/api/disruptions.js'

// Bewusst dynamisch (nicht geerbtes prerender=true) — wie /linie/[slug]/
// +page.ts liefert die Linienliste periodisch neue/geänderte Einträge, ein
// Build-Zeit-Snapshot würde veralten.
export const prerender = false

export const load: PageLoad = async () => {
  // Anders als /linie/[slug]: kein error(503) auf Fehlschlag — diese Seite
  // ist eine reine Übersicht/Entdeckungshilfe, kein Linkziel mit eigener
  // erwarteter Existenz (wie eine einzelne Linie), degradiert deshalb still
  // zu einer leeren Liste (gleiches Muster wie die Störungsabfrage auf der
  // Linienseite selbst).
  try {
    return { lines: await fetchLines() }
  } catch (e) {
    console.error('fetchLines failed:', e)
    return { lines: [] }
  }
}
