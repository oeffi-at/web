// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { error } from '@sveltejs/kit'
import { fetchMonitorStation } from '#lib/api/monitor.js'
import { stationCard } from '#lib/server/og/card.js'
import { stationCardInput } from '#lib/server/og/inputs.js'
import { OG_LOGO, renderOgPng } from '#lib/server/og/render.js'
import { OgCache } from '#lib/server/og/cache.js'
import { busyResponse, pngResponse } from '#lib/server/og/response.js'
import { ogRenderBudget } from '#lib/server/og/budget.js'

// Share-Bild je Haltestelle (Name + Linien) — eingebunden über MetaTags auf
// /haltestelle/[station]. Ändert sich selten, daher langer Cache.
export const prerender = false

const cache = new OgCache()

export const GET: RequestHandler = async ({ params }) => {
  const id = /^\d+$/.test(params.id) ? Number(params.id) : null
  if (id === null) error(404, 'monitor_station_not_found')

  let details
  try {
    details = await fetchMonitorStation(id)
  } catch (cause) {
    console.error('og: fetchMonitorStation failed:', cause)
    error(503, 'og_fetch_failed')
  }
  if (!details) error(404, 'monitor_station_not_found')

  const card = stationCardInput(details, OG_LOGO)
  const key = `${id}:${card.name}:${card.lines.map((l) => l.name).join(',')}`
  let png = cache.get(key)
  if (!png) {
    // Teure Arbeit nur im Rahmen des prozessweiten Budgets (budget.ts).
    const release = ogRenderBudget.tryAcquire()
    if (!release) return busyResponse(ogRenderBudget.retryAfterSeconds())
    try {
      png = await renderOgPng(stationCard(card))
    } finally {
      release()
    }
    cache.set(key, png)
  }
  return pngResponse(png, 86_400)
}
