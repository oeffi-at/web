// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { groupWithRelated, isRelatedDefinitelyEnded, relatedNeighbours } from '../src/lib/relatedDisruptions.ts'
import { noticeType } from '../src/lib/noticeTypes.ts'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// oeffi-api ADR-0040: `related` verknüpft Meldungen zu derselben Situation
// (z. B. Linie 18, dieselbe Veranstaltung an mehreren Haltestellen anders
// formuliert). Listen klappen sie unter einem Eintrag ein — nichts darf
// dabei verschwinden, und nichts darf unter einem nur indirekt verwandten
// Eintrag landen.

/**
 * @param {string} id
 * @param {string[]} [related]
 */
function d(id, related) {
  return /** @type {import('../src/lib/types/index.ts').Disruption} */ (
    /** @type {unknown} */ ({
      id,
      is_news: false,
      impacts: [],
      title: id,
      ...(related ? { related: related.map((r) => ({ id: r })) } : {}),
    })
  )
}

/** @param {ReturnType<typeof groupWithRelated>} groups */
function shape(groups) {
  return groups.map((g) => [g.lead.id, g.members.map((m) => m.id)])
}

test('folds the related line-18 messages under the first one, in list order', () => {
  const items = [
    d('18-veranstaltung-schlachthausgasse', ['18-fahrtbehinderung-veranstaltung', '18-veranstaltung']),
    d('u4-verspaetungen'),
    d('18-fahrtbehinderung-veranstaltung', ['18-veranstaltung-schlachthausgasse', '18-veranstaltung']),
    d('18-veranstaltung', ['18-veranstaltung-schlachthausgasse', '18-fahrtbehinderung-veranstaltung']),
  ]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [
    ['18-veranstaltung-schlachthausgasse', ['18-fahrtbehinderung-veranstaltung', '18-veranstaltung']],
    ['u4-verspaetungen', []],
  ])
})

test('never drops a message: every id appears exactly once', () => {
  const items = [d('a', ['b']), d('b', ['a', 'c']), d('c', ['b']), d('x')]
  const groups = groupWithRelated(items, relatedNeighbours(items))
  const ids = groups.flatMap((g) => [g.lead.id, ...g.members.map((m) => m.id)])
  assert.deepEqual([...ids].sort(), ['a', 'b', 'c', 'x'])
})

test('groups the whole chain: messages related only through a third one are one incident', () => {
  // Polizeieinsatz 2026-11-15: „30: …" und „31: …" haben keine gemeinsame Linie
  // und sind nur über „31, 30: …" verwandt. Mit direkter Nachbarschaft standen
  // sie als zwei Vorfälle nebeneinander.
  const items = [
    d('30-polizeieinsatz', ['31-30-polizeieinsatz']),
    d('31-polizeieinsatz', ['31-30-polizeieinsatz']),
    d('31-30-polizeieinsatz', ['30-polizeieinsatz', '31-polizeieinsatz']),
    d('u3-polizeieinsatz'),
  ]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [
    ['30-polizeieinsatz', ['31-polizeieinsatz', '31-30-polizeieinsatz']],
    ['u3-polizeieinsatz', []],
  ])
})

test('names the lines of the whole incident on the group, in order of first appearance', () => {
  /** @param {string} id @param {string[]} lines @param {string[]} related */
  const withLines = (id, lines, related) => ({ ...d(id, related), impacts: lines.map((line) => ({ line, precision: 'line' })) })
  const items = [withLines('a', ['30'], ['c']), withLines('b', ['31'], ['c']), withLines('c', ['30', '31'], ['a', 'b']), withLines('x', ['U3'], [])]
  const groups = groupWithRelated(/** @type {any} */ (items), relatedNeighbours(/** @type {any} */ (items)))
  assert.deepEqual(groups.map((g) => g.lines), [['30', '31'], ['U3']])
})

test('treats a one-sided link as mutual and ignores links to items outside the list', () => {
  const items = [d('a'), d('b', ['a', 'elsewhere'])]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [['a', ['b']]])
})

