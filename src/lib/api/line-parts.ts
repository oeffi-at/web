// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { LineTrack } from '../linePath.ts'
import type { LinePartsResponse } from '../server/lineParts.ts'

/**
 * Gleise und Fahrwege der Linien, über den eigenen Server
 * (src/routes/strecken.json). Liefert bei jedem Fehler {} — die Karte
 * verbindet die Haltestellen dann gerade.
 */
export async function fetchLineTracks(
  lineNames: readonly string[],
  fetchFn: typeof fetch = fetch,
): Promise<Record<string, LineTrack>> {
  if (lineNames.length === 0) return {}
  try {
    // Sortiert, damit dieselben Linien immer dieselbe Adresse ergeben (Browser-Cache).
    const query = new URLSearchParams([...lineNames].sort().map((name) => ['linie', name]))
    const res = await fetchFn(`/strecken.json?${query}`, { headers: { accept: 'application/json' } })
    if (!res.ok) return {}
    const { lines, shared } = (await res.json()) as LinePartsResponse
    return Object.fromEntries(
      Object.entries(lines).map(([name, { parts, kind }]) => [name, { parts, shared: kind ? shared[kind] : undefined }]),
    )
  } catch {
    return {}
  }
}

/**
 * Lädt je Linie nur einmal. Linien, die in der Antwort fehlen (Fehler oder
 * noch ohne Strecke), fragt der nächste Aufruf erneut ab.
 */
export function createTrackLoader(fetchFn: typeof fetch = fetch) {
  const requested = new Set<string>()
  return async (lineNames: readonly string[]): Promise<Record<string, LineTrack>> => {
    const missing = [...new Set(lineNames)].filter((name) => name && !requested.has(name))
    for (const name of missing) requested.add(name)
    const tracks = await fetchLineTracks(missing, fetchFn)
    for (const name of missing) if (!Object.hasOwn(tracks, name)) requested.delete(name)
    return tracks
  }
}
