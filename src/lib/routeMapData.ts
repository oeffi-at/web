// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Reine Datenaufbereitung für RouteMap.svelte: geordnete Routen-Stops →
 * GeoJSON für MapLibre. Bewusst ohne maplibre-gl-/Svelte-Import, damit die
 * Logik unter `node --test` prüfbar bleibt.
 *
 * Es gibt kein Netz-Geojson mehr: gezeichnet wird ausschließlich die Route
 * der betroffenen bzw. gewählten Linie(n) aus den bereits geladenen Stops
 * (`/v1/lines/{line}/route`) — Stop für Stop verbunden, der
 * betroffene Abschnitt rot.
 */
import type { Feature, FeatureCollection, LineString, Point } from 'geojson'
import { sortLinesByType, type LineBucket } from './lineOrder.ts'

export interface MapStop {
  id: number
  name: string
  lat: number
  lon: number
  /** Umsteigelinien an dieser Haltestelle (Badges). */
  transfers?: readonly string[]
}

export interface MapSegment {
  lineName: string
  color: string
  stops: readonly MapStop[]
  /** Betroffene Haltestellen — Kanten zwischen zwei betroffenen Stops werden rot. */
  affectedIds?: ReadonlySet<number>
  /** Abgeschwächt (Abfahrtsmonitor: kreuzende Linien in Linienfarbe, aber blass). */
  faded?: boolean
  /** Namenslabels für Stops dieses Segments; `false` unterdrückt sie (Kollisionen). */
  labelled?: boolean
  /** Umsteige-Badges als Karten-Marker (Default true); `false` an langen Linien, das Popover zeigt sie trotzdem. */
  badges?: boolean
  /** Ab welchem Zoom das Segment sichtbar ist (Überlagerung beim Herauszoomen); Default 0 = immer. */
  minZoom?: number
}

/** Zoom-Stufen, in denen Linien/Stops zuschaltbar sind (MapLibre-Filter dürfen `zoom` nicht lesen → je Stufe ein Layer). */
export const ZOOM_TIERS = [0, 11.5, 13] as const

/** Größte Stufe, die `minZoom` nicht überschreitet. */
export function zoomTier(minZoom: number | undefined): number {
  const z = minZoom ?? 0
  let tier: number = ZOOM_TIERS[0]
  for (const t of ZOOM_TIERS) if (t <= z) tier = t
  return tier
}

export interface RouteMapGeoJson {
  /** Grundlinien je Segment (Farbe bzw. gedämpft). */
  lines: FeatureCollection<LineString>
  /** Rote Kanten zwischen zwei aufeinanderfolgenden betroffenen Stops. */
  affectedLines: FeatureCollection<LineString>
  stops: FeatureCollection<Point>
  bounds: [[number, number], [number, number]] | null
}

const EMPTY_LINES: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] }

function validStops(stops: readonly MapStop[]): MapStop[] {
  return stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon))
}

