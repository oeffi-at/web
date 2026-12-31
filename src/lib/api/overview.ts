// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api, ApiError, unwrap } from './client'
import { fetchAllDisruptionPages } from './disruptions'
import type { components } from './schema.d.ts'
import { summaryToDisruption } from '#lib/overviewSummary.js'
import type { Disruption } from '#lib/types/index.js'

/** Antwort von GET /v1/overview (oeffi-api ADR-0051): alles für den ersten Aufbau der Startseite. */
export type Overview = components['schemas']['Overview']
export type DisruptionSummary = components['schemas']['DisruptionSummary']

/** Lädt die gebündelte Übersicht (zum HTTP-Cache siehe fetchActiveDisruptions). */
export async function fetchOverview(fetchFn: typeof fetch = fetch): Promise<Overview> {
  const result = await api.GET('/v1/overview', { fetch: fetchFn })
  return unwrap(result).data
}

export { summaryToDisruption }

/**
 * Alle aktiven Meldungen: über GET /v1/overview (ein Abruf, schlanke Form;
 * oeffi-api ADR-0051). Die API schickt ein ETag mit `max-age=0,
 * must-revalidate`, der Browser fragt deshalb bei jedem Abruf mit
 * `If-None-Match` nach und bekommt bei gleichem Stand 304 ohne Body.
 * Kennt die API den Endpunkt noch nicht oder scheitert er, wie früher
 * seitenweise über /v1/disruptions; bei 429 nicht, das würde die Last nur
 * vervielfachen.
 */
export async function fetchActiveDisruptions(fetchFn: typeof fetch = fetch): Promise<Disruption[]> {
  try {
    const overview = await fetchOverview(fetchFn)
    if (!overview.truncated) return overview.disruptions.map(summaryToDisruption)
  } catch (e) {
    if (e instanceof ApiError && e.status === 429) throw e
    console.warn('overview failed, falling back to paged list:', e)
  }
  return (await fetchAllDisruptionPages({ status: 'active' }, fetchFn)).disruptions
}
