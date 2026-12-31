// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchAllPages } from '../src/lib/api/paginate.ts'

const opts = { maxPages: 50, concurrency: 4 }
/** @param {number} ms */
const delay = (ms) => new Promise((r) => setTimeout(r, ms))

/** Fake-Backend mit `total` Seiten à 2 Items; spätere Seiten antworten schneller. */
/** @param {number} total */
function backend(total) {
  /** @type {number[]} */
  const calls = []
  let inFlight = 0
  let maxInFlight = 0
  /** @param {number} page */
  const fetchPage = async (page) => {
    calls.push(page)
    inFlight++
    maxInFlight = Math.max(maxInFlight, inFlight)
    await delay((total - page) % 3)
    inFlight--
    return { items: [`p${page}a`, `p${page}b`], totalPages: total }
  }
  return { fetchPage, calls, maxInFlight: () => maxInFlight }
}

test('single page: one request', async () => {
  const b = backend(1)
  assert.deepEqual(await fetchAllPages(b.fetchPage, opts), ['p1a', 'p1b'])
  assert.deepEqual(b.calls, [1])
})

test('multiple pages are combined in page order despite out-of-order responses', async () => {
  const b = backend(9)
  const out = await fetchAllPages(b.fetchPage, opts)
  assert.deepEqual(out, Array.from({ length: 9 }, (_, i) => [`p${i + 1}a`, `p${i + 1}b`]).flat())
  assert.equal(b.calls[0], 1)
  assert.equal(b.calls.length, 9)
})

test('page 1 is fetched alone before the others start', async () => {
  const b = backend(3)
  await fetchAllPages(b.fetchPage, opts)
  assert.deepEqual(b.calls.slice(0, 1), [1])
})

test('empty first page returns empty without further requests', async () => {
  /** @type {number[]} */
  const calls = []
  const out = await fetchAllPages(async (/** @type {number} */ p) => { calls.push(p); return { items: /** @type {string[]} */ ([]), totalPages: 5 } }, opts)
  assert.deepEqual(out, [])
  assert.deepEqual(calls, [1])
})

test('a failing page rejects the whole call and stops starting new pages', async () => {
  /** @type {number[]} */
  const calls = []
  /** @param {number} page */
  const fetchPage = async (page) => {
    calls.push(page)
    await delay(1)
    if (page === 3) throw new Error('boom')
    return { items: [page], totalPages: 30 }
  }
  await assert.rejects(fetchAllPages(fetchPage, { maxPages: 50, concurrency: 2 }), /boom/)
  assert.ok(calls.length < 30)
})

test('a failing first page rejects', async () => {
  await assert.rejects(fetchAllPages(async () => { throw new Error('first') }, opts), /first/)
})

test('maxPages caps the requests even if total_pages is larger', async () => {
  const b = backend(500)
  const out = await fetchAllPages(b.fetchPage, { maxPages: 50, concurrency: 4 })
  assert.equal(b.calls.length, 50)
  assert.equal(out.length, 100)
  assert.ok(!b.calls.includes(51))
})

test('concurrency limit is respected', async () => {
  const b = backend(20)
  await fetchAllPages(b.fetchPage, { maxPages: 50, concurrency: 4 })
  assert.equal(b.maxInFlight(), 4)
  const b2 = backend(20)
  await fetchAllPages(b2.fetchPage, { maxPages: 50, concurrency: 1 })
  assert.equal(b2.maxInFlight(), 1)
})
