// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Liniensuche der globalen Suche (GlobalSearch.svelte), rein client-seitig
 * über die Liste aus `GET /v1/lines`.
 *
 * Toleranter als ein reiner Teilstring-Vergleich des Liniennamens:
 * - Groß-/Kleinschreibung, Leerzeichen und Satzzeichen zählen nicht
 *   („u 6“, „U-6“ → U6).
 * - Umlaute zählen in beiden Schreibweisen (ä/ae/a, ß/ss).
 * - Klarnamen ({@link LINE_ALIASES}): Die Badner Bahn heißt in den Daten nur
 *   „WLB“ (oeffi-api ADR-0048); „baden“, „badner bahn“ oder „lokalbahn“
 *   finden sie.
 * - Schon ab einem Zeichen, damit einstellige Linien („D“, „2“) auffindbar
 *   sind; der exakte Name steht dann vorne.
 *
 * Endziele einer Linie stehen nicht in `GET /v1/lines` und werden hier nicht
 * durchsucht; Haltestellen (auch Endstellen) findet die Haltestellensuche.
 */

/** Klarnamen je Linienname (kanonisch „WLB“, frühere Schreibweisen „LB“/„BB“). */
const BADNER_BAHN_ALIASES = [
  'Badner Bahn',
  'Badener Bahn',
  'Baden',
  'Wiener Lokalbahnen',
  'Lokalbahn',
] as const

export const LINE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  WLB: BADNER_BAHN_ALIASES,
  LB: BADNER_BAHN_ALIASES,
  BB: BADNER_BAHN_ALIASES,
}

/**
 * Klarname, der in der Trefferliste neben dem Kürzel steht („WLB · Badner
 * Bahn“), damit ein Treffer über „baden“ verständlich ist. `null` ohne Klarname.
 */
export function lineSearchLabel(name: string): string | null {
  return LINE_ALIASES[name.trim().toUpperCase()]?.[0] ?? null
}

/** Kleinschreibung, Umlaute/ß aufgelöst, nur a–z und 0–9 (ohne Leerzeichen). */
export function compactSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ß/g, 'ss')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
    .replace(/[^a-z0-9]/g, '')
}

interface SearchableLine {
  name: string
  mode?: { slug: string; label: string } | null
}

/**
 * Rang eines Treffers, kleiner ist besser; `null` = kein Treffer.
 * 0 Name exakt, 1 Name beginnt mit der Eingabe, 2 Name enthält sie,
 * 3 Klarname enthält sie (ab drei Zeichen).
 */
export function lineSearchRank(line: SearchableLine, query: string): number | null {
  const q = compactSearchText(query)
  if (q === '') return null
  const name = compactSearchText(line.name)
  if (name === q) return 0
  if (name.startsWith(q)) return 1
  // Ein einzelnes Zeichen nur am Namensanfang, sonst passt „1“ auf jede Linie mit 1.
  if (q.length < 2) return null
  if (name.includes(q)) return 2
  // Klarnamen erst ab drei Zeichen, sonst trifft „ba“ auf „Badner Bahn“ wie auf „Baden“ und alles mit „ba“.
  if (q.length < 3) return null
  const aliases = [...(LINE_ALIASES[line.name.trim().toUpperCase()] ?? [])]
  if (line.mode?.slug === 'badner_bahn') aliases.push(...BADNER_BAHN_ALIASES)
  if (aliases.some((alias) => compactSearchText(alias).includes(q))) return 3
  return null
}

/** Passende Linien, nach Rang und dann natürlich nach Name sortiert. */
export function searchLines<T extends SearchableLine>(lines: readonly T[], query: string, limit: number): T[] {
  const hits: Array<{ line: T; rank: number }> = []
  for (const line of lines) {
    const rank = lineSearchRank(line, query)
    if (rank !== null) hits.push({ line, rank })
  }
  return hits
    .sort((a, b) => a.rank - b.rank || a.line.name.localeCompare(b.line.name, 'de', { numeric: true }))
    .slice(0, limit)
    .map((hit) => hit.line)
}
