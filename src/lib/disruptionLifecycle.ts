// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'
// Relativ mit Endung, damit die node:test-Suite (test/*.test.js) das Modul
// ohne SvelteKit-Alias laden kann — wie routeMapData.ts/nearbyStations.ts.
import { noticeType } from './noticeTypes.ts'

/**
 * Einzige Stelle für den zeitlichen Lifecycle einer Meldung (oeffi-api
 * ADR-0035). Status-Chip, „Bis"-Anzeige, Abfahrtsmonitor, Filter und
 * Veraltet-Hinweis leiten alles hieraus ab — keine eigenen
 * Rechnungen aus `end_time`/`resume_time` mehr an anderen Stellen.
 *
 * Drei Begriffe, die nicht vermischt werden dürfen:
 *  - `last_changed_at`: Inhalt/Daten haben sich geändert. Kein
 *    Freshness-Signal — eine unveränderte, aber laufend weiter gemeldete
 *    Störung behält einen alten Wert.
 *  - `last_seen_at`: der Quellfeed hat die Meldung zuletzt positiv
 *    gemeldet.
 *  - „beendet": `status === 'deleted'` (persistiert) oder aus
 *    `effective_end_time` + `last_seen_at` abgeleitet, bevor der nächste
 *    Import sie wirklich beendet.
 *
 * Aufzüge sind von jeder zeitbasierten Ableitung ausgenommen: ihre
 * `start_time`/`end_time` sind der nächste Wartungstermin der Wiener
 * Linien, nicht der Ausfallzeitraum (siehe ElevatorBody.svelte).
 */

/**
 * Drei Anzeigezustände für StatusChip.svelte — bewusst weniger differenziert
 * als die Mockups ("Gesperrt"/"Eingeschränkt"/"Abgeschlossen"): eine
 * Schwere-/Auswirkungsdimension gibt es in der API nicht.
 */
export type DisplayStatus = 'active' | 'planned' | 'ended'

/**
 * Akute Meldungen, die der Feed so lange nicht mehr bestätigt hat, gelten als
 * beendet und veraltet — gemessen an `last_seen_at`, nie an
 * `last_changed_at`. Muss `SILENCE_THRESHOLD_DAYS` in oeffi-api
 * (`lifecycle-sql.ts`) entsprechen, sonst weicht der Archivfilter
 * `lifecycle=ended` von der Anzeige ab.
 */
export const STALE_SILENCE_MS = 7 * 86_400_000

/**
 * Nutzerseitiges „Bis" und Lifecycle-Ende: `effective_end_time` aus der API
 * (Wiederaufnahme vor Ende, erst bekannt wenn jedes aktuelle Gruppenmitglied
 * eines hat). Für Aufzüge immer `null` — deren Wartungstermin zeigt
 * ElevatorBody.svelte eigens beschriftet an.
 */
export function effectiveEnd(d: Disruption): string | null {
  if (d.kind === 'elevator') return null
  return d.effective_end_time ?? null
}

/** Akute Meldung ohne Feed-Bestätigung seit STALE_SILENCE_MS. Ohne `last_seen_at` nie (kein False Positive). */
function isSilent(d: Disruption, now: number): boolean {
  if (d.status !== 'active') return false
  if (noticeType(d, now) !== 'acute') return false
  if (!d.last_seen_at) return false
  return Date.parse(d.last_seen_at) < now - STALE_SILENCE_MS
}

