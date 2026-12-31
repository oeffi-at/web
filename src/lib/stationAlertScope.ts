// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'

export function stationAlertScopeKey(
  disruption: Pick<Disruption, 'location_scope' | 'affected_stations'>,
  stationId: number,
): 'monitor.alertScopeLine' | 'monitor.alertScopeStation' | 'monitor.alertScopeUnresolved' {
  if (disruption.location_scope === 'line') return 'monitor.alertScopeLine'
  if (
    disruption.location_scope === 'stations' &&
    disruption.affected_stations.some((station) => station.station_id === stationId)
  ) {
    return 'monitor.alertScopeStation'
  }
  return 'monitor.alertScopeUnresolved'
}

/**
 * Erste Meldung, die dieser Haltestelle eindeutig zugeordnet ist (nicht
 * linienweit, nicht unaufgelöst). Für einen Steig ohne Abfahrten ist das der
 * passende Hinweis statt des allgemeinen „keine Live-Daten“, z. B. eine
 * Bahnsteigsperre an genau dieser Haltestelle. Die Richtung wird bewusst
 * nicht verglichen: `affected_stations[].directions` ist nur eine Annotation
 * (siehe incidentRoute.ts), und der Steig-Code des Monitors ist nicht immer
 * gesetzt.
 */
export function stationScopedAlert<T extends Pick<Disruption, 'location_scope' | 'affected_stations'>>(
  alerts: readonly T[],
  stationId: number,
): T | undefined {
  return alerts.find((alert) => stationAlertScopeKey(alert, stationId) === 'monitor.alertScopeStation')
}
