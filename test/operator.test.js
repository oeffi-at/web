// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { readOperator } from '../src/lib/server/operator.ts'

const env = { OPERATOR_NAME: ' Erika Mustermann ', OPERATOR_LOCATION: 'Musterstadt', OPERATOR_EMAIL: 'kontakt@öffi.example' }

test('Betreiberangaben kommen aus der Umgebung, die Adresse in zwei Teilen', () => {
  assert.deepEqual(readOperator({ env }), {
    name: 'Erika Mustermann',
    location: 'Musterstadt',
    contact: { user: 'kontakt', domain: 'öffi.example' },
  })
})

test('fehlende Angaben brechen ab und nennen die Variablen', () => {
  assert.throws(() => readOperator({ env: { ...env, OPERATOR_NAME: ' ', OPERATOR_EMAIL: undefined } }), /OPERATOR_NAME, OPERATOR_EMAIL/)
  assert.equal(readOperator({ env: {}, example: true }).contact.domain, 'example.org')
})

test('eine ungültige Adresse bricht ab', () => {
  for (const value of ['kontakt', 'a@b@c', '@example.org', 'a@', 'a b@example.org', 'a@x/y']) {
    assert.throws(() => readOperator({ env: { ...env, OPERATOR_EMAIL: value } }), /OPERATOR_EMAIL/, value)
  }
})
