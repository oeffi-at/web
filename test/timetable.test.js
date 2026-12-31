// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Soll-Fahrplan im Abfahrtsmonitor (oeffi-api ADR-0055): Uhrzeit, Kürzen
// vergangener Abfahrten, fehlender Fahrplan, Einbindung in StationMonitor.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { timetableClock, upcomingTimetable, timetableMissingForDay, viaText, trainMetaParts, timetableKey, TimetableLoadTracker } from '../src/lib/timetable.ts'

/** @param {string} p */
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('Uhrzeit kommt aus der Wiener Zeit der API, nicht aus der Zeitzone des Geräts', () => {
  assert.equal(timetableClock('2026-12-09T14:05:00+01:00'), '14:05')
  assert.equal(timetableClock('2026-07-01T00:03:00+02:00'), '00:03')
  assert.equal(timetableClock('kaputt'), '')
})

test('vergangene Abfahrten fallen nach einer Minute weg, Rest in Zeitfolge', () => {
  const now = Date.parse('2026-12-09T14:05:00+01:00')
  const deps = [
    { time_planned: '2026-12-09T14:10:00+01:00', line: 'S1', operator: 'oebb', towards: 'Wien' },
    { time_planned: '2026-12-09T14:04:30+01:00', line: 'S2', operator: 'oebb', towards: 'Wien' },
    { time_planned: '2026-12-09T14:00:00+01:00', line: 'S3', operator: 'oebb', towards: 'Wien' },
  ]
  assert.deepEqual(upcomingTimetable(deps, now).map((d) => d.line), ['S2', 'S1'])
})

test('fehlender Fahrplan für den Tag wird erkannt', () => {
  assert.equal(timetableMissingForDay([]), true)
  assert.equal(timetableMissingForDay([{ covers_requested_day: true }]), false)
  assert.equal(timetableMissingForDay([{ covers_requested_day: true }, { covers_requested_day: false }]), true)
})

test('„über“ nennt höchstens drei Halte', () => {
  assert.equal(viaText(['Meidling', 'Mödling', 'Baden', 'Wr. Neustadt']), 'Meidling, Mödling, Baden')
})

test('StationMonitor bindet Züge und Fahrplan-Ersatz als eigene Blöcke ein', () => {
  const src = read('src/lib/components/monitor/StationMonitor.svelte')
  assert.match(src, /<TimetableList variant="trains"/)
  assert.match(src, /<TimetableList variant="fallback"/)
})

test('zweite Zeile einer Zug-Abfahrt: Gleis nur am Handy, Zugnummer nur wenn sie mehr sagt als die Linie', () => {
  const labels = { track: (/** @type {string} */ x) => `Gleis ${x}`, via: (/** @type {string} */ x) => `über ${x}` }
  assert.deepEqual(trainMetaParts({ line: 'S2', platform: '6', train_number: 'S 22784', via: ['Meidling'] }, labels), [
    { text: 'Gleis 6', strong: true, mobileOnly: true },
    { text: 'S 22784', strong: true },
    { text: 'über Meidling' },
  ])
  assert.deepEqual(trainMetaParts({ line: 'NJ466', platform: null, train_number: 'NJ 466', via: [] }, labels), [])
})

test('Neuladen: höchstens alle 5 Minuten je Haltestelle, fremde Daten sofort weg', () => {
  const tracker = new TimetableLoadTracker(300_000)
  assert.deepEqual(tracker.start(1, 0), { load: true, clear: true })
  assert.deepEqual(tracker.start(1, 1_000), { load: false, clear: false }, 'Anfrage läuft schon')
  tracker.applied(1, 2_000)
  tracker.finished(1)
  assert.deepEqual(tracker.start(1, 100_000), { load: false, clear: false }, 'innerhalb der 5 Minuten')
  assert.deepEqual(tracker.start(2, 100_000), { load: true, clear: true }, 'andere Haltestelle: leeren und laden')
  tracker.applied(2, 101_000)
  tracker.finished(2)
  assert.deepEqual(tracker.start(1, 102_000), { load: true, clear: true }, 'zurück zu 1: nicht die Daten von 2 zeigen')
})

test('verworfene oder fehlgeschlagene Antwort zählt nicht als geladen', () => {
  const tracker = new TimetableLoadTracker(300_000)
  tracker.start(1, 0)
  tracker.finished(1)
  assert.deepEqual(tracker.start(1, 1_000), { load: true, clear: true })
})

test('gleiche Abfahrten erscheinen einmal, der Schlüssel enthält keine Position', () => {
  const dep = { time_planned: '2026-12-09T14:10:00+01:00', line: '13A', operator: 'wiener-linien', towards: 'Skodagasse', platform: null, train_number: null }
  assert.equal(upcomingTimetable([dep, { ...dep }], 0).length, 1)
  assert.equal(upcomingTimetable([dep, { ...dep, platform: '2' }], 0).length, 2)
  assert.equal(timetableKey(dep), timetableKey({ ...dep }))
})
