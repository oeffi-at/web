// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api, unwrap } from './client'
import { fetchLines } from './disruptions'
import type { paths } from './schema.d.ts'

export type EditorialNotice =
  paths['/v1/editorial-notices']['get']['responses'][200]['content']['application/json']['data'][number]
export type EditorialNoticeScope = NonNullable<
  paths['/v1/editorial-notices']['get']['parameters']['query']
>['scope_type']

export interface EditorialNoticesQuery {
  scope_type?: EditorialNoticeScope
  scope_id?: string
}

/**
 * Backend liefert nur Hinweise, deren Gültigkeitsfenster den aktuellen
 * Zeitpunkt einschließt (siehe editorial-notices.route.ts in oeffi-api) —
 * kein clientseitiger valid_from/valid_until-Check nötig.
 */
export async function fetchEditorialNotices(
  params: EditorialNoticesQuery = {},
  fetchFn: typeof fetch = fetch,
): Promise<EditorialNotice[]> {
  const result = await api.GET('/v1/editorial-notices', {
    fetch: fetchFn,
    params: { query: params },
  })
  return unwrap(result).data
}

/**
 * Linienbezogene Hinweise für die Linienverlauf-Seite — `scope_id` ist die
 * numerische `lines.id`, nicht der Liniennamen; Auflösung Name → ID über
 * `/v1/lines` wie in `fetchLineDisruptions` (disruptions.ts). Hat eine Linie
 * noch keine `lines`-Zeile (nie eine Meldung gehabt), existiert dafür auch
 * kein Hinweis — dann schlicht `[]`, kein Fehler.
 */
export async function fetchLineEditorialNotices(
  lineName: string,
  fetchFn: typeof fetch = fetch,
): Promise<EditorialNotice[]> {
  const lines = await fetchLines(fetchFn)
  const match = lines.find((l) => l.name === lineName)
  if (!match) return []
  return fetchEditorialNotices({ scope_type: 'line', scope_id: String(match.id) }, fetchFn)
}
