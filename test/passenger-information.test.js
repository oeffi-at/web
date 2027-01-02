// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { parse } from 'svelte/compiler'
import { variantChoices, defaultVariant, variantLabels, visibleChoices } from '../src/lib/lineVariants.ts'
import { HELP_ARTICLES, helpSearchKeys, legacyHelpPath, matchesHelpQuery, relatedArticles } from '../src/lib/help.ts'
import { newestFirst, changelogDate, changelog, groupByDay } from '../src/lib/changelog.ts'
import { reportContext, reportEmail, loadContact, mailAddress } from '../src/lib/reportProblem.ts'
import { feedUrl, FEED_MIME } from '../src/lib/feeds.ts'

/** @param {string} p */
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
/** @param {string} id
 * @param {Partial<import('../src/lib/api/lines.ts').MonitorLineRouteVariant>} extra
 * @returns {import('../src/lib/api/lines.ts').MonitorLineRouteVariant} */
const variant = (id, extra = {}) => ({ id, label: null, is_primary: false, ambiguous: false, source_pattern_ids: [id], relation: 'other', from: null, to: null,
  stops: ['Start', 'Ziel'].map((name, i) => ({ station_id: i + 1, name, municipality: 'Wien', order: i, rbls: [], platform_labels: [], transfers: [], lat: 48.2, lon: 16.3 })), ...extra })

/** Realistic direction in the shape of oeffi-api ADR-0038 (numbers from the line 18 fixture, direction 1). */
function line18Direction() {
  const at = (/** @type {string} */ id, /** @type {'primary'|'short'|'branch'|'other'} */ relation, /** @type {string} */ to) =>
    variant(id, { relation, is_primary: relation === 'primary', label: `Burggasse-Stadthalle → ${to}` })
  return [at('p', 'primary', 'Stadion U, Handelskai'),
    ...Array.from({ length: 7 }, (_, i) => at(`s${i}`, 'short', `Kurz ${i}`)),
    ...Array.from({ length: 50 }, (_, i) => at(`b${i}`, 'branch', `Abzweig ${i}`)),
    ...Array.from({ length: 10 }, (_, i) => at(`o${i}`, 'other', `Sonst ${i}`))]
}

test('backend primary wins over order/length; ambiguous/empty primary is never drawn', () => {
  const values = [variant('a'), variant('b', { is_primary: true, relation: 'primary' })]
  assert.equal(defaultVariant(variantChoices(values))?.variant.id, 'b')
  for (const override of [{ ambiguous: true }, { stops: [] }]) {
    assert.equal(defaultVariant(variantChoices([variant('a', { is_primary: true, relation: 'primary', ...override }), variant('b')]))?.variant.id, 'b')
  }
  assert.equal(defaultVariant([]), undefined)
  assert.equal(defaultVariant(variantChoices([variant('a', { stops: [] })]))?.variant.id, 'a')
})

