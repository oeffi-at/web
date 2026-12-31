// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api } from './client'
import type { paths } from './schema.d.ts'
import { endpointQuery, type PlaceChoice } from '#lib/journeys.js'

export type JourneysResponse =
  paths['/v1/journeys']['get']['responses'][200]['content']['application/json']['data']
export type Journey = JourneysResponse['journeys'][number]
export type JourneyLeg = Journey['legs'][number]
export type JourneyDisruption = JourneysResponse['disruptions'][number]

/**
 * Warum keine Verbindungen kamen, für einen passenden Hinweis:
 * - `disabled`: Die Suche ist auf dem Server ausgeschaltet (`ROUTING_ENABLED`)
 *   oder die API kennt den Endpunkt noch nicht.
 * - `unavailable`: Die Schnittstelle der Wiener Linien ist nicht erreichbar.
 * - `not_found`: Start oder Ziel ist unbekannt.
 * - `rate_limited`: zu viele Suchen in kurzer Zeit.
 * - `error`: alles andere (Netz, unerwartete Antwort).
 */
export type JourneysFailure = 'disabled' | 'unavailable' | 'not_found' | 'rate_limited' | 'error'

export type JourneysResult = { ok: true; data: JourneysResponse } | { ok: false; reason: JourneysFailure }

export async function fetchJourneys(
  query: { from: PlaceChoice; to: PlaceChoice; time?: string; arriveBy?: boolean },
  fetchFn: typeof fetch = fetch,
): Promise<JourneysResult> {
  let result
  try {
    result = await api.GET('/v1/journeys', {
      params: {
        query: {
          ...endpointQuery('from', query.from),
          ...endpointQuery('to', query.to),
          time: query.time,
          arrive_by: query.arriveBy ? 'true' : 'false',
        },
      },
      fetch: fetchFn,
    })
  } catch (error) {
    console.error('journey search failed:', error)
    return { ok: false, reason: 'error' }
  }
  if (result.data) return { ok: true, data: result.data.data }

  const status = result.response.status
  const body = (result.error as { error?: { code?: string; message?: string } } | undefined)?.error
  const code = body?.code
  if (code === 'routing_disabled') return { ok: false, reason: 'disabled' }
  if (status === 503) return { ok: false, reason: 'unavailable' }
  if (status === 429) return { ok: false, reason: 'rate_limited' }
  // Eine ältere API ohne diesen Endpunkt antwortet mit dem allgemeinen 404 „Not Found“.
  if (status === 404) return { ok: false, reason: body?.message === 'Not Found' ? 'disabled' : 'not_found' }
  return { ok: false, reason: 'error' }
}

export type Place = paths['/v1/places']['get']['responses'][200]['content']['application/json']['data'][number]

/**
 * Haltestellen, Straßen und Adressen zum Suchtext (`GET /v1/places`, ab 3 Zeichen).
 * `null` heißt: Die Ortssuche ist auf dem Server aus oder fehlt (ältere API) –
 * dann sucht das Feld nur Haltestellen.
 */
export async function fetchPlaces(q: string, fetchFn: typeof fetch = fetch): Promise<Place[] | null> {
  const result = await api.GET('/v1/places', { params: { query: { q } }, fetch: fetchFn })
  if (result.data) return result.data.data
  const status = result.response.status
  const code = (result.error as { error?: { code?: string } } | undefined)?.error?.code
  if (code === 'routing_disabled' || status === 404) return null
  throw new Error(`places request failed with status ${status}`)
}