/**
 * Reihenfolge ist Absicht:
 *  1. gelöscht → beendet
 *  2. Aufzug → aktiv (keine Ableitung aus dem Wartungsfenster)
 *  3. tatsächlicher Start in der Zukunft → geplant
 *  4. effektives Ende vorbei und keine Feed-Bestätigung danach → beendet.
 *     Eine spätere Bestätigung ist stärker als die frühere Endprognose:
 *     zuletzt 12:00 gesehen, Ende 12:02, jetzt 12:03 → beendet; meldet der
 *     Import um 12:05 sie weiter, ist sie wieder aktiv.
 *  5. akute Meldung seit STALE_SILENCE_MS nicht mehr gemeldet → beendet
 *     (damit „veraltet" nie neben „Aktiv" steht)
 *  6. sonst aktiv
 *
 * Serverseitig gespiegelt als `lifecycle=active|planned|ended` (ODER-Liste,
 * oeffi-api `lifecycleStatusPredicate`) — Änderungen hier dort nachziehen.
 *
 * @param now Injizierbar für Tests; Default ist der echte Zeitpunkt.
 */
export function displayStatus(d: Disruption, now: number = Date.now()): DisplayStatus {
  if (d.status === 'deleted') return 'ended'
  if (d.kind === 'elevator') return 'active'
  if (d.start_time && Date.parse(d.start_time) > now) return 'planned'
  const end = effectiveEnd(d)
  if (end) {
    const endMs = Date.parse(end)
    const seenAfterEnd = d.last_seen_at != null && Date.parse(d.last_seen_at) > endMs
    if (endMs <= now && !seenAfterEnd) return 'ended'
  }
  if (isSilent(d, now)) return 'ended'
  return 'active'
}

/**
 * Status-Dimension der Listenfilter (Startseite, Karte): ohne Auswahl zeigen
 * die aktuellen Ansichten nur, was noch läuft oder geplant ist — eine
 * effektiv beendete Meldung, die die Datenbank bis zum nächsten Import noch
 * als `active` führt, verschwindet sofort (oeffi-api ADR-0035). Wer „Beendet"
 * ausdrücklich wählt, sieht sie.
 *
 * @param now Injizierbar für Tests; Default ist der echte Zeitpunkt.
 */
export function matchesStatusFilter(
  d: Disruption,
  selected: ReadonlySet<DisplayStatus>,
  now: number = Date.now(),
): boolean {
  const status = displayStatus(d, now)
  return selected.size === 0 ? status !== 'ended' : selected.has(status)
}

/**
 * Ob der Hinweis „Diese Meldung ist nicht mehr aktuell" fällig ist:
 * archiviert (`deleted`) oder als akute Meldung seit STALE_SILENCE_MS nicht
 * mehr vom Feed gemeldet. Das bloße Überschreiten von `effective_end_time`
 * macht eine Meldung beendet, aber nicht veraltet — der Hinweis erscheint
 * erst, wenn der Import sie wirklich beendet hat. Impliziert immer
 * `displayStatus(d) === 'ended'`.
 *
 * @param now Injizierbar für Tests; Default ist der echte Zeitpunkt.
 */
export function isStaleDisruption(d: Disruption, now: number = Date.now()): boolean {
  return d.status === 'deleted' || isSilent(d, now)
}

/**
 * Aufteilung der Meldungen an einer Haltestelle (StationMonitor.svelte):
 * „jetzt relevant", „später geplant" und die Warnhinweise je Linie. Effektiv
 * beendete Meldungen erscheinen nirgends — auch wenn die Datenbank sie bis
 * zum nächsten Import noch als `active` führt.
 */
export function monitorAlertBuckets(
  alerts: Disruption[],
  now: number = Date.now()
): { nowRelevant: Disruption[]; laterPlanned: Disruption[]; byLine: Map<string, Disruption[]> } {
  const nowRelevant: Disruption[] = []
  const laterPlanned: Disruption[] = []
  const byLine = new Map<string, Disruption[]>()
  for (const d of alerts) {
    const status = displayStatus(d, now)
    if (status === 'ended') continue
    ;(status === 'planned' ? laterPlanned : nowRelevant).push(d)
    for (const impact of d.impacts) {
      if (!impact.line) continue
      const list = byLine.get(impact.line) ?? []
      if (!list.includes(d)) list.push(d)
      byLine.set(impact.line, list)
    }
  }
  return { nowRelevant, laterPlanned, byLine }
}
