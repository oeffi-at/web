// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageServerLoad } from './$types'
import { getOverview } from '#lib/server/overview.js'

// Die Startseite wird bei jedem Aufruf auf dem Server gerendert (oeffi-api
// ADR-0051): das HTML enthält die aktuellen Meldungen, statt eines leeren
// Gerüsts, das erst im Browser lädt. Die API fragt der Server höchstens alle
// 10 s ab (#lib/server/overview.ts).
export const prerender = false

export const load: PageServerLoad = async ({ fetch }) => {
  return { overview: await getOverview(fetch) }
}
