// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import createClient from 'openapi-fetch'
import { PUBLIC_API_BASE } from '$app/env/public'
import { ApiError, parseRetryAfter } from './api-error'
import type { paths } from './schema.d.ts'
import { checkApiAvailability } from '#lib/stores/api-availability.js'

/**
 * Single typed client for the oeffi-api v1 contract (generated from the
 * vendored openapi/openapi.json — see `pnpm api:generate`). All
 * `src/lib/api/*.ts` fetch wrappers go through this instead of hand-rolled
 * `fetch()` + manually maintained response interfaces.
 *
 * `PUBLIC_API_BASE` now means the bare API origin (e.g.
 * `https://api.wien.öffi.at`), not `.../v1` as it did against the old v2
 * backend — every generated `paths` key already carries its own `/v1/...`
 * prefix (oeffi-api's OpenAPI spec documents full paths).
 */
export const api = createClient<paths>({ baseUrl: PUBLIC_API_BASE })

api.use({
  onResponse({ response }) {
    if (response.status >= 500 || (response.ok && response.headers.get('content-type')?.includes('text/html'))) {
      checkApiAvailability()
    }
  },
  onError({ request }) {
    // An intentional cancellation (e.g. a replaced search) is no outage.
    if (!request.signal.aborted) checkApiAvailability()
  },
})

/**
 * Wirft bei jeder nicht-2xx-Antwort einen `ApiError`. Dessen `message` ist
 * technisch und nur fürs Log gedacht — angezeigt wird sie nie: jede
 * Fehlerstelle übersetzt über `apiErrorKey()` (`error-message.ts`) in einen
 * i18n-Text.
 */
export function unwrap<T>(result: { data?: T; error?: unknown; response: Response }): T {
  if (result.error !== undefined || result.data === undefined) {
    throw new ApiError(
      `API request failed: ${result.response.status} ${result.response.statusText}`,
      result.response.status,
      parseRetryAfter(result.response.headers.get('retry-after')),
    )
  }
  return result.data
}

export { ApiError }
