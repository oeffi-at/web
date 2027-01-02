// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { json } from '@sveltejs/kit'
import { PUBLIC_API_BASE } from '$app/env/public'
import { createNetworkSource, FRESH_MS, pickLines } from '#lib/server/lineParts.js'

// Gleise und Fahrwege einzelner Linien für die Karte:
// /strecken.json?linie=U1&linie=2, Antwort siehe LinePartsResponse
export const prerender = false

const getNetwork = createNetworkSource({ apiBase: PUBLIC_API_BASE })

export const GET: RequestHandler = async ({ url }) => {
  const network = await getNetwork()
  if (!network) return json({ lines: {}, shared: {} }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  return json(pickLines(network, url.searchParams.getAll('linie')), {
    headers: { 'Cache-Control': `public, max-age=${FRESH_MS / 1000}` },
  })
}
