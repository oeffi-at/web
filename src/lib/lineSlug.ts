// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Wandelt einen Wiener-Linien-Liniennamen (`monitor_platforms.line_name`,
 * bereits kanonisch großgeschrieben aus linien.csv — siehe oeffi-api
 * ADR-0025) in einen stabilen, kleingeschriebenen, URL-sicheren Slug für
 * `/linie/[slug]` um.
 *
 * Ein Live-Audit aller 192 real vorkommenden Liniennamen (oeffi-api
 * docs/adr/0025) ergab: ausschließlich reine, 1-3-stellige alphanumerische
 * Großbuchstaben-/Zahlen-Kombinationen (z. B. "U4", "41A", "N25", "D"), null
 * Kollisionen nach Kleinschreibung, keine Sonderzeichen. `trim()` +
 * `toLowerCase()` ist damit heute eine sichere, eindeutige 1:1-Abbildung.
 *
 * Die eigentliche Auflösung Slug → Linie passiert nicht hier, sondern im
 * Backend selbst (`GET /v1/lines/{line}/route` normalisiert
 * case-insensitiv, siehe fetchMonitorLineRoute) — sollte Wiener Linien
 * jemals einen Namen einführen, der erst nach Kleinschreibung kollidiert,
 * müsste das hier und im Backend gemeinsam neu bewertet werden.
 */
export function lineNameToSlug(name: string): string {
  const slug = name.trim().toLowerCase()
  // Frühere Namen (etwa „LB“ in älteren Meldungen) verlinken direkt auf die heutige Seite.
  return LINE_SLUG_REDIRECTS[slug] ?? slug
}

/**
 * Frühere Slugs, die heute auf eine andere Linie zeigen. Die Badner Bahn hieß
 * im Abfahrtsmonitor „LB“ (Wiener Linien linien.csv), seit oeffi-api ADR-0048
 * heißt sie überall „WLB“. Alte Links auf /linie/lb leiten dauerhaft weiter.
 */
const LINE_SLUG_REDIRECTS: Readonly<Record<string, string>> = { lb: 'wlb' }

/** Ziel-Slug, wenn `slug` ein früherer Slug ist, sonst null. */
export function redirectedLineSlug(slug: string): string | null {
  return LINE_SLUG_REDIRECTS[slug.trim().toLowerCase()] ?? null
}
