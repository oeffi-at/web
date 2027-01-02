// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Weg einer Linie von Haltestelle zu Haltestelle entlang ihrer Gleise oder
 * Straßen. Die API liefert je Linie nur Teilstücke ohne Reihenfolge und
 * Richtung (`/v1/map`); welcher Weg dazwischen gefahren wird, sucht
 * `linePaths()`. Ähnliches Verfahren wie in der Android-App (LinePath.kt).
 *
 * Bewusst ohne `#lib`-Importe: node --test lädt die Datei direkt.
 */

/** `[Länge, Breite]` wie in GeoJSON. */
export type LonLat = [number, number]
export type LineParts = readonly (readonly LonLat[])[]

/** Weg zwischen zwei Haltestellen. `known: false` = fehlt in den Daten, gerade Verbindung. */
export interface Hop {
  points: LonLat[]
  known: boolean
}

// Alles in Metern.
/** So weit liegt eine Haltestelle üblicherweise höchstens vom Gleis oder Fahrweg. */
const NEAR = 90
/**
 * Mittelpunkte großer Bahnhöfe liegen weiter weg (Hauptbahnhof zur U1: 169 m).
 * Was noch weiter weg ist, liegt an einem Umweg, den die Daten nicht kennen,
 * und bleibt an seinem Platz.
 */
const FAR = 200
/** Lücke, über die zwei Teilstücke noch verbunden sind. */
const JOIN = 30
/** So viele Teilstücke kommen je Haltestelle infrage, etwa beide Richtungsgleise. */
const CANDIDATES = 4
/** Ein Meter neben der Strecke zählt so viel wie drei Meter Weg. */
const OFF_TRACK = 3
const METERS_PER_DEGREE = 111_320

interface Point {
  x: number
  y: number
}
interface Cut {
  along: number
  node: number
}
interface Segment {
  part: number
  a: number
  b: number
  cuts: Cut[]
}
interface Option {
  node: number
  off: number
}
interface Reach {
  length: Map<number, number>
  before: Map<number, number>
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Abstand in Metern; ebene Näherung, für das Gebiet der Wiener Linien genau genug. */
export function metersBetween(a: LonLat, b: LonLat): number {
  return Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]) * METERS_PER_DEGREE
}

class Graph {
  readonly nodes: Point[] = []
  private readonly ids = new Map<string, number>()
  private readonly edges: number[][] = []
  private readonly segments: Segment[] = []
  private readonly ends: { part: number; nodes: [number, number] }[] = []

  constructor(parts: readonly (readonly Point[])[]) {
    parts.forEach((points, part) => {
      if (points.length < 2) return
      const nodes = points.map((p) => this.node(p))
      this.ends.push({ part, nodes: [nodes[0], nodes[nodes.length - 1]] })
      for (let i = 1; i < nodes.length; i++) this.segments.push({ part, a: nodes[i - 1], b: nodes[i], cuts: [] })
    })
  }

  node(p: Point): number {
    const key = `${p.x},${p.y}`
    let id = this.ids.get(key)
    if (id === undefined) {
      id = this.nodes.push(p) - 1
      this.ids.set(key, id)
      this.edges.push([])
    }
    return id
  }

  private edge(a: number, b: number) {
    if (a === b) return
    this.edges[a].push(b)
    this.edges[b].push(a)
  }

