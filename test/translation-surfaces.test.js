// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Contract tests for how the English translations (oeffi-api ADR-0034) are wired into the UI.
// This project deliberately has no component renderer (see disruption-list-item.test.js), so
// these check the source: SEO stays on the German original, every visible surface goes through
// the central localization, HTML only ever goes through sanitizeHtml, and the
// "Show German original" toggle is a local button, not a global language switch.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'svelte/compiler'

const SRC = fileURLToPath(new URL('../src', import.meta.url))
/** @param {string} rel */
const read = (rel) => readFileSync(`${SRC}/${rel}`, 'utf-8')

const detailPage = read('routes/[city=city]/stoerung/[id]/+page.svelte')

/** Extracts the block that begins at `start` and runs up to the next top-level statement. @param {string} src @param {string} start */
function block(src, start) {
  const from = src.indexOf(start)
  assert.notEqual(from, -1, `${start} not found`)
  const rest = src.slice(from)
  const end = rest.search(/\n {2}const |\n<\/script>/)
  return rest.slice(0, end === -1 ? undefined : end)
}

test('SEO: meta title, meta description and JSON-LD use only the German original', () => {
  for (const start of ['const pageTitle', 'const metaTitle', 'const metaDesc', 'const newsArticleJsonLd']) {
    const src = block(detailPage, start)
    assert.doesNotMatch(src, /\bview\b|translations|localizeDisruption/, `${start} must not use the translation`)
  }
  // Bei einem Vorfall (oeffi-api ADR-0047) sein deutscher Titel im WL-Format.
  assert.match(block(detailPage, 'const pageTitle'), /incident\.full_title : d\.title/)
  assert.match(block(detailPage, 'const metaTitle'), /pageTitle/)
  assert.match(block(detailPage, 'const metaDesc'), /d\.description/)
  const jsonLd = block(detailPage, 'const newsArticleJsonLd')
  assert.match(jsonLd, /headline: d\.title/)
  assert.match(jsonLd, /articleBody: d\.description/)
  assert.match(jsonLd, /inLanguage: 'de-AT'/)
  assert.match(block(detailPage, 'const canonical'), /canonicalUrl\(cityHref\(`\/stoerung\/\$\{incident \? incident\.id : d\.id\}`\)\)/)
})

test('Google News sitemap stays German and ignores translations', () => {
  const sitemap = read('routes/sitemap-news.xml/+server.ts')
  assert.match(sitemap, /<news:title>\$\{escapeXml\(d\.title\)\}<\/news:title>/)
  assert.match(sitemap, /<news:language>de<\/news:language>/)
  assert.doesNotMatch(sitemap, /translations|localizeDisruption/)
})

test('detail page: title, body, history and share come from one localized view', () => {
  assert.match(detailPage, /localizeDisruption\(d, getLocale\(\), \{ showOriginal \}\)/)
  assert.match(detailPage, /<IncidentHeader \{d\} \{view\}/)
  assert.match(detailPage, /<DisruptionBody \{d\} \{view\} \/>/)
  assert.match(detailPage, /<DisruptionHistory \{d\} \{view\} \/>/)
  assert.match(detailPage, /<TranslationNotice [^>]*ontoggle=\{toggleOriginal\}/)
  const header = read('lib/components/incident/IncidentHeader.svelte')
  assert.match(header, /<svelte:element this=\{`h\$\{level\}`\}[^>]*>\{view\.title\}<\/svelte:element>/)
  assert.doesNotMatch(header, /\{d\.title\}/)
})

test('"Show German original" is local page state, never a global language switch', () => {
  assert.doesNotMatch(detailPage, /setLocale|initLocale|localStorage/)
  assert.match(detailPage, /let showOriginalFor = \$state<string \| null>\(null\)/)
  // Bound to the id, so it does not carry over when navigating to another report.
  assert.match(detailPage, /const showOriginal = \$derived\(showOriginalFor === d\.id\)/)
})

test('sharing uses the displayed title, the URL stays canonical', () => {
  assert.match(detailPage, /<IncidentActions \{d\} \{canonical\} shareTitle=\{view\.title\} \/>/)
  const actions = read('lib/components/incident/IncidentActions.svelte')
  assert.match(actions, /const shareData = \{ title: shareTitle, url: canonical \}/)
})

test('translated HTML is only rendered through sanitizeHtml', () => {
  for (const rel of ['lib/components/DisruptionBody.svelte', 'lib/components/DisruptionHistory.svelte']) {
    const src = read(rel)
    const htmlTags = src.match(/\{@html [^}]*\}/g) ?? []
    assert.ok(htmlTags.length > 0, rel)
    for (const tag of htmlTags) assert.match(tag, /^\{@html sanitizeHtml\(/, `${rel}: ${tag}`)
  }
  // The old flat "not machine-translated" claim is gone.
  assert.doesNotMatch(read('lib/components/DisruptionBody.svelte'), /origin\.wlNote/)
})

test('TranslationNotice: real buttons/links with a focus ring, a live region, no tooltip-only information', () => {
  const src = read('lib/components/incident/TranslationNotice.svelte')
  const ast = parse(src, { modern: true })
  /** @type {any[]} */
  const buttons = []
  /** @param {any} node */
  const walk = (node) => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'RegularElement' && node.name === 'button') buttons.push(node)
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(walk)
      else if (value && typeof value === 'object' && value.type) walk(value)
    }
  }
  walk(ast.fragment)
  // Exactly one toggle button: it stays the same element when switching, so keyboard focus is not lost.
  assert.equal(buttons.length, 1)
  assert.ok(buttons[0].attributes.some((/** @type {any} */ a) => a.name === 'type' && a.value[0]?.data === 'button'))
  assert.match(src, /focus-visible:outline-ring/)
  assert.match(src, /aria-live="polite"/)
  assert.doesNotMatch(src, /title=|Tooltip/)
  // Report translation issue ≠ Report a problem; no internal hashes or IDs in the email.
  assert.match(src, /translation\.report'/)
  const reportBlock = src.slice(src.indexOf('const reportHref'), src.indexOf('const buttonClass'))
  assert.match(reportBlock, /id: d\.id/)
  assert.match(reportBlock, /generatedAt: p\.generated_at/)
  assert.doesNotMatch(reportBlock, /hash/i)
})

