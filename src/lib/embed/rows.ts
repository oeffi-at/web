// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Bereitet Abfahrten und Meldungen für die Einbett-Anzeigen in ein
 * gemeinsames Zeilenmodell auf, damit jeder Stil (öffi, modern, Bim, U-Bahn)
 * dieselben Daten zeigt und nur die Darstellung wechselt.
 *
 * Ohne `#lib`-Laufzeitimporte (nur Typen), damit `node --test` die Datei
 * direkt laden kann.
 */
import type { MonitorPlatform } from '#lib/api/monitor.js'
import { timetableClock, timetableKey, upcomingTimetable } from '../timetable.ts'

export interface BoardRow {
  key: string
  /** Liniennamen (Abfahrt: genau einer; Meldung: alle betroffenen). */
  lines: string[]
  /** Fahrtziel bzw. Meldungstitel. */
  text: string
  /** Countdown in Minuten, nächste zuerst; leer bei Meldungen. */
  times: number[]
  /** Fahrtziel je Eintrag in `times` (Kurzführungen können abweichen); sonst `[text]`. */
  destinations: string[]
  barrierFree: boolean
  /** Barrierefrei je Eintrag in `times`. */
  barrierFrees: boolean[]
  /**
   * Klimatisiert je Eintrag in `times` — nur bei `air_conditioned === true`;
   * `null` („Quelle sagt nichts") wird nie als „nicht klimatisiert" gezeigt.
   */
  airConditioneds: boolean[]
  /** Gleis/Steig laut Wiener Linien (U-Bahn: „1"/„2"), sonst `null`. */
  platform: string | null
  /** Für diese Linie liegt eine aktuelle Störungsmeldung vor. */
  alert: boolean
  /** Ziel auf öffi.at (relativer Pfad) oder `null`. */
  href: string | null
}

/**
 * Felder einer Meldungszeile (Störungs-Embed), die nur Abfahrten haben:
 * keine Zeiten, nie barrierefrei oder klimatisiert markiert, kein Gleis.
 * Zentral statt in der Route, damit es testbar ist.
 */
export const NOTICE_ROW_FIELDS = {
  times: [],
  destinations: [],
  barrierFree: false,
  barrierFrees: [],
  airConditioneds: [],
  platform: null,
} as const satisfies Pick<
  BoardRow,
  'times' | 'destinations' | 'barrierFree' | 'barrierFrees' | 'airConditioneds' | 'platform'
>

export function matchesLineFilter(line: string, filter: readonly string[]): boolean {
  return filter.length === 0 || filter.includes(line.trim().toUpperCase())
}

function departureTime(d: MonitorPlatform['departures'][number]): number {
  return new Date(d.time_real ?? d.time_planned).getTime()
}

interface RowContext {
  lines: readonly string[]
  /** Liniennamen mit aktueller Meldung an dieser Haltestelle. */
  alertLines: ReadonlySet<string>
  href: string | null
}

/**
 * Eine Zeile je Steig (Linie + Richtung) mit allen Countdowns — wie die
 * modernen Bahnsteiganzeiger („U1 Leopoldau 3 · 8"). Sortiert nach der
 * tatsächlich nächsten Abfahrt, Steige ohne Live-Daten entfallen.
 */
export function platformRows(platforms: readonly MonitorPlatform[], ctx: RowContext): BoardRow[] {
  return platforms
    .filter((p) => p.departures.length > 0 && matchesLineFilter(p.line_name, ctx.lines))
    .sort((a, b) => departureTime(a.departures[0]) - departureTime(b.departures[0]))
    .map((p) => ({
      key: `p${p.id}`,
      lines: [p.line_name],
      text: p.departures[0].towards,
      times: p.departures.map((d) => d.countdown),
      destinations: p.departures.map((d) => d.towards),
      barrierFree: p.departures[0].barrier_free,
      barrierFrees: p.departures.map((d) => d.barrier_free),
      airConditioneds: p.departures.map((d) => d.air_conditioned === true),
      platform: p.platform_label,
      alert: ctx.alertLines.has(p.line_name),
      href: ctx.href,
    }))
}

/**
 * Eine Abfahrt als eigene Zeile — für die Stile nach dem Vorbild von
 * Bahnhofs- und Flughafentafeln, die Uhrzeiten statt Countdowns zeigen.
 */
export interface BoardDeparture {
  key: string
  line: string
  destination: string
  /**
   * Abfahrtszeit Wien als „HH:MM": die tatsächliche (`time_real`); nur ohne
   * Echtzeit die geplante, dann ist `scheduledOnly` gesetzt. Bewusst nur
   * eine Zeit: Bei U-Bahn und Bim kennt niemand die Planzeit, eine Spalte
   * „Erwartet" wäre fast immer befüllt und ohne Aussage (Entscheidung
   * 2026-12-13).
   */
  time: string
  scheduledOnly: boolean
  /** Countdown in Minuten laut Wiener Linien (0 = fährt ein). */
  countdown: number
  /** Steig laut Wiener Linien („1", „A", „F3"), sonst `null`. */
  platform: string | null
  barrierFree: boolean
  /** Nur bei `air_conditioned === true`. */
  airConditioned: boolean
  /** Für diese Linie liegt eine aktuelle Störungsmeldung vor. */
  alert: boolean
  /** Zeile aus dem Soll-Fahrplan der ÖBB (Namensnennung in der Fußzeile nötig). */
  fromTimetable?: boolean
  /** Nur Züge der ÖBB (Soll-Fahrplan): Zugnummer, wenn sie mehr sagt als die Linie. */
  trainNumber?: string | null
  /** Nur Züge der ÖBB: die nächsten Halte („über …“), ohne Zielhalt. */
  via?: readonly string[]
}

