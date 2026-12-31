// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { ApiError } from '../src/lib/api/api-error.ts'
import { apiErrorKey } from '../src/lib/api/error-message.ts'

const FALLBACK = 'errors.disruptionsLoadFailed'

test('an HTTP failure never leaks its status or message into the UI text', () => {
  const error = new ApiError('API request failed: 503 Service Unavailable', 503)

  assert.equal(apiErrorKey(error, FALLBACK), FALLBACK)
})

test('a network failure (native TypeError, no response at all) uses the same text', () => {
  // Genau der Fall, der frueher "Failed to fetch" in der deutschen Oberflaeche
  // anzeigte.
  assert.equal(apiErrorKey(new TypeError('Failed to fetch'), FALLBACK), FALLBACK)
})

test('anything non-Error thrown also maps to the fallback', () => {
  assert.equal(apiErrorKey('boom', FALLBACK), FALLBACK)
  assert.equal(apiErrorKey(undefined, FALLBACK), FALLBACK)
  assert.equal(apiErrorKey(null, FALLBACK), FALLBACK)
})

test('429 is the one status with its own, actionable message', () => {
  assert.equal(apiErrorKey(new ApiError('rate limited', 429), FALLBACK), 'errors.rateLimited')
})

test('a plain Error carrying status 429 is not mistaken for a rate limit', () => {
  // Nur ein echter ApiError zaehlt — sonst koennte jedes fremde Fehlerobjekt
  // mit einem `status`-Feld die Meldung umbiegen.
  const lookalike = Object.assign(new Error('nope'), { status: 429 })

  assert.equal(apiErrorKey(lookalike, FALLBACK), FALLBACK)
})

test('the caller decides the wording — different screens, different fallbacks', () => {
  assert.equal(apiErrorKey(new ApiError('x', 500), 'map.loadError'), 'map.loadError')
  assert.equal(apiErrorKey(new ApiError('x', 500), 'monitor.searchError'), 'monitor.searchError')
})
