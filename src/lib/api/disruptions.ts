// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api, unwrap, ApiError } from './client'
import { fetchAllPages } from './paginate'
import type { paths } from './schema.d.ts'
import type { StatsApiQuery } from '#lib/statsQuery.js'
import type { Disruption, DisruptionDetail } from '#lib/types/index.js'

/** Backend-Default pro Seite ist niedriger; wir wollen für vollständige Filter/Karten/Zähler immer 100. */
const PAGE_LIMIT = 100
/** Hartes Limit gegen Endlosschleifen, falls das Backend `pagination` inkonsistent liefert. */
const MAX_PAGES = 50
/** Seite 1 liefert `total_pages`; die übrigen Seiten laufen mit höchstens so vielen parallelen Requests. */
const PAGE_CONCURRENCY = 2

/**
 * `lifecycle` der Listen-API: ODER-Liste der Anzeigezustände
 * (`active,planned`, `ended`, …), `current` = `active,planned`. Für das Archiv
 * gebaut von archiveQuery.ts#archiveLifecycle.
 */
export type LifecycleQuery = string

export interface DisruptionsQuery {
  status?: 'active' | 'deleted' | 'all'
  kind?: 'disruption' | 'construction' | 'elevator'
  provider?: string
  operator?: string
  category_id?: number
  line_ids?: number[]
  text?: string
  from?: string
  to?: string
  /** oeffi-api ADR-0035: serverseitig vor der Pagination, dieselbe Regel wie disruptionLifecycle.ts#displayStatus. */
  lifecycle?: LifecycleQuery
  page?: number
  per_page?: number
}

export async function fetchDisruptions(
  params: DisruptionsQuery = {},
  fetchFn: typeof fetch = fetch
): Promise<{ disruptions: Disruption[]; page: number; per_page: number; total_items: number; total_pages: number }> {
  const { line_ids, ...rest } = params
  const result = await api.GET('/v1/disruptions', {
    fetch: fetchFn,
    params: {
      query: {
        ...rest,
        line_ids: line_ids && line_ids.length > 0 ? line_ids.join(',') : undefined,
      },
    },
  })
  const body = unwrap(result)
  return {
    disruptions: body.data,
    page: body.meta.pagination.page,
    per_page: body.meta.pagination.per_page,
    total_items: body.meta.pagination.total_items,
    total_pages: body.meta.pagination.total_pages,
  }
}

/**
 * Lädt eine Menge von Meldungen vollständig über alle Backend-Seiten hinweg ab
 * (per_page=100/Seite; Seite 1 zuerst, der Rest parallel, Ergebnis in Seitenreihenfolge), statt sich auf die erste Seite mit Default-Limit zu
 * verlassen. Wird für aktive Meldungen verwendet, damit Filter, Zähler und
 * Karte auf allen aktiven Meldungen beruhen, nicht nur den ersten 20.
 */
export async function fetchAllDisruptionPages(
  params: Omit<DisruptionsQuery, 'page' | 'per_page'> = {},
  fetchFn: typeof fetch = fetch
): Promise<{ disruptions: Disruption[] }> {
  const disruptions = await fetchAllPages(
    async (page) => {
      const res = await fetchDisruptions({ ...params, page, per_page: PAGE_LIMIT }, fetchFn)
      return { items: res.disruptions, totalPages: res.total_pages }
    },
    { maxPages: MAX_PAGES, concurrency: PAGE_CONCURRENCY }
  )
  return { disruptions }
}

export interface ConfirmationError extends Error {
  status: number
}

export function isConfirmationError(e: unknown): e is ConfirmationError {
  return e instanceof Error && 'status' in e
}

/**
 * POST /v1/disruptions/{id}/confirmations — display-only "N Personen haben
 * das bestätigt"-Zähler (ADR-0012, oeffi-api). Wirft bei 404/409/429 einen
 * `ConfirmationError` mit `status`, damit der Aufrufer gezielt reagieren
 * kann (z. B. 429 still ignorieren statt eine Fehlermeldung zu zeigen).
 */
export async function confirmDisruption(
  id: string,
  fetchFn: typeof fetch = fetch
): Promise<{ confirmationCount: number; alreadyConfirmed: boolean }> {
  const result = await api.POST('/v1/disruptions/{id}/confirmations', {
    fetch: fetchFn,
    params: { path: { id } },
  })
  if (result.error || !result.data) {
    const error = new Error(`Confirmation failed: ${result.response.status}`) as ConfirmationError
    error.status = result.response.status
    throw error
  }
  return {
    confirmationCount: result.data.data.confirmation_count,
    alreadyConfirmed: result.data.data.already_confirmed,
  }
}

