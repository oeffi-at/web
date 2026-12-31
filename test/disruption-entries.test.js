// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { hasTextUpdate, truncateHistory } from '../src/lib/disruptionEntries.ts'

test('truncateHistory returns everything unchanged when under the cap', () => {
  const result = truncateHistory([1, 2, 3], 20)
  assert.deepEqual(result, { shown: [1, 2, 3], hiddenCount: 0 })
})

test('truncateHistory keeps the most recent N entries, not the oldest', () => {
  const history = Array.from({ length: 25 }, (_, i) => i)
  const result = truncateHistory(history, 20)
  assert.deepEqual(result.shown, history.slice(5))
  assert.equal(result.hiddenCount, 5)
})

test('truncateHistory handles an empty array', () => {
  const result = truncateHistory([], 20)
  assert.deepEqual(result, { shown: [], hiddenCount: 0 })
})

test('truncateHistory handles the live-observed pathological case (thousands of entries)', () => {
  const history = Array.from({ length: 6554 }, (_, i) => i)
  const result = truncateHistory(history, 20)
  assert.equal(result.shown.length, 20)
  assert.equal(result.hiddenCount, 6534)
  assert.deepEqual(result.shown, history.slice(-20))
})

test('hasTextUpdate is false when only times changed (description_changed_at is null)', () => {
  assert.equal(hasTextUpdate({ description_changed_at: null }), false)
})

test('hasTextUpdate is true once the text actually changed', () => {
  assert.equal(hasTextUpdate({ description_changed_at: '2026-09-18T18:20:02.000Z' }), true)
})

// ── Meldungskette + Übersetzung (oeffi-api ADR-0034) ──────────────────────

import { buildDisruptionEntries } from '../src/lib/disruptionEntries.ts'
import { localizeDisruption } from '../src/lib/disruptionLocalization.ts'

const PROVENANCE = {
  method: 'machine_translation',
  provider: 'azure-ai-translator',
  source_language: 'de',
  review_status: 'machine',
  quality_status: 'active',
  generated_at: '2026-09-27T10:00:00Z',
}

/** @param {string} timestamp @param {string} description @param {string} [en] @returns {any} */
function update(timestamp, description, en) {
  return { timestamp, description, translations: en ? { en: { description: en, provenance: PROVENANCE } } : {} }
}

/** @param {any[]} updates @param {object} [overrides] @returns {any} */
function detail(updates, overrides = {}) {
  const current = updates.at(-1)
  return {
    id: 'x',
    kind: 'disruption',
    is_news: false,
    title: 'U6 Fahrtbehinderung',
    start_time: '2026-09-20T08:00:00Z',
    description: current.description,
    description_html: `<p>${current.description}</p>`,
    translations: current.translations.en
      ? {
          en: {
            title: 'U6 service disruption',
            description: current.translations.en.description,
            description_html: `<p>${current.translations.en.description}</p>`,
            provenance: PROVENANCE,
          },
        }
      : {},
    translation_availability: { en: current.translations.en ? 'available' : 'unavailable' },
    updates,
    ...overrides,
  }
}

test('buildDisruptionEntries without a view behaves as before: consecutive dedup, repeatedUntil, HTML on the current entry', () => {
  const d = detail([
    update('2026-09-20T08:00:00Z', 'Verkehrsunfall'),
    update('2026-09-20T08:05:00Z', 'Verkehrsunfall'),
    update('2026-09-20T08:10:00Z', 'Schadhafter Zug'),
    update('2026-09-20T08:15:00Z', 'Verkehrsunfall'),
    update('2026-09-20T08:20:00Z', 'Verkehrsunfall '),
  ])
  const entries = buildDisruptionEntries(d)
  assert.deepEqual(
    entries.map((e) => [e.timestamp, e.description, e.repeatedUntil, e.description_html, e.lang, e.originalOnly]),
    [
      ['2026-09-20T08:00:00Z', 'Verkehrsunfall', '2026-09-20T08:05:00Z', null, 'de', false],
      ['2026-09-20T08:10:00Z', 'Schadhafter Zug', null, null, 'de', false],
      // A recurrence of an earlier text is NOT deduplicated globally.
      ['2026-09-20T08:15:00Z', 'Verkehrsunfall', '2026-09-20T08:20:00Z', '<p>Verkehrsunfall </p>', 'de', false],
    ],
  )
})

test('a history entry with a translation shows the English description in the English UI', () => {
  const d = detail([
    update('2026-09-27T08:00:00Z', 'Verkehrsunfall', 'Traffic accident'),
    update('2026-09-27T09:00:00Z', 'Fährt wieder', 'Service resumed'),
  ])
  const entries = buildDisruptionEntries(d, localizeDisruption(d, 'en'))
  assert.equal(entries[0].description, 'Traffic accident')
  assert.equal(entries[0].lang, 'en')
  assert.equal(entries[0].originalOnly, false)
  assert.equal(entries[0].description_html, null)
  // The current entry matches the header exactly (atomic current state).
  assert.equal(entries[1].description, 'Service resumed')
  assert.equal(entries[1].description_html, '<p>Service resumed</p>')
})

