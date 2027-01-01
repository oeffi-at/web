// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { RequestHandler } from './$types'
import { json } from '@sveltejs/kit'
import { PUBLIC_API_BASE } from '$app/env/public'
import { memoizeAsync } from '#lib/server/memo.js'
import { pickLines, readNetwork } from '#lib/server/lineParts.js'

// Gleise und Fahrwege einzelner Linien für die Karte:
// /strecken.json?linie=U1&linie=2, Antwort siehe LinePartsResponse
export const prerender = false

const TIMEOUT_MS = 10_000
// Das Netz ändert sich nur mit dem Import der API. Eine Stunde gilt es auch dort.
const CACHE_SECONDS = 3600
const getNetwork = memoizeAsync(
  async () => {
    const res = await fetch(`${PUBLIC_API_BASE.replace(/\/$/, '')}/v1/map`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) throw new Error(`/v1/map: ${res.status}`)
    return readNetwork(await res.json())
  },
  { ttlMs: CACHE_SECONDS * 1000, shouldCache: (network) => network.lines.size > 0 },
)

export const GET: RequestHandler = async ({ url }) => {
  try {
    const network = await getNetwork()
    return json(
      pickLines(network, url.searchParams.getAll('linie')),
      // Ohne Netz (Import noch nicht gelaufen) soll der nächste Aufruf neu fragen.
      { headers: { 'Cache-Control': network.lines.size > 0 ? `public, max-age=${CACHE_SECONDS}` : 'no-store' } },
    )
  } catch (e) {
    console.error('Liniennetz nicht abrufbar:', e)
    return json({ lines: {}, shared: {} }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
