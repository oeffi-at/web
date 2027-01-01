// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Reine Datenaufbereitung für RouteMap.svelte: geordnete Routen-Stops →
 * GeoJSON für MapLibre. Bewusst ohne maplibre-gl-/Svelte-Import, damit die
 * Logik unter `node --test` prüfbar bleibt.
 *
 * Gezeichnet wird ausschließlich die Route der betroffenen bzw. gewählten
 * Linie(n) aus den bereits geladenen Stops (`/v1/lines/{line}/route`), der
 * betroffene Abschnitt rot. Mit den Teilstücken der Linie (`track`) folgt sie
 * Gleis oder Straße und die Stops sitzen darauf, sonst sind sie gerade
 * verbunden.
 */
import type { Feature, FeatureCollection, LineString, Point } from 'geojson'
import { sortLinesByType, type LineBucket } from './lineOrder.ts'
import { metersBetween, roundCorners, traceLines, type Hop, type LineTrack, type LonLat } from './linePath.ts'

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
  /** Gleise bzw. Fahrwege der Linie (/strecken.json); ohne sie gerade Verbindungen. */
  track?: LineTrack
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

/**
 * Ab diesem Zoom hat eine große Station je Linie einen eigenen Punkt, von
 * weiter weg nur einen. 25 Meter (`SAME_PLACE`) sind hier rund 16 Pixel.
 */
export const DETAIL_ZOOM = 15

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

/**
 * Liegt eine Haltestelle auf zwei Linien weiter auseinander (Hauptbahnhof: U1
 * und Bim), bekommt jede Linie ab `DETAIL_ZOOM` ihren eigenen Punkt. In Metern.
 */
const SAME_PLACE = 25

/** So viele Linien stehen höchstens unter dem Namen, ab einer mehr wird gekürzt. */
const MAX_LABEL_LINES = 4

/** Linien unter dem Namen: „6, 11“, bei vielen „1, 6, 11 +2“. */
export function lineLabel(names: readonly string[]): string {
  if (names.length <= MAX_LABEL_LINES) return names.join(', ')
  const shown = names.slice(0, MAX_LABEL_LINES - 1)
  return `${shown.join(', ')} +${names.length - shown.length}`
}

const EMPTY_LINES: FeatureCollection<LineString> = { type: 'FeatureCollection', features: [] }

function validStops(stops: readonly MapStop[]): MapStop[] {
  return stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon))
}

const NO_TRACK: LineTrack = { parts: [] }

/** Wege je Segment. Varianten derselben Linie teilen sich die Suche (linePaths). */
function hopsBySegment(segments: readonly { seg: MapSegment; stops: readonly MapStop[] }[]): Map<MapSegment, Hop[]> {
  const byTrack = new Map<LineTrack, { seg: MapSegment; route: LonLat[] }[]>()
  for (const { seg, stops } of segments) {
    const track = seg.track ?? NO_TRACK
    const group = byTrack.get(track) ?? []
    group.push({ seg, route: stops.map((s) => [s.lon, s.lat]) })
    byTrack.set(track, group)
  }
  const groups = [...byTrack]
  const traced = traceLines(groups.map(([track, group]) => ({ track, routes: group.map((g) => g.route) })))
  return new Map(groups.flatMap(([, group], g) => group.map(({ seg }, i): [MapSegment, Hop[]] => [
    seg,
    traced[g][i].map((hop) => ({ ...hop, points: roundCorners(hop.points) })),
  ])))
}

/** Die Abschnitte als eine Linie, ohne doppelte Punkte an den Haltestellen. */
function joinHops(hops: readonly Hop[]): LonLat[] {
  return hops.flatMap((h, i) => (i === 0 ? h.points : h.points.slice(1)))
}

