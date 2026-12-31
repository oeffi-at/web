// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'
import { noticeType } from './noticeTypes.ts'

/**
 * Ob „Betrifft mich noch“ (In-App-Bestätigung, oeffi-api ADR-0012) bei
 * dieser Meldungsart Sinn ergibt. Nur bei etwas, das unerwartet passiert
 * und sich unbemerkt erledigen kann:
 *
 * - akute Störungen: ja
 * - Aufzüge: nur bei einer Störung (`elevator_notice: "outage"`, ADR-0046),
 *   nicht bei einem Wartungstermin und nicht, wenn die API es nicht weiß
 * - Bauarbeiten, Haltestellenänderungen, geplante Meldungen/News: nein — sie
 *   sind angekündigt und laufen nach Plan, eine Bestätigung sagt nichts aus.
 *
 * Der zeitliche Zustand („Aktiv“) wird zusätzlich in
 * DisruptionConfirmationCta.svelte geprüft.
 */
export function stillAffectsApplies(
  d: Pick<Disruption, 'kind' | 'is_news' | 'is_stop_change' | 'start_time'> & Partial<Pick<Disruption, 'elevator_notice'>>,
  now: number = Date.now(),
): boolean {
  const type = noticeType(d as Disruption, now)
  if (type === 'acute') return true
  if (type === 'elevator') return d.elevator_notice === 'outage'
  return false
}
