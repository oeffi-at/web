// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Archiv — Werkzeug-Optik statt Dashboard.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ARCHIVE_PATH = fileURLToPath(new URL('../src/routes/[city=city]/archiv/+page.svelte', import.meta.url))
const FILTER_BAR_PATH = fileURLToPath(new URL('../src/lib/components/FilterBar.svelte', import.meta.url))
const PAGE_INTRO_PATH = fileURLToPath(new URL('../src/lib/components/PageIntro.svelte', import.meta.url))

const archiveSrc = readFileSync(ARCHIVE_PATH, 'utf-8')
const filterBarSrc = readFileSync(FILTER_BAR_PATH, 'utf-8')
const pageIntroSrc = readFileSync(PAGE_INTRO_PATH, 'utf-8')

test('Archiv zeigt kein Eyebrow mehr ("kein Eyebrow-Marketing")', () => {
  assert.doesNotMatch(archiveSrc, /eyebrow=\{/, 'PageIntro darf im Archiv keinen eyebrow-Prop mehr bekommen')
})

test('PageIntro rendert den Eyebrow nur noch bedingt (bleibt für die Startseite nutzbar)', () => {
  assert.match(pageIntroSrc, /\{#if eyebrow\}/)
  assert.match(pageIntroSrc, /eyebrow\?:\s*string/, 'eyebrow muss optional sein')
})

test('Tagesüberschriften im Archiv haben einen dünnen Trenner (border-b), keine eigene Fläche', () => {
  assert.match(archiveSrc, /border-b border-border\/60/)
})

test('FilterBar: Status-/Zeitraum-Dropdown-Trigger zeigen den aktuellen Wert, nicht nur einen Zähler', () => {
  assert.match(filterBarSrc, /statusButtonLabel/)
  assert.match(filterBarSrc, /dateRangeButtonLabel/)
  // Der alte "Status (N)"-Zähler-Stil darf nicht zurückkehren.
  assert.doesNotMatch(filterBarSrc, /appState\.selectedStatus\.size\}\)/)
})

test('FilterBar kennt auch das archiv-eigene 90-Tage-Preset für die Label-Anzeige', () => {
  assert.match(filterBarSrc, /'90d':\s*'filter\.date90d'/)
})
