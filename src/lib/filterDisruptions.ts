// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Disruption } from '#lib/types/index.js'
import type { ModeBucket } from '#lib/lineModes.js'
import type { NoticeType } from '#lib/noticeTypes.js'
import { noticeType } from '#lib/noticeTypes.js'
import { matchesStatusFilter } from '#lib/disruptionLifecycle.js'
import type { StatusFilter } from '#lib/stores/app.svelte.js'
import { localDateKey } from '#lib/localDateKey.js'

export interface FilterState {
  selectedModes: Set<ModeBucket>
  selectedLines: Set<string>
  selectedCats: Set<number>
  selectedNoticeTypes: Set<NoticeType>
  selectedStatus: Set<StatusFilter>
  dateFrom: string | null
  dateTo: string | null
}

/** Zeitliche Referenz für den Zeitraum-Filter: bei planbaren Meldungsarten
    (Bauarbeiten/Aufzug/Geplant) der Beginn, sonst der letzte
    Änderungszeitpunkt — dieselbe Unterscheidung wie bei der
    Abschnitts-Sortierung auf der Startseite (siehe dort
    `SECTION_COMPARATORS`: byStartAsc/byConstructionPriority vs. byRecency). */
const START_BASED_TYPES: ReadonlySet<NoticeType> = new Set(['construction', 'elevator', 'planned'])
function dateReference(d: Disruption): string | null {
  return (START_BASED_TYPES.has(noticeType(d)) ? d.start_time : d.last_changed_at) ?? null
}

/**
 * Gemeinsame Filterlogik für Liste (Aktuell) und Karte, damit beide exakt
 * dieselben Meldungen zeigen. Alle Dimensionen sind unabhängig
 * UND-verknüpft, innerhalb jeder Dimension gilt ODER (leeres Set = kein
 * Filter). `selectedModes` braucht die Linie-zu-Fahrzeugtyp-Zuordnung von
 * außen, da `impacts` nur Linien-Namen trägt, keinen Modus.
 */
export function filterDisruptions(
  items: Disruption[],
  state: FilterState,
  lineModeByName: Map<string, ModeBucket>,
): Disruption[] {
  return items.filter(d => {
    // Ohne Statusauswahl nur Laufendes/Geplantes (matchesStatusFilter,
    // ADR-0035). Zulässig, weil die Startseite alle aktiven Seiten vollständig
    // lädt — kein Nachfilter einer paginierten Antwort.
    if (!matchesStatusFilter(d, state.selectedStatus)) return false
    if (state.selectedModes.size > 0) {
      const lines = d.impacts.map(i => i.line).filter((l): l is string => l !== null)
      const buckets = lines
        .map(l => lineModeByName.get(l))
        .filter((b): b is ModeBucket => b !== undefined)
      if (!buckets.some(b => state.selectedModes.has(b))) return false
    }
    if (state.selectedLines.size > 0) {
      const lines = d.impacts.map(i => i.line).filter((l): l is string => l !== null)
      if (!lines.some(l => state.selectedLines.has(l))) return false
    }
    // Ueber die id, nicht ueber `category.title`: der Titel ist freier
    // Anzeigetext und wird in der URL als kommaseparierte Liste gefuehrt —
    // ein Titel mit Komma zerfiel dort in zwei Schluessel, die nichts mehr
    // trafen, und der geteilte Link verlor den Filter stillschweigend.
    if (state.selectedCats.size > 0 && !state.selectedCats.has(d.category_id)) return false
    if (state.selectedNoticeTypes.size > 0 && !state.selectedNoticeTypes.has(noticeType(d))) return false
    if (state.dateFrom || state.dateTo) {
      const ref = dateReference(d)
      if (!ref) return false
      const day = localDateKey(new Date(ref))
      if (state.dateFrom && day < state.dateFrom) return false
      if (state.dateTo && day > state.dateTo) return false
    }
    return true
  })
}

/**
 * Facetten-Zähler für die Fahrzeugtyp-Pills: wendet alle *anderen*
 * Dimensionen aus `state` an (nicht `selectedModes` selbst) und zählt, wie
 * viele Treffer jeder Fahrzeugtyp einbringen würde — beantwortet so "wie
 * viele bekomme ich, wenn ich das wähle" unter den sonst aktiven Filtern,
 * statt einer globalen, kontextlosen Zahl, die der gefilterten
 * Trefferliste darunter widerspräche.
 */
export function countByMode(
  items: Disruption[],
  state: FilterState,
  lineModeByName: Map<string, ModeBucket>,
  /** Welche Meldungen überhaupt zählen. Default: alle. */
  countable: (d: Disruption) => boolean = () => true,
): Partial<Record<ModeBucket, number>> {
  const base = filterDisruptions(items, { ...state, selectedModes: new Set() }, lineModeByName)
  const counts: Partial<Record<ModeBucket, number>> = {}
  for (const d of base) {
    if (!countable(d)) continue
    const lines = d.impacts.map(i => i.line).filter((l): l is string => l !== null)
    const buckets = new Set(lines.map(l => lineModeByName.get(l)).filter((b): b is ModeBucket => b !== undefined))
    for (const b of buckets) counts[b] = (counts[b] ?? 0) + 1
  }
  return counts
}
