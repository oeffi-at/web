// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * `öffi.at/` ohne Stadt. Erreichbar nur, wenn die Stadt im Pfad steht
 * (Schalter `CITY_PATHS`); sonst führt `reroute` (src/hooks.ts) die Adresse
 * `/` auf die Startseite der Stadt.
 *
 * Bis es eine Stadtauswahl gibt, führt die Adresse zur Standardstadt. 302
 * statt 301, weil das Ziel später die zuletzt besuchte Stadt wird und
 * Browser eine 301 dauerhaft speichern.
 */
import { redirect } from '@sveltejs/kit'
import { DEFAULT_CITY } from '#lib/site/cities.js'
import { cityPath } from '#lib/site/paths.js'
import type { RequestHandler } from './$types'

export const prerender = false

export const GET: RequestHandler = ({ url }) => {
  redirect(302, cityPath(DEFAULT_CITY, '/', true) + url.search)
}