/** Geplante Zugabfahrt aus `GET /v1/stations/{id}/timetable` (Teilmenge des API-Typs). */
export interface TrainDepartureLike {
  time_planned: string
  line: string
  operator: string
  towards: string
  platform?: string | null
  train_number?: string | null
  via?: readonly string[]
}

const VIENNA_TIME = new Intl.DateTimeFormat('de-AT', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Europe/Vienna',
})

/** Uhrzeit Wien „HH:MM" eines ISO-Zeitstempels. */
export function viennaTime(iso: string): string {
  return VIENNA_TIME.format(new Date(iso))
}

/**
 * Alle Abfahrten der Haltestelle einzeln, chronologisch nach der
 * tatsächlichen Abfahrt (wie platformRows ohne Live-Zeit: nach Plan).
 * Gleich späte Abfahrten bleiben in Feed-Reihenfolge.
 */
export function departureRows(platforms: readonly MonitorPlatform[], ctx: Omit<RowContext, 'href'>): BoardDeparture[] {
  return sortedRows(liveEntries(platforms, ctx))
}

/**
 * Wie departureRows, zusätzlich mit den Zügen der ÖBB aus dem Soll-Fahrplan,
 * in einer gemeinsamen Zeitfolge. Züge sind immer „laut Fahrplan“ (keine
 * Echtzeit), tragen Zugnummer und „über“-Halte; schon abgefahrene (mehr als
 * eine Minute) fallen weg. Der Linienfilter gilt auch für Züge.
 */
export function departureRowsWithTrains(
  platforms: readonly MonitorPlatform[],
  trains: readonly TrainDepartureLike[],
  nowMs: number,
  ctx: Omit<RowContext, 'href'>,
): BoardDeparture[] {
  return sortedRows([...liveEntries(platforms, ctx), ...trainEntries(trains, nowMs, ctx)])
}

type Entry = { at: number; row: BoardDeparture }

function sortedRows(entries: Entry[]): BoardDeparture[] {
  // Array.prototype.sort ist stabil: gleich späte Abfahrten bleiben in Einfüge-Reihenfolge.
  return entries.sort((a, b) => a.at - b.at).map((e) => e.row)
}

function liveEntries(platforms: readonly MonitorPlatform[], ctx: Omit<RowContext, 'href'>): Entry[] {
  const rows: Entry[] = []
  for (const p of platforms) {
    if (!matchesLineFilter(p.line_name, ctx.lines)) continue
    p.departures.forEach((d, i) => {
      rows.push({
        at: departureTime(d),
        row: {
          key: `d${p.id}-${i}`,
          line: p.line_name,
          destination: d.towards,
          time: viennaTime(d.time_real ?? d.time_planned),
          scheduledOnly: d.time_real === null,
          countdown: d.countdown,
          platform: p.platform_label,
          barrierFree: d.barrier_free,
          airConditioned: d.air_conditioned === true,
          alert: ctx.alertLines.has(p.line_name),
        },
      })
    })
  }
  return rows
}

function trainEntries(trains: readonly TrainDepartureLike[], nowMs: number, ctx: Omit<RowContext, 'href'>): Entry[] {
  return upcomingTimetable(trains, nowMs)
    .filter((d) => matchesLineFilter(d.line, ctx.lines))
    .map((d) => {
      const at = Date.parse(d.time_planned)
      const train = d.train_number?.trim() || null
      return {
        at,
        row: {
          key: `t${timetableKey(d)}`,
          line: d.line,
          destination: d.towards,
          time: timetableClock(d.time_planned),
          scheduledOnly: true,
          countdown: Math.max(0, Math.floor((at - nowMs) / 60_000)),
          platform: d.platform ?? null,
          barrierFree: false,
          airConditioned: false,
          alert: ctx.alertLines.has(d.line),
          // „S 1“ bei Linie S1 sagt nichts Neues.
          trainNumber: train && train.replace(/\s+/g, '') !== d.line.replace(/\s+/g, '') ? train : null,
          via: d.via ?? [],
          fromTimetable: true,
        },
      }
    })
}

/** Betroffene Linien einer Meldung, ohne Dubletten, in Feed-Reihenfolge. */
export function impactLines(impacts: readonly { line: string | null }[]): string[] {
  return [...new Set(impacts.map((i) => i.line).filter((l): l is string => !!l))]
}

// Liegt in #lib/linePrefix.ts, weil auch die Meldungslisten der Seite es nutzen.
export { stripLinePrefix } from '../linePrefix.ts'

/**
 * Auf U1–U4 kennzeichnen die Bahnsteiganzeiger barrierefreie Züge (V- und
 * X-Wagen, mit Klapprampen) mit einem Unterstrich vor den Minuten; die U6
 * fährt durchgehend niederflurig und hat keine Kennzeichnung.
 */
export function marksBarrierFree(line: string): boolean {
  return /^U[1-4]$/.test(line)
}

/** Minutenfeld der U-Bahn-Anzeiger: „*" fährt ein, sonst rechtsbündig, optional mit „_" davor („_ 3", „_11"). */
export function ubahnCountdown(minutes: number, barrierFree: boolean): string {
  if (minutes <= 0) return '*'
  return (barrierFree ? '_' : ' ') + String(minutes).padStart(2, ' ')
}

/** Eine Störungsmeldung für Laufschrift/Infozeile, mit den betroffenen Linien. */
export interface BoardAlert {
  text: string
  lines: string[]
}
