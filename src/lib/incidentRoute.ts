// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Affected-Station-↔-Route-Matching — die fachliche
 * Korrektur für den gemeldeten Fehler "3 betroffene Haltestellen im Text,
 * nur 1 Marker im Liniendiagramm".
 *
 * Reiner Wert-Layer, absichtlich ohne SvelteKit-Wertimporte (kein `$env`,
 * kein `#lib`-Wertimport) — dieselbe Bedingung wie `src/lib/api/api-error.ts`
 * — damit `node --test` dieses Modul direkt importieren kann, ohne den
 * openapi-fetch-Client oder `$env` mitzuziehen.
 *
 * Kernumkehr gegenüber dem bisherigen Code (vormals inline in
 * `stoerung/[id]/+page.svelte`): die Renderrichtung wird nach MAXIMALER
 * ABDECKUNG der gemeldeten Stationsmenge gewählt — nie nach Richtungscode
 * zuerst gefiltert. `affected_stations[].directions[]` ist nur noch eine
 * Annotation (`directionConfirmed`), nie ein Filter. Das direktionale
 * Vorfiltern war der Grund, warum eine für nur einen Richtungscode gemeldete
 * Station aus der Darstellung der jeweils anderen Richtung verschwand, obwohl
 * ihre `station_id` exakt im selben ID-Raum liegt wie jeder Routen-Stop
 * (`monitor_stations.id`, seit oeffi-api ADR-0033 die WL-DIVA, vorher
 * `HALTESTELLEN_ID`; ADR-0027).
 */

// ── Eingabetypen (strukturell) ──────────────────────────────────────────
// Bewusst eigene, strukturelle Interfaces statt `import type` aus
// `#lib/types`/`#lib/api/lines` — die echten API-Typen (MonitorLineRoute &
// Co.) sind strukturell kompatibel (ein Objekt mit denselben oder mehr
// Feldern erfüllt diese Interfaces), Test-Fixtures können damit minimale
// Objekte bauen, ohne die deutlich größeren echten Typen nachzubilden
// (gleiche Konvention wie test/other-lines.test.js für otherLinesAlongRoute).

export interface AffectedStationLike {
  station_id: number
  name: string
  directions: readonly string[]
}

export interface RouteStopLike {
  station_id: number
  name: string
  order: number
  lat: number
  lon: number
}

export interface RouteVariantLike {
  id: string
  label: string | null
  ambiguous: boolean
  stops: readonly RouteStopLike[]
}

export interface RouteDirectionLike {
  code: string
  label: string | null
  from: string | null
  to: string | null
  variants: readonly RouteVariantLike[]
}

export interface RouteLike {
  directions: readonly RouteDirectionLike[]
}

// ── Ausgabetypen ──────────────────────────────────────────────────────────

export type UnplacedReason = 'other-variant' | 'ambiguous-variant-only' | 'not-on-route'

export interface PlacedStation {
  station_id: number
  /** Name aus dem Routen-Stop — massgeblich für Diagramm-/Kartenlabels. */
  name: string
  /** Name, wie ihn die Störungsmeldung selbst schreibt — bleibt separat
      einsehbar, falls Feed- und Routen-Schreibweise je auseinanderlaufen. */
  feedName: string
  order: number
  /** Index in `rendering.stops` — worauf Diagramm/Fokusfenster tatsächlich zeigen. */
  index: number
  lat: number
  lon: number
  /** `true`, wenn die Meldung selbst genau diesen Richtungscode für diese
      Station führt — reine Annotation, nie Vorbedingung fürs Platzieren. */
  directionConfirmed: boolean
}

export interface UnplacedStation {
  station_id: number
  name: string
  reason: UnplacedReason
}

export interface RouteRendering {
  directionCode: string
  directionLabel: string | null
  directionFrom: string | null
  directionTo: string | null
  variantId: string
  variantLabel: string | null
  /** Exakt die Stops der gewählten Variante, unangetastet und in Originalreihenfolge. */
  stops: readonly RouteStopLike[]
  /** Inklusive Grenzen als Indizes in `stops` — das Fokusfenster, nicht schon geslict. */
  focus: { fromIndex: number; toIndex: number }
}

export type Coverage = 'full' | 'partial' | 'none'