export function buildRouteMapGeoJson(
  segments: readonly MapSegment[],
  focusStationId?: number | null,
  /** Reihenfolge der Linien in den Beschriftungen. */
  sortLines: (names: readonly string[]) => readonly string[] = (names) => names,
): RouteMapGeoJson {
  const lines: Feature<LineString>[] = []
  const affectedLines: Feature<LineString>[] = []
  // Eine Haltestelle, die mehrere Segmente teilen (Umsteigeknoten am Monitor),
  // wird nur einmal gezeichnet; betroffen/fokussiert gewinnt, ein Label
  // genügt schon, wenn eines der Segmente es verlangt. Liegt sie auf einer
  // weiteren Linie an anderer Stelle, kommt dort nah herangezoomt ein Punkt
  // dazu. Dann steht an jedem ihrer Punkte, welche Linien dort halten.
  const stopsById = new Map<number, Feature<Point>[]>()
  const linesAt = new Map<Feature<Point>, Set<string>>()
  // Der Ausschnitt richtet sich nach den Haltestellen selbst und springt
  // deshalb nicht, wenn die Fahrwege später dazukommen.
  const places: LonLat[] = []

  const drawable = segments.map((seg) => ({ seg, stops: validStops(seg.stops) }))
  const paths = hopsBySegment(drawable)
  for (const { seg, stops } of drawable) {
    const hops = paths.get(seg)!
    if (stops.length >= 2) {
      lines.push({
        type: 'Feature',
        properties: { line: seg.lineName, color: seg.color, faded: seg.faded === true, tier: zoomTier(seg.minZoom) },
        geometry: { type: 'LineString', coordinates: joinHops(hops) },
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
          coordinates: hops[i].points,
        },
      })
    }
    for (const [i, s] of stops.entries()) {
      places.push([s.lon, s.lat])
      const at: LonLat = hops[i]?.points[0] ?? hops[i - 1]?.points.at(-1) ?? [s.lon, s.lat]
      const isAffected = affected?.has(s.id) === true
      const isFocus = focusStationId != null && s.id === focusStationId
      // Die Fokus-Station ist immer beschriftet (auch wenn ihre Linie sonst keine Labels bekommt).
      const labelled = seg.labelled !== false || isFocus
      // Fokus- und betroffene Stops bleiben in jeder Zoomstufe sichtbar.
      const tier = isAffected || isFocus ? 0 : zoomTier(seg.minZoom)
      const badges = seg.badges !== false
      const drawn = stopsById.get(s.id) ?? []
      const main = drawn[0]
      if (main) {
        const p = main.properties!
        p.affected = p.affected || isAffected
        p.focus = p.focus || isFocus
        p.faded = p.faded && seg.faded === true
        p.labelled = p.labelled || labelled
        p.badges = p.badges || badges
        p.tier = Math.min(p.tier as number, tier)
        const distance = (f: Feature<Point>) => metersBetween(f.geometry.coordinates as LonLat, at)
        const nearest = drawn.reduce((a, b) => (distance(b) < distance(a) ? b : a))
        if (distance(nearest) <= SAME_PLACE) {
          linesAt.get(nearest)!.add(seg.lineName)
          continue
        }
      }
      const dot: Feature<Point> = {
        type: 'Feature',
        properties: {
          id: s.id,
          name: s.name,
          affected: isAffected,
          focus: isFocus && !main,
          faded: seg.faded === true,
          labelled: labelled && !main,
          badges: badges && !main,
          tier: main ? DETAIL_ZOOM : tier,
          extra: main !== undefined,
        },
        geometry: { type: 'Point', coordinates: at },
      }
      drawn.push(dot)
      linesAt.set(dot, new Set([seg.lineName]))
      stopsById.set(s.id, drawn)
    }
  }

  for (const drawn of stopsById.values()) {
    if (drawn.length < 2) continue
    for (const f of drawn) f.properties!.lines = lineLabel(sortLines([...linesAt.get(f)!]))
  }
  const stopFeatures = [...stopsById.values()].flat()
  let bounds: RouteMapGeoJson['bounds'] = null
  if (places.length > 0) {
    let minLon = Infinity
    let minLat = Infinity
    let maxLon = -Infinity
    let maxLat = -Infinity
    for (const [lon, lat] of places) {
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
