// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageLoad } from './$types'
import { fetchOperators } from '#lib/api/operators.js'
import { fetchAllDisruptionPages, fetchLines } from '#lib/api/disruptions.js'
import { hasLinePage } from '#lib/linePage.js'
import { operatorCounts, type OperatorCounts } from '#lib/operatorPage.js'

// Dynamisch wie /linien: Meldungen und Linien ändern sich laufend.
export const prerender = false

export interface OperatorOverviewItem {
  slug: string
  name: string
  counts: OperatorCounts | null
  lineCount: number | null
}

export const load: PageLoad = async () => {
  // Übersicht ohne error(503): fehlt die Betreiberliste, zeigt die Seite einen Hinweis.
  let operators: Awaited<ReturnType<typeof fetchOperators>> = []
  try {
    operators = (await fetchOperators()).filter((o) => o.active)
  } catch (e) {
    console.error('fetchOperators failed:', e)
  }
  // Je Betreiber Zähler und Linienzahl; ein Teilfehler blendet nur diese Zahl aus.
  const items: OperatorOverviewItem[] = await Promise.all(
    operators.map(async (o) => {
      const [disruptions, lines] = await Promise.all([
        fetchAllDisruptionPages({ status: 'active', lifecycle: 'current', operator: o.slug })
          .then((r) => r.disruptions)
          .catch((e) => (console.error('operator disruptions failed:', e), null)),
        fetchLines(fetch, { operator: o.slug }).catch((e) => (console.error('operator lines failed:', e), null)),
      ])
      return {
        slug: o.slug,
        name: o.name,
        counts: disruptions ? operatorCounts(disruptions) : null,
        lineCount: lines ? lines.filter(hasLinePage).length : null,
      }
    }),
  )
  items.sort((a, b) => a.name.localeCompare(b.name, 'de'))
  return { operators: items }
}
