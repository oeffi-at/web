// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api, unwrap } from './client'
import type { paths } from './schema.d.ts'

export type MonitorLineRoute =
  paths['/v1/lines/{line}/route']['get']['responses'][200]['content']['application/json']['data']

export type MonitorLineRouteDirection = MonitorLineRoute['directions'][number]
export type MonitorLineRouteVariant = MonitorLineRouteDirection['variants'][number]
export type MonitorLineRouteStop = MonitorLineRouteVariant['stops'][number]

/**
 * `null` bedeutet ausschliesslich "es gibt diese Linie nicht" (HTTP 404) —
 * gleiche Konvention wie fetchDisruption()/fetchMonitorDepartures(). Jeder
 * andere Fehlschlag wirft, damit ein Backend-Ausfall nicht als "Linie
 * existiert nicht" missverstanden wird.
 *
 * `line` geht unverändert an die API weiter (auch bei falscher Schreibweise)
 * — oeffi-api löst Groß-/Kleinschreibung selbst case-insensitiv auf
 * (normalizeMonitorLineName, siehe oeffi-api ADR-0025). Kein eigenes
 * Frontend-Mapping nötig, das gegen die echten Linien des Backends abgleicht.
 */
export async function fetchMonitorLineRoute(
  line: string,
  fetchFn: typeof fetch = fetch,
): Promise<MonitorLineRoute | null> {
  const result = await api.GET('/v1/lines/{line}/route', {
    params: { path: { line } },
    fetch: fetchFn,
  })
  if (result.response.status === 404) return null
  return unwrap(result).data
}
