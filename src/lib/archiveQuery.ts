// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { DisplayStatus } from './disruptionLifecycle.ts'
import type { DatePreset } from './stores/app.svelte.ts'

/**
 * Archiv-Anfrage aus der Status-Mehrfachauswahl und dem Zeitraum. Rein, damit
 * die node:test-Suite jede Kombination prüfen kann (test/archive-query.test.js).
 *
 * Status und Zeitraum sind zwei getrennte Filter: `lifecycle` (oeffi-api
 * ADR-0035) filtert serverseitig vor der Pagination nach genau der
 * Anzeigeregel von disruptionLifecycle.ts#displayStatus, `to` ist die obere
 * Schranke für `start_time` — und würde geplante Meldungen abschneiden.
 */

/** Reihenfolge der API-Werte; `lifecycle` ist eine ODER-verknüpfte Liste. */
const LIFECYCLE_ORDER = ['active', 'planned', 'ended'] as const satisfies readonly DisplayStatus[]

/** Keine oder alle drei gewählt → kein Statusfilter (Archiv-Default). */
export function archiveLifecycle(selected: ReadonlySet<DisplayStatus>): string | undefined {
  const values = LIFECYCLE_ORDER.filter(s => selected.has(s))
  return values.length === 0 || values.length === LIFECYCLE_ORDER.length ? undefined : values.join(',')
}

/**
 * Presets ("Heute", "Letzte N Tage") enden immer heute (setDatePreset) und
 * meinen "bis jetzt", kein vom Nutzer gewähltes Enddatum. Eine Änderung im
 * Kalender markiert `datePreset` ausdrücklich als `custom`
 * (presetAfterCalendarChange); der Abgleich mit heute fängt zusätzlich ein
 * Preset aus einer an einem früheren Tag geteilten URL ab.
 */
export function isPresetRange(datePreset: DatePreset | null, dateTo: string | null, todayKey: string): boolean {
  return datePreset !== null && datePreset !== 'custom' && dateTo === todayKey
}

/**
 * `to` der Archiv-Anfrage:
 *  - ein vom Nutzer gewähltes Enddatum (`customEnd`, Ende jenes Tages) gilt immer;
 *  - sonst das implizite "jetzt" — nur, solange "Geplant" nicht gewählt ist.
 *    Das ist der bisherige Archiv-Default; bei nur Aktiv/Beendet schließt der
 *    Statusfilter künftige Starts ohnehin aus.
 *  - mit "Geplant" ohne eigenes Enddatum: keine Schranke, sonst fände der
 *    Filter genau die Meldungen mit künftigem Start nie.
 */
export function archiveUpperBound(
  selected: ReadonlySet<DisplayStatus>,
  customEnd: string | undefined,
  now: Date,
): string | undefined {
  if (customEnd) return customEnd
  return selected.has('planned') ? undefined : now.toISOString()
}

/**
 * `datePreset` nach einer Änderung im RangeCalendar: jede Auswahl, die vom
 * aktuellen Zeitraum abweicht, ist ein eigener Zeitraum (`custom`) — auch
 * wenn das Ende weiterhin heute ist. Meldet der Kalender genau den bereits
 * gesetzten Zeitraum zurück (z. B. nach einem Preset-Klick), bleibt das Preset.
 */
export function presetAfterCalendarChange(
  datePreset: DatePreset | null,
  current: { from: string | null; to: string | null },
  next: { from: string | null; to: string | null },
): DatePreset | null {
  return next.from === current.from && next.to === current.to ? datePreset : 'custom'
}

/** Rollierende Vergangenheits-Presets: sie meinen "von … bis jetzt". */
const PAST_PRESETS = ['today', '24h', '7d', '30d', '90d'] as const satisfies readonly DatePreset[]

export function isPastPreset(preset: DatePreset | null): boolean {
  return (PAST_PRESETS as readonly (DatePreset | null)[]).includes(preset)
}

/**
 * Mit "Geplant" gibt es keine ehrliche Vergangenheits-Schnellwahl: "Letzte 7
 * Tage" bräuchte to=jetzt, und das schlösse genau die künftigen Starts aus;
 * ohne to wäre die Beschriftung falsch. Darum bietet das Archiv diese Presets
 * dann gar nicht an — ein eigener Kalenderzeitraum (`custom`) bleibt möglich.
 */
export function offersPastPresets(selected: ReadonlySet<DisplayStatus>): boolean {
  return !selected.has('planned')
}

/**
 * Wird "Geplant" gewählt, während ein Vergangenheits-Preset aktiv ist (auch
 * aus einer geteilten URL), setzt das Archiv den Zeitraum sichtbar auf "Alle"
 * zurück. Ein bewusst gewählter `custom`-Zeitraum bleibt; beim Abwählen von
 * "Geplant" wird nichts wiederhergestellt.
 */
export function clearsRangeForPlanned(selected: ReadonlySet<DisplayStatus>, datePreset: DatePreset | null): boolean {
  return selected.has('planned') && isPastPreset(datePreset)
}