export interface IncidentRouteResolution {
  rendering: RouteRendering | null
  placed: readonly PlacedStation[]
  unplaced: readonly UnplacedStation[]
  /** Anzahl eindeutiger `station_id`s in der Eingabe — die Kopfzeilen-Zahl. */
  totalAffected: number
  resolvedCount: number
  coverage: Coverage
  contiguous: boolean
  rangeLabel: string | null
  orderBounds: { first: number; last: number } | null
  indexBounds: { first: number; last: number } | null
}

const DEFAULT_CONTEXT_STOPS = 3

export interface ResolveOptions {
  /** Kontext-Haltestellen vor/nach dem ersten/letzten Treffer. Default 3. */
  contextStops?: number
  /** Vom Nutzer gewählte Richtung (Richtungsschalter). Wird ignoriert, wenn
      sie zu 0 Abdeckung führen würde — nie eine Vorbedingung. */
  preferDirectionCode?: string | null
}

// ── Interne Hilfsfunktionen ────────────────────────────────────────────

/** Dedupliziert nach station_id, erstes Vorkommen gewinnt. */
function dedupeAffected(affectedStations: readonly AffectedStationLike[]): AffectedStationLike[] {
  const seen = new Map<number, AffectedStationLike>()
  for (const s of affectedStations) {
    if (!seen.has(s.station_id)) seen.set(s.station_id, s)
  }
  return [...seen.values()]
}

interface Candidate {
  direction: RouteDirectionLike
  variant: RouteVariantLike
  matchedIds: Set<number>
  matchedIndices: number[]
}

/** Alle (Richtung, Variante)-Paare, die mindestens eine gemeldete Station
    tragen — mehrdeutige Varianten und leere Varianten sind nie Kandidat
    (kein verlässliches Order-Signal, siehe RouteVariantLike.ambiguous). */
function buildCandidates(wanted: Map<number, AffectedStationLike>, route: RouteLike): Candidate[] {
  const candidates: Candidate[] = []
  for (const direction of route.directions) {
    for (const variant of direction.variants) {
      if (variant.ambiguous || variant.stops.length === 0) continue
      const matchedIds = new Set<number>()
      const matchedIndices: number[] = []
      variant.stops.forEach((stop, idx) => {
        if (wanted.has(stop.station_id)) {
          matchedIndices.push(idx)
          matchedIds.add(stop.station_id)
        }
      })
      if (matchedIds.size === 0) continue
      candidates.push({ direction, variant, matchedIds, matchedIndices })
    }
  }
  return candidates
}

/** Wie viele der getroffenen Stationen die Meldung selbst für genau diesen
    Richtungscode führt — nur ein Tie-Break-Signal, nie ein Filter. */
function directionAgreement(candidate: Candidate, wanted: Map<number, AffectedStationLike>): number {
  let n = 0
  for (const id of candidate.matchedIds) {
    if (wanted.get(id)?.directions.includes(candidate.direction.code)) n++
  }
  return n
}

function span(indices: readonly number[]): number {
  return Math.max(...indices) - Math.min(...indices)
}

/** Vergleicht zwei Kandidaten in der dokumentierten Tie-Break-Reihenfolge.
    Positiv = `a` ist besser. Ties liefern exakt 0 — `pickBest` ersetzt den
    bisherigen Favoriten nur bei einem echten `> 0`, wodurch bei völliger
    Gleichheit immer der zuerst gebaute (Dokumentreihenfolge) gewinnt. */
function compareCandidates(a: Candidate, b: Candidate, wanted: Map<number, AffectedStationLike>): number {
  if (a.matchedIds.size !== b.matchedIds.size) return a.matchedIds.size - b.matchedIds.size
  const agreementA = directionAgreement(a, wanted)
  const agreementB = directionAgreement(b, wanted)
  if (agreementA !== agreementB) return agreementA - agreementB
  const spanA = span(a.matchedIndices)
  const spanB = span(b.matchedIndices)
  if (spanA !== spanB) return spanB - spanA
  if (a.variant.stops.length !== b.variant.stops.length) return b.variant.stops.length - a.variant.stops.length
  return 0
}

