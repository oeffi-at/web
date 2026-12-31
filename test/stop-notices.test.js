// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import {
  bundleStopNotices,
  bundleStopNoticesByStation,
  isAttachedStopNotice,
  isStandaloneStopNotice,
  isStopNotice,
  standaloneFollowerIds,
  stopNoticeText,
  typeSectionItems,
} from '../src/lib/stopNotices.ts'

/**
 * @param {string} id
 * @param {string} title
 * @param {{ line?: string, station?: [number, string], start?: string }} [o]
 */
function notice(id, title, o = {}) {
  return {
    id,
    provider: 'wiener-linien',
    category_id: 3,
    is_news: false,
    title,
    start_time: o.start ?? '2026-11-15T05:00:00Z',
    impacts: o.line ? [{ line: o.line }] : [],
    affected_stations: o.station ? [{ station_id: o.station[0], name: o.station[1] }] : [],
  }
}

test('isStopNotice: nur „Störung Kurz“ der Wiener Linien, keine News', () => {
  assert.equal(isStopNotice(notice('a', 'x')), true)
  assert.equal(isStopNotice({ ...notice('a', 'x'), category_id: 2 }), false)
  assert.equal(isStopNotice({ ...notice('a', 'x'), is_news: true }), false)
  assert.equal(isStopNotice({ ...notice('a', 'x'), provider: 'oebb' }), false)
})

test('stopNoticeText: Zeilenumbrüche des Anzeigers werden Leerzeichen', () => {
  assert.equal(stopNoticeText('Züge halten\nGegenüber '), 'Züge halten Gegenüber')
})

/** @param {string} group @param {string[]} [mentioned] */
const sn = (group, mentioned = []) => ({ stop_notice: { group, mentioned_lines: mentioned } })

test('ein frischer, kurzer Hinweis ohne zugehörige Meldung ist selbst die Störung', () => {
  const now = Date.parse('2026-11-21T13:00:00Z')
  // 21.11.2026: Der Unfall auf Linie 25 kam zuerst nur als „Störung Kurz“, ohne Störungsmeldung.
  const alone = {
    ...notice('25-verkehrsunfall-kagran', 'Verkehrsunfall\nBetrieb ab Kagran', { line: '25', start: '2026-11-21T12:38:26Z' }),
    first_seen_at: '2026-11-21T12:40:01Z',
    end_time: '2026-11-21T13:37:00Z',
    ...sn('25-verkehrsunfall-kagran'),
  }
  assert.equal(isStandaloneStopNotice(alone, now), true)
  assert.equal(isAttachedStopNotice(alone, now), false)
  // Ohne geplantes Ende zählt nur, dass er frisch ist.
  assert.equal(isStandaloneStopNotice({ ...alone, end_time: null }, now), true)

  const attached = { ...alone, id: 'a', ...sn('25-verkehrsunfall') }
  assert.equal(isStandaloneStopNotice(attached, now), false)
  assert.equal(isAttachedStopNotice(attached, now), true)

  // Dauerhinweise ohne Meldung bleiben Hinweise: seit September im Feed …
  const hoss = {
    ...notice('26e-busse-halten-hossplatz-11', 'Busse halten\nHoßplatz 11', { line: '26E', start: '2026-11-18T23:00:28Z' }),
    first_seen_at: '2026-09-21T06:50:01Z',
    end_time: '2026-11-21T22:59:59Z',
    ...sn('26e-busse-halten-hossplatz-11'),
  }
  assert.equal(isAttachedStopNotice(hoss, now), true)
  // … und auch ganz neu, wenn das Fenster einen ganzen Betriebstag umfasst.
  const ersatz = {
    ...notice('1-bhf-huetteldorf', 'Bhf. Hütteldorf\nÖBB-Ersatzbus', { line: '1', start: '2026-11-21T04:00:04Z' }),
    first_seen_at: '2026-11-21T04:05:00Z',
    end_time: '2026-11-21T22:00:00Z',
    ...sn('1-bhf-huetteldorf'),
  }
  assert.equal(isAttachedStopNotice(ersatz, now), true)
  // Nächtliche Bauarbeiten-Hinweise: frisch und kurz, aber nie akut.
  const night = {
    ...notice('n20-gleisbauarbeiten-busse-halten', 'Gleisbauarbeiten\nBusse halten auf der Hauptfahrbahn', { line: 'N20', start: '2026-11-21T00:16:28Z' }),
    first_seen_at: '2026-11-21T00:20:01Z',
    end_time: '2026-11-21T03:52:00Z',
    ...sn('n20-gleisbauarbeiten-busse-halten'),
  }
  assert.equal(isAttachedStopNotice(night, Date.parse('2026-11-21T01:00:00Z')), true)
  // Ein wiederverwendeter Anzeiger-Slot behält den alten Beginn; es zählt, wann er erschien.
  const slot = {
    ...notice('25-schadhafter-zug-zanggasse', 'Schadhafter Zug\nBetrieb ab Zanggasse', { line: '25', start: '2026-11-18T23:00:30Z' }),
    first_seen_at: '2026-11-21T10:50:02Z',
    end_time: '2026-11-21T11:46:00Z',
    ...sn('25-schadhafter-zug-zanggasse'),
  }
  assert.equal(isStandaloneStopNotice(slot, Date.parse('2026-11-21T11:00:00Z')), true)
  // Nach 12 Stunden ist auch der Unfall-Hinweis kein frisches Ereignis mehr.
  assert.equal(isAttachedStopNotice(alone, Date.parse('2026-11-22T01:00:00Z')), true)

  // Ohne `stop_notice` (ältere API) bleibt es beim Hinweis.
  assert.equal(isAttachedStopNotice(notice('b', 'x'), now), true)
  // Keine „Störung Kurz“: weder das eine noch das andere.
  const acute = { ...alone, category_id: 2 }
  assert.equal(isStandaloneStopNotice(acute, now), false)
  assert.equal(isAttachedStopNotice(acute, now), false)
})

