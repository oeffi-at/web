// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { createAvailabilityCheck, probeApiAvailability } from '../src/lib/api/availability.ts'

const BASE = 'https://api.example.test/'

test('availability probes use an uncached, bounded context request', async () => {
  const available = await probeApiAvailability(BASE, async (url, init) => {
    assert.equal(url, 'https://api.example.test/v1/context')
    assert.equal(init?.cache, 'no-store')
    assert.ok(init?.signal instanceof AbortSignal)
    return Response.json({ data: { revision: '123', source_status: [{ status: 'error' }] } })
  })
  // Individual upstream source errors do not mean the API is down.
  assert.equal(available, true)
})

test('network errors, server errors and maintenance HTML all mean unavailable', async () => {
  assert.equal(await probeApiAvailability(BASE, async () => { throw new TypeError('offline') }), false)
  assert.equal(await probeApiAvailability(BASE, async () => new Response(null, { status: 503 })), false)
  assert.equal(await probeApiAvailability(BASE, async () => new Response('<html>Maintenance</html>')), false)
  assert.equal(await probeApiAvailability(BASE, async () => Response.json({ data: {} })), false)
})

test('rate limiting neither confirms an outage nor clears an existing outage', async () => {
  assert.equal(await probeApiAvailability(BASE, async () => new Response(null, { status: 429 })), null)
  let state = true
  const check = createAvailabilityCheck(async () => null, (value) => { state = value })
  await check()
  assert.equal(state, true)
  state = false
  await check(true)
  assert.equal(state, false)
})

test('concurrent errors share a probe and repeated failures are throttled', async () => {
  let calls = 0
  const check = createAvailabilityCheck(async () => { calls++; return false }, () => {})
  await Promise.all([check(), check(), check(true)])
  assert.equal(calls, 1)
  await check()
  assert.equal(calls, 1)
  await check(true)
  assert.equal(calls, 2)
})

test('a successful recovery probe clears the outage', async () => {
  let reachable = false
  let unavailable = false
  const check = createAvailabilityCheck(async () => reachable, (value) => { unavailable = value })
  await check()
  assert.equal(unavailable, true)
  reachable = true
  await check(true)
  assert.equal(unavailable, false)
})