function pickBest(
  candidates: readonly Candidate[],
  wanted: Map<number, AffectedStationLike>,
  preferDirectionCode?: string | null,
): Candidate | null {
  if (candidates.length === 0) return null
  let pool = candidates
  if (preferDirectionCode) {
    const preferred = candidates.filter((c) => c.direction.code === preferDirectionCode)
    if (preferred.length > 0) pool = preferred
  }
  let best = pool[0]
  for (let i = 1; i < pool.length; i++) {
    if (compareCandidates(pool[i], best, wanted) > 0) best = pool[i]
  }
  return best
}

/** Erstes Vorkommen jeder getroffenen station_id in der gewählten Variante
    (niedrigster Index) — auf einer Schleifenlinie bewusst nicht das letzte. */
function placeStations(best: Candidate, wanted: Map<number, AffectedStationLike>): PlacedStation[] {
  const placed: PlacedStation[] = []
  const seen = new Set<number>()
  best.variant.stops.forEach((stop, idx) => {
    if (seen.has(stop.station_id)) return
    const station = wanted.get(stop.station_id)
    if (!station) return
    seen.add(stop.station_id)
    placed.push({
      station_id: stop.station_id,
      name: stop.name,
      feedName: station.name,
      order: stop.order,
      index: idx,
      lat: stop.lat,
      lon: stop.lon,
      directionConfirmed: station.directions.includes(best.direction.code),
    })
  })
  return placed
}

/** `true`, wenn irgendeine der platzierten station_ids mehrfach in der
    gewählten Variante vorkommt (Schleifenlinie) — verbietet ein "zwischen A
    und B"-Framing, das auf einer Schleife keine eindeutige Bedeutung hätte. */
function hasRepeatedStationId(variant: RouteVariantLike, placedIds: ReadonlySet<number>): boolean {
  const counts = new Map<number, number>()
  for (const stop of variant.stops) {
    if (!placedIds.has(stop.station_id)) continue
    counts.set(stop.station_id, (counts.get(stop.station_id) ?? 0) + 1)
  }
  return [...counts.values()].some((n) => n > 1)
}

/** Warum eine gemeldete Station nicht im gewählten Rendering auftaucht —
    geprüft über die GESAMTE Route (alle Richtungen/Varianten), nicht nur
    die gewählte, damit "woanders platzierbar" von "nirgends bekannt"
    unterscheidbar bleibt. */
function classifyUnplaced(stationId: number, route: RouteLike): UnplacedReason {
  let onNonAmbiguous = false
  let onAmbiguousOnly = false
  for (const direction of route.directions) {
    for (const variant of direction.variants) {
      if (!variant.stops.some((s) => s.station_id === stationId)) continue
      if (variant.ambiguous) onAmbiguousOnly = true
      else onNonAmbiguous = true
    }
  }
  if (onNonAmbiguous) return 'other-variant'
  if (onAmbiguousOnly) return 'ambiguous-variant-only'
  return 'not-on-route'
}

// ── Öffentliche API ─────────────────────────────────────────────────────

/**
 * Löst `affected_stations` gegen eine Linienroute auf. `affected_stations`
 * ist die fachliche Wahrheit: jede Station, die die Route trägt, wird
 * platziert — unabhängig davon, für welchen Richtungscode sie gemeldet
 * wurde. Garantiert: `placed.length + unplaced.length === totalAffected`,
 * die Mengen sind disjunkt über `station_id`.
 */
