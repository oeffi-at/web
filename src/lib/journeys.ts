// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Verbindungssuche (oeffi-api ADR-0056): reine Helfer für die Seite
 * `/[city]/verbindung` – Adresse der Suche, Zeit in Wiener Ortszeit, Anzeige.
 * Ohne Svelte- und API-Abhängigkeiten, damit `node --test` sie prüfen kann.
 */

/**
 * Gewählter Start oder Ziel in einem Feld der Suche: eine Haltestelle oder ein
 * Ort mit Koordinate (Adresse, Straße, Haltestelle außerhalb unseres
 * Verzeichnisses, eigener Standort). `own` markiert den eigenen Standort; er
 * kommt nie in die Adresse der Seite.
 */
export type PlaceChoice =
  | { kind: 'station'; id: number; name: string; municipality: string }
  | { kind: 'coordinate'; lat: number; lon: number; name: string; locality: string | null; own: boolean }

/** Start oder Ziel, wie es in der Adresse der Seite steht. */
export type EndpointRef =
  | { kind: 'station'; id: number }
  | { kind: 'coordinate'; lat: number; lon: number; name: string | null }

export interface JourneySearch {
  from: EndpointRef | null
  to: EndpointRef | null
  /** Wiener Ortszeit „YYYY-MM-DDTHH:MM“; `null` heißt jetzt. */
  time: string | null
  arriveBy: boolean
}

const WALL_CLOCK = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
const COORDINATE = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/
const MAX_PLACE_NAME = 100

/** Auf 4 Nachkommastellen (etwa 10 m), wie die API es an die Wiener Linien weitergibt. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 10_000) / 10_000
}

function endpointParam(value: string | null, name: string | null): EndpointRef | null {
  if (value === null) return null
  if (/^\d+$/.test(value)) {
    const id = Number(value)
    return Number.isSafeInteger(id) && id > 0 ? { kind: 'station', id } : null
  }
  const match = COORDINATE.exec(value)
  if (!match) return null
  const lat = Number(match[1])
  const lon = Number(match[2])
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const label = name?.trim().slice(0, MAX_PLACE_NAME) || null
  return { kind: 'coordinate', lat: roundCoordinate(lat), lon: roundCoordinate(lon), name: label }
}

/** Was von einer Auswahl in die Adresse der Seite darf: der eigene Standort nicht. */
export function endpointRef(choice: PlaceChoice | null): EndpointRef | null {
  if (choice === null) return null
  if (choice.kind === 'station') return { kind: 'station', id: choice.id }
  if (choice.own) return null
  return { kind: 'coordinate', lat: roundCoordinate(choice.lat), lon: roundCoordinate(choice.lon), name: choice.name }
}

/** Ob zwei Auswahlen denselben Ort meinen (gleiche Haltestelle oder gleiche gerundete Koordinate). */
export function samePlace(a: PlaceChoice, b: PlaceChoice): boolean {
  if (a.kind === 'station' && b.kind === 'station') return a.id === b.id
  if (a.kind === 'coordinate' && b.kind === 'coordinate') {
    return roundCoordinate(a.lat) === roundCoordinate(b.lat) && roundCoordinate(a.lon) === roundCoordinate(b.lon)
  }
  return false
}

/** Abfrageparameter für `GET /v1/journeys` zu Start (`from`) oder Ziel (`to`), Koordinaten gerundet. */
export function endpointQuery(
  prefix: 'from' | 'to',
  choice: PlaceChoice,
): Record<string, number> {
  if (choice.kind === 'station') return { [`${prefix}_station`]: choice.id }
  return { [`${prefix}_lat`]: roundCoordinate(choice.lat), [`${prefix}_lon`]: roundCoordinate(choice.lon) }
}

/** Liest `?von=&nach=&zeit=&ankunft=1` (Haltestelle als Nummer, Ort als `lat,lon` mit `von_name`); Ungültiges fällt still weg. */
export function parseJourneySearch(params: URLSearchParams): JourneySearch {
  const time = params.get('zeit')
  return {
    from: endpointParam(params.get('von'), params.get('von_name')),
    to: endpointParam(params.get('nach'), params.get('nach_name')),
    time: time !== null && WALL_CLOCK.test(time) ? time : null,
    arriveBy: params.get('ankunft') === '1',
  }
}

function setEndpoint(params: URLSearchParams, key: 'von' | 'nach', ref: EndpointRef | null) {
  if (ref === null) return
  if (ref.kind === 'station') {
    params.set(key, String(ref.id))
    return
  }
  params.set(key, `${roundCoordinate(ref.lat)},${roundCoordinate(ref.lon)}`)
  if (ref.name) params.set(`${key}_name`, ref.name)
}

/** Gegenstück zu `parseJourneySearch`, nur mit gesetzten Werten. */
export function journeySearchQuery(search: JourneySearch): string {
  const params = new URLSearchParams()
  setEndpoint(params, 'von', search.from)
  setEndpoint(params, 'nach', search.to)
  if (search.time !== null) params.set('zeit', search.time)
  if (search.time !== null && search.arriveBy) params.set('ankunft', '1')
  const query = params.toString()
  return query ? `?${query}` : ''
}

const viennaParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Vienna',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

function viennaWallClockMs(instantMs: number): number {
  const parts = Object.fromEntries(
    viennaParts.formatToParts(new Date(instantMs)).map((p) => [p.type, p.value]),
  )
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute)
}

/** „YYYY-MM-DDTHH:MM“ in Wiener Ortszeit für diesen Zeitpunkt (für `<input type="datetime-local">`). */
export function viennaWallClock(instantMs: number): string {
  return new Date(viennaWallClockMs(instantMs)).toISOString().slice(0, 16)
}

/**
 * Wiener Ortszeit „YYYY-MM-DDTHH:MM“ → ISO 8601 mit Wiener Offset, wie die
 * API sie verlangt. Unabhängig von der Zeitzone des Geräts.
 */
export function viennaWallClockToIso(wallClock: string): string | null {
  const match = WALL_CLOCK.exec(wallClock)
  if (!match) return null
  const asUtc = Date.UTC(+match[1], +match[2] - 1, +match[3], +match[4], +match[5])
  // Offset an der vermuteten Stelle bestimmen, dann noch einmal am Ergebnis
  // (Sommerzeitwechsel).
  let instant = asUtc - (viennaWallClockMs(asUtc) - asUtc)
  instant = asUtc - (viennaWallClockMs(instant) - instant)
  const offsetMinutes = Math.round((viennaWallClockMs(instant) - instant) / 60_000)
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  const offset = `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`
  return `${wallClock}:00${offset}`
}

/** „HH:MM“ aus einer API-Zeit mit Wiener Offset, unabhängig von der Zeitzone des Geräts. */
export function journeyClock(iso: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(iso)
  return match ? `${match[1]}:${match[2]}` : ''
}

/** Kalendertag „YYYY-MM-DD“ einer API-Zeit (Wiener Ortszeit). */
export function journeyDay(iso: string): string {
  return iso.slice(0, 10)
}

/** Dauer für die Anzeige: „9 Min.“, „1 Std. 5 Min.“. */
export function formatJourneyDuration(
  minutes: number,
  units: { minutes: string; hours: string },
): string {
  if (minutes < 60) return `${minutes} ${units.minutes}`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} ${units.hours}` : `${hours} ${units.hours} ${rest} ${units.minutes}`
}

export interface LegLike {
  type: 'transit' | 'walk'
  line: string | null
  duration_minutes: number
  disruption_ids: string[]
}

/** Kurzform einer Verbindung für die Zeile in der Liste: Fahrten als Linie, Fußwege als Minuten. */
export type LegChip = { kind: 'line'; line: string; disrupted: boolean } | { kind: 'walk'; minutes: number }

export function journeyChips(legs: readonly LegLike[]): LegChip[] {
  return legs.flatMap((leg): LegChip[] => {
    if (leg.type === 'walk') return leg.duration_minutes > 0 ? [{ kind: 'walk', minutes: leg.duration_minutes }] : []
    return leg.line === null ? [] : [{ kind: 'line', line: leg.line, disrupted: leg.disruption_ids.length > 0 }]
  })
}

/** Ob irgendeine Fahrt der Verbindung eine Störung hat. */
export function journeyDisrupted(legs: readonly LegLike[]): boolean {
  return legs.some((leg) => leg.disruption_ids.length > 0)
}

export interface JourneyLike {
  departure: { time_planned: string }
  arrival: { time_planned: string }
  legs: readonly { type: string; line: string | null }[]
}

/** Kennung einer Verbindung: Zeiten plus Linienfolge. Zwei Verbindungen mit gleichen Zeiten über andere Linien bleiben getrennt. */
export function journeyKey(journey: JourneyLike): string {
  const lines = journey.legs.map((leg) => (leg.type === 'walk' ? '~' : (leg.line ?? '?'))).join('>')
  return `${journey.departure.time_planned}|${journey.arrival.time_planned}|${lines}`
}

/** Hängt `next` an `current` an und lässt jede Verbindung nur einmal stehen (auch innerhalb einer Antwort). */
export function mergeJourneys<T extends JourneyLike>(current: readonly T[], next: readonly T[]): T[] {
  const seen = new Set<string>()
  const merged: T[] = []
  for (const journey of [...current, ...next]) {
    const key = journeyKey(journey)
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(journey)
  }
  return merged
}

export interface PlaceLike {
  type: 'station' | 'street' | 'address'
  name: string
  locality: string | null
  station_id: number | null
  lat: number
  lon: number
}

/** Treffer der Ortssuche als Auswahl: Haltestellen aus unserem Verzeichnis per Nummer, alles andere per Koordinate. */
export function placeChoice(place: PlaceLike): PlaceChoice {
  if (place.type === 'station' && place.station_id !== null) {
    return { kind: 'station', id: place.station_id, name: place.name, municipality: place.locality ?? '' }
  }
  return { kind: 'coordinate', lat: place.lat, lon: place.lon, name: place.name, locality: place.locality, own: false }
}
