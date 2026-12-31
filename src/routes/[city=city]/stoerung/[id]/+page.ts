// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageLoad } from './$types'
import { fetchDisruption, fetchDisruptions, fetchLines } from '#lib/api/disruptions.js'
import { fetchMonitorLineRoute, type MonitorLineRoute } from '#lib/api/lines.js'
import { fetchEditorialNotices } from '#lib/api/editorial-notices.js'
import { findCurrentEquivalent } from '#lib/staleDisruption.js'
import { isStaleDisruption } from '#lib/disruptionLifecycle.js'
import { resolveIncidentRoutes } from '#lib/incidentRoute.js'
import type { Disruption } from '#lib/types/index.js'
import { loadLinesWithoutPage } from '#lib/stores/lines.js'
import { isStopNotice } from '#lib/stopNotices.js'
import { error, redirect } from '@sveltejs/kit'
import { cityPath } from '#lib/site/paths.js'

// Bewusst dynamisch (nicht geerbtes prerender=true vom Root-Layout) — anders
// als jede andere Route lädt diese Seite echte, sich laufend ändernde
// Story-Inhalte. Mit adapter-node läuft load() jetzt bei jedem Request auf
// dem Server statt einmalig beim Build, kein Rebuild mehr nötig um aktuell
// zu bleiben, kein Crawl aller Störungs-IDs mehr für die Build-Zeit.
export const prerender = false

/**
 * Sucht die aktuelle Entsprechung einer veralteten Meldung. Über `line_ids`
 * eingegrenzt statt alle ~250 aktiven Meldungen zu holen: die Linien-IDs
 * kommen aus der kanonischen `/v1/lines`-Liste (dieselbe Auflösung
 * Name → ID wie im Archiv, siehe dort `lineIdsForRequest`). Alles
 * best-effort — findet oder lädt sich nichts, zeigt der Hinweis eben nur den
 * allgemeinen Link auf die aktuellen Meldungen.
 */
async function findAlternative(d: Disruption): Promise<Disruption | null> {
  const names = d.impacts.map((i) => i.line).filter((l): l is string => l !== null)
  if (names.length === 0) return null

  try {
    const lines = await fetchLines()
    const idByName = new Map(lines.map((l) => [l.name, l.id]))
    const lineIds = names.map((n) => idByName.get(n)).filter((id): id is number => id !== undefined)
    if (lineIds.length === 0) return null

    // lifecycle=current: effektiv beendete, in der DB noch aktive Meldungen
    // filtert das Backend vor der Pagination heraus (oeffi-api ADR-0035).
    const { disruptions } = await fetchDisruptions({ status: 'active', lifecycle: 'current', line_ids: lineIds, per_page: 100 })
    return findCurrentEquivalent(d, disruptions)
  } catch {
    return null
  }
}

/**
 * Best-effort Liniendiagramm-Route für die Störungsdetailseite — das
 * Diagramm ist ein ergänzendes Kernelement (UX-Korrektur), nicht der
 * Kerninhalt der Seite selbst (das bleibt die Meldung), darum degradiert
 * jeder Fehlschlag hier still zu `null` statt die Seite mit error(503) zu
 * verwerfen, analog zu findAlternative() oben.
 *
 * Bei Multi-Line-Störungen werden alle Kandidaten parallel geladen und mit
 * derselben Coverage-Logik wie das Diagramm bewertet. Damit hängt das initiale
 * SSR-Diagramm nicht von der zufälligen Reihenfolge der `impacts` ab.
 */
async function fetchRouteForDiagram(
  d: Disruption,
): Promise<{ route: MonitorLineRoute | null; ssrLine: string | null; otherLines: string[] }> {
  if (d.location_scope !== 'stations' || d.affected_stations.length === 0) {
    return { route: null, ssrLine: null, otherLines: [] }
  }
  const lineNames = [...new Set(d.impacts.map((i) => i.line).filter((l): l is string => l !== null))]
  if (lineNames.length === 0) return { route: null, ssrLine: null, otherLines: [] }
  const fetched = await Promise.all(lineNames.map(async (line) => {
    try {
      return { line, route: await fetchMonitorLineRoute(line) }
    } catch (e) {
      console.error(`fetchMonitorLineRoute failed for ${line}:`, e)
      return { line, route: null }
    }
  }))
  const bestLine = resolveIncidentRoutes(d.affected_stations, fetched).best?.line ?? lineNames[0]
  const route = fetched.find((candidate) => candidate.line === bestLine)?.route ?? null
  return { route, ssrLine: bestLine, otherLines: lineNames.filter((line) => line !== bestLine) }
}

