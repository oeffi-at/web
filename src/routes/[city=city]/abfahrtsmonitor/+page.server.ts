// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageServerLoad } from './$types'
import { error, redirect } from '@sveltejs/kit'
import { fetchMonitorStation } from '#lib/api/monitor.js'
import { stationPath } from '#lib/stationPath.js'
import { cityPath } from '#lib/site/paths.js'

export const prerender = false

export const load: PageServerLoad = async ({ params, url }) => {
  const raw = url.searchParams.get('station')
  if (raw === null) return {}

  const id = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id <= 0) {
    error(404, 'monitor_station_not_found')
  }

  let details
  try {
    details = await fetchMonitorStation(id)
  } catch (cause) {
    console.error('legacy station bookmark resolution failed:', cause)
    error(503, 'monitor_station_fetch_failed')
  }
  if (!details) error(404, 'monitor_station_not_found')
  redirect(308, cityPath(params.city, stationPath(details.station)))
}
