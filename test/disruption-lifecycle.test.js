// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

import {
  STALE_SILENCE_MS,
  displayStatus,
  effectiveEnd,
  isStaleDisruption,
  matchesStatusFilter,
  monitorAlertBuckets,
} from '../src/lib/disruptionLifecycle.ts'
import { findRelatedGroups, relatedIds } from '../src/lib/relatedDisruptions.ts'

// Zentrale Lifecycle-Regeln (oeffi-api ADR-0035): last_changed_at = Inhalt
// geändert, last_seen_at = vom Feed bestätigt, effective_end_time = sichere
// Ablaufzeit. Status-Chip, „Bis", Monitor und Veraltet-Hinweis leiten alles
// hieraus ab.

const NOW = Date.parse('2026-09-27T12:03:00Z')
const DAY = 86_400_000

/** @param {Partial<import('../src/lib/types/index.ts').Disruption>} overrides */
function d(overrides = {}) {
  return /** @type {import('../src/lib/types/index.ts').Disruption} */ ({
    id: 'x',
    kind: 'disruption',
    is_news: false,
    is_stop_change: false,
    status: 'active',
    start_time: '2026-09-27T08:00:00Z',
    end_time: null,
    resume_time: null,
    effective_end_time: null,
    last_changed_at: '2026-09-27T08:00:00Z',
    last_seen_at: '2026-09-27T12:00:00Z',
    impacts: [{ line: 'U1', precision: 'line' }],
    ...overrides,
  })
}

test('old last_changed_at but fresh last_seen_at is neither stale nor ended', () => {
  const x = d({ last_changed_at: new Date(NOW - 30 * DAY).toISOString(), last_seen_at: new Date(NOW - 60_000).toISOString() })
  assert.equal(isStaleDisruption(x, NOW), false)
  assert.equal(displayStatus(x, NOW), 'active')
})

test('status deleted is stale and ended', () => {
  const x = d({ status: 'deleted' })
  assert.equal(isStaleDisruption(x, NOW), true)
  assert.equal(displayStatus(x, NOW), 'ended')
})

test('end before now, last sighting before the end → ended, but not yet stale', () => {
  // Feed zuletzt 12:00 gesehen, erwartetes Ende 12:02, Seite um 12:03.
  const x = d({ effective_end_time: '2026-09-27T12:02:00Z', last_seen_at: '2026-09-27T12:00:00Z' })
  assert.equal(displayStatus(x, NOW), 'ended')
  assert.equal(isStaleDisruption(x, NOW), false)
})

test('end before now, sighting after the end → active again', () => {
  // Der 12:05-Import meldet sie weiter: stärker als die frühere Endprognose.
  const later = Date.parse('2026-09-27T12:06:00Z')
  const x = d({ effective_end_time: '2026-09-27T12:02:00Z', last_seen_at: '2026-09-27T12:05:00Z' })
  assert.equal(displayStatus(x, later), 'active')
})

test('an unknown effective end never ends a disruption by time', () => {
  const x = d({ end_time: '2026-09-27T09:00:00Z', effective_end_time: null })
  assert.equal(displayStatus(x, NOW), 'active')
})

test('missing last_seen_at never produces a stale false positive', () => {
  const x = d({ last_seen_at: null, last_changed_at: new Date(NOW - 60 * DAY).toISOString() })
  assert.equal(isStaleDisruption(x, NOW), false)
  assert.equal(displayStatus(x, NOW), 'active')
})

test('a future start is planned', () => {
  assert.equal(displayStatus(d({ start_time: '2026-09-28T06:00:00Z' }), NOW), 'planned')
})

test('an elevator with a future start_time is not planned because of its repair slot', () => {
  const x = d({ kind: 'elevator', start_time: '2026-09-28T06:00:00Z', end_time: '2026-09-28T10:00:00Z' })
  assert.equal(displayStatus(x, NOW), 'active')
})

test('an elevator with a past end_time is not ended, and has no effective end', () => {
  // Selbst wenn die API fälschlich ein Ende liefern würde: Aufzug bleibt ohne Zeitableitung.
  const x = d({ kind: 'elevator', end_time: '2026-09-27T09:00:00Z', effective_end_time: '2026-09-27T09:00:00Z' })
  assert.equal(displayStatus(x, NOW), 'active')
  assert.equal(effectiveEnd(x), null)
})

