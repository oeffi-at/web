// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// verhindert den Rückfall auf eine Fake-"Zurück zur
// Übersicht"-Navigation für einen Meldungsart-Filterzustand (Ist-Analyse
// Defekt 2) — ein Filterzustand ist keine neue Navigationsebene, sondern
// ändert sich über entfernbare Chips (ActiveFilterChips.svelte).
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROUTES_DIR = fileURLToPath(new URL('../src/routes', import.meta.url))
const COMPONENTS_DIR = fileURLToPath(new URL('../src/lib/components', import.meta.url))
const I18N_DIR = fileURLToPath(new URL('../src/lib/i18n', import.meta.url))

const homeSrc = readFileSync(`${ROUTES_DIR}/[city=city]/(app)/+page.svelte`, 'utf-8')

test('Startseite enthält keine "Zurück zur Übersicht"-Fake-Navigation mehr', () => {
  assert.doesNotMatch(homeSrc, /backToOverview/, 'home.backToOverview darf nicht mehr referenziert werden')
  assert.doesNotMatch(homeSrc, /ArrowLeft/, 'kein ArrowLeft-Icon mehr in der Filterlogik der Startseite')
})

test('Startseite zeigt aktive Filter (Linien und Meldungsarten) als entfernbare Chips', () => {
  assert.match(homeSrc, /import ActiveFilterChips/, 'ActiveFilterChips muss importiert werden')
  // Eine gemeinsame Chip-Zeile unter der Filterleiste, in jedem Zustand der Seite —
  // nicht mehr nur im Zweig mit gewählter Meldungsart.
  assert.match(homeSrc, /\{#if activeChips\.length > 0\}[\s\S]*?<ActiveFilterChips\s+items=\{activeChips\}/)
  assert.match(homeSrc, /key: `line:\$\{line\}`/)
  assert.match(homeSrc, /key: `type:\$\{type\}`/)
})

test('home.backToOverview existiert in keinem Sprachpaket mehr (kein toter Key)', () => {
  for (const file of ['de-AT.ts', 'en.ts']) {
    const src = readFileSync(`${I18N_DIR}/${file}`, 'utf-8')
    assert.doesNotMatch(src, /backToOverview/, `${file} sollte home.backToOverview nicht mehr enthalten`)
  }
})

test('ActiveFilterChips.svelte: root ist bedingt (kein Chip-Rand, wenn keine Filter aktiv)', () => {
  const src = readFileSync(`${COMPONENTS_DIR}/ActiveFilterChips.svelte`, 'utf-8')
  assert.match(src, /\{#if items\.length > 0\}/, 'Komponente darf bei leeren items nichts rendern')
})

test('NoticeCategoryRow/DisruptionListItem erhalten einen accentVar-Prop (Kategorie-Akzent statt Rot)', () => {
  const categoryRowSrc = readFileSync(`${COMPONENTS_DIR}/NoticeCategoryRow.svelte`, 'utf-8')
  const listItemSrc = readFileSync(`${COMPONENTS_DIR}/DisruptionListItem.svelte`, 'utf-8')
  assert.match(categoryRowSrc, /accentVar/)
  assert.match(listItemSrc, /accentVar/)
})

// PR #86 Re-Review: „Aktuell" lädt nur status=active — „Beendet" wäre ein
// unmöglicher Filter und darf weder angeboten noch aus der URL übernommen werden.
test('Aktuell bietet kein „Beendet" an und verwirft es aus geteilten URLs', async () => {
  const { filterKnown } = await import('../src/lib/filterKnown.ts')
  const current = ['active', 'planned']
  assert.deepEqual(filterKnown(['ended'], current), [], 'status=ended → kein versteckter Filterzustand')
  assert.deepEqual(filterKnown(['ended', 'active'], current), ['active'])
  assert.deepEqual(filterKnown(['planned', 'bogus'], current), ['planned'])

  const storeSrc = readFileSync(fileURLToPath(new URL('../src/lib/stores/app.svelte.ts', import.meta.url)), 'utf-8')
  assert.match(storeSrc, /CURRENT_STATUS_FILTERS: readonly StatusFilter\[\] = STATUS_FILTERS\.filter\(s => s !== 'ended'\)/)
  // Die Startseite hat gar keinen Statusfilter mehr: weder als URL-Dimension noch im Fenster.
  assert.match(homeSrc, /const URL_DIMS: FilterUrlDimensions = \{ modes: true, lines: true, noticeTypes: true \}/)
  assert.match(homeSrc, /showStatus=\{false\}/)
  assert.doesNotMatch(homeSrc, /appState\.selectedStatus/, 'ein im Archiv gesetzter Status wirkt hier nicht weiter')

  const panelSrc = readFileSync(`${COMPONENTS_DIR}/FilterPanel.svelte`, 'utf-8')
  assert.match(panelSrc, /\{#each statusOptions as status/)
  assert.doesNotMatch(panelSrc, /'status\.ended'/, 'keine eigene hartcodierte Statusliste')

  const urlSrc = readFileSync(fileURLToPath(new URL('../src/lib/filterUrl.ts', import.meta.url)), 'utf-8')
  assert.match(urlSrc, /dims\.status === true \? STATUS_VALUES : dims\.status/)
})
