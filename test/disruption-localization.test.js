// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Sichtbare Sprache einer Störung (oeffi-api ADR-0034): das deutsche Original
// bleibt kanonisch, die englische Fassung ist reine Darstellung, der aktuelle
// Stand ist atomar (nie englischer Titel über deutschem Text), und jede
// Unstimmigkeit im Vertrag fällt sicher auf das komplette deutsche Original
// zurück statt auf eine gemischte Meldung oder einen Render-Fehler.
import assert from 'node:assert/strict'
import test from 'node:test'

/** @typedef {import('../src/lib/disruptionLocalization.ts').LocalizedDisruption} LocalizedDisruption */
import {
  elevatorBodyShown,
  validProvenance,
  localizeDisruption,
  translationBadgeKey,
  translationNoticeKey,
  usableTranslation,
} from '../src/lib/disruptionLocalization.ts'

/** @param {object} [overrides] @returns {any} */
function provenance(overrides = {}) {
  return {
    method: 'machine_translation',
    provider: 'azure-ai-translator',
    source_language: 'de',
    review_status: 'machine',
    quality_status: 'active',
    generated_at: '2026-09-27T10:00:00Z',
    ...overrides,
  }
}

/** Fixture with the API shape; `any`, because the tests deliberately also build broken payloads.
    @param {object} [overrides] @returns {any} */
function disruption(overrides = {}) {
  return {
    id: 'u6-fahrtbehinderung-2026-09',
    kind: 'disruption',
    is_news: false,
    title: 'U6 Fahrtbehinderung',
    description: 'Wegen eines Polizeieinsatzes kommt es zu Verspätungen.',
    description_html: '<p>Wegen eines Polizeieinsatzes kommt es zu Verspätungen.</p>',
    translations: {
      en: {
        title: 'U6 service disruption',
        description: 'Delays due to a police operation.',
        description_html: '<p>Delays due to a police operation.</p>',
        provenance: provenance(),
      },
    },
    translation_availability: { en: 'available' },
    ...overrides,
  }
}

const GERMAN = {
  title: 'U6 Fahrtbehinderung',
  description: 'Wegen eines Polizeieinsatzes kommt es zu Verspätungen.',
  descriptionHtml: '<p>Wegen eines Polizeieinsatzes kommt es zu Verspätungen.</p>',
}

/** The current state is either entirely German or entirely English.
    @param {LocalizedDisruption} view */
function assertAtomic(view) {
  const german = [GERMAN.title, GERMAN.description, GERMAN.descriptionHtml]
  const shown = [view.title, view.description, view.descriptionHtml]
  const germanCount = shown.filter((value, i) => value === german[i]).length
  assert.ok(germanCount === 0 || germanCount === 3, `mixed current state: ${JSON.stringify(shown)}`)
  assert.equal(view.lang === 'de', germanCount === 3)
}

test('German UI always shows the original, with no provenance', () => {
  const view = localizeDisruption(disruption(), 'de-AT')
  assert.deepEqual(
    { title: view.title, description: view.description, descriptionHtml: view.descriptionHtml },
    GERMAN,
  )
  assert.equal(view.state, 'original')
  assert.equal(view.lang, 'de')
  assert.equal(view.provenance, null)
  assert.equal(view.canShowTranslation, false)
})

test('English UI + available shows the English title, body and HTML together', () => {
  const view = localizeDisruption(disruption(), 'en')
  assert.equal(view.state, 'translated')
  assert.equal(view.lang, 'en')
  assert.equal(view.title, 'U6 service disruption')
  assert.equal(view.description, 'Delays due to a police operation.')
  assert.equal(view.descriptionHtml, '<p>Delays due to a police operation.</p>')
  assert.equal(view.provenance?.provider, 'azure-ai-translator')
})

test('English UI + unavailable shows the complete German original, with no AI provenance', () => {
  const view = localizeDisruption(
    disruption({ translations: {}, translation_availability: { en: 'unavailable' } }),
    'en',
  )
  assert.equal(view.state, 'unavailable')
  assert.equal(view.title, GERMAN.title)
  assert.equal(view.description, GERMAN.description)
  assert.equal(view.provenance, null)
})

test('withdrawn never shows the translation, even if translations.en is unexpectedly present', () => {
  const view = localizeDisruption(disruption({ translation_availability: { en: 'withdrawn' } }), 'en')
  assert.equal(view.state, 'withdrawn')
  assert.equal(view.lang, 'de')
  assert.equal(view.title, GERMAN.title)
  assert.equal(view.provenance, null)
  assert.equal(view.canShowTranslation, false)
})

