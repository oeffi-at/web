// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { DEFAULT_CITY } from '#lib/site/cities.js'
import { canonicalUrl, cityPath } from '#lib/site/paths.js'

// Beim Build erzeugt (vorher static/robots.txt), damit die Sitemap-Adressen
// und der Archiv-Pfad aus dem Städte-Verzeichnis kommen (src/lib/site).
export const prerender = true

export const GET: RequestHandler = () =>
  new Response(
    `User-agent: *
Allow: /
Disallow: ${cityPath(DEFAULT_CITY, '/archiv')}

Sitemap: ${canonicalUrl('/sitemap.xml')}
Sitemap: ${canonicalUrl('/sitemap-news.xml')}
`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  )