test('lists, line page and monitor show the localized title and a visible AI badge', () => {
  const listItem = read('lib/components/DisruptionListItem.svelte')
  assert.match(listItem, /localizeDisruption\(d, getLocale\(\)\)/)
  // Der angezeigte Titel stammt aus der lokalisierten Ansicht, nur ohne wiederholtes Linienpräfix.
  assert.match(listItem, /stripLinePrefix\(view\.title, lines\) : view\.title/)
  assert.match(listItem, />\{title\}</)
  assert.match(listItem, /<TranslationBadge provenance=\{badgeProvenance\} \/>/)
  // Badge only when translated text is visible: the title, or the description line instead of stationLabel.
  assert.match(listItem, /view\.titleTranslated \|\| \(context !== stationLabel && description\)/)
  assert.doesNotMatch(listItem, /\{d\.title\}/)

  for (const rel of ['routes/[city=city]/(app)/+page.svelte', 'routes/[city=city]/archiv/+page.svelte', 'routes/[city=city]/linie/[slug]/+page.svelte']) {
    const src = read(rel)
    assert.match(src, /withDescription/, rel)
    assert.doesNotMatch(src, /description=\{d\.description\}/, `${rel}: description must come from the same view as the title`)
  }

  // Haltestellenseite, Bereich Störungen: Titel und Kurztext aus derselben lokalisierten Ansicht, Badge sobald Übersetztes sichtbar ist.
  const stationDisruptions = read('lib/components/monitor/StationDisruptions.svelte')
  assert.match(stationDisruptions, /localizeDisruption\(d, getLocale\(\)\)/)
  assert.match(stationDisruptions, /view\.titleTranslated \|\| \(view\.state === 'translated' && description\) \? view\.provenance : null/)
  assert.match(stationDisruptions, /<AcuteDisruptionsPanel items=\{acute\}/)
  assert.match(read('lib/components/monitor/StationNoticeCard.svelte'), /<TranslationBadge \{provenance\} \/>/)
  assert.match(read('lib/components/monitor/StationMonitor.svelte'), /localizeDisruption\(first, getLocale\(\)\)\.title/)

  // Elevators: only the body is translated; ElevatorBody shows it as the location fallback,
  // kind_meta stays German provider data.
  const elevator = read('lib/components/ElevatorBody.svelte')
  assert.match(elevator, /\{meta\?\.location \?\? view\.description\}/)
  assert.doesNotMatch(elevator, /d\.description/)
  assert.match(read('lib/components/DisruptionBody.svelte'), /<ElevatorBody \{d\} \{view\} \/>/)
})

test('translated history entries show their own provenance badge', () => {
  const history = read('lib/components/DisruptionHistory.svelte')
  assert.match(history, /\{#if entry\.lang === 'en' && entry\.provenance\}/)
  assert.match(history, /<TranslationBadge provenance=\{entry\.provenance\} \/>/)
  assert.match(history, /entry\.provenance\.quality_status === 'flagged'/)
})

test('the AI badge has visible text, a neutral colour, and an icon that is only supplementary', () => {
  const src = read('lib/components/TranslationBadge.svelte')
  assert.match(src, /\{t\(translationBadgeKey\(provenance\)\)\}/)
  assert.match(src, /<Languages [^>]*aria-hidden="true"/)
  assert.match(src, /text-muted-foreground/)
  assert.doesNotMatch(src, /destructive|text-red|bg-red|warning/)
})

test('the search also matches the displayed English title, the German one stays searchable', () => {
  // Der Abgleich selbst: test/disruption-search.test.js. Hier nur, dass die
  // Suche den angezeigten Titel der aktuellen Sprache mitgibt.
  const search = read('lib/components/GlobalSearch.svelte')
  assert.match(search, /localizeDisruption\(d, locale\)/)
  assert.match(search, /matchesDisruptionSearch\(d, q, view\.title\)/)
  const matcher = read('lib/disruptionSearch.ts')
  assert.match(matcher, /d\.title\.toLowerCase\(\)\.includes\(q\)/)
  assert.match(matcher, /shownTitle !== d\.title/)
})

test('no client-side translation service in the frontend', () => {
  const files = [
    'lib/disruptionLocalization.ts',
    'lib/disruptionEntries.ts',
    'lib/components/TranslationBadge.svelte',
    'lib/components/incident/TranslationNotice.svelte',
  ]
  for (const rel of files) {
    assert.doesNotMatch(read(rel), /fetch\(|api\.cognitive|microsofttranslator|deepl|translate\.google/i, rel)
  }
})