test('available without translations.en falls back safely to German', () => {
  const view = localizeDisruption(disruption({ translations: {} }), 'en')
  assert.equal(view.state, 'unavailable')
  assert.equal(view.title, GERMAN.title)
})

test('malformed translation objects never cause a mixed state or an exception', () => {
  const broken = [
    { title: 'U6 service disruption' }, // body missing
    { title: 'U6 service disruption', description: 'x', description_html: 'x' }, // provenance missing
    { title: '', description: 'x', description_html: 'x', provenance: provenance() },
    { title: 'x', description: 'x', description_html: 'x', provenance: provenance({ method: 'human' }) },
    { title: 'x', description: '', description_html: '', provenance: provenance() }, // empty body for a non-empty German body
    null,
    'nonsense',
  ]
  for (const en of broken) {
    const view = localizeDisruption(disruption({ translations: { en } }), 'en')
    assert.equal(view.state, 'unavailable', JSON.stringify(en))
    assertAtomic(view)
  }
  // Missing fields entirely (older payload / unexpected API).
  const legacy = disruption()
  delete legacy.translations
  delete legacy.translation_availability
  assert.equal(localizeDisruption(legacy, 'en').state, 'unavailable')
  // Unknown availability value → German.
  assert.equal(localizeDisruption(disruption({ translation_availability: { en: 'pending' } }), 'en').lang, 'de')
})

test('incomplete or unknown provenance makes the translation unusable (German fallback)', () => {
  const broken = [
    provenance({ provider: 'deepl' }),
    provenance({ provider: undefined }),
    provenance({ source_language: 'en' }),
    provenance({ source_language: undefined }),
    provenance({ review_status: 'ai_checked' }),
    provenance({ quality_status: 'suppressed' }),
    provenance({ quality_status: undefined }),
    provenance({ generated_at: undefined }),
    provenance({ generated_at: '' }),
    provenance({ generated_at: 'yesterday' }),
    provenance({ method: 'human_translation' }),
  ]
  for (const p of broken) {
    assert.equal(validProvenance(p), false, JSON.stringify(p))
    const d = disruption()
    d.translations.en.provenance = p
    const view = localizeDisruption(d, 'en')
    assert.equal(view.state, 'unavailable', JSON.stringify(p))
    assert.equal(view.provenance, null)
  }
  for (const review_status of ['machine', 'human_reviewed', 'human_edited']) {
    for (const quality_status of ['active', 'flagged']) {
      assert.equal(validProvenance(provenance({ review_status, quality_status })), true)
    }
  }
})

test('the current state is never mixed — across all variants and toggle positions', () => {
  const variants = [
    disruption(),
    disruption({ translations: {} }),
    disruption({ translation_availability: { en: 'unavailable' } }),
    disruption({ translation_availability: { en: 'withdrawn' } }),
    disruption({ translations: { en: { title: 'Only a title' } } }),
  ]
  for (const d of variants) {
    for (const locale of ['de-AT', 'en']) {
      for (const showOriginal of [false, true]) assertAtomic(localizeDisruption(d, locale, { showOriginal }))
    }
  }
})

test('provenance (and therefore the AI badge) exists only when translated text is shown', () => {
  assert.notEqual(localizeDisruption(disruption(), 'en').provenance, null)
  assert.equal(localizeDisruption(disruption(), 'de-AT').provenance, null)
  assert.equal(localizeDisruption(disruption(), 'en', { showOriginal: true }).provenance, null)
  assert.equal(localizeDisruption(disruption({ translations: {} }), 'en').provenance, null)
  assert.equal(localizeDisruption(disruption({ translation_availability: { en: 'withdrawn' } }), 'en').provenance, null)
})

test('review status picks the matching badge and notice text', () => {
  assert.equal(translationBadgeKey(provenance()), 'translation.badgeMachine')
  assert.equal(translationBadgeKey(provenance({ review_status: 'human_reviewed' })), 'translation.badgeReviewed')
  assert.equal(translationBadgeKey(provenance({ review_status: 'human_edited' })), 'translation.badgeEdited')
  assert.equal(translationNoticeKey(provenance()), 'translation.noticeMachine')
  assert.equal(translationNoticeKey(provenance({ review_status: 'human_reviewed' })), 'translation.noticeReviewed')
  assert.equal(translationNoticeKey(provenance({ review_status: 'human_edited' })), 'translation.noticeEdited')
  for (const review_status of ['human_reviewed', 'human_edited']) {
    const d = disruption()
    d.translations.en.provenance = provenance({ review_status })
    const view = localizeDisruption(d, 'en')
    assert.equal(view.state, 'translated')
    assert.equal(view.provenance?.review_status, review_status)
  }
})

