// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageLoad } from './$types'
import { error } from '@sveltejs/kit'
import { fetchOperators } from '#lib/api/operators.js'
import { fetchAllDisruptionPages, fetchDisruptionStats, fetchLines, type DisruptionStatsResponse } from '#lib/api/disruptions.js'

// Dynamisch wie /linie/[slug]: Meldungen ändern sich laufend.
export const prerender = false

const STATS_DAYS = 30

export const load: PageLoad = async ({ params }) => {
  let operators
  try {
    operators = await fetchOperators()
  } catch (e) {
    // Ein Abrufproblem ist kein „gibt es nicht“ (wie /linie/[slug]).
    console.error('fetchOperators failed:', e)
    error(503, 'operator_fetch_failed')
  }
  const operator = operators.find((o) => o.slug === params.slug)
  if (!operator) error(404)

  // Stats auf die Minute gerundet, damit Aufrufe denselben API-Cache treffen (wie statsQuery.ts).
  const to = new Date(Math.floor(Date.now() / 60_000) * 60_000)
  const from = new Date(to.getTime() - STATS_DAYS * 24 * 60 * 60 * 1000)

  // Meldungen sind der Kern der Seite: Fehler → 503. Linien und Statistik degradieren still.
  const [disruptions, lines, stats] = await Promise.all([
    fetchAllDisruptionPages({ status: 'active', lifecycle: 'current', operator: operator.slug })
      .then((r) => r.disruptions)
      .catch((e) => {
        console.error('operator disruptions failed:', e)
        error(503, 'operator_disruptions_fetch_failed')
      }),
    fetchLines(fetch, { operator: operator.slug }).catch((e) => {
      console.error('operator lines failed:', e)
      return []
    }),
    fetchDisruptionStats({ operator: operator.slug, from: from.toISOString(), to: to.toISOString() }).catch(
      (e): DisruptionStatsResponse | null => {
        console.error('operator stats failed:', e)
        return null
      },
    ),
  ])

  return { operator, disruptions, lines, stats: stats?.data ?? null }
}
