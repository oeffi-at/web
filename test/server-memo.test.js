// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { memoizeAsync } from '../src/lib/server/memo.ts'

test('liefert innerhalb der TTL den abgelegten Wert, danach einen neuen', async () => {
  let time = 1_000
  let calls = 0
  const get = memoizeAsync(async () => ++calls, { ttlMs: 600, now: () => time })

  assert.equal(await get(), 1)
  time += 599
  assert.equal(await get(), 1)
  time += 1
  assert.equal(await get(), 2)
  assert.equal(calls, 2)
})

test('gleichzeitige Aufrufe teilen sich einen Abruf', async () => {
  let calls = 0
  /** @type {(value: number) => void} */
  let release = () => {}
  const get = memoizeAsync(
    () => {
      calls++
      return new Promise((resolve) => (release = resolve))
    },
    { ttlMs: 600 },
  )

  const both = Promise.all([get(), get()])
  release(7)
  assert.deepEqual(await both, [7, 7])
  assert.equal(calls, 1)
})

test('ein Fehlschlag wird nicht abgelegt', async () => {
  let calls = 0
  const get = memoizeAsync(
    async () => {
      if (++calls === 1) throw new Error('backend down')
      return 'ok'
    },
    { ttlMs: 600 },
  )

  await assert.rejects(get(), /backend down/)
  assert.equal(await get(), 'ok')
  assert.equal(await get(), 'ok')
  assert.equal(calls, 2)
})

test('shouldCache hält ein unvollständiges Ergebnis aus dem Cache heraus', async () => {
  const results = [[], ['a'], ['b']]
  let calls = 0
  const get = memoizeAsync(async () => results[calls++], {
    ttlMs: 600,
    shouldCache: (value) => value.length > 0,
  })

  assert.deepEqual(await get(), [])
  assert.deepEqual(await get(), ['a'])
  assert.deepEqual(await get(), ['a'])
  assert.equal(calls, 2)
})
