// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { NoticeType } from '#lib/noticeTypes.js'
import type { ReadonlySearchParams } from '#lib/types/index.js'

/**
 * Zustand der Statistikseite `/statistik` und seine Abbildung auf Adresse
 * (teilbare Links) und API-Anfrage (`GET /v1/disruptions/stats`, oeffi-api
 * ADR-0043). Bewusst rein und ohne Svelte, damit Tests ihn direkt prüfen.
 */

/** Dieselben fünf Typen wie noticeTypes.ts, in Anzeigereihenfolge. */
export const STATS_TYPES: readonly NoticeType[] = ['acute', 'construction', 'elevator', 'stop_change', 'planned']

/** Zeitraum-Presets; die API erlaubt höchstens 1098 Tage. */
export const STATS_RANGES = ['30d', '90d', '365d', '3y'] as const
export type StatsRange = (typeof STATS_RANGES)[number]
export const DEFAULT_STATS_RANGE: StatsRange = '90d'

const RANGE_DAYS: Record<StatsRange, number> = { '30d': 30, '90d': 90, '365d': 365, '3y': 1095 }

export interface StatsFilters {
  /** Liniennamen (wie appState.selectedLines), sortiert. */
  lines: string[]
  /** Abfahrtsmonitor-Station; der Name dient nur der Anzeige. */
  station: { id: number; name: string | null } | null
  /** Leer = alle Typen. */
  types: NoticeType[]
  range: StatsRange
}

export function emptyStatsFilters(): StatsFilters {
  return { lines: [], station: null, types: [], range: DEFAULT_STATS_RANGE }
}

function list(value: string | null): string[] {
  return (value ?? '').split(',').map((part) => part.trim()).filter((part) => part.length > 0)
}

/** Unbekannte Werte fallen still weg — eine alte oder verstümmelte Adresse soll die Seite nicht brechen. */
export function parseStatsParams(params: ReadonlySearchParams): StatsFilters {
  const lines = [...new Set(list(params.get('lines')))].sort()
  const types = STATS_TYPES.filter((type) => list(params.get('types')).includes(type))
  const range = (STATS_RANGES as readonly string[]).includes(params.get('range') ?? '')
    ? (params.get('range') as StatsRange)
    : DEFAULT_STATS_RANGE
  const stationId = Number(params.get('station'))
  const station = Number.isSafeInteger(stationId) && stationId > 0 ? { id: stationId, name: null } : null
  return { lines, station, types: types.length === STATS_TYPES.length ? [] : types, range }
}

/** Nur Abweichungen vom Default landen in der Adresse. */
export function toStatsParams(filters: StatsFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.lines.length > 0) params.set('lines', [...filters.lines].sort().join(','))
  if (filters.station) params.set('station', String(filters.station.id))
  if (filters.types.length > 0 && filters.types.length < STATS_TYPES.length) {
    params.set('types', STATS_TYPES.filter((type) => filters.types.includes(type)).join(','))
  }
  if (filters.range !== DEFAULT_STATS_RANGE) params.set('range', filters.range)
  return params
}

export interface StatsApiQuery {
  line_ids?: string
  station_id?: number
  type?: string
  /** Betreiber-Slug (Betreiberseite). */
  operator?: string
  from: string
  to: string
}

/**
 * Anfrage an GET /v1/disruptions/stats. `from`/`to` werden auf die Minute
 * abgerundet, damit wiederholte Aufrufe denselben Server-Cache treffen.
 * Linien ohne bekannte ID fallen weg; bleibt keine übrig, obwohl Linien
 * gewählt sind, liefert die Funktion `null` (nichts zu zählen statt still
 * ungefiltert).
 */
export function statsApiQuery(
  filters: StatsFilters,
  lineIdByName: ReadonlyMap<string, number>,
  now: Date,
): StatsApiQuery | null {
  const to = new Date(Math.floor(now.getTime() / 60_000) * 60_000)
  const from = new Date(to.getTime() - RANGE_DAYS[filters.range] * 24 * 60 * 60 * 1000)
  const query: StatsApiQuery = { from: from.toISOString(), to: to.toISOString() }
  if (filters.lines.length > 0) {
    const ids = filters.lines.map((name) => lineIdByName.get(name)).filter((id): id is number => id !== undefined)
    if (ids.length === 0) return null
    query.line_ids = [...new Set(ids)].sort((a, b) => a - b).join(',')
  }
  if (filters.station) query.station_id = filters.station.id
  if (filters.types.length > 0 && filters.types.length < STATS_TYPES.length) {
    query.type = STATS_TYPES.filter((type) => filters.types.includes(type)).join(',')
  }
  return query
}

export type StatsInterval = 'day' | 'week' | 'month'

/** Kurzbeschriftung eines Zeit-Buckets (Wiener Zeit, wie die API ihn bildet). */
export function bucketLabel(bucketStart: string, interval: StatsInterval, locale: string): string {
  const date = new Date(bucketStart)
  const options: Intl.DateTimeFormatOptions =
    interval === 'month'
      ? { month: 'short', year: 'numeric', timeZone: 'Europe/Vienna' }
      : { day: 'numeric', month: 'short', year: interval === 'week' ? 'numeric' : undefined, timeZone: 'Europe/Vienna' }
  return new Intl.DateTimeFormat(locale, options).format(date)
}