export function resolveIncidentRoute(
  affectedStations: readonly AffectedStationLike[],
  route: RouteLike | null | undefined,
  options?: ResolveOptions,
): IncidentRouteResolution {
  const contextStops = options?.contextStops ?? DEFAULT_CONTEXT_STOPS
  const dedupedList = dedupeAffected(affectedStations)
  const wanted = new Map(dedupedList.map((s) => [s.station_id, s]))
  const totalAffected = wanted.size

  if (totalAffected === 0) {
    return {
      rendering: null,
      placed: [],
      unplaced: [],
      totalAffected: 0,
      resolvedCount: 0,
      coverage: 'none',
      contiguous: false,
      rangeLabel: null,
      orderBounds: null,
      indexBounds: null,
    }
  }

  if (!route || route.directions.length === 0) {
    return {
      rendering: null,
      placed: [],
      unplaced: dedupedList.map((s) => ({ station_id: s.station_id, name: s.name, reason: 'not-on-route' as const })),
      totalAffected,
      resolvedCount: 0,
      coverage: 'none',
      contiguous: false,
      rangeLabel: null,
      orderBounds: null,
      indexBounds: null,
    }
  }

  const candidates = buildCandidates(wanted, route)
  const best = pickBest(candidates, wanted, options?.preferDirectionCode)

  if (!best) {
    return {
      rendering: null,
      placed: [],
      unplaced: dedupedList.map((s) => ({
        station_id: s.station_id,
        name: s.name,
        reason: classifyUnplaced(s.station_id, route),
      })),
      totalAffected,
      resolvedCount: 0,
      coverage: 'none',
      contiguous: false,
      rangeLabel: null,
      orderBounds: null,
      indexBounds: null,
    }
  }

  const placedUnsorted = placeStations(best, wanted)
  const placed = [...placedUnsorted].sort((a, b) => a.index - b.index)
  const placedIds = new Set(placed.map((p) => p.station_id))
  const unplaced = dedupedList
    .filter((s) => !placedIds.has(s.station_id))
    .map((s) => ({ station_id: s.station_id, name: s.name, reason: classifyUnplaced(s.station_id, route) }))

  const resolvedCount = placed.length
  const coverage: Coverage = resolvedCount === 0 ? 'none' : resolvedCount === totalAffected ? 'full' : 'partial'

  const indices = placed.map((p) => p.index)
  const repeated = hasRepeatedStationId(best.variant, placedIds)
  const contiguous = placed.length > 1 && !repeated && indices.every((idx, i) => i === 0 || idx === indices[i - 1] + 1)
  const rangeLabel = contiguous ? `${placed[0].name} → ${placed[placed.length - 1].name}` : null

  const orderBounds = { first: Math.min(...placed.map((p) => p.order)), last: Math.max(...placed.map((p) => p.order)) }
  const indexBounds = { first: indices[0], last: indices[indices.length - 1] }

  const rendering: RouteRendering = {
    directionCode: best.direction.code,
    directionLabel: best.direction.label,
    directionFrom: best.direction.from,
    directionTo: best.direction.to,
    variantId: best.variant.id,
    variantLabel: best.variant.label,
    stops: best.variant.stops,
    focus: {
      fromIndex: Math.max(0, indexBounds.first - contextStops),
      toIndex: Math.min(best.variant.stops.length - 1, indexBounds.last + contextStops),
    },
  }

  return { rendering, placed, unplaced, totalAffected, resolvedCount, coverage, contiguous, rangeLabel, orderBounds, indexBounds }
}

export interface DirectionOption {
  code: string
  label: string | null
  variantId: string
  resolvedCount: number
  /** Aufsteigend sortiert, für einen Mengenvergleich zwischen Richtungen. */
  stationIds: readonly number[]
}

/** Beste Abdeckung je Richtung — ein Vorschlag für den Richtungsschalter,
    nie eine Vorbedingung fürs Rendern (das übernimmt `resolveIncidentRoute`
    unabhängig davon). Richtungen ohne jede Abdeckung fehlen im Ergebnis. */
export function directionOptions(
  affectedStations: readonly AffectedStationLike[],
  route: RouteLike | null | undefined,
): DirectionOption[] {
  if (!route) return []
  const dedupedList = dedupeAffected(affectedStations)
  const wanted = new Map(dedupedList.map((s) => [s.station_id, s]))
  if (wanted.size === 0) return []

  const options: DirectionOption[] = []
  for (const direction of route.directions) {
    const candidatesForDirection = buildCandidates(wanted, { directions: [direction] })
    const best = pickBest(candidatesForDirection, wanted, null)
    if (!best) continue
    const placed = placeStations(best, wanted)
    options.push({
      code: direction.code,
      label: direction.label,
      variantId: best.variant.id,
      resolvedCount: placed.length,
      stationIds: placed.map((p) => p.station_id).sort((a, b) => a - b),
    })
  }

  return options.sort((a, b) => b.resolvedCount - a.resolvedCount)
}

function sameIdArray(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false
  return a.every((id, i) => id === b[i])
}

/** Ein Richtungsschalter ist nur sinnvoll, wenn Richtungen tatsächlich
    unterschiedliche Stationsmengen tragen — sonst zeigt er zweimal dieselbe
    Information. */