test('bündelt nach stop_notice.group und nennt Linien und Texte einmal', () => {
  const bundles = bundleStopNotices([
    { ...notice('a', 'Gleisbauarbeiten\nKein Betrieb', { line: '1', station: [7, 'Knöllgasse'] }), ...sn('1-gleisbau') },
    { ...notice('b', 'Gleisbauarbeiten\nBetrieb ab Knöllgasse', { line: '1', station: [7, 'Knöllgasse'] }), ...sn('1-gleisbau') },
    { ...notice('c', 'Gleisbauarbeiten\nKein Betrieb', { line: '6', station: [7, 'Knöllgasse'] }), ...sn('1-gleisbau') },
  ])

  assert.equal(bundles.length, 1)
  assert.equal(bundles[0].key, 'a')
  assert.deepEqual(bundles[0].stations, ['Knöllgasse'])
  assert.deepEqual(bundles[0].lines, ['1', '6'])
  assert.deepEqual(
    bundles[0].texts.map((t) => [t.text, t.lines, t.items.map((d) => d.id)]),
    [
      ['Gleisbauarbeiten Kein Betrieb', ['1', '6'], ['a', 'c']],
      ['Gleisbauarbeiten Betrieb ab Knöllgasse', ['1'], ['b']],
    ],
  )
})

test('gleiche Haltestelle oder gleicher Text allein verbinden nichts', () => {
  // Zwei Wochen Live-Daten: diese Näherung verband unabhängige Vorfälle.
  const bundles = bundleStopNotices([
    { ...notice('a', 'Züge halten', { line: '25', station: [1, 'A'] }), ...sn('a') },
    { ...notice('b', 'Züge halten', { line: '25', station: [1, 'A'] }), ...sn('b') },
    notice('c', 'Züge halten', { station: [1, 'A'] }),
    notice('d', 'Züge halten', { station: [1, 'A'] }),
  ])
  assert.deepEqual(bundles.map((b) => b.items.map((d) => d.id)).sort(), [['a'], ['b'], ['c'], ['d']])
})

test('jede Meldung landet in genau einem Bündel; jüngster Beginn zuerst', () => {
  const items = [
    notice('alt', 'Eins', { station: [1, 'A'], start: '2026-11-13T00:00:00Z' }),
    notice('neu', 'Zwei', { station: [2, 'B'], start: '2026-11-15T12:00:00Z' }),
    notice('ohne', 'Drei', { start: undefined }),
    { ...notice('ohne-zeit', 'Vier'), start_time: null },
  ]
  const bundles = bundleStopNotices(items)

  assert.deepEqual(bundles.flatMap((b) => b.items.map((d) => d.id)).sort(), ['alt', 'neu', 'ohne', 'ohne-zeit'])
  assert.equal(bundles[0].key, 'neu')
  assert.equal(bundles[bundles.length - 1]?.key, 'ohne-zeit')
  assert.deepEqual(bundles.find((b) => b.key === 'ohne')?.stations, [])
})