/**
 * `null` bedeutet ausschliesslich "es gibt diese Meldung nicht" (HTTP 404).
 * Jeder andere Fehlschlag wirft — frueher wurde beides zu `null`
 * zusammengefasst, wodurch die Detailseite bei einem Ausfall des Backends
 * eine 404-Seite zeigte und damit behauptete, die Meldung existiere nicht.
 */
export async function fetchDisruption(
  id: string,
  fetchFn: typeof fetch = fetch
): Promise<DisruptionDetail | null> {
  const result = await api.GET('/v1/disruptions/{id}', {
    fetch: fetchFn,
    params: { path: { id } },
  })
  if (result.response.status === 404) return null
  return unwrap(result).data
}

export interface ArchiveQuery {
  status?: 'active' | 'deleted' | 'all'
  category_id?: number
  line_ids?: number[]
  text?: string
  from?: string
  to?: string
  /** oeffi-api ADR-0035: serverseitig vor der Pagination, dieselbe Regel wie disruptionLifecycle.ts#displayStatus. */
  lifecycle?: LifecycleQuery
  page?: number
  per_page?: number
}

export async function fetchArchive(
  params: ArchiveQuery = {},
  fetchFn: typeof fetch = fetch
): Promise<{ disruptions: Disruption[]; page: number; per_page: number; total_items: number; total_pages: number }> {
  return fetchDisruptions({ status: 'all', per_page: 20, ...params }, fetchFn)
}

export async function fetchCategories(fetchFn: typeof fetch = fetch) {
  const result = await api.GET('/v1/categories', { fetch: fetchFn })
  return unwrap(result).data
}

export async function fetchLines(fetchFn: typeof fetch = fetch, query: { operator?: string } = {}) {
  const result = await api.GET('/v1/lines', { fetch: fetchFn, params: { query } })
  return unwrap(result).data
}

export async function fetchLineTypes(fetchFn: typeof fetch = fetch) {
  const result = await api.GET('/v1/line-types', { fetch: fetchFn })
  return unwrap(result).data
}

/**
 * Aktive Meldungen für eine einzelne Linie (Linienverlauf-Seite, PR5) — nutzt
 * den bestehenden `line_ids`-Filter von GET /v1/disruptions serverseitig,
 * statt eine ganze aktive Meldungsliste zu laden und clientseitig auf
 * `impacts[].line` zu matchen (wie Startseite/Abfahrtsmonitor es tun). Der
 * Linienverlauf-Endpoint liefert keine numerische Linien-ID, daher erst
 * fetchLines() zur Auflösung. Hat eine Linie noch nie eine Meldung gehabt,
 * existiert dafür noch keine `lines`-Zeile (Auto-Vivifizierung beim
 * Störungs-Import, siehe oeffi-api) — dann schlicht keine Meldungen und
 * kein Betreiber, kein Fehler.
 */
export async function fetchLineDisruptions(
  lineName: string,
  fetchFn: typeof fetch = fetch
): Promise<{ disruptions: Disruption[]; operator: { slug: string; name: string } | null }> {
  const lines = await fetchLines(fetchFn)
  const match = lines.find((l) => l.name === lineName)
  if (!match) return { disruptions: [], operator: null }
  // lifecycle=current statt Nachfilter im Client: die Antwort ist eine Seite.
  const { disruptions } = await fetchDisruptions({ status: 'active', lifecycle: 'current', line_ids: [match.id] }, fetchFn)
  // Betreiber für den Link auf die Betreiberseite, aus derselben Linienliste.
  return { disruptions, operator: { slug: match.operator.slug, name: match.operator.name } }
}

export type DisruptionStatsResponse =
  paths['/v1/disruptions/stats']['get']['responses'][200]['content']['application/json']

/** Störungsstatistik (oeffi-api ADR-0043); Query siehe statsQuery.ts#statsApiQuery. */
export async function fetchDisruptionStats(
  query: StatsApiQuery,
  fetchFn: typeof fetch = fetch,
): Promise<DisruptionStatsResponse> {
  const result = await api.GET('/v1/disruptions/stats', { params: { query }, fetch: fetchFn })
  const body = unwrap(result)
  // Eine 200-Antwort in anderer Form (ältere API, Proxy-Fehlerseite als JSON)
  // soll als Ladefehler der Seite enden, nicht als Absturz beim Rendern.
  if (!Array.isArray(body?.data?.by_type) || !Array.isArray(body.data.timeline) || !Array.isArray(body.data.top_lines)) {
    throw new ApiError('API request failed: unexpected stats response', result.response.status)
  }
  return body
}
