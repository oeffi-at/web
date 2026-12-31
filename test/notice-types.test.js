// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { noticeType } from '../src/lib/noticeTypes.ts'

// Deckt die Klassifikation ab, auf der die "Aktuell"-Seite (Redesign Phase 3:
// akute Gruppe voll sichtbar, vier andere Gruppen als kompakte Kachel) sowie
// die Meldungsgruppen-Entscheidung im Umsetzungsplan beruhen — NoticeType
// ist rein clientseitig aus vorhandenen Feldern abgeleitet, keine eigene
// Backend-Kategorie (siehe Plan-Dokument).

/** @param {Partial<import('../src/lib/types/index.ts').Disruption>} overrides */
function baseDisruption(overrides = {}) {
  return /** @type {import('../src/lib/types/index.ts').Disruption} */ ({
    is_stop_change: false,
    kind: 'disruption',
    is_news: false,
    start_time: null,
    status: 'active',
    ...overrides,
  })
}

test('a stop change is classified as stop_change regardless of kind', () => {
  const d = baseDisruption({ is_stop_change: true, kind: 'construction' })
  assert.equal(noticeType(d), 'stop_change')
})

test('construction/elevator kind map to their own notice type', () => {
  assert.equal(noticeType(baseDisruption({ kind: 'construction' })), 'construction')
  assert.equal(noticeType(baseDisruption({ kind: 'elevator' })), 'elevator')
})

test('a news item is always planned, even without a future start_time', () => {
  assert.equal(noticeType(baseDisruption({ is_news: true })), 'planned')
})

test('a future start_time makes an otherwise-acute disruption planned', () => {
  const now = Date.parse('2026-09-06T12:00:00Z')
  const future = baseDisruption({ start_time: '2026-09-07T00:00:00Z' })
  assert.equal(noticeType(future, now), 'planned')
})

test('everything else falls back to acute', () => {
  assert.equal(noticeType(baseDisruption()), 'acute')
})

// displayStatus lebt in src/lib/disruptionLifecycle.ts — siehe
// disruption-lifecycle.test.js.
