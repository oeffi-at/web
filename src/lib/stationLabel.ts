// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'

/**
 * Stationsangabe in der Zeilen-Meta (PR5.1 Teil D, oeffi-api ADR-0027) —
 * nur bei einer kleinen, konkret aufgelösten Stationsmenge ("wenige"),
 * sonst keine Angabe: bei vielen betroffenen Stationen oder 'line'/
 * 'unresolved' gäbe es nichts Kompaktes und Ehrliches zu zeigen, ohne
 * entweder die Zeile zu überladen oder eine Präzision vorzutäuschen, die
 * die Daten nicht hergeben.
 */
const MAX_INLINE_STATIONS = 3

export function stationLabel(d: Pick<Disruption, 'location_scope' | 'affected_stations'>): string | undefined {
  if (d.location_scope !== 'stations') return undefined
  if (d.affected_stations.length === 0 || d.affected_stations.length > MAX_INLINE_STATIONS) return undefined
  return d.affected_stations.map((s) => s.name).join(', ')
}
