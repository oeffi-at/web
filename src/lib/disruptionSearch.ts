// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** Nur die Felder, die die Suche liest — jede `Disruption` erfüllt das. */
interface Searchable {
  title: string
  category: { title: string; title_en?: string | null }
  impacts: ReadonlyArray<{ line: string | null }>
}

/**
 * Ob eine Meldung zum Suchtext passt: Titel, Kategorie (deutsch und englisch)
 * oder eine betroffene Linie. `shownTitle` ist der angezeigte Titel, falls er
 * vom deutschen Original abweicht (englische UI, oeffi-api ADR-0034) — das
 * Original bleibt ebenfalls durchsuchbar.
 *
 * Ohne `#lib`-Laufzeitimporte, damit `node --test` die Datei direkt lädt.
 */
export function matchesDisruptionSearch(d: Searchable, query: string, shownTitle: string = d.title): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return d.title.toLowerCase().includes(q)
    || (shownTitle !== d.title && shownTitle.toLowerCase().includes(q))
    || d.category.title.toLowerCase().includes(q)
    || (d.category.title_en?.toLowerCase().includes(q) ?? false)
    || d.impacts.some(i => i.line?.toLowerCase().includes(q))
}
