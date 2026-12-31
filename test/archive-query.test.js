// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// PR #86 Re-Review: Archiv-Statusfilter. „Geplant" war serverseitig nicht
// abbildbar (lifecycle=current) und wurde zusätzlich durch ein implizites
// to=jetzt (start_time < to) eliminiert.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  archiveLifecycle, archiveUpperBound, clearsRangeForPlanned, isPastPreset, isPresetRange, offersPastPresets, presetAfterCalendarChange,
} from '../src/lib/archiveQuery.ts'
import { categoryLabel } from '../src/lib/categoryLabel.ts'

const archiveSrc = readFileSync(fileURLToPath(new URL('../src/routes/[city=city]/archiv/+page.svelte', import.meta.url)), 'utf-8')
const now = new Date('2026-09-27T10:00:00Z')
/** @param {...('active' | 'planned' | 'ended')} s */
const sel = (...s) => new Set(s)

test('lifecycle: jede Status-Kombination wird exakt abgebildet', () => {
  assert.equal(archiveLifecycle(sel()), undefined, 'keine Auswahl → Archiv-Default ohne Statusfilter')
  assert.equal(archiveLifecycle(sel('active')), 'active')
  assert.equal(archiveLifecycle(sel('planned')), 'planned')
  assert.equal(archiveLifecycle(sel('ended')), 'ended')
  assert.equal(archiveLifecycle(sel('planned', 'active')), 'active,planned')
  assert.equal(archiveLifecycle(sel('ended', 'active')), 'active,ended')
  assert.equal(archiveLifecycle(sel('ended', 'planned')), 'planned,ended')
  assert.equal(archiveLifecycle(sel('ended', 'planned', 'active')), undefined, 'alle drei → kein Statusfilter')
})

test('„Geplant" ist nie mehr current (das lieferte auch Aktive)', () => {
  for (const s of [sel('planned'), sel('planned', 'ended')]) assert.doesNotMatch(archiveLifecycle(s) ?? '', /current|active/)
})

test('to: ohne eigenes Enddatum nur dann jetzt, wenn „Geplant" nicht gewählt ist', () => {
  const iso = now.toISOString()
  assert.equal(archiveUpperBound(sel(), undefined, now), iso, 'Archiv-Default wie bisher')
  assert.equal(archiveUpperBound(sel('active'), undefined, now), iso)
  assert.equal(archiveUpperBound(sel('ended'), undefined, now), iso)
  assert.equal(archiveUpperBound(sel('active', 'ended'), undefined, now), iso)
  for (const s of [sel('planned'), sel('active', 'planned'), sel('planned', 'ended'), sel('active', 'planned', 'ended')]) {
    assert.equal(archiveUpperBound(s, undefined, now), undefined, `${[...s]}: künftige Starts dürfen nicht abgeschnitten werden`)
  }
})

test('geplante Meldung mit künftigem start_time wird unter „Geplant" gefunden (keine start_time-Schranke)', () => {
  const futureStart = Date.parse('2026-10-03T06:00:00Z')
  const to = archiveUpperBound(sel('planned'), undefined, now)
  assert.ok(to === undefined || futureStart < Date.parse(to))
  assert.equal(archiveLifecycle(sel('planned')), 'planned')
})

test('ein händisch gewähltes Enddatum bleibt Zeitraumfilter — auch mit „Geplant"', () => {
  const end = '2026-09-20T21:59:59.999Z'
  for (const s of [sel(), sel('planned'), sel('ended')]) assert.equal(archiveUpperBound(s, end, now), end)
})

test('Presets enden heute und zählen nicht als eigenes Enddatum', () => {
  assert.equal(isPresetRange('7d', '2026-09-27', '2026-09-27'), true)
  assert.equal(isPresetRange('today', '2026-09-27', '2026-09-27'), true)
  assert.equal(isPresetRange('custom', '2026-09-27', '2026-09-27'), false)
  assert.equal(isPresetRange(null, '2026-09-20', '2026-09-27'), false)
  // Kalender nach Preset: datePreset bleibt stehen, das frühere Ende ist echt.
  assert.equal(isPresetRange('7d', '2026-09-20', '2026-09-27'), false)
})

test('Archivseite nutzt archiveQuery statt eigener Status-/to-Logik', () => {
  assert.match(archiveSrc, /lifecycle: archiveLifecycle\(appState\.selectedStatus\)/)
  assert.match(archiveSrc, /archiveUpperBound\(appState\.selectedStatus, customEnd, now\)/)
  assert.doesNotMatch(archiveSrc, /:\s*new Date\(\)\.toISOString\(\)/, 'kein unbedingtes to=jetzt mehr')
  assert.doesNotMatch(archiveSrc, /lifecycle: hasEnded/)
})