test('old and new history mixed: untranslated older entries stay German and are marked', () => {
  const d = detail([
    update('2026-09-20T08:00:00Z', 'Weichenstörung'),
    update('2026-09-25T08:00:00Z', 'Signalstörung'),
    update('2026-09-27T08:00:00Z', 'Fährt wieder', 'Service resumed'),
  ])
  const entries = buildDisruptionEntries(d, localizeDisruption(d, 'en'))
  assert.deepEqual(
    entries.map((e) => [e.description, e.lang, e.originalOnly]),
    [
      ['Weichenstörung', 'de', true],
      ['Signalstörung', 'de', true],
      ['Service resumed', 'en', false],
    ],
  )
})

test('no "German original" markers when the whole report is shown in German', () => {
  const d = detail([update('2026-09-20T08:00:00Z', 'Weichenstörung'), update('2026-09-27T08:00:00Z', 'Fährt wieder', 'Service resumed')])
  for (const view of [localizeDisruption(d, 'de-AT'), localizeDisruption(d, 'en', { showOriginal: true })]) {
    const entries = buildDisruptionEntries(d, view)
    assert.ok(entries.every((e) => e.lang === 'de' && !e.originalOnly))
    assert.equal(entries[entries.length - 1].description, 'Fährt wieder')
  }
  // Current text not translated (e.g. the job is still pending) → the whole history stays German too.
  const pending = detail([update('2026-09-25T08:00:00Z', 'Weichenstörung', 'Points failure'), update('2026-09-27T08:00:00Z', 'Neu')])
  const entries = buildDisruptionEntries(pending, localizeDisruption(pending, 'en'))
  assert.ok(entries.every((e) => e.lang === 'de' && !e.originalOnly))
})

test('dedup runs on the German original: a run with mixed translation coverage stays one entry', () => {
  const d = detail([
    update('2026-09-26T08:00:00Z', 'Bauarbeiten'), // before the feature: German only
    update('2026-09-26T08:05:00Z', 'Bauarbeiten'),
    update('2026-09-27T08:00:00Z', 'Bauarbeiten', 'Construction work'), // after the feature
    update('2026-09-27T09:00:00Z', 'Fährt wieder', 'Service resumed'),
  ])
  const entries = buildDisruptionEntries(d, localizeDisruption(d, 'en'))
  assert.equal(entries.length, 2)
  assert.deepEqual(
    [entries[0].timestamp, entries[0].repeatedUntil, entries[0].description, entries[0].lang, entries[0].originalOnly],
    ['2026-09-26T08:00:00Z', '2026-09-27T08:00:00Z', 'Construction work', 'en', false],
  )
})

test('repeatedUntil and the current entry\'s HTML survive when the current entry falls into a run', () => {
  const d = detail([
    update('2026-09-27T08:00:00Z', 'Signalstörung', 'Signal failure'),
    update('2026-09-27T08:05:00Z', 'Signalstörung', 'Signal failure'),
    update('2026-09-27T08:10:00Z', 'Signalstörung', 'Signal failure'),
  ])
  const entries = buildDisruptionEntries(d, localizeDisruption(d, 'en'))
  assert.equal(entries.length, 1)
  assert.equal(entries[0].timestamp, '2026-09-27T08:00:00Z')
  assert.equal(entries[0].repeatedUntil, '2026-09-27T08:10:00Z')
  assert.equal(entries[0].description_html, '<p>Signal failure</p>')
})

test('without updates the single entry is the localized current state', () => {
  const d = detail([update('2026-09-27T08:00:00Z', 'Signalstörung', 'Signal failure')])
  delete d.updates
  const entries = buildDisruptionEntries(d, localizeDisruption(d, 'en'))
  assert.deepEqual(
    entries.map((e) => [e.timestamp, e.description, e.lang]),
    [['2026-09-20T08:00:00Z', 'Signal failure', 'en']],
  )
})

test('truncation still keeps the newest localized entries', () => {
  const updates = Array.from({ length: 30 }, (_, i) =>
    update(`2026-09-27T08:${String(i).padStart(2, '0')}:00Z`, `Meldung ${i}`, i >= 20 ? `Report ${i}` : undefined),
  )
  const d = detail(updates)
  const history = buildDisruptionEntries(d, localizeDisruption(d, 'en')).slice(0, -1)
  const { shown, hiddenCount } = truncateHistory(history, 20)
  assert.equal(hiddenCount, 9)
  assert.equal(shown[shown.length - 1].description, 'Report 28')
  assert.equal(shown[0].description, 'Meldung 9')
  assert.equal(shown[0].originalOnly, true)
})

test('a malformed history translation falls back to German for that entry only', () => {
  const d = detail([
    { timestamp: '2026-09-27T08:00:00Z', description: 'Weichenstörung', translations: { en: { description: 'Points failure' } } },
    update('2026-09-27T09:00:00Z', 'Fährt wieder', 'Service resumed'),
  ])
  const entries = buildDisruptionEntries(d, localizeDisruption(d, 'en'))
  assert.deepEqual([entries[0].description, entries[0].originalOnly], ['Weichenstörung', true])
})

test('each translated history entry keeps its own provenance, not the current one', () => {
  const d = detail([
    update('2026-09-27T08:00:00Z', 'Weichenstörung', 'Points failure'),
    update('2026-09-27T09:00:00Z', 'Fährt wieder', 'Service resumed'),
  ])
  d.translations.en.provenance = { ...PROVENANCE, review_status: 'human_reviewed' }
  const entries = buildDisruptionEntries(d, localizeDisruption(d, 'en'))
  assert.equal(entries[0].provenance?.review_status, 'machine')
  assert.equal(entries[1].provenance?.review_status, 'human_reviewed')
})