test('effectiveEnd uses effective_end_time, never end_time ?? resume_time', () => {
  const x = d({ end_time: '2026-09-27T20:00:00Z', resume_time: null, effective_end_time: null })
  assert.equal(effectiveEnd(x), null)
  assert.equal(effectiveEnd(d({ effective_end_time: '2026-09-27T22:00:00Z' })), '2026-09-27T22:00:00Z')
})

test('an acute disruption silent for longer than the threshold is stale and ended', () => {
  const x = d({ last_seen_at: new Date(NOW - STALE_SILENCE_MS - 60_000).toISOString() })
  assert.equal(isStaleDisruption(x, NOW), true)
  assert.equal(displayStatus(x, NOW), 'ended')
})

test('long silence does not make construction or elevator notices stale', () => {
  const silent = new Date(NOW - 30 * DAY).toISOString()
  assert.equal(isStaleDisruption(d({ kind: 'construction', last_seen_at: silent }), NOW), false)
  assert.equal(isStaleDisruption(d({ kind: 'elevator', last_seen_at: silent }), NOW), false)
})

// Die Detailseite zeigt den Chip aus displayStatus und den Hinweis aus
// isStaleDisruption — beide dürfen sich nie widersprechen.
test('the detail page can never show "active" and "no longer current" together', () => {
  const times = [null, '2026-09-27T12:02:00Z', '2026-09-28T12:00:00Z', new Date(NOW - 10 * DAY).toISOString()]
  const seen = [null, '2026-09-27T12:00:00Z', '2026-09-27T12:05:00Z', new Date(NOW - 10 * DAY).toISOString()]
  for (const kind of /** @type {const} */ (['disruption', 'construction', 'elevator'])) {
    for (const status of /** @type {const} */ (['active', 'deleted'])) {
      for (const effective_end_time of times) {
        for (const last_seen_at of seen) {
          for (const start_time of [null, '2026-09-27T08:00:00Z', '2026-09-28T08:00:00Z']) {
            for (const is_news of [false, true]) {
              const x = d({ kind, status, effective_end_time, last_seen_at, start_time, is_news })
              if (isStaleDisruption(x, NOW)) {
                assert.equal(displayStatus(x, NOW), 'ended', JSON.stringify(x))
              }
            }
          }
        }
      }
    }
  }
})

test('the monitor shows effectively ended notices neither as a card nor as a line warning', () => {
  const ended = d({ id: 'ended', effective_end_time: '2026-09-27T12:02:00Z', impacts: [{ line: 'U1', precision: 'line' }] })
  const running = d({ id: 'running', impacts: [{ line: 'U1', precision: 'line' }, { line: 'U2', precision: 'line' }] })
  const planned = d({ id: 'planned', start_time: '2026-09-28T06:00:00Z', impacts: [{ line: 'U3', precision: 'line' }] })
  const elevator = d({ id: 'elevator', kind: 'elevator', start_time: '2026-09-28T06:00:00Z', end_time: '2026-09-27T09:00:00Z', impacts: [{ line: 'U1', precision: 'line' }] })

  const buckets = monitorAlertBuckets([ended, running, planned, elevator], NOW)

  assert.deepEqual(buckets.nowRelevant.map((x) => x.id), ['running', 'elevator'])
  assert.deepEqual(buckets.laterPlanned.map((x) => x.id), ['planned'])
  assert.deepEqual(buckets.byLine.get('U1')?.map((x) => x.id), ['running', 'elevator'])
  assert.deepEqual(buckets.byLine.get('U2')?.map((x) => x.id), ['running'])
  for (const list of buckets.byLine.values()) assert.ok(!list.includes(ended))
})

