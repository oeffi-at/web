// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { Reroute } from '@sveltejs/kit/hooks'
import { routePathname } from './lib/site/paths.ts'

/**
 * Stadtbezogene Seiten liegen unter `src/routes/[city=city]/…`. Solange die
 * Stadt noch nicht im Pfad steht (Schalter `CITY_PATHS` aus), führt die
 * bisherige Adresse `/linie/u6` intern auf die Wien-Route. Adresszeile und
 * `page.url` bleiben unverändert.
 */
export const reroute: Reroute = ({ url }) => routePathname(url.pathname)