test('EN-Archiv: Kategorien über categoryLabel mit title_en und deutschem Fallback', () => {
  assert.doesNotMatch(archiveSrc, /\{cat\.title\}/)
  assert.doesNotMatch(archiveSrc, /selectedCategory\)\?\.title\}/)
  assert.match(archiveSrc, /categoryLabel\(cat, getLocale\(\)\)/)
  assert.match(archiveSrc, /lang=\{label\.lang\}/)
  assert.match(archiveSrc, /lang=\{selectedCategoryLabel\.lang\}/)
  assert.deepEqual(categoryLabel({ title: 'Bauarbeiten', title_en: 'Construction work' }, 'en'), { text: 'Construction work', lang: 'en' })
  assert.deepEqual(categoryLabel({ title: 'Bauarbeiten', title_en: null }, 'en'), { text: 'Bauarbeiten', lang: 'de' })
  assert.deepEqual(categoryLabel({ title: 'Bauarbeiten', title_en: '  ' }, 'en'), { text: 'Bauarbeiten', lang: 'de' })
  assert.deepEqual(categoryLabel({ title: 'Bauarbeiten', title_en: 'Construction work' }, 'de-AT'), { text: 'Bauarbeiten', lang: 'de' })
})

// PR #87 Re-Review: nach dem 7d-Default wählt der Kalender direkt einen
// anderen Zeitraum — datePreset blieb '7d', mit „Geplant" fiel dann die obere
// Schranke weg.
test('7d-Preset → Startdatum im Kalender ändern (Ende bleibt heute) → custom, to bleibt gesetzt', () => {
  const todayKey = '2026-09-27'
  const state = { datePreset: /** @type {any} */ ('7d'), from: '2026-09-20', to: todayKey }

  // Unverändertes Preset + Geplant: "bis jetzt", kein künstliches to=now.
  assert.equal(isPresetRange(state.datePreset, state.to, todayKey), true)
  assert.equal(archiveUpperBound(sel('planned'), undefined, now), undefined)

  // Manuell: Start 2026-09-10, Ende weiterhin heute.
  state.datePreset = presetAfterCalendarChange(state.datePreset, state, { from: '2026-09-10', to: todayKey })
  state.from = '2026-09-10'
  assert.equal(state.datePreset, 'custom')
  assert.equal(isPresetRange(state.datePreset, state.to, todayKey), false)

  // Geplant aktiv: die Anfrage behält das Ende des gewählten Tages.
  const endOfDay = '2026-09-27T21:59:59.999Z'
  const customEnd = isPresetRange(state.datePreset, state.to, todayKey) ? undefined : endOfDay
  assert.equal(archiveUpperBound(sel('planned'), customEnd, now), endOfDay)

  // Danach wieder ein Preset: setDatePreset setzt es, der Kalender meldet
  // denselben Zeitraum zurück → das Preset bleibt, kein custom.
  state.datePreset = '30d'
  state.from = '2026-08-28'
  assert.equal(presetAfterCalendarChange(state.datePreset, state, { from: '2026-08-28', to: todayKey }), '30d')
  assert.equal(isPresetRange(state.datePreset, state.to, todayKey), true)
})

test('Kalender: jede abweichende Auswahl ist custom — auch Ende allein, auch Leeren', () => {
  const current = { from: '2026-09-20', to: '2026-09-27' }
  assert.equal(presetAfterCalendarChange('7d', current, { from: '2026-09-20', to: '2026-09-25' }), 'custom')
  assert.equal(presetAfterCalendarChange('7d', current, { from: '2026-09-21', to: null }), 'custom')
  assert.equal(presetAfterCalendarChange('7d', current, { from: null, to: null }), 'custom')
  assert.equal(presetAfterCalendarChange('7d', current, { ...current }), '7d')
})