test('works with an API that does not send `related` yet', () => {
  const items = [d('a'), d('b')]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [
    ['a', []],
    ['b', []],
  ])
})

test('includes the client-side street heuristic (news ↔ short message)', () => {
  const news = d('news')
  const short = d('short')
  const heuristic = new Map([['news', [short]]])
  assert.deepEqual(shape(groupWithRelated([short, news], relatedNeighbours([short, news], heuristic))), [
    ['short', ['news']],
  ])
})

// PR #87 Re-Review: die Linienseite zeigt alle Meldungsarten in einer Liste.
// ADR-0040 verknüpft auch Ankündigung und laufende Meldung — eingeklappt
// darf eine laufende Störung nie unter ihrer Ankündigung verschwinden.

/**
 * @param {string} id
 * @param {'acute' | 'planned' | 'construction' | 'elevator' | 'stop_change'} type
 * @param {string[]} related
 */
function typed(id, type, related) {
  return /** @type {import('../src/lib/types/index.ts').Disruption} */ (
    /** @type {unknown} */ ({
      id,
      title: id,
      impacts: [],
      is_news: type === 'planned',
      is_stop_change: type === 'stop_change',
      kind: type === 'construction' || type === 'elevator' ? type : 'disruption',
      start_time: '2026-09-01T00:00:00Z',
      related: related.map((r) => ({ id: r })),
    })
  )
}

/** @param {import('../src/lib/types/index.ts').Disruption[]} items */
function lineGroups(items) {
  return groupWithRelated(items, relatedNeighbours(items), {
    canGroup: (lead, member) => noticeType(lead) === noticeType(member),
  })
}

/** @param {ReturnType<typeof groupWithRelated>} groups */
function allIds(groups) {
  return groups.flatMap((g) => [g.lead.id, ...g.members.map((m) => m.id)])
}

test('line page: announcement and running disruption stay separate leads, whichever comes first', () => {
  for (const order of [['ankuendigung', 'stoerung'], ['stoerung', 'ankuendigung']]) {
    const byId = {
      ankuendigung: typed('ankuendigung', 'planned', ['stoerung']),
      stoerung: typed('stoerung', 'acute', ['ankuendigung']),
    }
    const items = order.map((id) => byId[/** @type {'ankuendigung' | 'stoerung'} */ (id)])
    assert.deepEqual(shape(lineGroups(items)), order.map((id) => [id, []]))
  }
})

test('line page: different notice types never fold into each other', () => {
  const types = /** @type {const} */ (['acute', 'planned', 'construction', 'elevator', 'stop_change'])
  const ids = types.map((t) => `m-${t}`)
  const items = types.map((t, i) => typed(ids[i], t, ids.filter((x) => x !== ids[i])))
  assert.deepEqual(shape(lineGroups(items)), ids.map((id) => [id, []]))
})

test('line page: same notice type still groups (acute, planned, construction, elevator, stop_change)', () => {
  for (const type of /** @type {const} */ (['acute', 'planned', 'construction', 'elevator', 'stop_change'])) {
    const items = [typed(`${type}-a`, type, [`${type}-b`]), typed(`${type}-b`, type, [`${type}-a`])]
    assert.deepEqual(shape(lineGroups(items)), [[`${type}-a`, [`${type}-b`]]], type)
  }
})

test('line page: mixed list keeps order and shows every disruption exactly once', () => {
  const items = [
    typed('a1', 'acute', ['p1', 'a2']),
    typed('p1', 'planned', ['a1', 'p2', 'a2']),
    typed('c1', 'construction', []),
    typed('a2', 'acute', ['a1', 'p1']),
    typed('p2', 'planned', ['p1']),
  ]
  const groups = lineGroups(items)
  assert.deepEqual(shape(groups), [['a1', ['a2']], ['p1', ['p2']], ['c1', []]])
  const ids = allIds(groups)
  assert.equal(ids.length, items.length)
  assert.deepEqual(new Set(ids), new Set(items.map((d) => d.id)))
  // Without canGroup (home page: already one section per type) the whole chain is one incident.
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [['a1', ['p1', 'a2', 'p2']], ['c1', []]])
})

