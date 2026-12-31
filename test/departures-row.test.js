// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// DepartureRow.svelte (aus dem vormaligen
// platformCard-Snippet in abfahrtsmonitor/+page.svelte herausgezogen) darf
// keine permanente Steig-/RBL-Spalte zurückbringen (UX-Korrektur, real
// gemeldeter Rückfall-Kandidat) und muss genau einen Rendering-Pfad für die
// Countdown-Zelle haben.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const MONITOR_COMPONENTS_DIR = fileURLToPath(new URL('../src/lib/components/monitor', import.meta.url))
const STATION_MONITOR_PATH = fileURLToPath(new URL('../src/lib/components/monitor/StationMonitor.svelte', import.meta.url))

const departureRowFull = readFileSync(`${MONITOR_COMPONENTS_DIR}/DepartureRow.svelte`, 'utf-8')
const stationMonitorSrc = readFileSync(STATION_MONITOR_PATH, 'utf-8')

// Der Kopfkommentar erklärt bewusst AUSFÜHRLICH, warum platform_label/rbl/
// "Steig" NICHT gerendert werden — er nennt diese Begriffe deshalb selbst.
// Die eigentliche Prüfung gilt nur dem tatsächlichen Code nach den
// Kommentaren am Dateianfang (Copyright-Header und Kopfkommentar).
const departureRowSrc = departureRowFull.replace(/^(\s*<!--[\s\S]*?-->)+/, '')

test('DepartureRow.svelte referenziert weder platform_label noch rbl (nur im erklärenden Kopfkommentar, nicht im Code)', () => {
  assert.doesNotMatch(departureRowSrc, /platform_label/)
  assert.doesNotMatch(departureRowSrc, /\.rbl\b/)
})

test('DepartureRow.svelte hat genau einen Rendering-Pfad für die Countdown-Zelle (kein zweites Steig-Feld)', () => {
  const matches = [...departureRowSrc.matchAll(/next\.countdown/g)]
  // Eine Stelle für den Text ("jetzt"/"in N Min"), potenziell eine zweite für
  // das Barrierefrei-Bedingung — aber keine separate zweite Zeit-/Steig-Spalte.
  assert.ok(matches.length <= 2, `erwartet höchstens 2 Vorkommen von next.countdown, gefunden ${matches.length}`)
  assert.doesNotMatch(departureRowSrc, /steig/i, 'kein Steig-Text/-Label im gerenderten Markup')
})

test('DepartureRow.svelte zeigt Klimatisiert nur bei air_conditioned === true (null bleibt ohne Icon)', () => {
  assert.match(departureRowSrc, /air_conditioned === true/)
  assert.doesNotMatch(departureRowSrc, /!\s*[\w.]*air_conditioned\b(?! ===)/, 'null darf nicht als „nicht klimatisiert" gelesen werden')
  assert.match(departureRowSrc, /monitor\.airConditioned/)
  // Immer an derselben Stelle (nächste Abfahrt), nicht mal neben der Richtung, mal neben der Zeit.
  assert.equal([...departureRowSrc.matchAll(/<Snowflake /g)].length, 1)
  assert.doesNotMatch(departureRowSrc, /allAirConditioned/)
})

test('StationMonitor.svelte rendert Abfahrten über DepartureRow, kein platformCard-Snippet mehr', () => {
  assert.match(stationMonitorSrc, /<DepartureRow/)
  assert.doesNotMatch(stationMonitorSrc, /\{#snippet platformCard/)
  assert.doesNotMatch(stationMonitorSrc, /\{@render platformCard/)
})

test('die Sammelzeile "ohne aktuelle Abfahrt" bleibt kompakt (keine volle {#each}-Liste im Default-Zustand)', () => {
  assert.match(stationMonitorSrc, /linesWithoutDeparturesOne|linesWithoutDepartures/, 'Sammelzeilen-Text muss vorhanden sein')
  // Die volle Liste rendert nur INNERHALB des {#if noDeparturesExpanded}-Zweigs.
  const expandedIndex = stationMonitorSrc.indexOf('{#if noDeparturesExpanded}')
  assert.ok(expandedIndex !== -1, 'noDeparturesExpanded-Zweig nicht gefunden')
  const beforeExpanded = stationMonitorSrc.slice(0, expandedIndex)
  const eachInPlatformsWithoutDepartures = [...beforeExpanded.matchAll(/\{#each platformsWithoutDepartures as/g)]
  assert.equal(
    eachInPlatformsWithoutDepartures.length,
    0,
    'platformsWithoutDepartures darf vor dem noDeparturesExpanded-Zweig nicht als volle Liste gerendert werden',
  )
})

test('Haltestellenseite: Bereich Störungen über StationDisruptions, erreichbar per #stoerungen', () => {
  const src = readFileSync(`${MONITOR_COMPONENTS_DIR}/StationDisruptions.svelte`, 'utf-8')
  assert.match(src, /monitor\.sitesHeading/)
  assert.match(stationMonitorSrc, /<StationDisruptions \{sections\} \/>/)
  assert.match(stationMonitorSrc, /id="stoerungen"/)
  assert.match(stationMonitorSrc, /location\.hash === '#stoerungen'/)
})

test('DepartureRow.svelte nutzt bei genau einer Meldung die Singular-Schlüssel (kein "1 Meldungen")', () => {
  assert.match(departureRowSrc, /monitor\.lineAlertsOne/)
  assert.match(departureRowSrc, /monitor\.lineAlertsShortOne/)
  for (const lang of ['de-AT', 'en']) {
    const i18n = readFileSync(fileURLToPath(new URL(`../src/lib/i18n/${lang}.ts`, import.meta.url)), 'utf-8')
    assert.match(i18n, /lineAlertsOne:/, `${lang}: lineAlertsOne fehlt`)
    assert.match(i18n, /lineAlertsShortOne:/, `${lang}: lineAlertsShortOne fehlt`)
  }
})