test('gleiche Haltestellennamen erscheinen einmal, auch mit Leerzeichen am Rand', () => {
  const bundles = bundleStopNotices([
    { ...notice('a', 'Gleicher Text', { station: [1, 'Knöllgasse'] }), ...sn('x') },
    { ...notice('b', 'Gleicher Text', { station: [2, 'Knöllgasse '] }), ...sn('x') },
  ])
  assert.deepEqual(bundles[0].stations, ['Knöllgasse'])
})

test('verschiedene Haltestellen und Texte derselben Meldung sind ein Bündel', () => {
  const bundles = bundleStopNotices([
    { ...notice('c', 'Ersatzbus 26E hält', { line: '25', station: [2, 'B'] }), ...sn('gleisbau', ['26E']) },
    { ...notice('d', 'Linien 25 und 26 Betrieb ab', { line: '27', station: [3, 'C'] }), ...sn('gleisbau', ['25', '26']) },
  ])
  assert.deepEqual(bundles.map((b) => b.items.map((d) => d.id)), [['c', 'd']])
  assert.deepEqual(bundles[0].mentionedLines, ['26E', '25', '26'])
  assert.deepEqual(bundles[0].lines, ['25', '27'])
})

test('parents: die Meldung aus stop_notice.group, wenn sie auf der Seite ist', () => {
  const baustelle = { id: 'baustelle' }
  const fremd = { id: 'fremd' }
  const bundles = bundleStopNotices(
    [
      { ...notice('a', 'Kein Betrieb', { station: [1, 'A'] }), ...sn('baustelle') },
      { ...notice('b', 'Betrieb ab A', { station: [1, 'A'] }), ...sn('baustelle') },
      { ...notice('c', 'Busse halten', { station: [9, 'Z'] }), ...sn('c') },
      { ...notice('e', 'Busse halten', { station: [9, 'Z'] }), ...sn('anderswo') },
    ],
    [fremd, baustelle],
  )
  assert.deepEqual(bundles.find((x) => x.key === 'a')?.parents, [baustelle])
  assert.deepEqual(bundles.find((x) => x.key === 'c')?.parents, [])
  assert.deepEqual(bundles.find((x) => x.key === 'e')?.parents, [])
})

// Live 2026-11-13: WL teilt „9, 49: Gleisschaden" in „9: …" und „49: …" auf,
// alle mit Beginn 06:31. Die Hinweise der Linie 9 gehören laut API zu
// „9, 49", die der Linie 49 zu „49" — ein Vorfall, also ein Bündel, aufgeklappt
// je Linie getrennt.
test('legt Bündel zusammen, deren Meldungen ein Vorfall sind, und trennt je Linie', () => {
  const at = '2026-11-13T06:31:00Z'
  const incident = [
    { id: '9-49', start_time: at, related: [{ id: '49' }, { id: '9' }] },
    { id: '49', start_time: at, related: [{ id: '9-49' }] },
    { id: '9', start_time: at, related: [{ id: '9-49' }] },
    // Gleiche Ursache, andere Linie, anderer Beginn: ein eigener Vorfall.
    { id: '49-spaeter', start_time: '2026-11-13T09:00:00Z', related: [{ id: '49' }] },
  ]
  const bundles = bundleStopNotices(
    [
      { ...notice('n9a', 'Fahrtbehinderung Gleisschaden', { line: '9', station: [1, 'A'] }), ...sn('9-49') },
      { ...notice('n49a', 'Gleisschaden Betrieb ab Urban-Loritz-Platz', { line: '49', station: [2, 'B'] }), ...sn('49') },
      { ...notice('n9b', 'Gleisschaden Betrieb ab Johann-Nepomuk-Berger-Platz', { line: '9', station: [3, 'C'] }), ...sn('9-49') },
      { ...notice('n49b', 'Gleisschaden Betrieb ab Hütteldorfer Straße', { line: '49', station: [4, 'D'] }), ...sn('49') },
      { ...notice('n-spaet', 'Gleisschaden', { line: '49', station: [5, 'E'] }), ...sn('49-spaeter') },
    ],
    incident,
  )

  const event = bundles.find((b) => b.key === 'n9a')
  assert.deepEqual(event?.items.map((d) => d.id), ['n9a', 'n49a', 'n9b', 'n49b'])
  assert.deepEqual(
    event?.byLine.map((s) => [s.line, s.items.map((d) => d.id)]),
    [
      ['9', ['n9a', 'n9b']],
      ['49', ['n49a', 'n49b']],
    ],
  )
  assert.deepEqual(event?.parents.map((p) => p.id), ['9-49', '49', '9'])
  assert.deepEqual(bundles.find((b) => b.key === 'n-spaet')?.parents.map((p) => p.id), ['49-spaeter'])
})

