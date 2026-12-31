// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { isCampaign } from './campaigns.ts'
import { displayStatus } from './disruptionLifecycle.ts'
import { noticeType, type NoticeType } from './noticeTypes.ts'
import { isAttachedStopNotice } from './stopNotices.ts'
import type { Disruption } from '#lib/types/index.js'

/**
 * Betreiberseiten: reine Hilfen für /betreiber und
 * /betreiber/[slug], ohne Svelte, damit Tests sie direkt prüfen.
 */

/** Offizielle Website je Betreiber-Slug (oeffi-api GET /v1/operators). Unbekannte Betreiber haben keinen Link. */
export const OPERATOR_WEBSITES: Readonly<Record<string, string>> = {
  'wiener-linien': 'https://www.wienerlinien.at',
  oebb: 'https://www.oebb.at',
}

export function operatorPath(slug: string): string {
  return `/betreiber/${encodeURIComponent(slug)}`
}

export interface OperatorCounts {
  /** Alle laufenden oder geplanten Meldungen ohne Aktionstexte (ADR-0050). */
  total: number
  /** Davon akute Störungen, die gerade laufen — ohne Haltestellenhinweise, wie der rote Block der Seite. */
  acute: number
  /** Je Meldungsart, in Anzeigereihenfolge der Statistik, ohne Nullwerte. */
  byType: { type: NoticeType; count: number }[]
}

const TYPE_ORDER: readonly NoticeType[] = ['acute', 'construction', 'elevator', 'stop_change', 'planned']

/** Zählt die Meldungen eines Betreibers für Kopf und Übersicht. Aktionstexte zählen nicht (wie Statistik und Feeds). */
export function operatorCounts(list: readonly Disruption[], now: number = Date.now()): OperatorCounts {
  const relevant = list.filter((d) => !isCampaign(d))
  const counts = new Map<NoticeType, number>()
  let acute = 0
  for (const d of relevant) {
    const type = noticeType(d, now)
    counts.set(type, (counts.get(type) ?? 0) + 1)
    if (type === 'acute' && displayStatus(d, now) === 'active' && !isAttachedStopNotice(d, now)) acute++
  }
  return {
    total: relevant.length,
    acute,
    byType: TYPE_ORDER.filter((type) => counts.has(type)).map((type) => ({ type, count: counts.get(type)! })),
  }
}