test('choices come only from the selected direction; unassigned variants are never offered (U3 case)', () => {
  // U3 (ADR-0038): one real variant per direction plus a directionless one-stop pattern.
  const u3 = [variant('u3-1', { relation: 'primary', is_primary: true, label: 'Ottakring → Simmering' })]
  const choices = variantChoices(u3)
  assert.equal(choices.length, 1, 'U3 offers no variant selector')
  assert.equal(visibleChoices(choices, false).length, 1)
  assert.equal(visibleChoices(choices, false, 'u3-1').length, 1)
  assert.equal(visibleChoices(choices, true).length, 1)
  assert.equal(variantChoices.length, 1, 'variantChoices takes only the direction variants')
  const page = read('src/routes/[city=city]/linie/[slug]/+page.svelte')
  assert.match(page, /variantChoices\(selectedDirection\?\.variants \?\? \[\]\)/)
  assert.doesNotMatch(page, /unassigned_variants/)
  // LineVariantSelect renders nothing for a single choice.
  assert.match(read('src/lib/components/line/LineVariantSelect.svelte'), /\{#if choices\.length > 1\}/)
})

test('many variants (line 18): only main route and shorter services by default, the rest on demand', () => {
  const choices = variantChoices(line18Direction())
  assert.equal(choices.length, 68)
  const visible = visibleChoices(choices, false)
  assert.deepEqual(visible.map(c => c.variant.relation), ['primary', ...Array(7).fill('short')])
  assert.equal(visibleChoices(choices, true).length, 68)
  assert.equal(defaultVariant(choices)?.key, 'p')
  // A selected branch stays in the collapsed select next to the common ones — not all 68.
  const collapsed = visibleChoices(choices, false, 'b3')
  assert.equal(collapsed.length, 9)
  assert.deepEqual(collapsed.map(c => c.key), [...visible.map(c => c.key), 'b3'].sort((a, b) => choices.findIndex(c => c.key === a) - choices.findIndex(c => c.key === b)))
  assert.ok(choices.length - collapsed.length > 0, '"Show all routes" stays available after collapsing')
  // A selected common variant adds nothing.
  assert.deepEqual(visibleChoices(choices, false, visible[1].key), visible)
  // Order is the backend's; nothing is merged or dropped.
  assert.deepEqual(visibleChoices(choices, true).map(c => c.key), line18Direction().map(v => v.id))
})

test('select uncommon variant, collapse: common variants plus the selection stay, the list is collapsible again', () => {
  const choices = variantChoices(line18Direction())
  const selected = choices.find(c => !c.common)
  assert.ok(selected)
  // Expanded → pick a branch → "Show fewer".
  assert.ok(visibleChoices(choices, true).includes(selected))
  const collapsed = visibleChoices(choices, false, selected.key)
  assert.ok(collapsed.includes(selected), 'the current selection is always in the select')
  assert.equal(collapsed.filter(c => !c.common).length, 1, 'no other branch/other variants')
  assert.equal(collapsed.filter(c => c.common).length, choices.filter(c => c.common).length)
})

test('defaultVariant may be uncommon (primary not drawable): it stays in the collapsed select', () => {
  for (const override of [{ ambiguous: true }, { stops: [] }]) {
    const choices = variantChoices([
      variant('p', { relation: 'primary', is_primary: true, ...override }),
      variant('s', { relation: 'short', ...override }),
      variant('b', { relation: 'branch' }),
      variant('o', { relation: 'other' }),
    ])
    const selected = defaultVariant(choices)
    assert.equal(selected?.key, 'b')
    assert.equal(selected?.common, false)
    assert.deepEqual(visibleChoices(choices, false, selected.key).map(c => c.key), ['p', 's', 'b'])
  }
})

test('two variants (line 25 synthetic): main + short trip, no toggle needed', () => {
  const choices = variantChoices([variant('m', { relation: 'primary', is_primary: true, label: 'S10 → S80' }), variant('k', { relation: 'short', label: 'S10 → S50' })])
  assert.equal(visibleChoices(choices, false).length, 2)
  assert.equal(choices.filter(c => !c.common).length, 0)
})

test('only uncommon variants besides the primary: select collapses to the primary, toggle reveals the rest', () => {
  const choices = variantChoices([variant('m', { relation: 'primary', is_primary: true }), variant('x', { relation: 'branch' })])
  assert.deepEqual(visibleChoices(choices, false).map(c => c.key), ['m'])
  assert.deepEqual(visibleChoices(choices, true).map(c => c.key), ['m', 'x'])
})

test('labels use endpoints, preserve long descriptions and disambiguate without IDs', () => {
  const longLabel = 'Ein sehr langer Haltestellenname '.repeat(12)
  const values = [variant('pattern-1'), variant('pattern-2'), variant('pattern-3', { label: 'pattern-3' }),
    variant('pattern-4', { label: '123', source_pattern_ids: ['123'] }),
    variant('pattern-5', { label: longLabel }), variant('pattern-6', { stops: [] })]
  const labels = variantLabels(variantChoices(values), n => `Variante ${n}`)
  assert.deepEqual(labels.slice(0, 4), ['Start → Ziel (1)', 'Start → Ziel (2)', 'Start → Ziel (3)', 'Start → Ziel (4)'])
  assert.equal(labels[4], longLabel.trim())
  assert.equal(labels[5], 'Variante 6')
  assert.ok(!labels.join().includes('pattern-'))
})

test('line diagram and map read the selected variant; variant select is accessible and reset per direction', () => {
  const src = read('src/routes/[city=city]/linie/[slug]/+page.svelte')
  assert.match(src, /selectedVariant \? \[selectedVariant\] : \[\]/)
  assert.equal([...src.matchAll(/variant=\{selectedVariant\}/g)].length, 1)
  assert.match(src, /\{#key variantScope\}\s*<LineVariantSelect/)
  const diagram = read('src/lib/components/line/LineRouteDiagram.svelte')
  assert.doesNotMatch(diagram, /each direction\.variants/)
  const select = read('src/lib/components/line/LineVariantSelect.svelte')
  assert.ok(parse(select, { modern: true }))
  assert.match(select, /<select[^>]*id="line-variant"/)
  assert.match(select, /<label for="line-variant"/)
  assert.match(select, /<button type="button" aria-expanded=\{expanded\}/)
  assert.match(select, /min-h-11/)
})

test('responsive diagrams switch via CSS, never via a MediaQuery DOM swap (SSR/hydration safe)', () => {
  for (const file of ['src/routes/[city=city]/linie/[slug]/+page.svelte', 'src/routes/[city=city]/stoerung/[id]/+page.svelte']) {
    const src = read(file)
    assert.doesNotMatch(src, /IsMobile|MediaQuery|mobileDiagram/, file)
    // Die Linienseite zeigt auf allen Breiten dieselbe senkrechte Liste.
    if (file.includes('/linie/')) continue
    assert.match(src, /class="[^"]*\blg:hidden\b[^"]*"[\s\S]*?mode="mobile"/, file)
    assert.match(src, /class="[^"]*\bhidden lg:block\b[^"]*"[\s\S]*?mode="desktop"/, file)
  }
})

test('notice icon uses the single metadata map, has screenreader text, and keeps status separate', () => {
  const icon = read('src/lib/components/NoticeTypeIcon.svelte')
  assert.match(icon, /NOTICE_GROUP_META\[type\]/)
  assert.match(icon, /meta\.accentVar \?\? '--destructive'/)
  assert.match(icon, /stopNotice \? t\('noticeTypeLabel\.stopNotice'\) : meta\.itemLabel\(\)/)
  assert.match(icon, /class="sr-only">\{label\}/)
  assert.match(icon, /aria-hidden="true"/)
  assert.match(icon, /icon-tint/)
  // sr-only is position:absolute; without a positioned wrapper it escapes horizontal scrollers (station alert cards) and widens the page.
  assert.match(icon, /^<span class="relative /m)
  assert.doesNotMatch(icon, /displayStatus|start_time/)
  const meta = read('src/lib/noticeGroups.ts')
  for (const [type, component] of Object.entries({ acute: 'TriangleAlert', construction: 'HardHat', elevator: 'Elevator', stop_change: 'MapPinX', planned: 'CalendarClock' })) {
    assert.match(meta, new RegExp(`${type}: \\{[^}]*Icon: ${component}`))
  }
  for (const name of ['DisruptionListItem', 'monitor/StationNoticeCard', 'incident/IncidentHeader', 'NoticeCategoryRow', 'FilterPanel']) {
    assert.match(read(`src/lib/components/${name}.svelte`), /<NoticeTypeIcon/)
  }
  assert.doesNotMatch(read('src/lib/components/StatusChip.svelte'), /NoticeTypeIcon/)
})

test('changelog groups entries of the same day into one timeline stop, newest first', () => {
  /** @type {import('../src/lib/changelog.ts').ChangelogEntry[]} */
  const entries = [
    { ...changelog[0], date: '2026-09-01', title: { de: 'alt', en: 'old' } },
    { ...changelog[0], date: '2026-11-06', title: { de: 'a', en: 'a' } },
    { ...changelog[0], date: '2026-11-06', title: { de: 'b', en: 'b' } },
  ]
  const days = groupByDay(entries)
  assert.deepEqual(days.map((d) => d.date), ['2026-11-06', '2026-09-01'])
  assert.deepEqual(days[0].entries.map((e) => e.title.de), ['a', 'b'], 'Reihenfolge innerhalb des Tages bleibt')
  assert.deepEqual(groupByDay([]), [])
  assert.equal(new Set(groupByDay(changelog).map((d) => d.date)).size, groupByDay(changelog).length)
})

test('changelog sorts a copy, accepts empty lists and optional links, dates are timezone independent', () => {
  /** @type {import('../src/lib/changelog.ts').ChangelogEntry[]} */
  const entries = [{ ...changelog[0], date: '2026-09-01', href: undefined }, { ...changelog[0], date: '2026-09-27', href: '/hilfe' }]
  assert.equal(newestFirst(entries)[0].date, '2026-09-27')
  assert.equal(entries[0].date, '2026-09-01')
  assert.deepEqual(newestFirst([]), [])
  for (const tz of ['Pacific/Honolulu', 'Pacific/Kiritimati']) {
    const previous = process.env.TZ
    process.env.TZ = tz
    assert.equal(changelogDate('2026-09-27', 'de-AT'), '27. September 2026')
    assert.match(changelogDate('2026-09-27', 'en'), /September 27, 2026/)
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
  for (const entry of changelog) for (const locale of /** @type {const} */ (['de', 'en'])) {
    assert.ok(entry.title[locale])
    assert.ok(entry.changes[locale].length)
  }
  const src = read('src/lib/components/ChangelogList.svelte')
  assert.match(src, /\{#if entry.href\}/)
  assert.match(src, /\{:else\}<p[^>]*>\{t\('support.newsEmpty'\)/)
  assert.match(src, /groupByDay\(entries\)/, 'ein Tag = eine Station/Karte der Zeitleiste')
})

test('report email safely encodes text and restricts context to a public notice URL', () => {
  assert.deepEqual(reportContext('u1-test'), { id: 'u1-test', url: 'https://öffi.at/wien/stoerung/u1-test' })
  for (const id of [null, '../admin', 'https://evil.test', 'x\r\nBcc:x', 'x?latitude=12']) assert.equal(reportContext(id).id, null)
  const uri = reportEmail({ user: 'kontakt', domain: 'öffi.at' }, 'Fehler & Hilfe', 'Text\n?& #ä')
  const url = new URL(uri)
  // Punycode domain: mail apps MIME-encode an umlaut domain into an invalid recipient.
  assert.equal(url.pathname, 'kontakt@xn--ffi-rna.at')
  assert.match(uri, /^mailto:[\x21-\x7e]+$/)
  assert.equal(url.searchParams.get('subject'), 'Fehler & Hilfe')
  assert.equal(url.searchParams.get('body'), 'Text\n?& #ä')
  assert.equal([...url.searchParams].length, 2)
})

test('help topics keep the former anchors as page ids; footer/mobile links stay outside primary navigation', () => {
  const ids = HELP_ARTICLES.map((a) => a.id)
  for (const id of ['verkehrsdaten', 'stoerungen', 'streckenvarianten', 'uebersetzungen', 'in-der-naehe', 'einbetten', 'problem-melden']) assert.ok(ids.includes(id), id)
  assert.equal(new Set(ids).size, ids.length)
  // Alte Links auf die einseitige Hilfe landen beim Thema, ?meldung= bleibt erhalten.
  assert.equal(legacyHelpPath('#streckenvarianten'), '/hilfe/streckenvarianten')
  assert.equal(legacyHelpPath('#problem-melden', '?meldung=u1-x'), '/hilfe/problem-melden?meldung=u1-x')
  assert.equal(legacyHelpPath('#aufgaben'), null)
  assert.equal(legacyHelpPath(''), null)
  assert.equal(legacyHelpPath('#%'), null, 'kaputter Anker wirft nicht')
  assert.deepEqual(relatedArticles('abfahrten').map((a) => a.id), ['in-der-naehe', 'homescreen', 'meine-linien'])
  assert.ok(matchesHelpQuery('aufzug stoerung', 'Störungen und Meldungsarten', 'Aufzugsstörung'))
  assert.ok(!matchesHelpQuery('bim', 'Einbetten', 'Website'))
  for (const a of HELP_ARTICLES) for (const key of [a.titleKey, a.summaryKey]) assert.match(read('src/lib/i18n/de-AT.ts'), new RegExp(`"${key}":`), key)
  // Die Suche findet auch Inhalte: jeder Suchschlüssel existiert, „aufzug" führt zu den Meldungsarten.
  const deText = read('src/lib/i18n/de-AT.ts')
  for (const a of HELP_ARTICLES) for (const key of helpSearchKeys(a.id)) assert.match(deText, new RegExp(`"${key}":`), `${a.id}: ${key}`)
  assert.ok(helpSearchKeys('stoerungen').includes('elevator'))
  assert.match(read('src/routes/(site)/hilfe/+page.svelte'), /legacyHelpPath\(location\.hash, location\.search\)/)
  assert.match(read('src/routes/(site)/hilfe/+page.svelte'), /addEventListener\('hashchange'/)
  assert.match(read('src/routes/(site)/hilfe/[artikel]/+page.ts'), /entries[\s\S]*HELP_ARTICLES/)
  assert.match(read('src/routes/sitemap.xml/+server.ts'), /HELP_ARTICLES\.map/)
  const help = read('src/lib/components/help/HelpArticleBody.svelte')
  assert.match(help, /https:\/\/www.google.com\/preferences\/source"/)
  assert.doesNotMatch(help, /publisher\.js|preferences\/source\?q=/)
  for (const route of ['/hilfe', '/neuerungen', '/feeds']) {
    assert.equal([...read('src/routes/+layout.svelte').matchAll(new RegExp(`href="${route}"`, 'g'))].length, 2)
    assert.ok(!read('src/lib/navItems.ts').includes(route))
  }
})


test('map applies the latest selection as soon as style sources exist, including during startup', () => {
  const map = read('src/lib/components/RouteMap.svelte')
  assert.match(map, /map.on\('style.load'/)
  assert.doesNotMatch(map, /dataEffectRanOnce/)
  assert.match(map, /if \(!mapReady\) return\s+applyData\(\)/)
})

test('feed links point at the documented backend endpoints; no client-side feed', () => {
  assert.equal(feedUrl('rss', 'https://api-next.öffi.at'), 'https://api-next.xn--ffi-rna.at/v1/feeds/disruptions.rss')
  assert.equal(feedUrl('atom', 'https://api.example.test/'), 'https://api.example.test/v1/feeds/disruptions.atom')
  assert.deepEqual(FEED_MIME, { rss: 'application/rss+xml', atom: 'application/atom+xml' })
  const spec = JSON.parse(read('openapi/openapi.json'))
  for (const [format, mime] of Object.entries(FEED_MIME)) {
    assert.ok(spec.paths[`/v1/feeds/disruptions.${format}`].get.responses['200'].content[mime])
    assert.ok(read('src/lib/api/schema.d.ts').includes(`"/v1/feeds/disruptions.${format}"`))
  }
  const page = read('src/routes/(site)/feeds/+page.svelte')
  assert.match(page, /feedUrl\(format, PUBLIC_API_BASE\)/)
  assert.doesNotMatch(page, /<rss|<feed|XMLSerializer|fetch\(/)
  assert.match(page, /t\('support\.feedsIntro'\)/)
  const meta = read('src/lib/components/MetaTags.svelte')
  assert.match(meta, /rel="alternate" type=\{FEED_MIME\.rss\}[^>]*href=\{feedUrl\('rss', PUBLIC_API_BASE\)\}/)
  assert.doesNotMatch(meta, /title="[^"{]*Störungen/, 'feed titles come from the language files')
  assert.match(meta, /title=\{tMeta\('support\.feedsAlternate'/)
  assert.match(meta, /rel="alternate" type=\{FEED_MIME\.atom\}[^>]*href=\{feedUrl\('atom', PUBLIC_API_BASE\)\}/)
  assert.match(read('src/lib/components/help/HelpArticleBody.svelte'), /href="\/feeds"/)
  assert.match(read('src/routes/sitemap.xml/+server.ts'), /path: '\/feeds\/'/)
})

test('variant hint appears once, above the select, and links to the help section', () => {
  const select = read('src/lib/components/line/LineVariantSelect.svelte')
  const hint = select.indexOf("t('support.variantHint')")
  assert.ok(hint > 0 && hint < select.indexOf('<select'))
  assert.equal(select.split("support.variantHint").length, 2)
  assert.match(select, /<HelpLink section="streckenvarianten" \/>/)
  assert.match(select, /aria-describedby="line-variant-hint"/)
  assert.match(read('src/lib/components/HelpLink.svelte'), /href=\{`\/hilfe\/\$\{section\}`\}/)
  assert.ok(HELP_ARTICLES.some((a) => a.id === 'streckenvarianten' && a.titleKey === 'variantsTitle'))
  assert.doesNotMatch(read('src/lib/components/line/LineRouteDiagram.svelte'), /variantInfo|variantLabel/)
})

test('every notice type has one icon, a singular item label in DE/EN and its accent; status stays separate', async () => {
  const { default: de } = await import('../src/lib/i18n/de-AT.ts')
  const { default: en } = await import('../src/lib/i18n/en.ts')
  const meta = read('src/lib/noticeGroups.ts')
  const expected = {
    acute: ['TriangleAlert', null, 'Akute Störung', 'Acute disruption'],
    construction: ['HardHat', '--notice-construction', 'Bauarbeiten', 'Construction'],
    elevator: ['Elevator', '--notice-elevator', 'Aufzugsstörung', 'Elevator disruption'],
    stop_change: ['MapPinX', '--notice-stop-change', 'Haltestellenänderung', 'Stop change'],
    planned: ['CalendarClock', '--notice-planned', 'Ankündigung', 'Announcement'],
  }
  for (const [type, [icon, accent, deLabel, enLabel]] of Object.entries(expected)) {
    const block = meta.match(new RegExp(`\\n  ${type}: \\{([^}]*)\\}`))?.[1] ?? ''
    assert.match(block, new RegExp(`Icon: ${icon},`))
    assert.match(block, new RegExp(`itemLabel: \\(\\) => t\\('noticeTypeLabel\\.${type}'\\)`))
    if (accent) assert.match(block, new RegExp(`accentVar: '${accent}'`))
    else assert.doesNotMatch(block, /accentVar/)
    const key = /** @type {keyof typeof de.noticeTypeLabel} */ (type)
    assert.equal(de.noticeTypeLabel[key], deLabel)
    assert.equal(en.noticeTypeLabel[key], enLabel)
  }
  // The type label never doubles as a timing status.
  for (const status of ['Aktiv', 'Geplant', 'Beendet']) assert.ok(!Object.values(de.noticeTypeLabel).includes(status))
})

test('detail page separates notice type from the operator category; category label follows the API contract', async () => {
  const { categoryLabel } = await import('../src/lib/categoryLabel.ts')
  assert.deepEqual(categoryLabel({ title: 'Aufzugsservice', title_en: 'Elevator service' }, 'en'), { text: 'Elevator service', lang: 'en' })
  assert.deepEqual(categoryLabel({ title: 'Aufzugsservice', title_en: 'Elevator service' }, 'de-AT'), { text: 'Aufzugsservice', lang: 'de' })
  for (const title_en of [null, '', '  ']) assert.deepEqual(categoryLabel({ title: 'Neue Kategorie', title_en }, 'en'), { text: 'Neue Kategorie', lang: 'de' })
  const meta = read('src/lib/components/incident/IncidentMeta.svelte')
  assert.match(meta, /t\('disruption\.infoType'\)\}<\/dt>\s*<dd[^>]*><NoticeTypeIcon type=\{noticeType\(d\)\} stopNotice=\{isAttachedStopNotice\(d\)\} showLabel \/>/)
  assert.match(meta, /t\('disruption\.infoCategory'\)\}<\/dt>\s*<dd[^>]*lang=\{category\.lang\}>\{category\.text\}/)
  assert.match(read('src/lib/components/incident/IncidentHeader.svelte'), /lang=\{category\.lang\}[^>]*>\{category\.text\}<\/Badge>/)
  const page = read('src/routes/[city=city]/stoerung/[id]/+page.svelte')
  assert.match(page, /lang=\{crumbCategory\.lang\}>\{crumbCategory\.text\}/)
  // SEO stays on the canonical German title.
  assert.match(page, /articleSection: d\.category\.title/)
  assert.ok(read('src/lib/api/schema.d.ts').includes('title_en: string | null'))
})

test('every mailto link uses the ASCII recipient; only the visible text keeps öffi.at', () => {
  assert.equal(mailAddress('kontakt', 'öffi.at'), 'kontakt@xn--ffi-rna.at')
  assert.equal(mailAddress('info', 'example.com'), 'info@example.com')
  for (const file of ['src/lib/components/ObfuscatedEmail.svelte', 'src/lib/components/incident/TranslationNotice.svelte', 'src/lib/components/ReportProblem.svelte']) {
    assert.doesNotMatch(read(file), /mailto:[^`'"]*öffi/, file)
  }
  assert.match(read('src/lib/components/ObfuscatedEmail.svelte'), /href = `mailto:\$\{mailAddress\(user, domain\)\}`/)
  assert.match(read('src/lib/components/incident/TranslationNotice.svelte'), /return reportEmail\(contact, /)
})

test('the contact is loaded in the browser; without it the pages link to the imprint', async () => {
  const contact = { user: 'kontakt', domain: 'example.org' }
  assert.deepEqual(await loadContact(async () => Response.json(contact)), contact)
  assert.equal(await loadContact(async () => new Response('', { status: 503 })), null)
  assert.equal(await loadContact(async () => { throw new TypeError('offline') }), null)
  assert.match(read('src/lib/components/ReportProblem.svelte'), /: '\/impressum'\)/)
  assert.match(read('src/lib/components/incident/TranslationNotice.svelte'), /if \(!contact [^\n]*return '\/impressum'/)
})

test('Statistik verweist unauffällig auf das Hilfethema mit den Hinweisen zu den Zahlen', () => {
  const article = HELP_ARTICLES.find((a) => a.id === 'statistik-hinweise')
  assert.ok(article, 'Hilfethema vorhanden')
  assert.equal(article.category, 'daten')
  assert.deepEqual(helpSearchKeys('statistik-hinweise'), ['statsNotesFanoutHead', 'statsNotesFanoutBody', 'statsNotesJuneHead', 'statsNotesJuneBody'])
  const stats = read('src/routes/[city=city]/statistik/+page.svelte')
  assert.match(stats, /helpPath\('statistik-hinweise'\)/)
  assert.match(stats, /t\('stats\.notesLink'\)/)
  assert.match(read('src/lib/components/help/HelpArticleBody.svelte'), /id === 'statistik-hinweise'/)
  // Der öffentliche Text nennt den Grund der Bereinigung und bleibt bei belegten Fakten.
  const de = read('src/lib/i18n/de-AT.ts')
  assert.match(de, /"statsNotesJuneBody": "[^"]*nicht vergleichsfähig[^"]*kürzer als eine Stunde/)
})

test('Hilfe (F2): Aufgaben verweisen auf echte Seiten und Themen, Angaben passen zum Code', () => {
  const help = read('src/routes/(site)/hilfe/+page.svelte')
  const anchors = HELP_ARTICLES.map((a) => a.id)
  for (const id of ['datenherkunft', 'abfahrten', 'faq', 'glossar']) assert.ok(anchors.includes(id), id)
  // Jeder Hilfe-Verweis einer Aufgabe zeigt auf einen vorhandenen Abschnitt.
  for (const [, help_] of help.matchAll(/\['[^']+', 'task[A-Za-z]+', '([a-z-]+)'\]/g)) assert.ok(anchors.includes(help_), help_)
  for (const route of ['abfahrtsmonitor', 'linien', 'archiv', 'feeds', 'einbetten']) {
    assert.ok(['(site)', '[city=city]'].some((group) => existsSync(`src/routes/${group}/${route}/+page.svelte`)), route)
    assert.match(help, new RegExp(`\\['/${route}', 'task`))
  }
  // Aktualisierungsintervalle in der Hilfe = die im Code.
  assert.match(read('src/lib/components/monitor/StationMonitor.svelte'), /REFRESH_INTERVAL_MS = 20_000/)
  assert.match(read('src/lib/stores/live.ts'), /DEFAULT_INTERVAL_MS = 30_000/)
  const de = read('src/lib/i18n/de-AT.ts')
  assert.match(de, /"departuresRefreshA": "Alle 20 Sekunden/)
  assert.match(de, /"sourcesFreshness": "Die Startseite prüft alle 30 Sekunden/)
  // Klima: fehlende Angabe ist nie „nicht klimatisiert" (DepartureRow.svelte).
  assert.match(de, /Das heißt nicht, dass das Fahrzeug nicht klimatisiert ist/)
  const body = read('src/lib/components/help/HelpArticleBody.svelte')
  assert.match(body, /href="\/lizenzen#datenquellen"/)
  assert.match(body, /href=\{STATUS_PAGE_URL\}/)
  // FAQ „beendete Störungen" verlinkt das Archiv.
  assert.match(body, /\{#if item === 'Ended'\} <a href=\{cityHref\('\/archiv'\)\}/)
  assert.match(body, /href="\/widgets"/)
  // Jedes Thema hat Inhalt im Artikel-Component.
  for (const id of anchors) assert.match(body, new RegExp(`id === '${id}'`), id)
})