test('byLine: ein Abschnitt bei nur einer Linie, Hinweise ohne Linie unter null', () => {
  const [one] = bundleStopNotices([
    { ...notice('a', 'X', { line: '1' }), ...sn('g') },
    { ...notice('b', 'Y', { line: '1' }), ...sn('g') },
  ])
  assert.deepEqual(one.byLine.map((s) => s.line), ['1'])
  const [mixed] = bundleStopNotices([
    { ...notice('a', 'X', { line: '1' }), ...sn('g') },
    { ...notice('b', 'Y'), ...sn('g') },
  ])
  assert.deepEqual(mixed.byLine.map((s) => s.line), ['1', null])
})

test('eine beendete Meldung gleicher Startminute verbindet den Vorfall; Hinweise, die auf sie zeigen, gehören dazu', () => {
  const at = '2026-11-13T06:31:00Z'
  const others = [
    { id: '9', start_time: at, related: [{ id: '9-49', start_time: at }] },
    { id: '49', start_time: at, related: [{ id: '9-49', start_time: at }] },
  ]
  const bundles = bundleStopNotices(
    [
      { ...notice('n9', 'Fahrtbehinderung Gleisschaden', { line: '9' }), ...sn('9-49') },
      { ...notice('n49', 'Gleisschaden Betrieb ab Urban-Loritz-Platz', { line: '49' }), ...sn('49') },
    ],
    others,
  )
  assert.equal(bundles.length, 1)
  assert.deepEqual(bundles[0].parents.map((p) => p.id), ['9', '49'])
  assert.deepEqual(bundles[0].byLine.map((s) => s.line), ['9', '49'])
})

// Live 2026-11-19 (wien.öffi.at): Josef-Baumann-Gasse stand dreimal, Floridsdorf
// zweimal untereinander — ein Hinweis mit zugehöriger Meldung, die übrigen ohne.
test('bundleStopNoticesByStation: eine Karte je Haltestelle, gleich wozu der Hinweis gehört', () => {
  const baustelle = { id: '25-26-27-gleisbau', start_time: '2026-09-14T03:00:00Z' }
  const bundles = bundleStopNoticesByStation(
    [
      { ...notice('a', 'Gleisbauarbeiten\nLinie 26E hält\nDonaufelder Straße 148', { line: '25', station: [1, 'Josef-Baumann-Gasse'] }), ...sn('25-26-27-gleisbau', ['26E']) },
      { ...notice('b', 'Linie 25 in\nTokiostraße benützen', { line: '27', station: [1, 'Josef-Baumann-Gasse'] }), ...sn('b', ['25']) },
      { ...notice('c', 'Züge halten\nDonaufelder Straße 175-177', { line: '25', station: [1, 'Josef-Baumann-Gasse'] }), ...sn('c') },
      { ...notice('d', 'Ersatzbus 26E hält\nKarl-Waldbrunner-Platz', { line: '25', station: [2, 'Floridsdorf'] }), ...sn('d', ['26E']) },
      { ...notice('e', 'Ersatzbus hält\nKarl-Waldbrunner-Platz', { line: '26E', station: [2, 'Floridsdorf'] }), ...sn('e') },
      notice('f', 'Ohne Haltestelle'),
      notice('g', 'Ohne Haltestelle'),
    ],
    [baustelle],
  )

  assert.deepEqual(bundles.map((b) => b.items.map((d) => d.id)).sort(), [['a', 'b', 'c'], ['d', 'e'], ['f'], ['g']])
  const jbg = bundles.find((b) => b.key === 'a')
  assert.deepEqual(jbg?.stations, ['Josef-Baumann-Gasse'])
  assert.deepEqual(jbg?.lines, ['25', '27'])
  assert.deepEqual(jbg?.parents, [baustelle])
  // Gleicher Text bis auf die Linie hinter „Ersatzbus": einmal, in der längeren Fassung.
  const floridsdorf = bundles.find((b) => b.key === 'd')
  assert.deepEqual(
    floridsdorf?.texts.map((t) => [t.text, t.lines]),
    [['Ersatzbus 26E hält Karl-Waldbrunner-Platz', ['25', '26E']]],
  )
})