test('the line page groups only within the same notice type', () => {
  const page = readFileSync(fileURLToPath(new URL('../src/routes/[city=city]/linie/[slug]/+page.svelte', import.meta.url)), 'utf-8')
  assert.match(page, /canGroup: \(lead, member\) => noticeType\(lead\) === noticeType\(member\)/)
})

// PR #87 Re-Review: die Verweisdaten reichen für displayStatus() nicht.
test('related card: only deleted counts as ended, never a past effective_end_time alone', () => {
  const past = '2026-09-27T10:02:00Z'
  assert.equal(isRelatedDefinitelyEnded({ status: 'deleted' }), true)
  // End passed, but reported again afterwards → still active per ADR-0035.
  assert.equal(isRelatedDefinitelyEnded(/** @type {any} */ ({ status: 'active', effective_end_time: past })), false)
  assert.equal(isRelatedDefinitelyEnded(/** @type {any} */ ({ status: 'active', effective_end_time: null })), false)
  const card = readFileSync(fileURLToPath(new URL('../src/lib/components/incident/RelatedDisruptionsCard.svelte', import.meta.url)), 'utf-8')
  assert.doesNotMatch(card, /effective_end_time/)
  assert.doesNotMatch(card, /Date\.now\(\)/)
  assert.match(card, /\{#if isRelatedDefinitelyEnded\(r\)\}/)
})

/**
 * @param {string} id
 * @param {string} start
 * @param {string[]} related
 * @param {Record<string, unknown>} [extra]
 */
function timed(id, start, related, extra = {}) {
  return /** @type {import('../src/lib/types/index.ts').Disruption} */ (
    /** @type {unknown} */ ({
      id,
      provider: 'wiener-linien',
      category_id: 2,
      is_news: false,
      impacts: [],
      title: id,
      start_time: start,
      related: related.map((r) => ({ id: r })),
      ...extra,
    })
  )
}

// Zwei Wochen Live-Daten: `related` verbindet auch getrennte Vorfälle
// derselben Ursache auf derselben Linie (12: Rettungseinsatz um 08:46 und 09:25).
test('chains only messages with the same start minute', () => {
  const items = [
    timed('12-a', '2026-11-13T08:46:00Z', ['12-b', '12-a-phase']),
    timed('12-b', '2026-11-13T09:25:00Z', ['12-a']),
    timed('12-a-phase', '2026-11-13T08:46:40Z', ['12-a']),
  ]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [
    ['12-a', ['12-a-phase']],
    ['12-b', []],
  ])
})

test('a different start in between does not bridge two same-minute messages', () => {
  const items = [
    timed('a', '2026-11-13T08:46:00Z', ['x']),
    timed('x', '2026-11-13T10:00:00Z', ['a', 'b']),
    timed('b', '2026-11-13T08:46:00Z', ['x']),
  ]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [['a', []], ['x', []], ['b', []]])
})

test('stop notices attach only to the message in their stop_notice.group, never to each other', () => {
  const notice = (/** @type {string} */ id, /** @type {string} */ group, /** @type {string[]} */ related) =>
    timed(id, '2026-11-13T08:50:00Z', related, {
      category_id: 3,
      stop_notice: { group, mentioned_lines: [] },
    })
  const items = [
    timed('12-a', '2026-11-13T08:46:00Z', ['n1', 'n2', 'n3']),
    timed('12-b', '2026-11-13T09:25:00Z', ['n3']),
    notice('n1', '12-a', ['12-a', 'n2']),
    notice('n2', '12-a', ['12-a', 'n1']),
    notice('n3', '12-b', ['12-a', '12-b']),
    notice('n4', 'n4', ['n1']),
  ]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [
    ['12-a', ['n1', 'n2']],
    ['12-b', ['n3']],
    ['n4', []],
  ])
})

