// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { flapSequence, normalizeFlap, flapText, flapTime, flapLines, flapLayout, FLAP_CHARS, FLAP_MS, FLAP_FALL_MS, FLAP_LAND_MS, FLAP_SETTLE_MS, flapStepTiming, flapRunDuration, FLAP_FAST_MS } from '../src/lib/embed/flap.ts'

test('Fallblatt: Zeichenvorrat, Umlaute, ß, Akzente, Sonderzeichen', () => {
  assert.equal(normalizeFlap('Schönbrunn'), 'SCHÖNBRUNN')
  assert.equal(normalizeFlap('Küniglberg, ORF-Zentrum'), 'KÜNIGLBERG, ORF-ZENTRUM')
  assert.equal(normalizeFlap('Straße'), 'STRASSE')
  assert.equal(normalizeFlap('Café Égalité'), 'CAFE EGALITE')
  assert.equal(normalizeFlap('Bhf. Meidling S U, Eichenstraße'), 'BHF. MEIDLING S U, EICHENSTRASSE')
  assert.equal(normalizeFlap('U6: Neue Donau'), 'U6: NEUE DONAU')
  assert.equal(normalizeFlap('a&b#c'), 'A B C')
  for (const char of normalizeFlap('Ärger über Öl, Ñandú! 100 %')) assert.ok(FLAP_CHARS.includes(char), char)
})

test('Fallblatt: feste Feldzahl, Kürzen und Auffüllen', () => {
  assert.equal(flapText('Leopoldau', 12), 'LEOPOLDAU   ')
  assert.equal(flapText('Bhf. Meidling S U, Eichenstraße', 10), 'BHF. MEIDL')
  assert.equal(flapText('U1', 3, 'right'), ' U1')
  assert.equal(flapText('', 2), '  ')
  assert.equal(flapText('Ö', 0), '')
  assert.equal(flapTime('09:05'), '0905')
})

test('Fallblatt: Hinweise wortweise in Zeilen', () => {
  assert.deepEqual(flapLines('U6: Neue Donau, kein Halt Richtung Floridsdorf', 20), ['U6: NEUE DONAU, KEIN', 'HALT RICHTUNG', 'FLORIDSDORF'])
  assert.deepEqual(flapLines('Donaudampfschifffahrt', 8), ['DONAUDAM', 'PFSCHIFF', 'FAHRT'])
  assert.deepEqual(flapLines('', 10), [])
  for (const line of flapLines('Ein sehr langer Hinweis über mehrere Zeilen der Tafel', 12)) assert.ok(line.length <= 12)
})

test('Fallblatt: Spaltenaufteilung nach Breite', () => {
  for (const width of [390, 800]) {
    const l = flapLayout(width)
    const columns = l.remark > 0 ? 5 : 4
    assert.equal(l.line + l.time + l.remark + l.gate + l.destination + columns - 1, l.total)
    assert.ok(l.destination >= 14)
  }
  assert.equal(flapLayout(390).remark, 0)
  assert.equal(flapLayout(800).remark, 7)
})

test('Fallblatt: Linienspalte wächst auf breiten Tafeln bis 5 Felder für ÖBB-Linien', () => {
  assert.equal(flapLayout(800).line, 3)
  assert.equal(flapLayout(800, 5).line, 5)
  assert.equal(flapLayout(800, 9).line, 5)
  assert.equal(flapLayout(800, 1).line, 3)
  // Schmal bleibt es bei 3 Feldern, damit das Ziel lesbar bleibt.
  assert.equal(flapLayout(390, 5).line, 3)
  const l = flapLayout(800, 5)
  assert.equal(l.line + l.time + l.remark + l.gate + l.destination + 4, l.total)
  assert.equal(l.destination, flapLayout(800).destination - 2)
})

test('Fallblatt: Klappfolge vorwärts durch den Zeichenvorrat bis zum Ziel, ohne Abkürzung', () => {
  // Wie an einer echten Tafel: vorwärts durch den Vorrat bis zum Ziel.
  assert.deepEqual(flapSequence('A', 'D'), ['B', 'C', 'D'])
  // Kurzer Weg: nur eine Klappe, das Feld ist früh fertig.
  assert.deepEqual(flapSequence('C', 'D'), ['D'])
  // Langer Weg: voller Weg, nicht abgekürzt (Spezifikation 4.5).
  assert.equal(flapSequence('A', 'Z').length, 25)
  assert.equal(flapSequence('A', 'Z').join(''), 'BCDEFGHIJKLMNOPQRSTUVWXYZ')
  // Rückwärts: über das Ende des Vorrats und das Leerzeichen weiter, ganzer Umlauf minus eins.
  assert.equal(flapSequence('C', 'B').length, FLAP_CHARS.length - 1)
  // Auf Wunsch begrenzt: die letzten Zeichen vor dem Ziel.
  assert.deepEqual(flapSequence('A', 'Z', 4), ['W', 'X', 'Y', 'Z'])
  // Rückwärts geht ein Modul nicht: es läuft über das Ende des Vorrats weiter.
  assert.equal(flapSequence('C', 'B').at(-1), 'B')
  assert.deepEqual(flapSequence(' ', 'B'), ['A', 'B'])
  // Ziffern nur durch Ziffern.
  assert.deepEqual(flapSequence('8', '1'), ['9', '0', '1'])
  assert.deepEqual(flapSequence('3', '4'), ['4'])
  assert.deepEqual(flapSequence('A', 'A'), [])
  assert.deepEqual(flapSequence('A', '€'), ['€'])
})

test('Fallblatt: Takt nach Spezifikation (110 + 110 + 60 ms)', () => {
  assert.equal(FLAP_FALL_MS, 110)
  assert.equal(FLAP_LAND_MS, 110)
  assert.equal(FLAP_SETTLE_MS, 60)
  assert.equal(FLAP_MS, 280)
})

test('Fallblatt: Schnelllauf, nur die letzten zwei Klappen im vollen Takt', () => {
  assert.deepEqual(flapStepTiming(1), { fall: 110, land: 110, step: 280 })
  assert.deepEqual(flapStepTiming(2), { fall: 110, land: 110, step: 280 })
  assert.equal(flapStepTiming(3).step, FLAP_FAST_MS)
  assert.ok(flapStepTiming(3).fall + flapStepTiming(3).land <= FLAP_FAST_MS)
  assert.equal(flapRunDuration(1), 280)
  // Voller Umlauf durch den Zeichenvorrat: deutlich unter 3 s statt gut 13 s.
  const longest = flapRunDuration(FLAP_CHARS.length - 1)
  assert.ok(longest < 3000, `${longest} ms`)
  // Lange Wege enden später als kurze: die Tafel beruhigt sich nach und nach.
  assert.ok(flapRunDuration(20) > flapRunDuration(5))
})
