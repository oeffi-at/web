// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fetchStatusNotices, markdownToPlainText, noticesFromFeed } from '../src/lib/server/statusPageNotices.ts'
import { formatNoticeWindow } from '../src/lib/statusNoticeTime.ts'

const NOW = new Date('2026-12-04T18:00:00Z') // 19:00 in Wien
const BASE = 'https://status.xn--ffi-rna.at/'

/**
 * Eintrag wie im RSS-Feed der Statusseite (status.öffi.at/rss.xml).
 * @param {{ id?: number, kind?: string, title?: string, status?: string, start?: string, end?: string, text?: string, link?: string }} [opts]
 */
function item({ id = 1, kind = 'maintenance', title = 'Wartungsarbeiten an der Schnittstelle', status = 'READY', start = 'Fri, 04 Dec 2026 21:00:00 GMT', end = 'Sat, 05 Dec 2026 00:00:00 GMT', text = 'Es kann **vereinzelt** zu Ausfällen kommen.', link } = {}) {
  const prefix = kind === 'maintenance' ? '[Maintenance]' : '[Incident]'
  return `<item>
      <title>${prefix} ${title}</title>
      <link>${link ?? `https://status.xn--ffi-rna.at/maintenances/${id}`}</link>
      <guid isPermaLink="false">${kind}-${id}</guid>
      <pubDate>${start}</pubDate>
      <description><![CDATA[Status: ${status}
Scheduled: ${start} → ${end}
Affected: All monitors

${text}]]></description>
    </item>`
}

/** @param {...string} items */
function feed(...items) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>Öffi.at — Incidents &amp; Maintenance</title>${items.join('\n')}</channel></rss>`
}

test('geplante Wartung aus dem RSS-Feed', () => {
  assert.deepEqual(noticesFromFeed(feed(item()), BASE, NOW), [{
    id: 'maintenance-1',
    phase: 'scheduled',
    title: 'Wartungsarbeiten an der Schnittstelle',
    text: 'Es kann vereinzelt zu Ausfällen kommen.',
    start: '2026-12-04T21:00:00.000Z',
    end: '2026-12-05T00:00:00.000Z',
    url: 'https://status.xn--ffi-rna.at/maintenances/1',
  }])
})

test('laufende zuerst, dann geplante nach Beginn; Störungen, beendete und ferne Wartungen fallen weg', () => {
  const notices = noticesFromFeed(feed(
    item({ id: 1, title: 'Später', start: 'Mon, 07 Dec 2026 21:00:00 GMT', end: 'Mon, 07 Dec 2026 23:00:00 GMT' }),
    item({ id: 2, title: 'Jetzt', status: 'ONGOING', start: 'Fri, 04 Dec 2026 17:00:00 GMT', end: 'Fri, 04 Dec 2026 20:00:00 GMT' }),
    item({ id: 3, title: 'Früher', start: 'Sat, 05 Dec 2026 21:00:00 GMT', end: 'Sat, 05 Dec 2026 23:00:00 GMT' }),
    item({ id: 4, title: 'Vorbei', start: 'Thu, 03 Dec 2026 21:00:00 GMT', end: 'Thu, 03 Dec 2026 23:00:00 GMT' }),
    item({ id: 5, title: 'Abgesagt', status: 'CANCELLED' }),
    item({ id: 6, title: 'Erledigt', status: 'COMPLETED' }),
    item({ id: 7, title: 'In drei Wochen', start: 'Fri, 25 Dec 2026 21:00:00 GMT', end: 'Fri, 25 Dec 2026 23:00:00 GMT' }),
    item({ id: 8, kind: 'incident', title: 'Störung' }),
  ), BASE, NOW)

  assert.deepEqual(notices.map((n) => [n.title, n.phase]), [['Jetzt', 'active'], ['Früher', 'scheduled'], ['Später', 'scheduled']])
})

test('Beginn erreicht gilt als laufend, auch wenn der Feed noch READY meldet', () => {
  const [notice] = noticesFromFeed(feed(item({ start: 'Fri, 04 Dec 2026 17:30:00 GMT' })), BASE, NOW)
  assert.equal(notice.phase, 'active')
})

