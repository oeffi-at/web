// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import type { PageServerLoad } from './$types'
import { error, redirect } from '@sveltejs/kit'
import { fetchMonitorStation } from '#lib/api/monitor.js'
import { stationIdFromParam, stationPath } from '#lib/stationPath.js'
import { cityPath } from '#lib/site/paths.js'

export const prerender = false

export const load: PageServerLoad = async ({ params, url }) => {
  const id = stationIdFromParam(params.station)
  if (id === null) error(404, 'monitor_station_not_found')

  let details
  try {
    details = await fetchMonitorStation(id)
  } catch (cause) {
    console.error('fetchMonitorStation failed:', cause)
    error(503, 'monitor_station_fetch_failed')
  }
  if (!details) error(404, 'monitor_station_not_found')

  const canonicalPath = cityPath(params.city, stationPath(details.station))
  if (url.pathname !== canonicalPath) redirect(308, canonicalPath)

  return { details }
}