  /** Je Teilstück der nächste Punkt, der nächstgelegene zuerst. */
  private near(p: Point, limit: number): { off: number; segment: Segment; along: number; at: Point }[] {
    const best = new Map<number, { off: number; segment: Segment; along: number; at: Point }>()
    for (const segment of this.segments) {
      const a = this.nodes[segment.a]
      const b = this.nodes[segment.b]
      // Weit entfernte zuerst aussortieren, das sind fast alle.
      if (Math.min(a.x, b.x) - p.x > limit || p.x - Math.max(a.x, b.x) > limit) continue
      if (Math.min(a.y, b.y) - p.y > limit || p.y - Math.max(a.y, b.y) > limit) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const square = dx * dx + dy * dy
      const along = square === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / square))
      // An den Enden der Eckpunkt selbst: a + 1 · (b − a) trifft b durch Rundung nicht immer genau.
      const at = along === 0 ? a : along === 1 ? b : { x: a.x + along * dx, y: a.y + along * dy }
      const off = distance(p, at)
      if (off <= limit && off < (best.get(segment.part)?.off ?? Infinity)) best.set(segment.part, { off, segment, along, at })
    }
    return [...best.values()].sort((a, b) => a.off - b.off)
  }

  /** Mögliche Plätze einer Haltestelle auf der Strecke. */
  place(stop: Point): Option[] {
    const near = this.near(stop, FAR)
    const limit = Math.max(NEAR, (near[0]?.off ?? 0) + 25)
    return near
      .filter((n) => n.off <= limit)
      .slice(0, CANDIDATES)
      .map(({ segment, along, at, off }) => {
        const node = this.node(at)
        segment.cuts.push({ along, node })
        return { node, off }
      })
  }

  /** Verbindet die Teilstücke; nach dem letzten `place()` aufrufen. */
  connect() {
    for (const { part, nodes } of this.ends) {
      for (const end of nodes) {
        for (const { segment, along, at } of this.near(this.nodes[end], JOIN)) {
          if (segment.part === part) continue
          const node = this.node(at)
          segment.cuts.push({ along, node })
          this.edge(end, node)
        }
      }
    }
    for (const { a, b, cuts } of this.segments) {
      let last = a
      for (const { node } of cuts.sort((p, q) => p.along - q.along)) {
        this.edge(last, node)
        last = node
      }
      this.edge(last, b)
    }
  }

  /** Kürzeste Wege ab `start`, höchstens `limit` Meter weit. */
  reach(start: number, limit: number): Reach {
    const length = new Map([[start, 0]])
    const before = new Map<number, number>()
    // Entlang einer Strecke sind immer nur wenige Punkte offen, eine Liste genügt.
    const open = new Set([start])
    while (open.size > 0) {
      let at = -1
      let far = Infinity
      for (const node of open) {
        const l = length.get(node)!
        if (l < far) {
          far = l
          at = node
        }
      }
      open.delete(at)
      for (const next of this.edges[at]) {
        const total = far + distance(this.nodes[at], this.nodes[next])
        if (total > limit || total >= (length.get(next) ?? Infinity)) continue
        length.set(next, total)
        before.set(next, at)
        open.add(next)
      }
    }
    return { length, before }
  }
}

function wayTo(reach: Reach, end: number): number[] {
  const way = [end]
  for (let at = reach.before.get(end); at !== undefined; at = reach.before.get(at)) way.push(at)
  return way.reverse()
}

/** Teilstücke einer Linie. */
export interface LineTrack {
  parts: LineParts
  /**
   * Gleise bzw. Straßen aller Linien derselben Art. Wo `parts` eine Lücke hat,
   * etwa auf Umleitungen, folgt die Linie ihnen.
   */
  shared?: LineParts
}

/** Wege von jedem möglichen Platz einer Haltestelle zu jedem der nächsten. */
type Links = { length: number; reach: Reach | null }[][]

/**
 * Sucht für jede Haltestellenfolge in `routes` den Weg entlang der Teilstücke
 * `parts`: ein Eintrag je Paar aufeinanderfolgender Haltestellen,
 * das Ende des einen ist der Anfang des nächsten.
 *
 * Jede Haltestelle darf auf mehreren Teilstücken liegen, etwa auf beiden
 * Richtungsgleisen. Gewählt wird die Folge mit dem insgesamt kürzesten Weg.
 * Wo die Daten eine Lücke haben, bleibt die gerade Verbindung.
 *
 * Eine Bim-Linie hat samt Umleitungen schnell hundert Varianten mit fast
 * denselben Haltestellen. Gemeinsam gesucht, wird jeder Abschnitt nur einmal
 * berechnet.
 */
