// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Gemeinsame Helfer der Stile mit Uhrzeiten (Bahnhof, Flughafen). Ohne
 * `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt laden kann.
 */

/**
 * Punkt vor der Abfahrt wie an den Bahnhofstafeln: gelb bei Abfahrt in
 * höchstens 2 Minuten, grün in höchstens 5, sonst keiner. Den weißen Punkt
 * („Zug bereitgestellt") gibt es mangels Daten nicht.
 */
export function bahnhofDot(countdown: number): 'soon' | 'near' | null {
  if (countdown <= 2) return 'soon'
  if (countdown <= 5) return 'near'
  return null
}

const CLOCK_SECONDS = new Intl.DateTimeFormat('de-AT', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Europe/Vienna',
})

/** Uhrzeit Wien mit Sekunden, „HH:MM:SS". */
export function viennaClockSeconds(now: Date = new Date()): string {
  return CLOCK_SECONDS.format(now)
}
