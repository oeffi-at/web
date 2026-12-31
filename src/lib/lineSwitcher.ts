// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Sichtbare Linien eines Schalters mit Überlauf: die ersten `max` in
 * Reihenfolge, die gewählte Linie ersetzt notfalls die letzte sichtbare —
 * sie darf nie hinter „+N" verschwinden.
 */
export function visibleSwitcherLines(sorted: readonly string[], selected: string | null, max: number): string[] {
  const head = sorted.slice(0, max)
  if (selected == null || head.includes(selected) || !sorted.includes(selected) || max < 1) return head
  return [...head.slice(0, max - 1), selected]
}
