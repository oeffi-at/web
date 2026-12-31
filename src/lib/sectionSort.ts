// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'
import type { NoticeType } from '#lib/noticeTypes.js'

/**
 * Sortierung INNERHALB einer Meldungsart-Gruppe — je Gruppe eine eigene
 * Regel ("Geplant" braucht eine andere Sortierung als
 * "Akut"). Die Gruppenreihenfolge selbst (akut zuerst, Geplant zuletzt)
 * kommt aus `#lib/noticeGroups.js`. Geteilt zwischen Startseite und Karte,
 * beide gruppieren dieselbe gefilterte Liste nach Meldungsart (Mockup 1/6).
 */
function byRecency(a: Disruption, b: Disruption): number {
  return Date.parse(b.last_changed_at) - Date.parse(a.last_changed_at)
}
/** Kein bekannter Beginn sortiert zuletzt statt zufällig (Date.parse(null) wäre NaN). */
function byStartAsc(a: Disruption, b: Disruption): number {
  if (!a.start_time && !b.start_time) return 0
  if (!a.start_time) return 1
  if (!b.start_time) return -1
  return Date.parse(a.start_time) - Date.parse(b.start_time)
}
function isFutureStart(d: Disruption): boolean {
  return !!d.start_time && Date.parse(d.start_time) > Date.now()
}
/** Laufende Bauarbeiten zuerst (neueste zuerst), erst danach kommende (nächster Beginn zuerst). */
function byConstructionPriority(a: Disruption, b: Disruption): number {
  const aFuture = isFutureStart(a)
  const bFuture = isFutureStart(b)
  if (aFuture !== bFuture) return aFuture ? 1 : -1
  return aFuture ? byStartAsc(a, b) : byRecency(a, b)
}
// Aufzüge: "aktuelle Ausfälle zuerst" lässt sich aus den Daten nicht
// ableiten — der Feed listet ausschließlich aktive Ausfälle, und
// start_time/end_time sind der nächste Wartungstermin, nicht der
// Ausfallbeginn (siehe ElevatorBody.svelte). Nächster Reparaturtermin
// zuerst ist die nächstliegende sinnvolle Lesart.
export const SECTION_COMPARATORS: Partial<Record<NoticeType, (a: Disruption, b: Disruption) => number>> = {
  acute: byRecency,
  construction: byConstructionPriority,
  elevator: byStartAsc,
  stop_change: byRecency,
  planned: byStartAsc,
}
