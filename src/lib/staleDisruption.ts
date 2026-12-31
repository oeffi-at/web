// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'
import { noticeType } from '#lib/noticeTypes.js'
import { displayStatus } from '#lib/disruptionLifecycle.js'

/**
 * Störungsseiten sind indexierbar und bleiben dauerhaft erreichbar — wer über
 * eine Suchmaschine auf "71: Fahrtbehinderung Verkehrsunfall" landet, sieht
 * der Seite sonst nicht an, dass die Meldung Wochen alt ist. Ob der Hinweis
 * fällig ist, entscheidet `isStaleDisruption` in #lib/disruptionLifecycle.ts
 * (archiviert oder seit einer Woche nicht mehr vom Feed gemeldet — nie
 * anhand von `last_changed_at`); hier liegt nur die Suche nach der aktuellen
 * Entsprechung für den Hinweis-Link.
 */

function lineNames(d: Disruption): Set<string> {
  return new Set(d.impacts.map((i) => i.line).filter((l): l is string => l !== null))
}

function hasOverlap<T>(a: Set<T>, b: Set<T>): boolean {
  for (const x of a) if (b.has(x)) return true
  return false
}

/**
 * Sucht zu einer veralteten Meldung die aktuelle Entsprechung, auf die der
 * Hinweis verlinken kann: gemeinsame Linie UND derselbe UI-Meldungstyp
 * (`noticeType`) — eine laufende Baustelle ist kein Ersatz für eine
 * abgelaufene Unfallmeldung, auch wenn sie dieselbe Linie betrifft. Bei
 * mehreren Treffern gewinnt der zuletzt aktualisierte.
 */
export function findCurrentEquivalent(
  stale: Disruption,
  candidates: Disruption[],
  now: number = Date.now(),
): Disruption | null {
  const staleLines = lineNames(stale)
  if (staleLines.size === 0) return null
  const staleType = noticeType(stale, now)

  const matches = candidates.filter(
    (c) =>
      c.id !== stale.id &&
      displayStatus(c, now) !== 'ended' &&
      noticeType(c, now) === staleType &&
      hasOverlap(staleLines, lineNames(c)),
  )

  if (matches.length === 0) return null
  return matches.reduce((newest, c) =>
    Date.parse(c.last_changed_at) > Date.parse(newest.last_changed_at) ? c : newest,
  )
}