export function linePaths(parts: LineParts, routes: readonly (readonly LonLat[])[]): Hop[][] {
  const first = routes.find((stops) => stops.length > 1)?.[0]
  if (!first) return routes.map(() => [])
  const scale = Math.cos((first[1] * Math.PI) / 180) * METERS_PER_DEGREE
  const meters = ([lon, lat]: LonLat): Point => ({ x: lon * scale, y: lat * METERS_PER_DEGREE })
  const degrees = ({ x, y }: Point): LonLat => [Number((x / scale).toFixed(6)), Number((y / METERS_PER_DEGREE).toFixed(6))]

  const graph = new Graph(parts.map((part) => part.map(meters)))
  const places = new Map<string, { at: Point; options: Option[] }>()
  const key = (stop: LonLat) => stop.join()
  for (const stop of routes.flat()) {
    if (places.has(key(stop))) continue
    const at = meters(stop)
    // Die Haltestelle selbst ist immer wählbar, aber teurer als jeder Punkt auf der Strecke.
    places.set(key(stop), { at, options: [...graph.place(at), { node: graph.node(at), off: FAR }] })
  }
  graph.connect()

  const known = new Map<string, Links>()
  const linksBetween = (a: LonLat, b: LonLat): Links => {
    const id = `${key(a)}|${key(b)}`
    let links = known.get(id)
    if (!links) {
      const from = places.get(key(a))!
      const to = places.get(key(b))!
      const limit = distance(from.at, to.at) * 2.2 + 250
      links = from.options.map((start) => {
        const reach = graph.reach(start.node, limit)
        return to.options.map((end) => {
          const way = reach.length.get(end.node)
          if (way !== undefined) return { length: way, reach }
          return { length: distance(graph.nodes[start.node], graph.nodes[end.node]) * 3 + 200, reach: null }
        })
      })
      known.set(id, links)
    }
    return links
  }

  return routes.map((stops) => {
    if (stops.length < 2) return []
    const options = stops.map((stop) => places.get(key(stop))!.options)
    let cost = options[0].map((o) => o.off * OFF_TRACK)
    const steps = options.slice(1).map((to, i) => {
      const links = linksBetween(stops[i], stops[i + 1])
      const best = to.map((end, e) => {
        let from = 0
        for (let f = 1; f < links.length; f++) if (cost[f] + links[f][e].length < cost[from] + links[from][e].length) from = f
        return { from, reach: links[from][e].reach, cost: cost[from] + links[from][e].length + end.off * OFF_TRACK }
      })
      cost = best.map((b) => b.cost)
      return best
    })

    const hops: Hop[] = []
    let at = cost.indexOf(Math.min(...cost))
    for (let i = steps.length - 1; i >= 0; i--) {
      const { from, reach } = steps[i][at]
      const ends = [options[i][from].node, options[i + 1][at].node]
      const way = reach ? wayTo(reach, ends[1]) : ends
      // Zwei Haltestellen am selben Punkt: der Weg bleibt ein Paar.
      hops.push({ points: (way.length > 1 ? way : ends).map((node) => degrees(graph.nodes[node])), known: reach !== null })
      at = from
    }
    return hops.reverse()
  })
}

/** Nur die Teilstücke, die das Gebiet der Punkte (mit etwas Umgebung) berühren. */
function partsAround(parts: LineParts, points: readonly LonLat[]): LineParts {
  const [lon, lat] = [0, 1].map((axis) => {
    const values = points.map((p) => p[axis])
    return { min: values.reduce((a, b) => Math.min(a, b)) - 0.01, max: values.reduce((a, b) => Math.max(a, b)) + 0.01 }
  })
  const overlaps = (part: readonly LonLat[], axis: 0 | 1, { min, max }: { min: number; max: number }) =>
    part.some((p) => p[axis] >= min) && part.some((p) => p[axis] <= max)
  return parts.filter((part) => overlaps(part, 0, lon) && overlaps(part, 1, lat))
}

export interface LineToTrace {
  track: LineTrack
  routes: readonly (readonly LonLat[])[]
}

/**
 * Wie `linePaths()` für mehrere Linien auf einmal, Lücken über die Strecken
 * anderer Linien derselben Art (`track.shared`) geschlossen.
 */
