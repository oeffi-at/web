// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api, unwrap } from './client'
import type { paths } from './schema.d.ts'
import type { Disruption } from '#lib/types/index.js'

export class MonitorUnavailableError extends Error {
  constructor() {
    super('Wiener Linien real-time monitor is currently unreachable')
    this.name = 'MonitorUnavailableError'
  }
}

export type MonitorStation =
  paths['/v1/stations']['get']['responses'][200]['content']['application/json']['data'][number]

export type MonitorStationDirectoryEntry =
  paths['/v1/stations/directory']['get']['responses'][200]['content']['application/json']['data'][number]

/** Public station data only; user coordinates are never part of this request. */
export async function fetchMonitorStationDirectory(
  fetchFn: typeof fetch = fetch,
): Promise<MonitorStationDirectoryEntry[]> {
  const result = await api.GET('/v1/stations/directory', { fetch: fetchFn })
  return unwrap(result).data
}

export type MonitorStationDetails =
  paths['/v1/stations/{id}']['get']['responses'][200]['content']['application/json']['data']

/** Stammdaten aus unserer Datenbank, ohne Zugriff auf die WL-Live-Schnittstelle. */
export async function fetchMonitorStation(
  id: number,
  fetchFn: typeof fetch = fetch,
): Promise<MonitorStationDetails | null> {
  const result = await api.GET('/v1/stations/{id}', {
    params: { path: { id } },
    fetch: fetchFn,
  })
  if (result.response.status === 404) return null
  return unwrap(result).data
}

export type MonitorDepartures =
  paths['/v1/stations/{id}/departures']['get']['responses'][200]['content']['application/json']['data']

export type MonitorPlatform = MonitorDepartures['platforms'][number]
export type MonitorDeparture = MonitorPlatform['departures'][number]

/** WL-only Haltestellensuche für den Abfahrtsmonitor — siehe oeffi-api ADR-0013. */
export async function fetchMonitorStations(
  q: string,
  fetchFn: typeof fetch = fetch,
): Promise<MonitorStation[]> {
  const result = await api.GET('/v1/stations', { params: { query: { q } }, fetch: fetchFn })
  return unwrap(result).data
}

/**
 * Löst eine gespeicherte Haltestelle (Name + Gemeinde) gegen die aktuellen
 * Stammdaten auf — nur bei exakt einem Treffer, sonst `null` (nie raten).
 * Dient der einmaligen ID-Schema-Migration (oeffi-api ADR-0033).
 */
export async function resolveStoredStation(
  ref: { name: string; municipality: string },
  fetchFn: typeof fetch = fetch,
): Promise<MonitorStation | null> {
  const matches = (await fetchMonitorStations(ref.name, fetchFn)).filter(
    (s) => s.name === ref.name && s.municipality === ref.municipality,
  )
  return matches.length === 1 ? matches[0] : null
}

/**
 * Live-Abfahrten einer Haltestelle, nie gecacht (jeder Aufruf fragt Wiener
 * Linien frisch ab). `null` bei unbekannter Haltestelle; ein Ausfall der
 * Wiener-Linien-Schnittstelle wird separat als MonitorUnavailableError gemeldet.
 */
export async function fetchMonitorDepartures(
  id: number,
  fetchFn: typeof fetch = fetch,
): Promise<MonitorDepartures | null> {
  const result = await api.GET('/v1/stations/{id}/departures', {
    params: { path: { id } },
    fetch: fetchFn,
  })
  if (
    result.error?.error.code === 'not_found' &&
    result.error.error.message === 'Wiener Linien real-time monitor is currently unreachable'
  ) {
    throw new MonitorUnavailableError()
  }
  if (result.response.status === 404) return null
  return unwrap(result).data
}

/**
 * Aktive Störungen, bereits serverseitig auf die RBLs dieser Haltestelle
 * eingegrenzt (oeffi-api ADR-0023) — ersetzt das frühere client-seitige
 * Filtern über line_ids, das Meldungen anderer Haltestellen derselben Linie
 * fälschlich mit anzeigte (z. B. eine Aufzugsmeldung Stephansplatz am
 * Praterstern, obwohl beide nur auf der U1 liegen).
 */
export async function fetchMonitorStationDisruptions(
  id: number,
  fetchFn: typeof fetch = fetch,
): Promise<Disruption[]> {
  const result = await api.GET('/v1/stations/{id}/disruptions', {
    params: { path: { id } },
    fetch: fetchFn,
  })
  if (result.response.status === 404) return []
  return unwrap(result).data
}

export type StationTimetable =
  paths['/v1/stations/{id}/timetable']['get']['responses'][200]['content']['application/json']['data']
export type TimetableDeparture = StationTimetable['departures'][number]
export type TimetableOperator = TimetableDeparture['operator']

/**
 * Geplante Abfahrten aus dem Soll-Fahrplan (oeffi-api ADR-0055), ohne Echtzeit.
 * `null` bei unbekannter Haltestelle.
 */
export async function fetchStationTimetable(
  id: number,
  query: { operator?: TimetableOperator; duration_minutes?: number; limit?: number } = {},
  fetchFn: typeof fetch = fetch,
): Promise<StationTimetable | null> {
  const result = await api.GET('/v1/stations/{id}/timetable', {
    params: { path: { id }, query },
    fetch: fetchFn,
  })
  if (result.response.status === 404) return null
  return unwrap(result).data
}