test('bundleStopNoticesByStation: Karten desselben Vorfalls stehen beisammen', () => {
  const bundles = bundleStopNoticesByStation(
    [
      { ...notice('a', 'Kein Betrieb', { station: [1, 'A'], start: '2026-11-15T05:00:00Z' }), ...sn('baustelle') },
      notice('x', 'Unabhängig', { station: [9, 'X'], start: '2026-11-15T06:00:00Z' }),
      { ...notice('b', 'Betrieb ab B', { station: [2, 'B'], start: '2026-11-15T07:00:00Z' }), ...sn('baustelle') },
    ],
    [{ id: 'baustelle' }],
  )
  assert.deepEqual(bundles.map((b) => b.key), ['b', 'a', 'x'])
})

test('Texte, die sich in anderem als der Ersatzbus-Linie unterscheiden, bleiben getrennt', () => {
  const [one] = bundleStopNoticesByStation([
    notice('a', 'Linie 25 in Tokiostraße benützen', { station: [1, 'A'] }),
    notice('b', 'Linie 27 in Tokiostraße benützen', { station: [1, 'A'] }),
  ])
  assert.equal(one.texts.length, 2)
})

test('typeSectionItems: Hinweise ohne geladene Meldung verschwinden bei gewählter Meldungsart nicht', () => {
  const now = Date.parse('2026-11-21T13:00:00Z')
  const parent = { ...notice('25-verkehrsunfall', 'Verkehrsunfall', { line: '25' }), category_id: 2 }
  const withParent = { ...notice('a', 'Verkehrsunfall\nBetrieb ab Kagran', { line: '25' }), ...sn('25-verkehrsunfall') }
  const parentEnded = { ...notice('b', 'Verkehrsunfall\nBetrieb ab Stadlau', { line: '25' }), ...sn('25-beendet') }
  const aged = { ...notice('c', 'Busse halten\nHoßplatz 11', { line: '26E' }), first_seen_at: '2026-09-21T06:50:01Z', ...sn('c') }
  const fresh = {
    ...notice('d', 'Verkehrsunfall\nBetrieb ab Kagran', { line: '25', start: '2026-11-21T12:38:00Z' }),
    first_seen_at: '2026-11-21T12:40:00Z',
    end_time: '2026-11-21T13:37:00Z',
    ...sn('d'),
  }
  const all = [parent, withParent, parentEnded, aged, fresh]
  const ids = (/** @type {Array<{ id: string }>} */ items) => items.map((d) => d.id)

  // Ohne Meldungsart-Filter: nur Meldungen und eigenständige Hinweise; der Rest steht im Hinweis-Abschnitt.
  assert.deepEqual(ids(typeSectionItems(all, all, false, now)), ['25-verkehrsunfall', 'd'])
  // Mit Filter: Hinweise ohne geladene Meldung kommen dazu, der Hinweis mit Meldung hängt an ihr.
  assert.deepEqual(ids(typeSectionItems(all, all, true, now)), ['25-verkehrsunfall', 'b', 'c', 'd'])
  // Die Meldung ist weggefiltert, aber geladen: der Hinweis bleibt bei ihr, nicht im Abschnitt.
  assert.deepEqual(ids(typeSectionItems([withParent], all, true, now)), [])
})

// Linie 27, 02.12.2026: zwei Hinweise ohne Meldung, der zweite zeigt auf den
// ersten (Nachtrag 2026-12-04 zu ADR-0044). Er steht mit ihm unter „Akut“.
test('standaloneFollowerIds/typeSectionItems: Folgehinweis eines eigenständigen Hinweises steht mit ihm im Abschnitt', () => {
  const now = Date.parse('2026-12-02T15:00:00Z')
  const at = (/** @type {string} */ t) => ({ start: t })
  const first = { ...notice('27-a', 'Stromstörung', { line: '27', ...at('2026-12-02T14:46:00Z') }), first_seen_at: '2026-12-02T14:46:01Z', ...sn('27-a') }
  const second = { ...notice('27-b', 'Stromstörung', { line: '27', ...at('2026-12-02T14:46:31Z') }), first_seen_at: '2026-12-02T14:46:32Z', ...sn('27-a') }
  // Zeigt auf einen Dauerhinweis (kein eigenständiges Ereignis): bleibt ein Hinweis.
  const old = { ...notice('hoss', 'Busse halten Hoßplatz 11'), first_seen_at: '2026-09-01T05:00:00Z', ...sn('hoss') }
  const tail = { ...notice('hoss-2', 'Busse halten Hoßplatz 11'), first_seen_at: '2026-12-02T14:00:00Z', ...sn('hoss') }
  const all = [first, second, old, tail]
  assert.deepEqual([...standaloneFollowerIds(all, now)], ['27-b'])
  assert.deepEqual(typeSectionItems(all, all, false, now).map((d) => d.id), ['27-a', '27-b'])
})
