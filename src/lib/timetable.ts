// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Soll-Fahrplan (oeffi-api ADR-0055, GET /v1/stations/{id}/timetable):
// reine Hilfsfunktionen für die Anzeige, ohne Svelte und ohne Netz.

/** Eine geplante Abfahrt, wie sie die Anzeige braucht (Teilmenge des API-Typs). */
export interface TimetableDepartureLike {
  time_planned: string
  line: string
  operator: string
  towards: string
  platform?: string | null
  train_number?: string | null
}

/** Stabiler Schlüssel einer Abfahrt (für `{#each}`), ohne Listenposition. */
export function timetableKey(d: TimetableDepartureLike): string {
  return [d.time_planned, d.operator, d.line, d.towards, d.platform ?? '', d.train_number ?? ''].join('|')
}

export interface TimetableCoverageLike {
  covers_requested_day: boolean
}

/**
 * Uhrzeit „HH:MM“ aus `time_planned`. Die API liefert die Zeit bereits mit
 * Wiener Offset (2026-12-09T14:05:00+01:00), also genügt der Ausschnitt —
 * unabhängig von der Zeitzone des Geräts.
 */
export function timetableClock(timePlanned: string): string {
  const match = /T(\d{2}):(\d{2})/.exec(timePlanned)
  return match ? `${match[1]}:${match[2]}` : ''
}

/**
 * Abfahrten, die noch nicht vorbei sind (eine Minute Kulanz), in Zeitfolge.
 * Völlig gleiche Einträge erscheinen einmal, damit `timetableKey` eindeutig bleibt.
 */
export function upcomingTimetable<T extends TimetableDepartureLike>(departures: readonly T[], nowMs: number): T[] {
  const seen = new Set<string>()
  return departures
    .filter((d) => Date.parse(d.time_planned) >= nowMs - 60_000)
    .filter((d) => {
      const key = timetableKey(d)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => Date.parse(a.time_planned) - Date.parse(b.time_planned))
}

/** Ob für den abgefragten Tag mindestens ein gespeicherter Fahrplan fehlt (z. B. kurz nach dem Fahrplanwechsel). */
export function timetableMissingForDay(coverage: readonly TimetableCoverageLike[]): boolean {
  return coverage.length === 0 || coverage.some((c) => !c.covers_requested_day)
}

/** „über“-Halte als kurzer Text, höchstens `max` Namen. */
export function viaText(via: readonly string[], max = 3): string {
  return via.slice(0, max).join(', ')
}

/** Teil der zweiten Zeile einer Zug-Abfahrt; `strong` wird hervorgehoben, `mobileOnly` nur am Handy gezeigt. */
export interface TrainMetaPart {
  text: string
  strong?: boolean
  mobileOnly?: boolean
}

/**
 * Zweite Zeile einer Zug-Abfahrt: Gleis (nur am Handy, am Desktop steht es
 * rechts), Zugnummer (nur, wenn sie mehr sagt als die Linie) und „über“-Halte.
 * Texte kommen fertig übersetzt vom Aufrufer.
 */
export function trainMetaParts(
  dep: { line: string; platform: string | null; train_number: string | null; via: readonly string[] },
  labels: { track: (track: string) => string; via: (stops: string) => string },
): TrainMetaPart[] {
  const parts: TrainMetaPart[] = []
  if (dep.platform) parts.push({ text: labels.track(dep.platform), strong: true, mobileOnly: true })
  if (dep.train_number && dep.train_number.replace(/\s+/g, '') !== dep.line) parts.push({ text: dep.train_number, strong: true })
  if (dep.via.length > 0) parts.push({ text: labels.via(viaText(dep.via)) })
  return parts
}

/**
 * Wann der Fahrplan einer Haltestelle neu geladen wird. Merkt sich, zu welcher
 * Haltestelle die angezeigten Daten gehören (`shown`), wann sie übernommen
 * wurden und welche Anfrage gerade läuft. Erst eine übernommene Antwort zählt
 * als geladen; eine verworfene oder fehlgeschlagene nicht.
 */
export class TimetableLoadTracker {
  private shown = 0
  private at = 0
  private pending = 0
  private readonly reloadMs: number

  constructor(reloadMs: number) {
    this.reloadMs = reloadMs
  }

  /**
   * Ob jetzt geladen werden soll. `clear: true` heißt: die angezeigten Daten
   * gehören zu einer anderen Haltestelle und müssen sofort weg.
   */
  start(stationId: number, nowMs: number): { load: boolean; clear: boolean } {
    if (this.shown === stationId && nowMs - this.at < this.reloadMs) return { load: false, clear: false }
    if (this.pending === stationId) return { load: false, clear: false }
    const clear = this.shown !== stationId
    if (clear) this.shown = 0
    this.pending = stationId
    return { load: true, clear }
  }

  /** Antwort für `stationId` wurde übernommen. */
  applied(stationId: number, nowMs: number): void {
    this.shown = stationId
    this.at = nowMs
  }

  /** Anfrage für `stationId` ist zu Ende (übernommen, verworfen oder fehlgeschlagen). */
  finished(stationId: number): void {
    if (this.pending === stationId) this.pending = 0
  }
}
