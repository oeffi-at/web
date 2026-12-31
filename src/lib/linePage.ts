// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { lineNameToSlug } from './lineSlug.ts'

/**
 * Ob es für eine Linie eine Linienseite (`/linie/<slug>`) gibt. Die API listet
 * auch Linien ohne Linienverlauf (z. B. S-Bahn): sie bleiben als Filter für
 * Meldungen nötig, ihre Linienseite wäre aber ein 404 (`has_route`, oeffi-api).
 *
 * Fehlt das Feld (ältere API), gilt die Linie wie bisher als verlinkbar.
 */
export function hasLinePage(line: { has_route?: boolean }): boolean {
  return line.has_route !== false
}

/**
 * Link zur Linienseite, oder `undefined`, wenn die Linie bekannt keine hat.
 * `withoutPage` sind die Liniennamen mit `has_route === false`
 * (#lib/stores/lines.ts). Solange die Liste nicht geladen ist, bleibt der Link
 * stehen — die meisten Linien haben eine Seite.
 */
export function lineHref(lineName: string, withoutPage: ReadonlySet<string>): string | undefined {
  return withoutPage.has(lineName) ? undefined : `/linie/${lineNameToSlug(lineName)}`
}
