// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { fetchAllDisruptionPages } from '#lib/api/disruptions.js'
import { DEFAULT_CITY, SITE } from '#lib/site/cities.js'
import { canonicalUrl, cityPath } from '#lib/site/paths.js'

// Google-News-Sitemap (google.com/schemas/sitemap-news/0.9): akzeptiert nur
// Artikel mit Veröffentlichungsdatum ≤48h — bisher ein postbuild-Skript, das
// extra nochmal live gegen die API fetchte, weil ein zur Build-Zeit
// eingefrorenes Sitemap sofort veraltet wäre (siehe docs/GOOGLE_NEWS.md).
// Mit adapter-node/SSR entfällt der Grund für diesen Umweg komplett — läuft
// jetzt einfach bei jedem Request.
const PUBLICATION_NAME = SITE.name
const MAX_AGE_MS = 48 * 60 * 60 * 1000

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export const GET: RequestHandler = async () => {
  let disruptions: Awaited<ReturnType<typeof fetchAllDisruptionPages>>['disruptions'] = []
  try {
    // `from` der API heißt „aktiv ODER nach `from` beendet“. Eine Meldung, die
    // in den letzten 48 h erstmals erschien, ist eines von beiden — die
    // Antwort ist also eine Obermenge dessen, was unten gefiltert wird, statt
    // der letzten 5000 Meldungen des gesamten Archivs. Auf die Minute
    // gerundet, damit aufeinanderfolgende Aufrufe denselben API-Cache treffen.
    const from = new Date(Math.floor((Date.now() - MAX_AGE_MS) / 60_000) * 60_000).toISOString()
    ;({ disruptions } = await fetchAllDisruptionPages({ status: 'all', from }))
  } catch {
    // Nicht erreichbares Backend darf diese Route nicht als 500 crashen —
    // leeres, aber valides Sitemap statt Fehler (dieselbe Begründung wie im
    // bisherigen postbuild-Skript).
  }

  const now = Date.now()
  const recent = disruptions.filter(d => now - Date.parse(d.first_seen_at) <= MAX_AGE_MS)

  const urlEntries = recent
    .map(
      d => `  <url>
    <loc>${canonicalUrl(cityPath(DEFAULT_CITY, `/stoerung/${escapeXml(d.id)}/`))}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(PUBLICATION_NAME)}</news:name>
        <news:language>de</news:language>
      </news:publication>
      <news:publication_date>${d.first_seen_at}</news:publication_date>
      <news:title>${escapeXml(d.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join('\n')

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urlEntries}
</urlset>
`

  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml',
      // Kurzes Caching: nicht bei jedem Crawler-Hit die komplette
      // Störungsliste neu paginieren, aber trotzdem oft genug aktuell fürs
      // 48h-Fenster.
      'Cache-Control': 'public, max-age=300',
    },
  })
}
