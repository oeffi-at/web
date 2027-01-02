// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageLoad } from './$types'
import { fetchMonitorLineRoute } from '#lib/api/lines.js'
import { fetchLineDisruptions } from '#lib/api/disruptions.js'
import { fetchLineEditorialNotices } from '#lib/api/editorial-notices.js'
import { error, redirect } from '@sveltejs/kit'
import { redirectedLineSlug } from '#lib/lineSlug.js'
import { cityPath } from '#lib/site/paths.js'

// Bewusst dynamisch (nicht geerbtes prerender=true vom Root-Layout) — wie
// bei der Störungs-Detailroute liefert der Import periodisch neue/geänderte
// Linien, ein Build-Zeit-Snapshot würde veralten.
export const prerender = false

export const load: PageLoad = async ({ params }) => {
  const redirectTo = redirectedLineSlug(params.slug)
  if (redirectTo) redirect(308, cityPath(params.city, `/linie/${redirectTo}`))

  // Deliberately NOT using the load-provided `fetch` — see the identical
  // reasoning in stoerung/[id]/+page.ts: oeffi-api is a separate,
  // unauthenticated origin, nothing to gain from SvelteKit's load-fetch CORS
  // emulation. `params.slug` geht unnormalisiert an die API: sie löst
  // Groß-/Kleinschreibung selbst auf (siehe fetchMonitorLineRoute).
  let route
  try {
    route = await fetchMonitorLineRoute(params.slug)
  } catch (e) {
    // Ein Abrufproblem ist kein "gibt es nicht" — siehe stoerung/[id]/+page.ts.
    console.error('fetchMonitorLineRoute failed:', e)
    error(503, 'line_route_fetch_failed')
  }
  if (!route) error(404)

  // Braucht route.line.name (die von oeffi-api normalisierte, kanonische
  // Schreibweise) statt params.slug — kein Parallel-Fetch mit der
  // Route-Anfrage oben möglich. Anders als der Routen-Fetch: eine
  // fehlschlagende Störungsabfrage ist keine Grund, die ganze Seite mit
  // error(503) zu verwerfen (Kernfunktion ist der Streckenverlauf, nicht
  // die Störungsübersicht) — degradiert still zu [].
  let disruptions: Awaited<ReturnType<typeof fetchLineDisruptions>>['disruptions'] = []
  let disruptionsLoaded = false
  let operator: Awaited<ReturnType<typeof fetchLineDisruptions>>['operator'] = null
  try {
    ;({ disruptions, operator } = await fetchLineDisruptions(route.line.name))
    disruptionsLoaded = true
  } catch (e) {
    console.error('fetchLineDisruptions failed:', e)
  }

  let notices: Awaited<ReturnType<typeof fetchLineEditorialNotices>> = []
  try {
    notices = await fetchLineEditorialNotices(route.line.name)
  } catch (e) {
    console.error('fetchLineEditorialNotices failed:', e)
  }

  return { route, disruptions, disruptionsLoaded, notices, operator }
}
