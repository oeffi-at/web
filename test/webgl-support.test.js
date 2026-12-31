// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { supportsWebGL2 } from '../src/lib/webglSupport.ts'

test('returns true when the injected document can create a webgl2 context', () => {
  const fakeContext = {}
  const doc = {
    createElement: () => ({ getContext: (/** @type {string} */ type) => (type === 'webgl2' ? fakeContext : null) }),
  }
  assert.equal(supportsWebGL2(doc), true)
})

test('returns false, not throws, when no webgl2 context is available (e.g. jsdom)', () => {
  const doc = {
    createElement: () => ({ getContext: () => null }),
  }
  assert.equal(supportsWebGL2(doc), false)
})

test('returns false, not throws, when createElement itself throws', () => {
  const doc = {
    createElement: () => { throw new Error('no DOM here') },
  }
  assert.doesNotThrow(() => supportsWebGL2(doc))
  assert.equal(supportsWebGL2(doc), false)
})