// Live 2026-11-13: „9, 49: Gleisschaden" endete, als „9: …" und „49: …"
// erschienen; die beiden sind nur über die beendete Meldung verwandt.
test('an ended message with the same start minute bridges the chain without being shown', () => {
  const at = '2026-11-13T06:31:00Z'
  const ref = (/** @type {string} */ id, start = at) => ({ id, start_time: start })
  const items = [
    timed('9', at, []),
    timed('49', at, []),
    timed('49-later', '2026-11-13T09:00:00Z', []),
  ]
  items[0].related = /** @type {any} */ ([ref('9-49')])
  items[1].related = /** @type {any} */ ([ref('9-49'), ref('49-later', '2026-11-13T09:00:00Z')])
  // A bridge with another start minute connects nothing.
  items[2].related = /** @type {any} */ ([ref('49'), ref('ended-other', '2026-11-13T09:00:30Z')])
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [
    ['9', ['49']],
    ['49-later', []],
  ])
})

test('relatedSummary: Wiederholungen zählen als beendet, Haltestellenhinweise getrennt', async () => {
  const { relatedSummary } = await import('../src/lib/relatedDisruptions.ts')
  assert.deepEqual(
    relatedSummary([
      { status: 'active', is_stop_notice: true, repeat_count: 11 },
      { status: 'active', is_stop_notice: false, repeat_count: 1 },
      { status: 'deleted', is_stop_notice: false, repeat_count: 2 },
    ]),
    { total: 14, activeStopNotices: 1, activeOthers: 1, ended: 12 },
  )
  // Ältere API ohne die neuen Felder.
  assert.deepEqual(relatedSummary([{ status: 'active' }, { status: 'deleted' }]), {
    total: 2,
    activeStopNotices: 0,
    activeOthers: 1,
    ended: 1,
  })
})

// Live 2026-12-02, Linie 27: zwei Hinweise „Stromstörung“ ohne Meldung, 31 s
// auseinander. Die API lässt den zweiten auf den ersten zeigen (Nachtrag
// 2026-12-04 zu ADR-0044); er klappt darunter ein.
test('a stop notice folds under the notice its group names when that notice names itself', () => {
  const notice = (/** @type {string} */ id, /** @type {string} */ group, /** @type {string} */ at) =>
    timed(id, at, [], { category_id: 3, stop_notice: { group, mentioned_lines: [] } })
  const items = [
    notice('27-a', '27-a', '2026-12-02T14:46:00Z'),
    notice('27-b', '27-a', '2026-12-02T14:46:31Z'),
    // Points at a notice that itself belongs to a message: never folded there.
    timed('12-x', '2026-12-02T10:00:00Z', []),
    notice('n-msg', '12-x', '2026-12-02T10:00:00Z'),
    notice('n-other', 'n-msg', '2026-12-02T10:01:00Z'),
  ]
  assert.deepEqual(shape(groupWithRelated(items, relatedNeighbours(items))), [
    ['27-a', ['27-b']],
    ['12-x', ['n-msg']],
    ['n-other', []],
  ])
})

// oeffi-api ADR-0047: Meldungen eines Vorfalls sind ein Eintrag, auch mit anderer
// Startminute; sie werden nicht eingeklappt gezeigt (die Detailseite zeigt sie).
test('incident members form one entry and are not listed as collapsed related', () => {
  const inc = (/** @type {string} */ id) => ({ incident: { id } })
  const items = [
    timed('25', '2026-11-20T16:31:00Z', [], inc('i1')),
    timed('other', '2026-11-20T16:31:00Z', []),
    timed('26', '2026-11-20T16:45:00Z', [], inc('i1')),
    timed('25-26', '2026-11-20T16:20:00Z', ['x'], inc('i1')),
    timed('x', '2026-11-20T16:20:00Z', ['25-26']),
  ]
  const groups = groupWithRelated(items, relatedNeighbours(items))
  assert.deepEqual(
    groups.map((g) => [g.lead.id, g.incidentMembers.map((d) => d.id), g.members.map((d) => d.id)]),
    [
      ['25', ['26', '25-26'], ['x']],
      ['other', [], []],
    ],
  )
})