test('a flagged translation is still shown, with its quality status passed through', () => {
  const d = disruption()
  d.translations.en.provenance = provenance({ quality_status: 'flagged' })
  const view = localizeDisruption(d, 'en')
  assert.equal(view.state, 'translated')
  assert.equal(view.provenance?.quality_status, 'flagged')
})

test('"Show German original" switches the whole current state, and back again', () => {
  const d = disruption()
  const original = localizeDisruption(d, 'en', { showOriginal: true })
  assert.equal(original.state, 'original')
  assert.equal(original.lang, 'de')
  assert.equal(original.title, GERMAN.title)
  assert.equal(original.descriptionHtml, GERMAN.descriptionHtml)
  assert.equal(original.canShowTranslation, true)

  const back = localizeDisruption(d, 'en', { showOriginal: false })
  assert.equal(back.state, 'translated')
  assert.equal(back.title, 'U6 service disruption')
})

test('the toggle has no effect in the German UI and without a translation', () => {
  assert.equal(localizeDisruption(disruption(), 'de-AT', { showOriginal: true }).canShowTranslation, false)
  const none = localizeDisruption(disruption({ translations: {} }), 'en', { showOriginal: true })
  assert.equal(none.state, 'unavailable')
  assert.equal(none.canShowTranslation, false)
})

/** Elevator as the backend sends it after ADR-0034 §10: title (station name) untranslated.
    @param {object} [overrides] @returns {any} */
function elevator(overrides = {}) {
  return disruption({
    kind: 'elevator',
    title: 'Rathaus',
    description: 'Aufzug zwischen Bahnsteig und Ausgang Rathausplatz',
    description_html: 'Aufzug zwischen Bahnsteig und Ausgang Rathausplatz',
    kind_meta: { reason: 'Reparatur', location: null, station: 'Rathaus', status: 'außer Betrieb', towards: null },
    translations: {
      en: {
        title: 'Rathaus',
        description: 'Lift between platform and Rathausplatz exit',
        description_html: 'Lift between platform and Rathausplatz exit',
        provenance: provenance(),
      },
    },
    ...overrides,
  })
}

test('elevator: the body is translated, the title stays the German station name', () => {
  const view = localizeDisruption(elevator(), 'en')
  assert.equal(view.state, 'translated')
  assert.equal(view.title, 'Rathaus')
  assert.equal(view.description, 'Lift between platform and Rathausplatz exit')
  assert.equal(view.titleTranslated, false)
  assert.notEqual(view.provenance, null)
})

test('elevator: a deviating en.title is ignored — never a "translated" station name', () => {
  const d = elevator()
  d.translations.en.title = 'City Hall'
  assert.equal(localizeDisruption(d, 'en').title, 'Rathaus')
  // An empty en.title does not block the body translation either.
  d.translations.en.title = ''
  assert.equal(localizeDisruption(d, 'en').state, 'translated')
})

test('elevator: without a visible body (kind_meta.location set) it stays German, with no AI badge', () => {
  const d = elevator()
  d.kind_meta.location = 'Bahnsteig'
  const view = localizeDisruption(d, 'en')
  assert.equal(view.state, 'unavailable')
  assert.equal(view.description, d.description)
  assert.equal(view.provenance, null)
  assert.equal(elevatorBodyShown(d), false)
})

test('elevator: an empty body or "unavailable" stays German', () => {
  assert.equal(localizeDisruption(elevator({ translations: {}, translation_availability: { en: 'unavailable' } }), 'en').lang, 'de')
  const empty = elevator({ description: '', description_html: '' })
  assert.equal(elevatorBodyShown(empty), false)
  assert.equal(localizeDisruption(empty, 'en').state, 'unavailable')
})

test('titleTranslated is true for regular translations and false for every German state', () => {
  assert.equal(localizeDisruption(disruption(), 'en').titleTranslated, true)
  assert.equal(localizeDisruption(disruption(), 'de-AT').titleTranslated, false)
  assert.equal(localizeDisruption(disruption(), 'en', { showOriginal: true }).titleTranslated, false)
})

test('localizeDisruption never mutates the canonical API object', () => {
  const d = disruption()
  const snapshot = structuredClone(d)
  localizeDisruption(d, 'en')
  localizeDisruption(d, 'en', { showOriginal: true })
  localizeDisruption(d, 'de-AT')
  assert.deepEqual(d, snapshot)
  assert.equal(d.title, GERMAN.title)
})

test('usableTranslation requires the "available" status', () => {
  assert.notEqual(usableTranslation(disruption()), null)
  assert.equal(usableTranslation(disruption({ translation_availability: { en: 'unavailable' } })), null)
})
