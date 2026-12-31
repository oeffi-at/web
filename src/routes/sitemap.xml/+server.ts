// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { fetchAllDisruptionPages, fetchLines } from '#lib/api/disruptions.js'
import { fetchMonitorStationDirectory } from '#lib/api/monitor.js'
import { lineNameToSlug } from '#lib/lineSlug.js'
import { hasLinePage } from '#lib/linePage.js'
import { stationPath } from '#lib/stationPath.js'
import { HELP_ARTICLES } from '#lib/help.js'
import { memoizeAsync } from '#lib/server/memo.js'
import { DEFAULT_CITY } from '#lib/site/cities.js'
import { canonicalUrl, sitePath } from '#lib/site/paths.js'

// Ersetzt die bisherige svelte-sitemap-CLI (die das gebaute build/ crawlte,
// siehe git history) — dieselbe Routenliste wie zuvor in
// svelte-sitemap.config.ts (karte, datenschutz, impressum waren dort bewusst
// per `ignore` ausgeschlossen, hier deshalb ebenfalls nicht aufgeführt), plus
// live aktuelle Störungs-Slugs statt nur der zum Build-Zeitpunkt
// vorgerenderten (jetzt möglich, da /stoerung/[id] dynamisch ist). `/linie/
// {slug}/` und `/linien/` (PR6): die Linienseiten fehlten hier bisher
// komplett, obwohl sie längst existierten — für Suchmaschinen unsichtbar.
/** Absolute Adresse; stadtbezogene Seiten stehen für die Standardstadt (bis es eine zweite gibt). */
const loc = (path: string) => canonicalUrl(sitePath(DEFAULT_CITY, path))

const STATIC_ENTRIES: Array<{ path: string; changefreq: string }> = [
  { path: '/', changefreq: 'always' },
  { path: '/archiv/', changefreq: 'daily' },
  { path: '/statistik/', changefreq: 'daily' },
  { path: '/abfahrtsmonitor/', changefreq: 'daily' },
  // Verbindungssuche: ohne Suche nur das Formular, daher selten geändert.
  { path: '/verbindung/', changefreq: 'monthly' },
  { path: '/hilfe/', changefreq: 'monthly' },
  ...HELP_ARTICLES.map((article) => ({ path: `/hilfe/${article.id}/`, changefreq: 'monthly' })),
  { path: '/neuerungen/', changefreq: 'monthly' },
  { path: '/feeds/', changefreq: 'monthly' },
  // Anders als Impressum/Datenschutz bewusst aufgeführt: Ziel des Lizenz-Links
  // jeder eingebetteten Anzeige, soll für Einbettende auffindbar sein.
  { path: '/lizenzen/', changefreq: 'monthly' },
  { path: '/linien/', changefreq: 'daily' },
  // Betreiberseiten; die Liste der Betreiber ändert sich praktisch nie.
  { path: '/betreiber/', changefreq: 'daily' },
  { path: '/einstellungen/', changefreq: 'monthly' },
  { path: '/betreiber/wiener-linien/', changefreq: 'hourly' },
  { path: '/betreiber/oebb/', changefreq: 'hourly' },
  // Landingpage der einbettbaren Anzeigen (Aufgabe 5, F3).
  { path: '/widgets/', changefreq: 'monthly' },
]

function escapeXml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Die Störungs-Slugs kosten bis zu 50 API-Seiten à 100 Meldungen. Passend zum
// `max-age` unten bleibt das Ergebnis deshalb so lange im Serverprozess, und
// gleichzeitige Crawler-Aufrufe teilen sich einen Abruf. Schlägt einer der
// drei Abrufe fehl, steht dort eine leere Liste — ein solches Teilergebnis
// wird ausgeliefert (wie bisher), aber nicht abgelegt.
const CACHE_SECONDS = 600

const loadDynamicEntries = memoizeAsync(
  async () => {
    let complete = true
    const orEmpty = (): never[] => {
      complete = false
      return []
    }
    const [slugs, lines, stations] = await Promise.all([
      fetchAllDisruptionPages({ status: 'all' }).then(({ disruptions }) => disruptions.map(d => d.id), orEmpty),
      fetchLines().catch(orEmpty),
      fetchMonitorStationDirectory().catch(orEmpty),
    ])
    return { slugs, lines, stations, complete }
  },
  { ttlMs: CACHE_SECONDS * 1000, shouldCache: ({ complete }) => complete },
)

export const GET: RequestHandler = async () => {
  const { slugs, lines, stations } = await loadDynamicEntries()

  const entries = [
    ...STATIC_ENTRIES.map(e => ({ loc: loc(e.path), changefreq: e.changefreq })),
    ...lines.filter(hasLinePage).map(l => ({ loc: loc(`/linie/${escapeXml(lineNameToSlug(l.name))}/`), changefreq: 'daily' })),
    // Ohne Slash: stationPath() ist kanonisch, jede Abweichung leitet per 308 um.
    ...stations.map(station => ({ loc: loc(escapeXml(stationPath(station))), changefreq: 'daily' })),
    ...slugs.map(id => ({ loc: loc(`/stoerung/${escapeXml(id)}/`), changefreq: 'hourly' })),
  ]

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map(e => `  <url>\n    <loc>${e.loc}</loc>\n    <changefreq>${e.changefreq}</changefreq>\n  </url>`).join('\n')}
</urlset>
`

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml',
      'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
    },
  })
}
