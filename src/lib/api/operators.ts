// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import { api, unwrap } from './client'
import type { paths } from './schema.d.ts'

export type Operator = paths['/v1/operators']['get']['responses'][200]['content']['application/json']['data'][number]

/** Betreiber (oeffi-api GET /v1/operators): heute Wiener Linien und ÖBB. */
export async function fetchOperators(fetchFn: typeof fetch = fetch): Promise<Operator[]> {
  const result = await api.GET('/v1/operators', { fetch: fetchFn })
  return unwrap(result).data
}
