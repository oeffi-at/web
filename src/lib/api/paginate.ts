// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

export interface PageResult<T> {
  items: T[]
  totalPages: number
}

export interface FetchAllPagesOptions {
  /** Harte Obergrenze für die Seitenzahl, unabhängig von `totalPages` der Antwort. */
  maxPages: number
  /** Höchstens so viele Seiten gleichzeitig (ab Seite 2). */
  concurrency: number
}

/**
 * Lädt alle Seiten einer paginierten Liste: Seite 1 zuerst (liefert
 * `totalPages`), die übrigen Seiten danach mit begrenzter Parallelität.
 * Das Ergebnis steht in Seitenreihenfolge. Schlägt eine Seite fehl, wird die
 * erste Ausnahme geworfen und keine weitere Seite mehr gestartet (kein
 * stilles Teilergebnis).
 */
export async function fetchAllPages<T>(
  fetchPage: (page: number) => Promise<PageResult<T>>,
  { maxPages, concurrency }: FetchAllPagesOptions
): Promise<T[]> {
  const first = await fetchPage(1)
  const lastPage = Math.min(first.totalPages, maxPages)
  if (first.items.length === 0 || lastPage <= 1) return first.items

  const pages: T[][] = new Array(lastPage - 1)
  let next = 2
  let failed = false

  async function worker(): Promise<void> {
    while (!failed && next <= lastPage) {
      const page = next++
      try {
        pages[page - 2] = (await fetchPage(page)).items
      } catch (e) {
        failed = true
        throw e
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, lastPage - 1) }, worker)
  await Promise.all(workers)
  return first.items.concat(...pages)
}
