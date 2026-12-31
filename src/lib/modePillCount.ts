// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { noticeType } from './noticeTypes.ts'
import { isStopNotice } from './stopNotices.ts'
import type { Disruption } from './types/index.ts'

/**
 * Ob eine Meldung an den Verkehrsmittel-Pills der Startseite mitzählt: nur,
 * was gerade den Betrieb betrifft — akute Störungen und Haltestellenhinweise.
 * Aufzüge, Bauarbeiten, Haltestellenänderungen und Ankündigungen zählen
 * nicht; mit ihnen stand an der U-Bahn-Pill „46", obwohl kaum eine Störung
 * dahinter war.
 *
 * Mit relativen Importen, damit `node --test` die Datei direkt lädt.
 */
export function countsOnModePill(d: Disruption, now: number = Date.now()): boolean {
  return isStopNotice(d) || noticeType(d, now) === 'acute'
}