export function buildRouteMapGeoJson(
  segments: readonly MapSegment[],
  focusStationId?: number | null,
): RouteMapGeoJson {
  const lines: Feature<LineString>[] = []
  const affectedLines: Feature<LineString>[] = []
  // Eine Haltestelle, die mehrere Segmente teilen (Umsteigeknoten am Monitor),
  // wird nur einmal gezeichnet; betroffen/fokussiert gewinnt, ein Label
  // genügt schon, wenn eines der Segmente es verlangt.
  const stopsById = new Map<number, Feature<Point>>()

  for (const seg of segments) {
    const stops = validStops(seg.stops)
    if (stops.length >= 2) {
      lines.push({
        type: 'Feature',
        properties: { line: seg.lineName, color: seg.color, faded: seg.faded === true, tier: zoomTier(seg.minZoom) },
        geometry: { type: 'LineString', coordinates: stops.map((s) => [s.lon, s.lat]) },
      })
    }
    const affected = seg.affectedIds
    for (let i = 0; affected && i < stops.length - 1; i++) {
      if (!affected.has(stops[i].id) || !affected.has(stops[i + 1].id)) continue
      affectedLines.push({
        type: 'Feature',
        properties: { line: seg.lineName },
        geometry: {
          type: 'LineString',
          coordinates: [
            [stops[i].lon, stops[i].lat],
            [stops[i + 1].lon, stops[i + 1].lat],
          ],
        },
      })
    }
    for (const s of stops) {
      const isAffected = affected?.has(s.id) === true
      const isFocus = focusStationId != null && s.id === focusStationId
      // Die Fokus-Station ist immer beschriftet (auch wenn ihre Linie sonst keine Labels bekommt).
      const labelled = seg.labelled !== false || isFocus
      // Fokus- und betroffene Stops bleiben in jeder Zoomstufe sichtbar.
      const tier = isAffected || isFocus ? 0 : zoomTier(seg.minZoom)
      const badges = seg.badges !== false
      const existing = stopsById.get(s.id)
      if (existing) {
        const p = existing.properties!
        p.affected = p.affected || isAffected
        p.focus = p.focus || isFocus
        p.faded = p.faded && seg.faded === true
        p.labelled = p.labelled || labelled
        p.badges = p.badges || badges
        p.tier = Math.min(p.tier as number, tier)
        continue
      }
      stopsById.set(s.id, {
        type: 'Feature',
        properties: {
          id: s.id,
          name: s.name,
          affected: isAffected,
          focus: isFocus,
          faded: seg.faded === true,
          labelled,
          badges,
          tier,
        },
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
      })
    }
  }

  const stopFeatures = [...stopsById.values()]
  let bounds: RouteMapGeoJson['bounds'] = null
  if (stopFeatures.length > 0) {
    let minLon = Infinity
    let minLat = Infinity
    let maxLon = -Infinity
    let maxLat = -Infinity
    for (const f of stopFeatures) {
      const [lon, lat] = f.geometry.coordinates
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
    bounds = [
      [minLon, minLat],
      [maxLon, maxLat],
    ]
  }

  return {
    lines: lines.length > 0 ? { type: 'FeatureCollection', features: lines } : EMPTY_LINES,
    affectedLines: affectedLines.length > 0 ? { type: 'FeatureCollection', features: affectedLines } : EMPTY_LINES,
    stops: { type: 'FeatureCollection', features: stopFeatures },
    bounds,
  }
}

/** Fenster um eine Indexspanne: `context` Stops davor/danach, an den Rändern begrenzt. */
export function sliceAroundRange<T>(
  stops: readonly T[],
  fromIndex: number,
  toIndex: number,
  context: number,
): T[] {
  const from = Math.max(0, Math.min(fromIndex, toIndex) - context)
  const to = Math.min(stops.length - 1, Math.max(fromIndex, toIndex) + context)
  return stops.slice(from, to + 1)
}

/** ±`radius` Stops um die Station; leer, wenn die Station nicht auf der Route liegt. */
export function sliceAroundStation<T extends { id: number }>(
  stops: readonly T[],
  stationId: number,
  radius: number,
): T[] {
  const idx = stops.findIndex((s) => s.id === stationId)
  return idx === -1 ? [] : sliceAroundRange(stops, idx, idx, radius)
}

/**
 * Stops nach ID, Umsteigelinien über alle Segmente zusammengeführt (eine
 * Haltestelle, die mehrere Segmente teilen, trägt die Vereinigung).
 */
export function indexStops(segments: readonly MapSegment[]): Map<number, MapStop & { transfers: string[] }> {
  const out = new Map<number, MapStop & { transfers: string[] }>()
  for (const seg of segments) {
    for (const s of seg.stops) {
      const existing = out.get(s.id)
      if (!existing) {
        out.set(s.id, { ...s, transfers: [...new Set(s.transfers ?? [])] })
        continue
      }
      for (const name of s.transfers ?? []) if (!existing.transfers.includes(name)) existing.transfers.push(name)
    }
  }
  return out
}

/**
 * Wählt bei großen Knoten höchstens `max` Linien (Typ-Reihenfolge, Nachtlinien
 * zuletzt — siehe lineOrder.ts) und meldet, wie viele weggelassen wurden.
 * `skip` überspringt schon geladene Linien, so lädt „+N" die jeweils nächste Charge.
 */
export function pickLinesForStation(
  lineNames: readonly string[],
  max: number,
  bucketOf: (lineName: string) => LineBucket | null,
  isNight: (lineName: string) => boolean = () => false,
  skip = 0,
): { shown: string[]; hidden: number } {
  const sorted = sortLinesByType(lineNames, bucketOf, isNight)
  const shown = sorted.slice(skip, skip + max)
  return { shown, hidden: Math.max(0, sorted.length - skip - shown.length) }
}
