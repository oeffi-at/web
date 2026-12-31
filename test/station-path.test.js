// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { stationIdFromParam, stationNameToSlug, stationPath } from '../src/lib/stationPath.ts'

test('creates stable ASCII station slugs', () => {
  assert.equal(stationNameToSlug('Bösendorfer Str., Karlsplatz'), 'boesendorfer-str-karlsplatz')
  assert.equal(stationNameToSlug('Äußere Mariahilfer Straße'), 'aeussere-mariahilfer-strasse')
  assert.equal(stationNameToSlug('Parlament, U Volkstheater'), 'parlament-u-volkstheater')
})

test('builds and parses canonical station paths', () => {
  assert.equal(
    stationPath({ id: 60200246, name: 'Parlament, U Volkstheater' }),
    '/haltestelle/60200246-parlament-u-volkstheater',
  )
  assert.equal(stationIdFromParam('60200246-old-name'), 60200246)
  assert.equal(stationIdFromParam('not-a-station'), null)
})