test('Archivseite markiert manuelle Kalenderänderungen ausdrücklich', () => {
  assert.match(archiveSrc, /<RangeCalendar bind:value=\{dateRange\} onValueChange=\{onCalendarChange\}/)
  assert.match(archiveSrc, /appState\.datePreset = presetAfterCalendarChange\(/)
})

// PR #87 Re-Review: „Letzte 7 Tage + Geplant" wäre ohne obere Schranke eine
// falsche Beschriftung. Die echte Browser-Kette (Beschriftung, URL, Anfrage)
// prüft scripts/browser-qa.mjs.
test('A: 7d aktiv → Geplant wählen → Zeitraum wird zurückgesetzt, keine Schranke aus 7d', () => {
  assert.equal(clearsRangeForPlanned(sel('planned'), '7d'), true)
  // Nach dem Zurücksetzen: kein Preset, kein eigenes Ende.
  assert.equal(archiveUpperBound(sel('planned'), undefined, now), undefined)
  assert.equal(archiveLifecycle(sel('planned')), 'planned')
  for (const p of ['today', '24h', '7d', '30d', '90d']) assert.equal(clearsRangeForPlanned(sel('active', 'planned'), /** @type {any} */ (p)), true, p)
})

test('B/D: ein eigener Zeitraum (custom) bleibt mit Geplant bestehen und begrenzt from/to', () => {
  assert.equal(clearsRangeForPlanned(sel('planned'), 'custom'), false)
  assert.equal(clearsRangeForPlanned(sel('planned'), null), false)
  // Geplant schon aktiv, danach Kalender: custom bleibt, to = Ende des gewählten Tages.
  const preset = presetAfterCalendarChange(null, { from: null, to: null }, { from: '2026-10-01', to: '2026-10-15' })
  assert.equal(preset, 'custom')
  assert.equal(clearsRangeForPlanned(sel('planned'), preset), false)
  const end = '2026-10-15T21:59:59.999Z'
  assert.equal(archiveUpperBound(sel('planned'), isPresetRange(preset, '2026-10-15', '2026-09-28') ? undefined : end, now), end)
})

test('C: 7d + Aktiv/Beendet bleibt 7d', () => {
  for (const s of [sel('active'), sel('ended'), sel('active', 'ended'), sel()]) {
    assert.equal(clearsRangeForPlanned(s, '7d'), false)
    assert.equal(offersPastPresets(s), true)
  }
})

test('E: mit Geplant werden keine Vergangenheits-Presets angeboten (kein „30 Tage" ohne Schranke)', () => {
  assert.equal(offersPastPresets(sel('planned')), false)
  assert.equal(offersPastPresets(sel('active', 'planned')), false)
  assert.equal(isPastPreset('custom'), false)
  assert.equal(isPastPreset(null), false)
  assert.equal(isPastPreset('90d'), true)
})

test('Archiv: Zeitraum-Dropdown der FilterBar geht durch denselben Pfad wie der Dialog und lädt neu', () => {
  const filterBarSrc = readFileSync(fileURLToPath(new URL('../src/lib/components/FilterBar.svelte', import.meta.url)), 'utf-8')
  assert.match(filterBarSrc, /onDatePresetChange = setDatePreset/, 'Default ohne Callback bleibt setDatePreset')
  assert.match(filterBarSrc, /onDatePresetChange\(value === NO_DATE_PRESET \? null : \(value as DatePreset\)\)/)
  assert.match(archiveSrc, /onDatePresetChange=\{changeArchivePreset\}/)
  const fn = archiveSrc.slice(archiveSrc.indexOf('function changeArchivePreset'), archiveSrc.indexOf('function changeArchivePreset') + 200)
  assert.match(fn, /if \(preset === null\) clearDateRange\(\)/)
  assert.match(fn, /else applyDatePreset\(preset\)/)
  assert.match(fn, /load\(1\)/)
  // applyDatePreset setzt appState UND den lokalen Kalenderzeitraum.
  const apply = archiveSrc.slice(archiveSrc.indexOf('function applyDatePreset'), archiveSrc.indexOf('function applyDatePreset') + 250)
  assert.match(apply, /setDatePreset\(preset\)/)
  assert.match(apply, /dateRange = \{/)
})

test('Archiv: Geplant-Regel beim Laden aus der URL und beim Anklicken, Presets ausgeblendet', () => {
  assert.match(archiveSrc, /if \(clearsRangeForPlanned\(appState\.selectedStatus, appState\.datePreset\)\) setDatePreset\(null\)/)
  assert.match(archiveSrc, /if \(clearsRangeForPlanned\(appState\.selectedStatus, appState\.datePreset\)\) clearDateRange\(\)/)
  assert.match(archiveSrc, /datePresetOptions=\{offersPastPresets\(appState\.selectedStatus\)/)
  assert.match(archiveSrc, /\{#each \(offersPastPresets\(appState\.selectedStatus\) \?/)
  assert.match(archiveSrc, /customDateLabel=\{/)
})