/**
 * Die Meldung, zu der ein Haltestellenhinweis gehört (`stop_notice.group`,
 * oeffi-api ADR-0044) — die Seite zeigt ihre Details direkt unter der
 * Kurzinfo. Nur bei Hinweisen mit eigener zugehöriger Meldung (sonst ist
 * `group` die eigene ID); alle übrigen Seiten kosten keine Anfrage mehr.
 * Best-effort wie die übrigen Zusatzabrufe.
 */
async function loadStopNoticeParent(d: Disruption): Promise<Disruption | null> {
  const group = d.stop_notice?.group
  if (!isStopNotice(d) || !group || group === d.id) return null
  try {
    return await fetchDisruption(group)
  } catch (e) {
    console.error('fetchDisruption (stop notice parent) failed:', e)
    return null
  }
}

export const load: PageLoad = async ({ params }) => {
  // Deliberately NOT using the load-provided `fetch`: oeffi-api is a fully
  // separate, unauthenticated origin — no cookies to forward, no same-origin
  // SSR request to coalesce with. Plain global `fetch` avoids SvelteKit's
  // load-fetch CORS emulation entirely (relevant during prerendering; not
  // worth relying on its exact behavior under live SSR either, since there's
  // nothing to gain here — no shared request/cookie context either way).
  //
  // params.id can be a current slug or an old bookmarked legacy numeric id —
  // both now go through load() the same way on the server; oeffi-api's
  // GET /v1/disruptions/{id} 301-redirects legacy numeric ids to the current
  // slug internally (ADR-0007), which fetch follows transparently.
  let disruption
  try {
    disruption = await fetchDisruption(params.id)
  } catch (e) {
    // Ein Abrufproblem ist kein "gibt es nicht": frueher wurde beides zu 404,
    // die Seite behauptete also bei jedem Backend-Ausfall, die Meldung
    // existiere nicht (und Suchmaschinen bekamen dieselbe Auskunft).
    console.error('fetchDisruption failed:', e)
    error(503, 'disruption_fetch_failed')
  }
  if (!disruption) error(404)

  // Die API folgt alten Adressen intern (Legacy-ID, ADR-0007; zusammengelegte
  // Phasen eines Vorfalls, Nachtrag 2026-11-20 zu ADR-0040) und liefert die
  // aktuelle Meldung. Ohne eigene Weiterleitung stünde dieselbe Seite unter
  // zwei Adressen; der Browser und Suchmaschinen sollen auf die gültige.
  if (disruption.id !== params.id) redirect(308, cityPath(params.city, `/stoerung/${encodeURIComponent(disruption.id)}`))

  // Der Zusatzabruf läuft nur für veraltete Meldungen — aktuelle Seiten, also
  // der Normalfall, kosten unverändert genau eine Anfrage.
  const stale = isStaleDisruption(disruption)
  const alternative = stale ? await findAlternative(disruption) : null
  const { route, ssrLine, otherLines } = await fetchRouteForDiagram(disruption)

  // Fehlschlag degradiert still zu [] wie die übrigen ergänzenden Ladeaufrufe
  // dieser Seite (findAlternative, fetchRouteForDiagram) — ein fehlender
  // redaktioneller Hinweis ist kein Grund, die Meldung selbst zu verwerfen.
  let notices: Awaited<ReturnType<typeof fetchEditorialNotices>> = []
  try {
    notices = await fetchEditorialNotices({ scope_type: 'disruption', scope_id: disruption.id })
  } catch (e) {
    console.error('fetchEditorialNotices failed:', e)
  }

  // Best-effort: ohne die Liste bleiben alle Linien-Badges verlinkt wie bisher.
  // Unabhängig voneinander, beide best-effort: parallel.
  const [linesWithoutPage, stopNoticeParent] = await Promise.all([
    loadLinesWithoutPage(),
    loadStopNoticeParent(disruption),
  ])

  return { disruption, stale, alternative, route, ssrLine, otherLines, notices, linesWithoutPage, stopNoticeParent }
}
