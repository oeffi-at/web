// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { error } from '@sveltejs/kit'
import { fetchDisruption } from '#lib/api/disruptions.js'
import { disruptionCard } from '#lib/server/og/card.js'
import { disruptionCardInput } from '#lib/server/og/inputs.js'
import { OG_LOGO, renderOgPng } from '#lib/server/og/render.js'
import { OgCache } from '#lib/server/og/cache.js'
import { ogVersion } from '#lib/ogImage.js'
import { busyResponse, pngResponse } from '#lib/server/og/response.js'
import { ogRenderBudget } from '#lib/server/og/budget.js'

// Share-Bild je Störung (auch archivierte) — eingebunden über MetaTags
// auf /stoerung/[id] mit `?v=` aus last_changed_at.
export const prerender = false

const cache = new OgCache()

export const GET: RequestHandler = async ({ params }) => {
  let d
  try {
    d = await fetchDisruption(params.id)
  } catch (cause) {
    console.error('og: fetchDisruption failed:', cause)
    error(503, 'og_fetch_failed')
  }
  if (!d) error(404, 'disruption_not_found')

  // Der Status (aktiv/beendet) ist zeitabhängig — er gehört in den Schlüssel.
  const card = disruptionCardInput(d, OG_LOGO)
  const key = `${d.id}:${ogVersion(d.last_changed_at)}:${card.statusLabel}`
  let png = cache.get(key)
  if (!png) {
    // Teure Arbeit nur im Rahmen des prozessweiten Budgets (budget.ts).
    const release = ogRenderBudget.tryAcquire()
    if (!release) return busyResponse(ogRenderBudget.retryAfterSeconds())
    try {
      png = await renderOgPng(disruptionCard(card))
    } finally {
      release()
    }
    cache.set(key, png)
  }
  return pngResponse(png, 300)
}