// Regression gegen verstreute Eigenrechnungen: „Bis" und Lifecycle kommen nur
// noch aus disruptionLifecycle.ts.
test('no component computes end_time ?? resume_time on its own any more', () => {
  /** @param {string} dir @returns {string[]} */
  const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      return statSync(path).isDirectory() ? walk(path) : [path]
    })
  const offenders = walk('src')
    .filter((p) => /\.(ts|svelte)$/.test(p) && !p.endsWith('schema.d.ts'))
    .filter((p) => /end_time\s*\?\?\s*[\w.]*resume_time/.test(readFileSync(p, 'utf8')))
  assert.deepEqual(offenders, [])
})

test('matchesStatusFilter: no selection hides effectively ended notices, an explicit selection decides', () => {
  const ended = d({ effective_end_time: '2026-09-27T11:00:00Z', last_seen_at: '2026-09-27T10:59:00Z' })
  const active = d()
  assert.equal(matchesStatusFilter(ended, new Set(), NOW), false)
  assert.equal(matchesStatusFilter(active, new Set(), NOW), true)
  assert.equal(matchesStatusFilter(ended, new Set(['ended']), NOW), true)
  assert.equal(matchesStatusFilter(active, new Set(['ended']), NOW), false)
})

test('an ended parent news item no longer swallows its still-active related short notice', () => {
  const news = d({
    id: 'news',
    is_news: true,
    title: '10A: Bauarbeiten Dänenstraße',
    impacts: [{ line: '10A', precision: 'line' }],
    effective_end_time: '2026-09-27T11:00:00Z',
    last_seen_at: '2026-09-27T10:59:00Z',
  })
  const short = d({ id: 'short', title: 'Bauarbeiten / Busse halten Dänenstraße', impacts: [{ line: '10A', precision: 'line' }] })
  // Before: grouped over all items → the child was hidden although its parent is filtered out.
  assert.deepEqual([...relatedIds(findRelatedGroups([news, short]))], ['short'])
  // Now (as on the home page): grouping only over items that pass the status filter.
  const eligible = [news, short].filter((x) => matchesStatusFilter(x, new Set(), NOW))
  assert.deepEqual([...relatedIds(findRelatedGroups(eligible))], [])
  // Selecting "ended" explicitly shows the parent again, and it takes its child with it.
  const withEnded = [news, short].filter((x) => matchesStatusFilter(x, new Set(['ended', 'active']), NOW))
  assert.deepEqual([...relatedIds(findRelatedGroups(withEnded))], ['short'])
})

test('list rows, archive and confirmation actions use the effective status, not the raw status', () => {
  /** @param {string} rel */
  const src = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf-8')
  const listItem = src('lib/components/DisruptionListItem.svelte')
  assert.match(listItem, /displayStatus\(d\)/)
  assert.doesNotMatch(listItem, /d\.status [!=]== 'deleted'/)
  // Red only for actually running notices — neither ended nor planned.
  assert.match(listItem, /const isAcuteMarked = \$derived\(destructive && status === 'active'\)/)
  assert.match(listItem, /isAcuteMarked +\? 'bg-destructive'/)
  assert.match(src('routes/[city=city]/archiv/+page.svelte'), /destructive=\{displayStatus\(d\) === 'active'\}/)
  // Confirmation actions only while the disruption is actually running (not planned, not ended).
  const cta = src('lib/components/DisruptionConfirmationCta.svelte')
  assert.match(cta, /const isActive = \$derived\(displayStatus\(d\) === 'active'\)/)
  assert.match(cta, /d\.kind === 'disruption' && isActive\)/)
  assert.match(cta, /const confirmable = \$derived\(isActive && stillAffectsApplies\(d\)\)/)
  assert.doesNotMatch(cta, /d\.status [!=]== 'deleted'/)
  const home = src('routes/[city=city]/(app)/+page.svelte')
  // Die Startseite hat keinen Statusfilter mehr; ein im Archiv gesetzter darf dort nicht weiterwirken.
  assert.doesNotMatch(home, /appState\.selectedStatus/)
  assert.doesNotMatch(home, /d\.status [!=]== 'deleted'/)
})

test('a planned notice is neither active nor ended — the basis for "no confirmation, no red marking"', () => {
  const planned = d({ start_time: '2026-09-28T08:00:00Z' })
  assert.equal(displayStatus(planned, NOW), 'planned')
  assert.notEqual(displayStatus(planned, NOW), 'active')
})