export function traceLines(lines: readonly LineToTrace[]): Hop[][][] {
  const traced = lines.map(({ track, routes }) => linePaths(track.parts, routes))

  // Zusammenhängende Lücken je Art sammeln: eine Suche genügt für alle Linien.
  interface Gap {
    hops: Hop[]
    from: number
    stops: readonly LonLat[]
  }
  const gaps = new Map<LineParts, Gap[]>()
  lines.forEach(({ track: { shared }, routes }, l) => {
    if (!shared?.length) return
    const list = gaps.get(shared) ?? []
    gaps.set(shared, list)
    traced[l].forEach((hops, r) => {
      for (let from = 0; from < hops.length; from++) {
        if (hops[from].known) continue
        let to = from
        while (to < hops.length && !hops[to].known) to++
        list.push({ hops, from, stops: routes[r].slice(from, to + 1) })
        from = to
      }
    })
  })

  for (const [shared, list] of gaps) {
    if (list.length === 0) continue
    const around = partsAround(shared, list.flatMap((gap) => gap.stops))
    linePaths(around, list.map((gap) => gap.stops)).forEach((found, g) => {
      if (!found.some((h) => h.known)) return
      const { hops, from } = list[g]
      const before = hops[from - 1]?.points.at(-1)
      const after = hops[from + found.length]?.points[0]
      // Am Rand der Lücke bleibt die Haltestelle auf der eigenen Strecke.
      if (before) found[0].points[0] = before
      if (after) found[found.length - 1].points.splice(-1, 1, after)
      hops.splice(from, found.length, ...found)
    })
  }
  return traced
}

/** So weit liegt die gerundete Kurve höchstens neben der Ecke. In Metern. */
const ROUNDING = 12
const CURVE_STEPS = 6

/**
 * Rundet die Ecken eines Wegs. Die Streckendaten sind vereinfacht, eine Kurve
 * ist dort oft nur ein Eckpunkt. Anfang und Ende bleiben, damit die
 * Haltestellen auf der Linie sitzen. Gleiche Werte wie in der Android-App.
 */
export function roundCorners(points: readonly LonLat[]): LonLat[] {
  const path = points.filter((p, i) => i === 0 || metersBetween(points[i - 1], p) > 0)
  if (path.length < 3) return [...points]
  const scale = Math.cos((path[0][1] * Math.PI) / 180)
  const out: LonLat[] = [path[0]]
  for (let i = 1; i < path.length - 1; i++) {
    const corner = path[i]
    const sides = [path[i - 1], path[i + 1]].map((next) => {
      const length = metersBetween(corner, next)
      return { next, length, x: ((next[0] - corner[0]) * scale) / length, y: (next[1] - corner[1]) / length }
    })
    // 0 = geradeaus, 1 = kehrt um.
    const bend = (Math.hypot(sides[0].x + sides[1].x, sides[0].y + sides[1].y) * METERS_PER_DEGREE) / 2
    if (bend < 0.03) {
      out.push(corner)
      continue
    }
    const reach = Math.min(0.45 * sides[0].length, 0.45 * sides[1].length, (2 * ROUNDING) / bend)
    const [a, b] = sides.map(({ next, length }): LonLat => [
      corner[0] + ((next[0] - corner[0]) * reach) / length,
      corner[1] + ((next[1] - corner[1]) * reach) / length,
    ])
    for (let s = 0; s <= CURVE_STEPS; s++) {
      const t = s / CURVE_STEPS
      const at = (axis: 0 | 1) => Number(((1 - t) ** 2 * a[axis] + 2 * t * (1 - t) * corner[axis] + t ** 2 * b[axis]).toFixed(6))
      out.push([at(0), at(1)])
    }
  }
  out.push(path[path.length - 1])
  return out
}

/** `linePaths()` für eine einzelne Haltestellenfolge. */
export function linePath(parts: LineParts, stops: readonly LonLat[]): Hop[] {
  return linePaths(parts, [stops])[0]
}
