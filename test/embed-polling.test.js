// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import {
  backoffDelay,
  isDue,
  isRateLimited,
  jittered,
  JITTER_RATIO,
  MAX_BACKOFF_MS,
  startDelay,
  startPoller,
} from '../src/lib/embed/polling.ts'
import { ApiError, parseRetryAfter } from '../src/lib/api/api-error.ts'

test('Jitter bleibt in ±10 % und streut über den Zufallswert', () => {
  assert.equal(jittered(20_000, JITTER_RATIO, () => 0), 18_000)
  assert.equal(jittered(20_000, JITTER_RATIO, () => 0.5), 20_000)
  assert.ok(jittered(20_000, JITTER_RATIO, () => 0.999999) <= 22_000)
  for (let i = 0; i < 200; i++) {
    const v = jittered(20_000)
    assert.ok(v >= 18_000 && v <= 22_000, String(v))
  }
})

test('Startversatz liegt in [0, Intervall/2)', () => {
  assert.equal(startDelay(20_000, () => 0), 0)
  assert.equal(startDelay(20_000, () => 0.999999), 9_999)
})

test('Backoff verdoppelt je 429, beachtet Retry-After und die Obergrenze', () => {
  const mid = () => 0.5 // Jitter-neutral
  assert.equal(backoffDelay(20_000, 1, null, mid), 40_000)
  assert.equal(backoffDelay(20_000, 2, null, mid), 80_000)
  assert.equal(backoffDelay(20_000, 3, null, mid), 160_000)
  assert.equal(backoffDelay(20_000, 1, 120_000, mid), 120_000)
  assert.equal(backoffDelay(20_000, 1, 10_000, mid), 40_000)
  assert.equal(backoffDelay(20_000, 10, null, mid), MAX_BACKOFF_MS)
  assert.equal(backoffDelay(20_000, 1, 86_400_000, () => 0.999999), MAX_BACKOFF_MS)
  assert.equal(backoffDelay(20_000, 99, null, () => 0.999999), MAX_BACKOFF_MS)
})

test('Retry-After: Sekunden, HTTP-Datum, fehlend/ungültig', () => {
  assert.equal(parseRetryAfter('30'), 30_000)
  assert.equal(parseRetryAfter(null), null)
  assert.equal(parseRetryAfter(''), null)
  assert.equal(parseRetryAfter('bald'), null)
  const now = Date.parse('2026-11-07T12:00:00Z')
  assert.equal(parseRetryAfter('Sat, 07 Nov 2026 12:00:45 GMT', now), 45_000)
  assert.equal(parseRetryAfter('Sat, 07 Nov 2026 11:00:00 GMT', now), 0)
})

test('429-Erkennung und Retry-After im ApiError', () => {
  assert.ok(isRateLimited(new ApiError('x', 429, 5_000)))
  assert.equal(new ApiError('x', 429).retryAfterMs, null)
  assert.ok(!isRateLimited(new ApiError('x', 500)))
  assert.ok(!isRateLimited(new TypeError('network')))
})

test('Störungen: fällig nach etwa einer Minute, beim ersten Mal sofort', () => {
  assert.ok(isDue(null, 0, 60_000))
  assert.ok(!isDue(0, 40_000, 60_000))
  assert.ok(isDue(0, 55_000, 60_000)) // 3. Abfahrtszyklus mit Jitter
  assert.ok(isDue(0, 60_000, 60_000))
})

/** Poller mit virtueller Zeit und steuerbarer Sichtbarkeit. */
function fakeEnv() {
  let now = 0
  let hidden = false
  let nextId = 1
  /** @type {Map<number, {at: number, fn: () => void}>} */
  const timers = new Map()
  /** @type {Set<() => void>} */
  const listeners = new Set()
  const env = {
    /** @param {() => void} fn @param {number} ms */
    setTimeout: (fn, ms) => {
      const id = nextId++
      timers.set(id, { at: now + ms, fn })
      return id
    },
    /** @param {any} id */
    clearTimeout: (id) => void timers.delete(id),
    isHidden: () => hidden,
    /** @param {() => void} fn */
    onVisibilityChange: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    random: () => 0.5,
  }
  return {
    env,
    /** @param {boolean} h */
    setHidden(h) {
      hidden = h
      for (const l of listeners) l()
    },
    get pending() {
      return timers.size
    },
    /** Spult die virtuelle Zeit vor und führt fällige Timer (samt Microtasks) aus. */
    /** @param {number} ms */
    async advance(ms) {
      const end = now + ms
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
        if (!due) break
        timers.delete(due[0])
        now = due[1].at
        due[1].fn()
        await new Promise((r) => setImmediate(r))
      }
      now = end
    },
  }
}

test('Poller: nach 429 Backoff, nach Erfolg zurück aufs Normalintervall', async () => {
  const sim = fakeEnv()
  const calls = []
  const script = ['limit', 'limit', 'ok', 'ok']
  const stop = startPoller(
    () => {
      calls.push(1)
      return script[Math.min(calls.length - 1, script.length - 1)] === 'limit' ? { rateLimited: true } : undefined
    },
    20_000,
    sim.env,
  )
  // random=0.5 → Startversatz 1 s
  await sim.advance(1_000)
  assert.equal(calls.length, 1) // 1. Abruf → 429
  await sim.advance(39_999)
  assert.equal(calls.length, 1) // Backoff 40 s
  await sim.advance(1)
  assert.equal(calls.length, 2) // 2. Abruf → 429
  await sim.advance(79_999)
  assert.equal(calls.length, 2) // Backoff 80 s
  await sim.advance(1)
  assert.equal(calls.length, 3) // Erfolg
  await sim.advance(20_000)
  assert.equal(calls.length, 4) // wieder Normalintervall
  stop()
  assert.equal(sim.pending, 0)
})

test('Poller: im versteckten Tab kein Abruf, beim Sichtbarwerden Nachladen', async () => {
  const sim = fakeEnv()
  let calls = 0
  const stop = startPoller(() => void calls++, 20_000, sim.env)
  sim.setHidden(true)
  await sim.advance(120_000)
  assert.equal(calls, 0)
  sim.setHidden(false)
  await sim.advance(5_000)
  assert.equal(calls, 1)
  stop()
})

test('Poller: während des Backoffs löst Sichtbarwerden keinen vorzeitigen Abruf aus', async () => {
  const sim = fakeEnv()
  let calls = 0
  startPoller(() => (calls++, { rateLimited: true }), 20_000, sim.env)
  await sim.advance(2_000)
  assert.equal(calls, 1)
  sim.setHidden(true)
  sim.setHidden(false)
  await sim.advance(30_000)
  assert.equal(calls, 1)
})

test('Poller: ein werfendes load beendet den Takt nicht', async () => {
  const sim = fakeEnv()
  let calls = 0
  startPoller(() => {
    calls++
    throw new Error('boom')
  }, 20_000, sim.env)
  await sim.advance(2_000 + 20_000)
  assert.equal(calls, 2)
})
