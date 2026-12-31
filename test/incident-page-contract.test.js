// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// schützt die Substanz aus docs/GOOGLE_NEWS.md und
// docs/DEPLOYMENT.md beim Umbau der Störungsdetailseite, und verhindert den
// Rückfall auf die in Phase 3 entfernte, fehlerhafte direktionale
// Vorfilter-Logik.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const ROUTES_DIR = fileURLToPath(new URL('../src/routes/[city=city]/stoerung/[id]', import.meta.url))
const COMPONENTS_DIR = fileURLToPath(new URL('../src/lib/components', import.meta.url))

const pageSvelte = readFileSync(`${ROUTES_DIR}/+page.svelte`, 'utf-8')
const pageTs = readFileSync(`${ROUTES_DIR}/+page.ts`, 'utf-8')

test('NewsArticle JSON-LD bleibt vollständig erhalten (docs/GOOGLE_NEWS.md)', () => {
  for (const field of ['datePublished', 'dateModified', 'articleBody', 'articleSection', 'author', 'publisher']) {
    assert.match(pageSvelte, new RegExp(field), `newsArticleJsonLd muss "${field}" enthalten`)
  }
  // `image` nur als das je Meldung erzeugte Share-Bild (/og/stoerung/{id}.png),
  // nie eine generische oder fremde Grafik (docs/GOOGLE_NEWS.md).
  const jsonLdStart = pageSvelte.indexOf('newsArticleJsonLd')
  const jsonLdBlock = pageSvelte.slice(jsonLdStart, jsonLdStart + 1200)
  assert.match(jsonLdBlock, /\bimage: \[ogImage\]/, 'newsArticleJsonLd nutzt das Share-Bild der Meldung')
  assert.match(pageSvelte, /const ogImage = \$derived\(disruptionOgImage\(d\.id, d\.last_changed_at\)\)/)
})

test('MetaTags wird mit type="article" und den News-Zeitstempeln aufgerufen', () => {
  assert.match(pageSvelte, /type="article"/)
  assert.match(pageSvelte, /publishedTime=/)
  assert.match(pageSvelte, /modifiedTime=/)
  assert.match(pageSvelte, /section=/)
})

test('+page.ts bleibt die einzige dynamisch gerenderte Route (docs/DEPLOYMENT.md)', () => {
  assert.match(pageTs, /export const prerender = false/)
})

test('DisruptionConfirmationCta.svelte ist ein normaler Button, kein Toggle/Switch', () => {
  const ctaSrc = readFileSync(`${COMPONENTS_DIR}/DisruptionConfirmationCta.svelte`, 'utf-8')
  // Nur das tatsächliche Attribut zählt (`aria-pressed={...}` im Markup) —
  // der erklärende Kommentar, der die Entfernung begründet, darf den
  // String "aria-pressed" weiterhin nennen.
  assert.doesNotMatch(ctaSrc, /aria-pressed=\{/, '"Betrifft mich noch" darf kein aria-pressed tragen (normaler Button, kein Toggle)')
  assert.doesNotMatch(ctaSrc, /role="switch"/)
})

test('die in Phase 3 entfernte direktionale Vorfilter-Logik ist nicht zurückgekehrt', () => {
  for (const name of [
    'affectedStationIdsForDirection',
    'eligibleDirections',
    'sameStationSet',
    'directionsDiffer',
    'selectedEligible',
    'routeOrderInfo',
    'routeHighlightPoints',
    'mapFallbackPoints',
    'hasResolvableStation',
  ]) {
    assert.doesNotMatch(pageSvelte, new RegExp(`\\b${name}\\b`), `${name} darf nicht wieder auftauchen — ersetzt durch incidentRoute.ts`)
  }
})

test('die Seite konsumiert incidentRoute.ts als einzige Auflösungsquelle', () => {
  assert.match(pageSvelte, /from '#lib\/incidentRoute\.js'/)
  assert.match(pageSvelte, /resolveIncidentRoute\(/)
  assert.match(pageSvelte, /affectedSummary\(/)
  assert.match(pageSvelte, /const mapSegments = \$derived\.by/)
  assert.match(pageSvelte, /<ContextMapCard/)
  assert.doesNotMatch(pageSvelte, /resolveMapPoints|fetchMapData|resolveUniqueMapStations/, 'kein Netz-/Namensabgleich mehr für die Karte')
})

test('kein history.back()-Zurück-Button mehr, Breadcrumb ersetzt ihn', () => {
  // Nur der tatsächliche Code-Konstrukt zählt — erklärende Kommentare, die
  // die Entfernung begründen, dürfen "history.back()" weiterhin als Text nennen.
  assert.doesNotMatch(pageSvelte, /function goBack/)
  assert.doesNotMatch(pageSvelte, /onclick=\{goBack\}/)
  assert.match(pageSvelte, /breadcrumbRoot/)
})

test('Störungsseite: Linienschalter mit Überlauf und zweigeteilter Betroffener Bereich', () => {
  const page = readFileSync(fileURLToPath(new URL('../src/routes/[city=city]/stoerung/[id]/+page.svelte', import.meta.url)), 'utf-8')
  assert.match(page, /<LineSwitcher/)
  assert.match(page, /disruption\.affectedAreaDisruption/)
  assert.match(page, /disruption\.affectedAreaLine/)
  assert.match(page, /showLineArea/)
})
