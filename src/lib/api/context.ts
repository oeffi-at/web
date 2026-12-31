// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api, unwrap } from './client'
import type { paths } from './schema.d.ts'

export type ContextResponse =
  paths['/v1/context']['get']['responses'][200]['content']['application/json']['data']

/**
 * Kleiner, günstiger Endpoint für Change-Detection (Revision), aktuellen
 * Wetterhinweis sowie Quellenstatus. Wird gepollt statt der vollen
 * Meldungslisten.
 */
export async function fetchContext(fetchFn: typeof fetch = fetch) {
  const result = await api.GET('/v1/context', { fetch: fetchFn })
  return unwrap(result).data
}
