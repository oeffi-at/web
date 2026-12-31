// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Aufgabe 5 (F3): Konfigurator-Stand in der URL, Vorlagen, Einbettcode ohne
// Skript und die Landingpage /widgets.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import {
  BUILDER_DEFAULTS,
  EMBED_PRESETS,
  EMBED_PRESET_IDS,
  builderQuery,
  parseBuilderConfig,
  presetConfig,
} from '../src/lib/embed/config.ts'
import { DEFAULT_EMBED_OPTIONS, EMBED_SIZES, embedQuery, iframeOnlySnippet, parseEmbedOptions } from '../src/lib/embed/options.ts'

/** @param {string} path */
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
/** @param {string} query */
const parse = (query) => parseBuilderConfig(new URLSearchParams(query))

test('Konfigurator-URL: leer = Standard (Wiener Mix, mit Skript, Abfahrten)', () => {
  const config = parse('')
  assert.deepEqual(config, { kind: 'departures', stationId: null, options: BUILDER_DEFAULTS, code: 'script' })
  assert.equal(config.options.style, 'mix')
  assert.equal(builderQuery(config), '')
})

test('Konfigurator-URL: Roundtrip aller Optionen, nur Abweichungen im Query', () => {
  /** @type {import('../src/lib/embed/config.ts').BuilderConfig[]} */
  const configs = [
    { kind: 'departures', stationId: 4113, code: 'script', options: { ...BUILDER_DEFAULTS, style: 'tram', housing: 'grey', theme: 'dark', lines: ['1', '62'], rows: 4, alerts: false, lang: 'en' } },
    { kind: 'departures', stationId: 4113, code: 'iframe', options: { ...BUILDER_DEFAULTS, style: 'mix', ubahn: 'segment', side: 'right', height: 'fill' } },
    { kind: 'departures', stationId: null, code: 'script', options: { ...BUILDER_DEFAULTS, style: 'segment', side: 'right', lang: 'de-AT' } },
    { kind: 'disruptions', stationId: null, code: 'script', options: { ...BUILDER_DEFAULTS, style: 'oeffi', elevators: true, lines: ['U6'] } },
  ]
  for (const config of configs) {
    const query = builderQuery(config)
    assert.deepEqual(parse(query.slice(1)), config, query)
  }
  assert.equal(builderQuery(configs[0]), '?station=4113&style=tram&theme=dark&lang=en&lines=1,62&rows=4&alerts=0&housing=grey')
  assert.equal(builderQuery(configs[1]), '?station=4113&ubahn=segment&side=right&code=iframe')
  // Optionen ohne Wirkung im gewählten Stil bleiben draußen.
  assert.equal(builderQuery({ ...configs[0], options: { ...configs[0].options, style: 'led' } }), '?station=4113&style=led&theme=dark&lang=en&lines=1,62&rows=4&alerts=0')
})

test('Konfigurator-URL: ungültige Werte fallen still auf den Standard, Störungen ohne Haltestelle', () => {
  const config = parse('style=bunt&theme=pink&rows=99&station=-3&code=pdf&side=oben')
  assert.equal(config.options.style, 'mix')
  assert.equal(config.options.theme, 'auto')
  assert.equal(config.options.rows, 20, 'wie parseEmbedOptions: auf MAX_EMBED_ROWS begrenzt')
  assert.equal(config.stationId, null)
  assert.equal(config.code, 'script')
  assert.equal(config.options.side, 'left')
  assert.equal(parse('kind=disruptions&station=4113').stationId, null)
  // Alter Einstieg von Haltestellenseiten bleibt gültig.
  assert.equal(parse('station=4113').stationId, 4113)
  assert.equal(parse('kind=disruptions').kind, 'disruptions')
})

test('Code-Variante bestimmt die Höhe der Anzeige: Skript = auto, nur iframe = fill', () => {
  assert.equal(parse('').options.height, 'auto')
  assert.equal(parse('code=iframe').options.height, 'fill')
  assert.equal(parse('height=auto&code=iframe').options.height, 'fill', 'height selbst steht nicht in der Konfigurator-URL')
  // fill ist der Standard der Einbett-URL und fehlt deshalb im iframe-Code.
  assert.equal(DEFAULT_EMBED_OPTIONS.height, 'fill')
  assert.equal(embedQuery(parse('code=iframe&style=led').options, 'departures'), '?style=led')
  assert.equal(embedQuery(parse('style=led').options, 'departures'), '?style=led&height=auto')
})

test('Einbettcode ohne Skript: fester Rahmen, kein embed.js, Attribute maskiert', () => {
  const code = iframeOnlySnippet('https://wien.öffi.at/embed/abfahrten/1?style=led&rows=3', 'Abfahrten "Karlsplatz" <öffi>', 300)
  assert.equal(code, '<iframe src="https://wien.öffi.at/embed/abfahrten/1?style=led&amp;rows=3" title="Abfahrten &quot;Karlsplatz&quot; &lt;öffi&gt;" style="width:100%;height:300px;border:0" loading="lazy"></iframe>')
  assert.doesNotMatch(code, /<script|data-oeffi-embed/)
  const page = read('../src/routes/(site)/einbetten/+page.svelte')
  assert.match(page, /code === 'iframe'\s+\? iframeOnlySnippet\(origin \+ src, iframeTitle, EMBED_SIZES\[style\]\.height\)/)
  assert.match(page, /height: code === 'iframe' \? 'fill' : 'auto'/)
})

