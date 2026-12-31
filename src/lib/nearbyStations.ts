// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { distanceMeters, type LatLon } from './geo.ts'
import type { MonitorStationDirectoryEntry } from './api/monitor.ts'


export type NearbyState =
  | 'idle'
  | 'locating'
  | 'loading'
  | 'ready'
  | 'empty'
  | 'unsupported'
  | 'denied'
  | 'timeout'
  | 'unavailable'
  | 'error'

export function geolocationErrorState(
  error: Pick<GeolocationPositionError, 'code' | 'PERMISSION_DENIED' | 'TIMEOUT'>,
): Extract<NearbyState, 'denied' | 'timeout' | 'unavailable'> {
  if (error.code === error.PERMISSION_DENIED) return 'denied'
  if (error.code === error.TIMEOUT) return 'timeout'
  return 'unavailable'
}

export interface NearbyStation extends MonitorStationDirectoryEntry {
  distance_m: number
}

export function nearestStations(
  origin: LatLon,
  stations: readonly MonitorStationDirectoryEntry[],
  maxDistanceMeters = 5_000,
  limit = 5,
): NearbyStation[] {
  if (!Number.isFinite(origin.lat) || !Number.isFinite(origin.lon)) return []

  return stations
    .filter((station) => Number.isFinite(station.lat) && Number.isFinite(station.lon))
    .map((station) => ({ ...station, distance_m: distanceMeters(origin, station) }))
    .filter((station) => station.distance_m <= maxDistanceMeters)
    .sort(
      (a, b) =>
        a.distance_m - b.distance_m ||
        a.name.localeCompare(b.name, 'de-AT') ||
        a.id - b.id,
    )
    .slice(0, limit)
}

export function formatStationDistance(meters: number): string {
  if (meters < 1_000) return Math.round(meters / 10) * 10 + ' m'
  return (meters / 1_000).toLocaleString(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) + ' km'
}
