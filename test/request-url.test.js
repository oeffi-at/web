// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { parseRequestUrl } from '../server/request-url.js'

test('parses paths and query strings against an internal origin', () => {
  const url = parseRequestUrl('/stoerung/123?archive=1')

  assert.equal(url.origin, 'http://localhost')
  assert.equal(url.pathname, '/stoerung/123')
  assert.equal(url.searchParams.get('archive'), '1')
})

test('falls back to the root path for a missing request target', () => {
  assert.equal(parseRequestUrl(undefined).pathname, '/')
})

test('request parsing does not depend on an untrusted Host header', () => {
  const malformedHosts = ['', 'not a host', '[broken', 'host.example\r\nX-Injected: yes']

  for (const host of malformedHosts) {
    // Host is deliberately irrelevant to parseRequestUrl. This documents the
    // regression: constructing the URL from `http://${host}` used to throw.
    assert.doesNotThrow(() => parseRequestUrl('/status?host=' + encodeURIComponent(host)))
  }
})