test('fremde Links zeigen auf die Statusseite, Entities werden aufgelöst', () => {
  const [notice] = noticesFromFeed(feed(item({ title: 'A &amp; B', link: 'https://example.org/x' })), BASE, NOW)
  assert.equal(notice.title, 'A & B')
  assert.equal(notice.url, BASE)
})

test('kaputte Feeds ergeben keine Hinweise', () => {
  assert.deepEqual(noticesFromFeed('', BASE, NOW), [])
  assert.deepEqual(noticesFromFeed('<html>nope</html>', BASE, NOW), [])
  assert.deepEqual(noticesFromFeed(feed('<item><guid>maintenance-9</guid></item>'), BASE, NOW), [])
})

test('Markdown wird zu Klartext, HTML fällt weg', () => {
  assert.equal(markdownToPlainText('## Titel\n\n- eins\n- *zwei*\n\n<script>x</script>`code`'), 'Titel\n\n• eins\n• zwei\n\nxcode')
})

test('Abruf: Fehler ergeben eine leere Liste', async () => {
  const original = console.error
  console.error = () => {}
  try {
    assert.deepEqual(await fetchStatusNotices({ statusPageUrl: BASE, fetchFn: async () => { throw new Error('offline') } }), [])
    assert.deepEqual(await fetchStatusNotices({ statusPageUrl: BASE, fetchFn: async () => new Response('nope', { status: 404 }) }), [])
  } finally {
    console.error = original
  }
})

test('Abruf liest den RSS-Feed der Statusseite', async () => {
  let requested = ''
  /** @param {string | URL | Request} url */
  const fetchFn = async (url) => {
    requested = String(url)
    return new Response(feed(item()), { headers: { 'content-type': 'application/rss+xml' } })
  }
  const notices = await fetchStatusNotices({ statusPageUrl: BASE, fetchFn })
  assert.equal(requested, 'https://status.xn--ffi-rna.at/rss.xml')
  assert.ok(notices.length <= 1)
})

const DE = { today: 'heute', tomorrow: 'morgen', range: '{{start}} bis {{end}}', until: 'voraussichtlich bis {{end}}', from: 'ab {{start}}' }

test('Zeitraum in Wiener Zeit: heute/morgen, Ende am selben Tag nur mit Uhrzeit', () => {
  assert.equal(
    formatNoticeWindow({ phase: 'scheduled', start: '2026-12-04T21:00:00Z', end: '2026-12-04T22:30:00Z' }, NOW, 'de-AT', DE),
    'heute, 22:00 bis 23:30',
  )
  assert.equal(
    formatNoticeWindow({ phase: 'scheduled', start: '2026-12-04T21:00:00Z', end: '2026-12-05T00:00:00Z' }, NOW, 'de-AT', DE),
    'heute, 22:00 bis morgen, 01:00',
  )
  assert.equal(
    formatNoticeWindow({ phase: 'active', start: '2026-12-04T17:00:00Z', end: '2026-12-04T22:00:00Z' }, NOW, 'de-AT', DE),
    'voraussichtlich bis heute, 23:00',
  )
  assert.equal(formatNoticeWindow({ phase: 'active', start: '2026-12-04T17:00:00Z', end: null }, NOW, 'de-AT', DE), '')
  assert.equal(formatNoticeWindow({ phase: 'scheduled', start: '2026-12-08T21:00:00Z', end: null }, NOW, 'de-AT', DE), 'ab Di., 08.12., 22:00')
})

test('Hinweis sitzt im Seitenkopf und rendert keinen HTML-Text', () => {
  const layout = readFileSync('src/routes/+layout.svelte', 'utf8')
  assert.match(layout, /<StatusNoticeBanner notices=\{statusNotices\}/)
  const banner = readFileSync('src/lib/components/StatusNoticeBanner.svelte', 'utf8')
  assert.doesNotMatch(banner, /\{@html/)
})