export function shouldOfferDirectionSwitcher(options: readonly DirectionOption[]): boolean {
  if (options.length < 2) return false
  const first = options[0].stationIds
  return options.some((o) => !sameIdArray(o.stationIds, first))
}

export interface LineRouteCandidate {
  line: string
  route: RouteLike | null | undefined
}

export interface LineResolution {
  line: string
  resolution: IncidentRouteResolution
}

/** Multi-Line-Störungen: löst jede betroffene Linie unabhängig auf, wählt
    die mit der höchsten Abdeckung. Ein fehlgeschlagener Routen-Fetch
    (`route: null`) wirft nie — degradiert zu `coverage: 'none'` für diese
    eine Linie, die anderen bleiben unberührt. */
export function resolveIncidentRoutes(
  affectedStations: readonly AffectedStationLike[],
  candidates: readonly LineRouteCandidate[],
  options?: ResolveOptions,
): { best: LineResolution | null; all: LineResolution[] } {
  const all = candidates.map((c) => ({ line: c.line, resolution: resolveIncidentRoute(affectedStations, c.route, options) }))

  const sorted = [...all].sort((a, b) => {
    if (a.resolution.resolvedCount !== b.resolution.resolvedCount) return b.resolution.resolvedCount - a.resolution.resolvedCount
    const aFull = a.resolution.coverage === 'full' ? 1 : 0
    const bFull = b.resolution.coverage === 'full' ? 1 : 0
    if (aFull !== bFull) return bFull - aFull
    const aSpan = a.resolution.indexBounds ? a.resolution.indexBounds.last - a.resolution.indexBounds.first : Infinity
    const bSpan = b.resolution.indexBounds ? b.resolution.indexBounds.last - b.resolution.indexBounds.first : Infinity
    if (aSpan !== bSpan) return aSpan - bSpan
    return a.line.localeCompare(b.line, 'de')
  })

  const top = sorted[0]
  const best = top && top.resolution.resolvedCount > 0 ? top : null
  return { best: best ?? null, all }
}

/** Station-IDs, die das Diagramm destructive markieren soll. */
export function diagramHighlightIds(r: IncidentRouteResolution): Set<number> {
  return new Set(r.placed.map((p) => p.station_id))
}

/** Dieselbe Menge wie `diagramHighlightIds` — Fokusfenster und Hervorhebung
    dürfen nie auseinanderlaufen (eigener Export nur für semantische Klarheit
    an der Aufrufstelle). */
export function diagramFocusIds(r: IncidentRouteResolution): Set<number> {
  return new Set(r.placed.map((p) => p.station_id))
}

export interface AffectedSummary {
  /** Die Kopfzeilen-Zahl — IMMER die volle Anzahl, nie die auflösbare Teilmenge. */
  total: number
  resolved: number
  /** `true` ⇒ die UI MUSS einen Teilabdeckungs-Hinweis zeigen, nie weglassen. */
  partial: boolean
  /** Platzierte Stationen zuerst (in Routenreihenfolge), danach nicht
      platzierte (in Feed-Reihenfolge) — Länge immer `total`. */
  orderedNames: readonly string[]
  rangeLabel: string | null
  notOnRouteNames: readonly string[]
}

/** Die einzige Quelle für jede auf der Störungsdetailseite gezeigte Zahl zu
    betroffenen Haltestellen — verhindert den gemeldeten Fehler (Kopfzeile
    zählt anders als Diagramm/Karte), weil es nur noch eine Zählstelle gibt. */
export function affectedSummary(affectedStations: readonly AffectedStationLike[], r: IncidentRouteResolution): AffectedSummary {
  const dedupedList = dedupeAffected(affectedStations)
  const placedNames = r.placed.map((p) => p.name)
  const unplacedNames = r.unplaced.map((u) => u.name)
  const notOnRouteNames = r.unplaced.filter((u) => u.reason === 'not-on-route').map((u) => u.name)

  return {
    total: dedupedList.length,
    resolved: r.resolvedCount,
    partial: r.coverage === 'partial',
    orderedNames: [...placedNames, ...unplacedNames],
    rangeLabel: r.rangeLabel,
    notOnRouteNames,
  }
}