test('Vorlagen: vier Einsätze, gültige Optionen, Haltestelle bleibt, Reste werden zurückgesetzt', () => {
  assert.deepEqual([...EMBED_PRESET_IDS], ['verein', 'hotel', 'artikel', 'display'])
  for (const id of EMBED_PRESET_IDS) {
    const config = presetConfig(id, 4113)
    // Jede Vorlage übersteht den Weg über die Einbett-URL unverändert (nur gültige Werte).
    const reparsed = parseEmbedOptions(new URLSearchParams(embedQuery(config.options, config.kind).slice(1)))
    for (const key of Object.keys(EMBED_PRESETS[id].options)) {
      assert.deepEqual(reparsed[/** @type {keyof typeof reparsed} */ (key)], config.options[/** @type {keyof typeof reparsed} */ (key)], `${id}.${key}`)
    }
    assert.equal(config.stationId, config.kind === 'departures' ? 4113 : null, id)
    // ?preset= liefert denselben Stand wie das Anwenden im Konfigurator.
    assert.deepEqual(parse(`preset=${id}&station=4113`), config, id)
    assert.deepEqual(parse(builderQuery(config).slice(1)), config, `${id}: Roundtrip`)
  }
  assert.equal(presetConfig('artikel', 4113).kind, 'disruptions')
  assert.equal(presetConfig('display', null).code, 'iframe')
  assert.equal(presetConfig('display', null).options.height, 'fill')
  // Ausdrückliche Parameter gehen der Vorlage vor.
  assert.equal(parse('preset=hotel&theme=light').options.theme, 'light')
  assert.equal(parse('preset=hotel').options.lines.length, 0)
  assert.equal(parse('preset=unbekannt').options.style, 'mix')
})

test('Konfigurator: Stand aus der Adresse lesen und zurückschreiben, Vorlagen und Link', () => {
  const page = read('../src/routes/(site)/einbetten/+page.svelte')
  assert.match(page, /const initial = parseBuilderConfig\(params\)/)
  assert.match(page, /replaceState\(next, \{\}\)/)
  assert.match(page, /if \(!configReady\) return/)
  // Haltestelle aus der Adresse geht beim Zurückschreiben nicht verloren, solange sie lädt.
  assert.match(page, /stationId: station\?\.id \?\? pendingStationId/)
  assert.match(page, /onclick=\{\(\) => applyPreset\(id\)\}/)
  assert.match(page, /navigator\.clipboard\.writeText\(origin \+ configPath\)/)
  assert.match(page, /href="\/widgets"/)
})

test('/widgets: Karlsplatz per Name (keine feste ID), Beispieldaten als Rückfall, Links und SEO', () => {
  const page = read('../src/routes/(site)/widgets/+page.svelte')
  assert.match(page, /const HERO_STATION = \{ name: 'Karlsplatz', municipality: 'Wien' \}/)
  assert.match(page, /resolveStoredStation\(HERO_STATION\)/)
  assert.doesNotMatch(page, /embed\/abfahrten\/\d/, 'keine fest verdrahtete Haltestellen-ID')
  assert.match(page, /stationId === null \? EMBED_PREVIEW_PATH : embedPath\('departures', stationId\)/)
  for (const style of ['segment', 'tram', 'led', 'modern', 'mix', 'oeffi']) assert.match(page, new RegExp(`style: '${style}', label:`), style)
  assert.match(page, /href="\/lizenzen#einbettungen"/)
  // Die Schneeflocke ist eine öffi-Ergänzung und wird erklärt.
  assert.match(page, /t\('embed\.landing\.snowflakeNote'\)/)
  assert.match(read('../src/lib/i18n/de-AT.ts'), /snowflakeNote: '[^']*Auf den echten Anzeigern gibt es sie nicht/)
  // Keine Zeitungsmarken als Vorlagenname.
  assert.doesNotMatch(read('../src/lib/i18n/de-AT.ts'), /Bezirksbl/i)
  assert.match(page, /canonical=\{canonicalUrl\('\/widgets'\)\}/)
  assert.match(page, /presetHref\(id\)/)
  assert.match(read('../src/routes/sitemap.xml/+server.ts'), /path: '\/widgets\/'/)
  assert.match(read('../src/routes/+layout.svelte'), /href="\/widgets"/)
  // Höhe nur aus dem eigenen iframe übernehmen (mehrere Anzeigen auf einer Seite).
  assert.match(read('../src/routes/(site)/widgets/LiveFrame.svelte'), /event\.origin !== window\.location\.origin \|\| event\.source !== frame\?\.contentWindow/)
  assert.ok(EMBED_SIZES.mix.height > 0)
})
