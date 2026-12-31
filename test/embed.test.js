// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { RAW_GLYPHS, GLYPH_ROWS, GLYPH_WHEELCHAIR, textColumns, textWidth, fitText, monoWrap } from '../src/lib/embed/dotFont.ts'
import { parseEmbedOptions, embedQuery, embedPath, iframeSnippet, effectiveStyle, hasFixedTheme, DEFAULT_EMBED_OPTIONS } from '../src/lib/embed/options.ts'
import { platformRows, departureRows, departureRowsWithTrains, viennaTime, impactLines, NOTICE_ROW_FIELDS } from '../src/lib/embed/rows.ts'
import { allowFraming, isEmbedPath, isEmbedPreviewPath } from '../src/lib/embed/framing.ts'

/** @param {string} path */
const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf-8')

test('jede Glyphe hat 7 oder 9 gleich breite Zeilen', () => {
  for (const [char, rows] of Object.entries(RAW_GLYPHS)) {
    assert.ok(rows.length === 7 || rows.length === GLYPH_ROWS, `${JSON.stringify(char)}: ${rows.length} Zeilen`)
    assert.ok(rows.every((r) => r.length === rows[0].length && /^[#.]+$/.test(r)), `${JSON.stringify(char)}: ungleiche Breite`)
  }
})

test('Punktmatrix-Text: Glyphen mit Leerspalte, Umlaute und Fallback', () => {
  assert.equal(textWidth('U1'), 5 + 1 + 3)
  assert.equal(textColumns('Ä').length, 5)
  assert.equal(textColumns('é').length, textColumns('e').length)
  assert.ok(textWidth('Schottentor (Universität)') > 60)
  const fitted = fitText('Schottentor (Universität)', 60)
  assert.ok(textWidth(fitted) <= 60)
  assert.ok(fitted.endsWith('.'))
  assert.equal(fitText('Kagran', 200), 'Kagran')
})

test('Optionen: ungültige Werte fallen auf Defaults, Roundtrip nur mit Abweichungen', () => {
  assert.deepEqual(parseEmbedOptions(new URLSearchParams('style=foo&rows=-3&theme=pink')), DEFAULT_EMBED_OPTIONS)
  const opts = parseEmbedOptions(new URLSearchParams('style=led&lines=u1, 13a,U1,<x>&rows=99&lang=en&alerts=0'))
  assert.equal(opts.style, 'led')
  assert.deepEqual(opts.lines, ['U1', '13A'])
  assert.equal(opts.rows, 20)
  assert.equal(opts.lang, 'en')
  assert.equal(opts.alerts, false)
  const query = embedQuery(opts, 'departures')
  assert.equal(query, '?style=led&lang=en&lines=U1,13A&rows=20&alerts=0')
  assert.deepEqual(parseEmbedOptions(new URLSearchParams(query.slice(1))), opts)
  assert.equal(embedQuery(DEFAULT_EMBED_OPTIONS, 'disruptions'), '')
  // Entfallener Stil lcd: alte Links zeigen die älteren U-Bahn-Anzeiger.
  assert.equal(parseEmbedOptions(new URLSearchParams('style=lcd')).style, 'segment')
  assert.equal(embedPath('departures', null), null)
  assert.equal(embedPath('departures', 60200657), '/embed/abfahrten/60200657')
  const snippet = iframeSnippet('https://x/?a=1&b="2"', 'T<', 300, 'https://x/embed.js')
  assert.match(snippet, /src="https:\/\/x\/\?a=1&amp;b=&quot;2&quot;" title="T&lt;" data-oeffi-embed/)
  assert.match(snippet, /style="width:100%;height:300px;border:0"/)
  assert.match(snippet, /<script src="https:\/\/x\/embed.js" async><\/script>/)
})

const platforms = [
  { id: 1, rbl: 1, line_name: 'U1', direction: 'H', platform_label: null, departures: [
    { towards: 'Leopoldau', barrier_free: true, air_conditioned: null, countdown: 5, time_planned: '2026-10-16T10:05:00+02:00', time_real: null },
    { towards: 'Leopoldau', barrier_free: true, air_conditioned: null, countdown: 9, time_planned: '2026-10-16T10:09:00+02:00', time_real: null },
  ] },
  { id: 2, rbl: 2, line_name: '13A', direction: 'R', platform_label: null, departures: [
    { towards: 'Hauptbahnhof', barrier_free: false, air_conditioned: null, countdown: 0, time_planned: '2026-10-16T10:00:00+02:00', time_real: null },
  ] },
  { id: 3, rbl: 3, line_name: 'U4', direction: 'H', platform_label: null, departures: [] },
]
const ctx = { lines: [], alertLines: new Set(['U1']), href: '/haltestelle/1-x' }

test('Zeilen: Steige nach nächster Abfahrt, Linienfilter', () => {
  const byPlatform = platformRows(platforms, ctx)
  assert.deepEqual(byPlatform.map((r) => r.lines[0]), ['13A', 'U1'])
  assert.deepEqual(byPlatform[1].times, [5, 9])
  assert.equal(byPlatform[1].alert, true)
  assert.deepEqual(platformRows(platforms, { ...ctx, lines: ['U1'] }).map((r) => r.lines[0]), ['U1'])
  assert.deepEqual(impactLines([{ line: 'U1' }, { line: null }, { line: 'U1' }, { line: '2' }]), ['U1', '2'])
})

test('Framing nur für /embed/ geöffnet', () => {
  assert.equal(isEmbedPath('/embed/stoerungen'), true)
  assert.equal(isEmbedPath('/stoerung/x'), false)
  assert.equal(allowFraming("default-src 'self'; frame-ancestors 'none'; base-uri 'self'"), "default-src 'self'; frame-ancestors *; base-uri 'self'")
  // Konfigurator-Vorschau ohne Haltestelle: nur von öffi.at selbst einrahmbar.
  assert.equal(isEmbedPreviewPath('/embed/vorschau'), true)
  assert.equal(isEmbedPreviewPath('/embed/abfahrten/1'), false)
  assert.equal(allowFraming("frame-ancestors 'none'", 'self'), "frame-ancestors 'self'")
  const server = read('../server.js')
  assert.match(server, /if \(!url\.pathname\.startsWith\('\/embed\/'\)\) res\.setHeader\('X-Frame-Options', 'DENY'\)/)
  const config = read('../vite.config.ts')
  assert.match(config, /'frame-ancestors': \['none'\]/)
  const layout = read('../src/routes/embed/+layout.ts')
  assert.match(layout, /prerender = false/)
})

test('Bim-Anzeiger: Umbruch nach Bindestrich/Leerzeichen, Umstiegssymbole', async () => {
  const { wrapText, transferGlyphs, GLYPH_UBAHN, GLYPH_SBAHN } = await import('../src/lib/embed/dotFont.ts')
  assert.deepEqual(wrapText('Stefan-Fadinger-Platz', 80), ['Stefan-', 'Fadinger-Platz'])
  assert.deepEqual(wrapText('Südtiroler Platz', 70), ['Südtiroler', 'Platz'])
  assert.deepEqual(wrapText('Absberggasse', 200), ['Absberggasse'])
  const [first, second] = wrapText('Schwarzenbergplatz', 60)
  assert.ok(first.endsWith('-') && second.length > 0)
  assert.equal(transferGlyphs('Oper, Karlsplatz U'), `Oper, Karlsplatz ${GLYPH_UBAHN}`)
  assert.equal(transferGlyphs('Südtiroler Platz S U'), `Südtiroler Platz ${GLYPH_SBAHN} ${GLYPH_UBAHN}`)
  assert.equal(transferGlyphs('Ulmenstraße'), 'Ulmenstraße')
})

test('U-Bahn-Anzeiger: Unterstrich nur auf U1–U4, „*" bei Einfahrt, Gleis aus der API', async () => {
  const { marksBarrierFree, ubahnCountdown } = await import('../src/lib/embed/rows.ts')
  assert.equal(marksBarrierFree('U1'), true)
  assert.equal(marksBarrierFree('U4'), true)
  assert.equal(marksBarrierFree('U6'), false)
  assert.equal(marksBarrierFree('13A'), false)
  assert.equal(ubahnCountdown(3, true), '_ 3')
  assert.equal(ubahnCountdown(11, true), '_11')
  assert.equal(ubahnCountdown(5, false), '  5')
  assert.equal(ubahnCountdown(0, true), '*')
  const rows = platformRows([{ ...platforms[0], platform_label: '2' }], ctx)
  assert.equal(rows[0].platform, '2')
  assert.deepEqual(rows[0].barrierFrees, [true, true])
})

test('Zeichenfelder: feste Breite je Zeichen', async () => {
  const { monoColumns, MONO_CELL } = await import('../src/lib/embed/dotFont.ts')
  assert.equal(monoColumns('I1').length, 2 * MONO_CELL)
  assert.equal(monoColumns('WW').length, 2 * MONO_CELL)
})

test('Optionen: Kombi-Stil, U-Bahn-Variante und automatische Höhe im Roundtrip', () => {
  const opts = parseEmbedOptions(new URLSearchParams('style=mix&ubahn=segment&housing=grey&height=auto'))
  assert.equal(opts.style, 'mix')
  assert.equal(opts.ubahn, 'segment')
  assert.equal(opts.housing, 'grey')
  assert.equal(parseEmbedOptions(new URLSearchParams('style=tram&housing=blue')).housing, 'blue')
  assert.equal(opts.height, 'auto')
  assert.deepEqual(parseEmbedOptions(new URLSearchParams(embedQuery(opts, 'departures').slice(1))), opts)
  // Ältere Einbettcodes ohne height füllen weiter den iframe.
  assert.equal(parseEmbedOptions(new URLSearchParams('')).height, 'fill')
})

test('Linienregeln: Bim- und U-Bahn-Stil mischen keine Linientypen', async () => {
  const { validateLines, stylesFor, groupsOf, showsLine } = await import('../src/lib/embed/lineRules.ts')
  const { EMBED_STYLES } = await import('../src/lib/embed/options.ts')
  /** @param {string} l */
  const bucketOf = (l) => (/^U\d$/.test(l) ? 'u_bahn' : /^\d+[A-Z]$/.test(l) ? 'bus' : 'tram')
  const ctx = { known: new Set(['U1', 'U4', '1', '13A']), atStation: true, bucketOf }

  assert.deepEqual(validateLines(['U1', '13A'], ctx, 'tram'), [{ line: 'U1', code: 'needsSurface' }])
  assert.deepEqual(validateLines(['U1', '1'], ctx, 'led'), [{ line: '1', code: 'needsUbahn' }])
  assert.deepEqual(validateLines(['U1', '1'], ctx, 'mix'), [])
  assert.deepEqual(validateLines(['U1', '1'], ctx, 'oeffi'), [])
  assert.deepEqual(validateLines(['U6'], ctx, 'led'), [{ line: 'U6', code: 'notAtStation' }])
  assert.deepEqual(validateLines(['X9'], { ...ctx, atStation: false }, 'oeffi'), [{ line: 'X9', code: 'unknown' }])

  const mixed = groupsOf(['U1', '13A'], bucketOf)
  assert.deepEqual(stylesFor(mixed, true, EMBED_STYLES), ['oeffi', 'modern', 'mix', 'epaper', 'bahnhof', 'flughafen'])
  assert.deepEqual(stylesFor(groupsOf(['U1', 'U4'], bucketOf), true, EMBED_STYLES), ['oeffi', 'modern', 'led', 'segment', 'epaper', 'bahnhof', 'flughafen'])
  assert.deepEqual(stylesFor(groupsOf(['1', '13A'], bucketOf), true, EMBED_STYLES), ['oeffi', 'modern', 'tram', 'epaper', 'bahnhof', 'flughafen'])
  // Ohne Auswahl an einer gemischten Haltestelle: jeder Stil zeigt „seine" Linien.
  assert.deepEqual(stylesFor(mixed, false, EMBED_STYLES), [...EMBED_STYLES])
  assert.deepEqual(stylesFor(new Set(), false, EMBED_STYLES), [...EMBED_STYLES])

  assert.equal(showsLine('tram', 'U1', bucketOf), false)
  assert.equal(showsLine('led', 'U1', bucketOf), true)
  assert.equal(showsLine('mix', '13A', bucketOf), true)
})

test('embed.js übernimmt Höhen nur von der eigenen Origin und aus dem passenden iframe', async () => {
  const { JSDOM } = await import('jsdom')
  const dom = new JSDOM(
    '<iframe data-oeffi-embed id="a"></iframe><iframe data-oeffi-embed id="b"></iframe><iframe id="foreign"></iframe>',
    { runScripts: 'outside-only', url: 'https://gast.example/' },
  )
  const { window } = dom
  const script = window.document.createElement('script')
  script.src = 'https://wien.xn--ffi-rna.at/embed.js'
  Object.defineProperty(window.document, 'currentScript', { value: script, configurable: true })
  window.eval(read('../static/embed.js'))

  const frame = (/** @type {string} */ id) => /** @type {HTMLIFrameElement} */ (window.document.getElementById(id))
  /** @param {string} origin @param {Window | null} source @param {unknown} data */
  const send = (origin, source, data) => window.dispatchEvent(new window.MessageEvent('message', { origin, source, data }))
  const ok = { type: 'oeffi-embed:height', height: 321.4 }

  send('https://wien.xn--ffi-rna.at', frame('b').contentWindow, ok)
  assert.equal(frame('b').style.height, '322px')
  assert.equal(frame('a').style.height, '')

  send('https://boese.example', frame('a').contentWindow, ok)
  send('https://wien.xn--ffi-rna.at', frame('foreign').contentWindow, ok)
  send('https://wien.xn--ffi-rna.at', frame('a').contentWindow, { type: 'oeffi-embed:height', height: 99999 })
  send('https://wien.xn--ffi-rna.at', frame('a').contentWindow, { type: 'anders', height: 100 })
  assert.equal(frame('a').style.height, '')
  assert.equal(frame('foreign').style.height, '')
})

test('embed.js von zwei Adressen (alter und neuer Einbettcode auf einer Seite): beide Anzeigen passen ihre Höhe an', async () => {
  const { JSDOM } = await import('jsdom')
  const dom = new JSDOM('<iframe data-oeffi-embed id="alt"></iframe><iframe data-oeffi-embed id="neu"></iframe>', { runScripts: 'outside-only', url: 'https://gast.example/' })
  const { window } = dom
  let listeners = 0
  const add = window.addEventListener.bind(window)
  window.addEventListener = (/** @type {any[]} */ ...args) => { if (args[0] === 'message') listeners++; return /** @type {any} */ (add)(...args) }
  for (const src of ['https://wien.xn--ffi-rna.at/embed.js', 'https://xn--ffi-rna.at/embed.js', 'https://xn--ffi-rna.at/embed.js']) {
    const script = window.document.createElement('script')
    script.src = src
    Object.defineProperty(window.document, 'currentScript', { value: script, configurable: true })
    window.eval(read('../static/embed.js'))
  }
  assert.equal(listeners, 1)
  const frame = (/** @type {string} */ id) => /** @type {HTMLIFrameElement} */ (window.document.getElementById(id))
  /** @param {string} origin @param {Window | null} source */
  const send = (origin, source) => window.dispatchEvent(new window.MessageEvent('message', { origin, source, data: { type: 'oeffi-embed:height', height: 200 } }))
  send('https://wien.xn--ffi-rna.at', frame('alt').contentWindow)
  send('https://xn--ffi-rna.at', frame('neu').contentWindow)
  assert.equal(frame('alt').style.height, '200px')
  assert.equal(frame('neu').style.height, '200px')
  frame('alt').style.height = ''
  send('https://boese.example', frame('alt').contentWindow)
  assert.equal(frame('alt').style.height, '')
})

test('embed.js neben einer älteren Fassung (Merker `true`): legt einen eigenen Listener an', async () => {
  const { JSDOM } = await import('jsdom')
  const dom = new JSDOM('<iframe data-oeffi-embed id="neu"></iframe>', { runScripts: 'outside-only', url: 'https://gast.example/' })
  const { window } = dom
  Object.assign(window, { __oeffiEmbed: true })
  const script = window.document.createElement('script')
  script.src = 'https://xn--ffi-rna.at/embed.js'
  Object.defineProperty(window.document, 'currentScript', { value: script, configurable: true })
  window.eval(read('../static/embed.js'))
  const frame = /** @type {HTMLIFrameElement} */ (window.document.getElementById('neu'))
  window.dispatchEvent(new window.MessageEvent('message', { origin: 'https://xn--ffi-rna.at', source: frame.contentWindow, data: { type: 'oeffi-embed:height', height: 150 } }))
  assert.equal(frame.style.height, '150px')
})

test('embed.js vor einer älteren Fassung (die am Merker abbricht): die Adresse ihres Skript-Elements gilt trotzdem', async () => {
  const { JSDOM } = await import('jsdom')
  const dom = new JSDOM(
    '<iframe data-oeffi-embed id="alt"></iframe><script src="https://wien.xn--ffi-rna.at/embed.js" async></script><script src="https://boese.example/anderes.js"></script><script src="https://halb.example/x/embed.js"></script>',
    { runScripts: 'outside-only', url: 'https://gast.example/' },
  )
  const { window } = dom
  const script = window.document.createElement('script')
  script.src = 'https://xn--ffi-rna.at/embed.js'
  Object.defineProperty(window.document, 'currentScript', { value: script, configurable: true })
  window.eval(read('../static/embed.js'))
  const frame = /** @type {HTMLIFrameElement} */ (window.document.getElementById('alt'))
  /** @param {string} origin */
  const send = (origin) => window.dispatchEvent(new window.MessageEvent('message', { origin, source: frame.contentWindow, data: { type: 'oeffi-embed:height', height: 180 } }))
  for (const origin of ['https://boese.example', 'https://halb.example', 'https://nirgends.example']) send(origin)
  assert.equal(frame.style.height, '', 'nur Adressen mit eigenem /embed.js-Skript auf der Seite gelten')
  send('https://wien.xn--ffi-rna.at')
  assert.equal(frame.style.height, '180px')
})

test('U-Bahn-Stern wandert im Takt zwischen den letzten zwei Feldern', async () => {
  const { alternateX, ALTERNATE_MS } = await import('../src/lib/components/embed/matrix.ts')
  assert.equal(alternateX(0, 100, 6), 100)
  assert.equal(alternateX(ALTERNATE_MS, 100, 6), 106)
  assert.equal(alternateX(ALTERNATE_MS * 2, 100, 6), 100)
  // Reduzierte Bewegung: fest auf dem letzten Feld.
  assert.equal(alternateX(0, 100, 6, true), 106)
})

test('embed.js warnt, statt still abzubrechen, wenn es nicht als <script src> geladen wurde', async () => {
  const { JSDOM } = await import('jsdom')
  const dom = new JSDOM('', { runScripts: 'outside-only', url: 'https://gast.example/' })
  /** @type {unknown[]} */
  const warnings = []
  dom.window.console.warn = (/** @type {unknown} */ msg) => warnings.push(msg)
  dom.window.eval(read('../static/embed.js'))
  assert.equal(warnings.length, 1)
  assert.match(String(warnings[0]), /embed\.js/)
  assert.match(String(warnings[0]), /nachträglich/)
})

test('embed.js ist reines ASCII (Gastseiten laden es ohne charset)', () => {
  const source = read('../static/embed.js')
  const offending = [...source].filter((c) => c.charCodeAt(0) > 0x7f)
  assert.deepEqual(offending, [], 'Sonderzeichen als \\u-Escape schreiben')
})

test('monoWrap bricht nach Zeichenfeldern auf höchstens zwei Zeilen um', () => {
  assert.deepEqual(monoWrap('Strebersdorf', 16), ['Strebersdorf'])
  assert.deepEqual(monoWrap('Schwarzenbergplatz Oper', 16), ['Schwarzenbergpla', 'Oper'])
  assert.deepEqual(monoWrap('Kagraner Platz über Kalmusweg', 16), ['Kagraner Platz', 'über Kalmusweg'])
  assert.deepEqual(monoWrap('A B C D E F', 3), ['A B', 'C D'])
})

test('Rollstuhl-Piktogramm: Rad rechts unten wie auf den Wiener Anzeigern', () => {
  const rows = RAW_GLYPHS[GLYPH_WHEELCHAIR]
  const last = rows[0].length - 1
  // Rechte Spalte unten gesetzt (Rad), linke Spalte unten frei.
  assert.ok(rows.slice(5).some((r) => r[last] === '#'), 'Rad rechts')
  assert.ok(rows.slice(7).every((r) => r[0] === '.'), 'unten links frei')
})

test('„U-Bahn alt": Zeichen aus den U3-Segmenten (öffi Segments, OFL), Rückfall auf 5×7', async () => {
  const { U3_BOX, U3_SEGMENTS, U3_GLYPHS } = await import('../src/lib/embed/u3Segments.ts')
  assert.equal(U3_SEGMENTS.length, 84)
  assert.equal(new Set(U3_SEGMENTS).size, U3_SEGMENTS.length, 'keine doppelten Segmente')
  for (const d of U3_SEGMENTS) assert.match(d, /^[Mm] [-\d.,\s]/)
  assert.ok(U3_BOX.w > 0 && U3_BOX.h > U3_BOX.w)
  // Alles, was die U-Bahn-Zeilen tatsächlich zeigen (Versalien, Ziffern, Umlaute, „_", „*").
  for (const char of [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ÄÖÜß_*.,-/()']) {
    const lit = U3_GLYPHS[char]
    assert.ok(lit && lit.length > 0, `Zeichen ${char}`)
    assert.ok(lit.every((i, k) => Number.isInteger(i) && i >= 0 && i < U3_SEGMENTS.length && (k === 0 || i > lit[k - 1])), `Indizes ${char}`)
  }
  // „0" ist in WU3 eine Schätzung und segmentgleich mit „O" (Stand der Quelle, siehe docs/EMBED_STYLES.md).
  assert.notDeepEqual(U3_GLYPHS.I, U3_GLYPHS['1'])

  // Renderer: Segmente für bekannte Zeichen, 5×7-Glyphe für den Rest (Leerzeichen, Umstiegssymbole).
  const panel = read('../src/lib/components/embed/DotMatrixPanel.svelte')
  assert.match(panel, /if \(variant === 'segment'\) placed\.text = cell\.text/)
  assert.match(panel, /const lit = U3_GLYPHS\[char\]\s+if \(!lit\) \{\s+drawColumns\(ctx, sprites\[p\.tone\], \{ \.\.\.p, columns: monoColumns\(char\)/)
  assert.equal([...panel.matchAll(/drawPlaced\(/g)].length, 4, 'statisch, blinkend, wandernd + Definition')

  // OFL 1.1: Lizenztext mit Urhebervermerk liegt bei, die Datei nennt Herkunft und Lizenz.
  const ofl = read('../static/licenses/OFL-oeffi-segments.txt')
  assert.match(ofl, /Copyright \(c\) 2024, Gabor Heja and contributors/)
  assert.match(ofl, /SIL OPEN FONT LICENSE Version 1\.1/)
  const data = read('../src/lib/embed/u3Segments.ts')
  assert.match(data, /Abgeleitet von WU3 Segments, Copyright \(c\) 2024, Gabor Heja/)
  assert.match(data, /static\/licenses\/OFL-oeffi-segments\.txt/)
  // Der Generator schreibt Text aus Quell-Dateinamen in den Kopfkommentar: nie ein „*\/".
  const generator = read('../scripts/build-u3-segments.mjs')
  assert.match(generator, /replaceAll\('\*\/', '\* \/'\)/)
  assert.match(generator, /\$\{commentSafe\(notes\.join\(', '\)\)\}/)
  assert.doesNotMatch(data.slice(2, data.indexOf('*/')), /\*\//)
})

test('„U-Bahn alt": genau 20 Zeichenfelder je Zeile wie am echten U3-Anzeiger, Punktabstand geschlossen aus der Breite', async () => {
  // Dieselben Konstanten wie BoardUBahn.svelte, nicht kopiert.
  const { segmentPitch, UBAHN_UNIT_DOTS: UNIT_DOTS, SEGMENT_PRINT_UNITS: PRINT_UNITS, SEGMENT_FIELDS } = await import('../src/lib/components/embed/matrix.ts')
  const { MONO_CELL } = await import('../src/lib/embed/dotFont.ts')
  assert.equal(SEGMENT_FIELDS, 20)
  // matrix.ts führt die Feldbreite ohne Import (node --test); sie muss MONO_CELL entsprechen.
  const fieldDots = Number(read('../src/lib/components/embed/matrix.ts').match(/const SEGMENT_FIELD_DOTS = (\d+)/)?.[1])
  assert.equal(fieldDots, MONO_CELL)
  assert.equal(segmentPitch(0, UNIT_DOTS, PRINT_UNITS), 0)
  let previous = 0
  for (let w = 200; w <= 2400; w += 7) {
    const p = segmentPitch(w, UNIT_DOTS, PRINT_UNITS)
    assert.ok(p > previous, `wächst mit der Breite bei ${w}px`)
    previous = p
    // Druckfeld (PRINT_UNITS × Höhe) + Matrix füllen die Breite; die Matrix fasst genau 20 Felder.
    const matrixDots = Math.floor((w - PRINT_UNITS * UNIT_DOTS * p) / p)
    assert.equal(Math.floor(matrixDots / MONO_CELL), SEGMENT_FIELDS, `20 Felder bei ${w}px`)
    assert.ok(PRINT_UNITS * UNIT_DOTS * p + SEGMENT_FIELDS * MONO_CELL * p <= w, `passt bei ${w}px`)
  }

  const ubahn = read('../src/lib/components/embed/BoardUBahn.svelte')
  assert.match(ubahn, /segmentPitch\(screenWidth - SCREEN_PAD_X, UNIT_DOTS, PRINT_UNITS\)/)
  assert.match(ubahn, /const fields = \$derived\(Math\.min\(SEGMENT_FIELDS, Math\.floor\(cols \/ MONO_CELL\)\)\)/)
  assert.match(ubahn, /const UNIT_DOTS = UBAHN_UNIT_DOTS\b/)
  assert.match(ubahn, /const PRINT_UNITS = SEGMENT_PRINT_UNITS\b/)
  // Druckfeld (1 Höhe) + Abstand (0,12 Höhe) muss PRINT_UNITS entsprechen.
  assert.match(ubahn, /\.print \{[^}]*margin-right: calc\(var\(--unit\) \* 0\.12\);/)
  assert.equal(PRINT_UNITS, 1 + 0.12)
  assert.equal([...ubahn.matchAll(/pitch=\{segPitch\}/g)].length, 3, 'alle Panels des Stils bekommen den festen Abstand')
  // Druckfeld mit fester Breite: sonst hinge die Breite wieder vom Inhalt ab.
  assert.match(ubahn, /\.print \{[^}]*width: var\(--unit\);/)
  assert.match(read('../src/lib/components/embed/DotMatrixPanel.svelte'), /if \(fixedPitch > 0\) return fixedPitch/)
})

test('„U-Bahn alt": „Gleis"-Aufdruck links oder rechts (side), nur wo es den Aufdruck gibt', async () => {
  const { usesSegmentPrint } = await import('../src/lib/embed/options.ts')
  assert.equal(DEFAULT_EMBED_OPTIONS.side, 'left')
  assert.equal(parseEmbedOptions(new URLSearchParams('style=segment&side=right')).side, 'right')
  assert.equal(parseEmbedOptions(new URLSearchParams('side=oben')).side, 'left', 'ungültig → Default')
  // Roundtrip und kurze Codes: side nur bei „U-Bahn alt" und nur abweichend vom Default.
  const right = parseEmbedOptions(new URLSearchParams('style=segment&side=right'))
  assert.equal(embedQuery(right, 'departures'), '?style=segment&side=right')
  assert.deepEqual(parseEmbedOptions(new URLSearchParams(embedQuery(right, 'departures').slice(1))), right)
  assert.equal(embedQuery({ ...right, style: 'led' }, 'departures'), '?style=led')
  assert.equal(embedQuery({ ...right, style: 'mix', ubahn: 'segment' }, 'departures'), '?style=mix&ubahn=segment&side=right')
  assert.equal(embedQuery({ ...right, style: 'mix', ubahn: 'led' }, 'departures'), '?style=mix')
  assert.equal(embedQuery({ ...right, side: 'left' }, 'departures'), '?style=segment')
  assert.equal(usesSegmentPrint({ style: 'segment', ubahn: 'led' }), true)
  assert.equal(usesSegmentPrint({ style: 'tram', ubahn: 'segment' }), false)

  const ubahn = read('../src/lib/components/embed/BoardUBahn.svelte')
  assert.match(ubahn, /class="print" class:right=\{board\.side === 'right'\}/)
  // Gespiegelt: gleiche Gesamtbreite (PRINT_UNITS), Strich und Abstand auf der anderen Seite.
  const rightCss = ubahn.match(/\.print\.right \{[^}]*\}/)?.[0] ?? ''
  assert.match(rightCss, /order: 2;/)
  assert.match(rightCss, /margin-left: calc\(var\(--unit\) \* 0\.12\);/)
  assert.match(rightCss, /border-left:/)
  for (const route of ['abfahrten/[station]', 'stoerungen', 'vorschau']) {
    assert.match(read(`../src/routes/embed/${route}/+page.svelte`), /side=\{options\.side\}/, route)
  }
  assert.match(read('../src/routes/(site)/einbetten/+page.svelte'), /\{#if usesSegmentPrint\(\{ style, ubahn \}\)\}/)
})

test('Klimatisiert: nur bei air_conditioned === true, je Abfahrt', () => {
  /** @param {(boolean | null)[]} flags */
  const steig = (flags) => ({
    ...platforms[0],
    departures: flags.map((ac, i) => ({ ...platforms[0].departures[0], countdown: 2 + i, air_conditioned: ac })),
  })
  const [all] = platformRows([steig([true, true])], ctx)
  assert.deepEqual(all.airConditioneds, [true, true])
  const [next] = platformRows([steig([true, null])], ctx)
  assert.deepEqual(next.airConditioneds, [true, false])
  // null (Quelle sagt nichts) und false werden nie als klimatisiert gezeigt.
  const [unknown] = platformRows([steig([null, false])], ctx)
  assert.deepEqual(unknown.airConditioneds, [false, false])
})

test('Schneeflocke: 5×7-Glyphe, passt in ein Zeichenfeld', async () => {
  const { GLYPH_SNOWFLAKE, monoColumns, MONO_CELL } = await import('../src/lib/embed/dotFont.ts')
  const rows = RAW_GLYPHS[GLYPH_SNOWFLAKE]
  assert.equal(rows.length, 7)
  assert.equal(rows[0].length, 5)
  assert.equal(textColumns(GLYPH_SNOWFLAKE).length, 5)
  assert.equal(monoColumns(GLYPH_SNOWFLAKE).length, MONO_CELL)
  // symmetrisch wie eine Schneeflocke
  for (const row of rows) assert.equal(row, [...row].reverse().join(''))
  assert.deepEqual(rows, [...rows].reverse())
  // Nie mit dem Einfahrt-Stern „*" der U-Bahn-Anzeiger verwechselbar.
  assert.notDeepEqual(rows, RAW_GLYPHS['*'])
  assert.notDeepEqual(textColumns(GLYPH_SNOWFLAKE), textColumns('*'))
})

test('Alle Stile zeigen die Schneeflocke; Störungszeilen sind nie klimatisiert', () => {
  for (const name of ['BoardOeffi', 'BoardModern', 'BoardEpaper']) {
    const src = read(`../src/lib/components/embed/${name}.svelte`)
    // Immer an derselben Stelle: an der nächsten Abfahrt, nie neben der Richtung.
    assert.equal([...src.matchAll(/<Snowflake /g)].length, 1, `${name}: genau eine Schneeflocke`)
    assert.match(src, /\{#if row\.airConditioneds\[0\]\}/, `${name}: an der nächsten Abfahrt`)
    assert.doesNotMatch(src, /row\.airConditioned\b(?!s)/, `${name}: kein „alle klimatisiert" neben der Richtung`)
    assert.match(src, /aria-label=\{t\('monitor\.airConditioned'\)\}/)
  }
  const tram = read('../src/lib/components/embed/BoardTram.svelte')
  assert.match(tram, /row\.airConditioneds\[0\]/)
  assert.match(tram, /text: GLYPH_SNOWFLAKE/)
  const ubahn = read('../src/lib/components/embed/BoardUBahn.svelte')
  assert.equal([...ubahn.matchAll(/row\.airConditioneds\[i\]/g)].length, 2, 'LED- und Segment-Zeilen je Zug')
  assert.equal([...ubahn.matchAll(/text: GLYPH_SNOWFLAKE/g)].length, 2)
  // Störungszeilen: Werte statt Quelltext prüfen.
  assert.deepEqual(NOTICE_ROW_FIELDS.airConditioneds, [])
  assert.equal(NOTICE_ROW_FIELDS.barrierFree, false)
  assert.deepEqual(NOTICE_ROW_FIELDS.times, [])
  assert.match(read('../src/routes/embed/stoerungen/+page.svelte'), /\.\.\.NOTICE_ROW_FIELDS/)
})

test('jede Einbett-Fußzeile trägt öffi-Link, Quellenvermerk und Lizenz-Link — ohne Abschneiden', () => {
  const attribution = read('../src/lib/components/embed/EmbedAttribution.svelte')
  assert.match(attribution, /t\('embed\.attribution'\)/)
  assert.match(attribution, /href=\{licenseHref\}/)
  assert.match(attribution, /t\('embed\.licenseLink'\)/)
  for (const name of ['BoardOeffi', 'BoardModern', 'BoardTram', 'BoardUBahn', 'BoardMix', 'BoardEpaper']) {
    const src = read(`../src/lib/components/embed/${name}.svelte`)
    assert.match(src, /href=\{board\.homeHref\}/, `${name}: öffi-Link`)
    assert.match(src, /<EmbedAttribution licenseHref=\{board\.licenseHref\} extra=\{board\.extraAttribution\} \/>/, `${name}: Vermerk`)
    assert.doesNotMatch(src, /\{t\('embed\.attribution'\)\}/, `${name}: Vermerk nur über EmbedAttribution`)
    assert.doesNotMatch(src, /class="truncate"/, `${name}: Fußzeile darf nicht abschneiden`)
    const credit = src.match(/\.credit \{[^}]*\}/)?.[0] ?? ''
    assert.doesNotMatch(credit, /text-overflow|overflow: hidden/, `${name}: .credit schneidet ab`)
  }
  assert.doesNotMatch(read('../src/lib/components/embed/BoardModern.svelte').match(/ {2}footer \{[^}]*\}/)?.[0] ?? '', /overflow: hidden/)
  for (const route of ['abfahrten/[station]', 'stoerungen', 'vorschau']) {
    assert.match(read(`../src/routes/embed/${route}/+page.svelte`), /licenseHref=\{LICENSE_HREF\}/, route)
  }
  assert.match(read('../src/lib/components/embed/board.ts'), /LICENSE_HREF = '\/lizenzen#einbettungen'/)
})

test('Störungs-Embed nennt die ÖBB als Quelle, sobald eine ÖBB-Meldung angezeigt wird', () => {
  const src = read('../src/routes/embed/stoerungen/+page.svelte')
  assert.match(src, /current\.some\(\(d\) => d\.provider === 'oebb'\) \? t\('embed\.attributionOebb'\) : null/)
  assert.match(src, /\{extraAttribution\}/)
})

test('Lizenzseite: Anker, Pflichtvermerke, Footer- und Sitemap-Link', () => {
  const page = read('../src/routes/(site)/(pages)/lizenzen/+page.svx')
  for (const heading of ['## Datenquellen', '## Einbettungen', '## Software', '## Marken']) assert.ok(page.includes(`\n${heading}\n`), heading)
  assert.ok(page.includes('„Datenquelle: Stadt Wien – data.wien.gv.at“'))
  assert.ok(page.includes('„Quelle: ÖBB (unsereoebb.at)“'))
  assert.match(page, /weder entfernt noch verdeckt/)
  assert.match(page, /CC0 1\.0/)
  // OFL-Pflicht für die U3-Segmente (Aufgabe 4): Urheber, Lizenz und mitgelieferter Lizenztext.
  assert.match(page, /\*\*öffi Segments\*\*.*WU3 Segments.*Gábor Heja.*SIL Open Font License 1\.1.*\(\/licenses\/OFL-oeffi-segments\.txt\)/)
  assert.ok(existsSync(new URL('../static/licenses/OFL-oeffi-segments.txt', import.meta.url)))
  assert.match(read('../src/lib/embed/dotFont.ts'), /CC0 1\.0/)
  assert.match(read('../src/routes/+layout.svelte'), /href="\/lizenzen"/)
  assert.match(read('../src/routes/sitemap.xml/+server.ts'), /path: '\/lizenzen\/'/)
  assert.match(read('../src/routes/(site)/einbetten/+page.svelte'), /href="\/lizenzen#einbettungen"/)
  assert.match(read('../src/lib/components/help/HelpArticleBody.svelte'), /href="\/lizenzen#einbettungen"/)
})

test('ÖBB-Meldungen: Quellenvermerk mit Link zur Originalmeldung, keine Übersetzung (oeffi-api ADR-0042)', () => {
  const notice = read('../src/lib/components/incident/SourceNotice.svelte')
  assert.match(notice, /\{#if d\.provider === 'oebb'\}/)
  assert.match(notice, /const sourceUrl = \$derived\(safeSourceUrl\(d\.source_url\)\)/)
  assert.match(notice, /href=\{sourceUrl\} target="_blank" rel="nofollow noopener noreferrer"/)
  assert.match(notice, /t\('disruption\.sourceOebb'\)/)
  // Quelle als Fußzeile derselben Meldungskarte wie der Text (Detailseite als Card).
  assert.match(read('../src/routes/[city=city]/stoerung/[id]/+page.svelte'), /data-testid="disruption-card">[\s\S]*?<DisruptionBody \{d\} \{view\} \/>[\s\S]*?<SourceNotice \{d\} \/>\s+<\/div>\s+<\/div>/)
  assert.match(read('../src/lib/api/schema.d.ts'), /source_url: string \| null;/)
  const page = read('../src/routes/(site)/(pages)/lizenzen/+page.svx')
  assert.match(page, /unter jeder ÖBB-Meldung, mit Link zur Originalmeldung/)
  assert.match(page, /ÖBB-Texte werden nicht maschinell übersetzt/)
  assert.doesNotMatch(page, /wörtlicher Spiegel des Feeds wird nicht angeboten/)
})

test('ÖBB-Originallink nur als https (eigene Prüfung im Frontend)', async () => {
  const { safeSourceUrl } = await import('../src/lib/sourceUrl.ts')
  assert.equal(safeSourceUrl('https://www.unsereoebb.at/verkehrsmeldungen/qa'), 'https://www.unsereoebb.at/verkehrsmeldungen/qa')
  assert.equal(safeSourceUrl('http://www.unsereoebb.at/x'), null)
  assert.equal(safeSourceUrl('javascript:alert(1)'), null)
  assert.equal(safeSourceUrl('JaVaScRiPt:alert(1)'), null)
  assert.equal(safeSourceUrl('kein link'), null)
  assert.equal(safeSourceUrl(''), null)
  assert.equal(safeSourceUrl(null), null)
  assert.equal(safeSourceUrl(undefined), null)
})

test('R3: gemeinsamer Seitentakt aus der Wanduhr — alle Anzeiger blättern gleichzeitig', async () => {
  const { pageBeatAt, msToNextBeat, PAGE_INTERVAL_MS } = await import('../src/lib/components/embed/board.ts')
  assert.equal(PAGE_INTERVAL_MS, 8000)
  assert.equal(pageBeatAt(0), 0)
  assert.equal(pageBeatAt(7999), 0)
  assert.equal(pageBeatAt(8000), 1)
  assert.equal(msToNextBeat(8000), 8000)
  assert.equal(msToNextBeat(12_500), 3500)
  // Zwei Anzeiger, die zu verschiedenen Zeiten starten, zeigen zur selben Zeit dieselbe Seite.
  for (const now of [1_000, 9_999, 123_456_789]) assert.equal(pageBeatAt(now) % 3, Math.floor(now / 8000) % 3)

  for (const name of ['BoardModern', 'BoardOeffi', 'BoardTram', 'BoardUBahn']) {
    const src = read(`../src/lib/components/embed/${name}.svelte`)
    assert.match(src, /import \{ pageBeat \} from '\.\/beat\.svelte'/, name)
    assert.doesNotMatch(src, /setInterval\([^)]*PAGE_INTERVAL_MS/, `${name}: kein eigener Seiten-Timer`)
  }
  // Ein einzelner Hinweis wird nicht alle 8 s neu eingeblendet.
  for (const name of ['BoardModern', 'BoardOeffi']) {
    assert.match(read(`../src/lib/components/embed/${name}.svelte`), /tickerIndex = \$derived\(board\.ticker\.length > 1 \? pageBeat\(\) % board\.ticker\.length : 0\)/)
  }
  const beat = read('../src/lib/components/embed/beat.svelte.ts')
  assert.match(beat, /createSubscriber/)
  assert.match(beat, /msToNextBeat\(Date\.now\(\)\)/)
})

test('R3: Licht — LED mit Lichthof statt shadowBlur, LCD-Segmente mit Schatten statt Leuchten', () => {
  const panel = read('../src/lib/components/embed/DotMatrixPanel.svelte')
  assert.doesNotMatch(panel, /ctx\.shadow(Blur|Color)/)
  assert.match(panel, /createRadialGradient\(c, c, r \* 0\.5, c, c, p \* HALO_RADIUS \* dpr\)/)
  assert.match(panel, /const HALO_RADIUS = 1\.45/, 'Hof passt in das 3 Punkte breite Sprite')
  // Lichthof läuft in der Farbe der Tinte aus.
  assert.match(panel, /halo\.addColorStop\(1, transparentOf\(colors\.glow\)\)/)
  assert.doesNotMatch(panel, /addColorStop\(1, 'rgba/)
  // LCD: Schatten im Sprite (grauer Bim-Anzeiger) und unter den U3-Segmenten.
  assert.equal([...panel.matchAll(/LCD_SHADOW\.color/g)].length, 2)
  assert.match(panel, /glow: 'transparent'/, 'LCD-Tinten leuchten nicht')
})

test('R3: Übergänge — Bildschirm-Stile blenden beim Seitenwechsel über, Punktmatrix wechselt hart', () => {
  for (const name of ['BoardModern', 'BoardOeffi']) {
    const src = read(`../src/lib/components/embed/${name}.svelte`)
    assert.match(src, /\{#key page % pageCount\}\s+<ol[^>]*class:page-fade=\{paged\}/, name)
    // Nicht schon beim ersten Rendern einblenden.
    assert.match(src, /if \(lastPageKey !== null && key !== lastPageKey\) paged = true/, name)
    assert.match(src, /@media \(prefers-reduced-motion: reduce\) \{\s+\.page-fade \{\s+animation: none;/, `${name}: still bei reduzierter Bewegung`)
  }
  for (const name of ['BoardTram', 'BoardUBahn']) assert.doesNotMatch(read(`../src/lib/components/embed/${name}.svelte`), /page-fade/, name)
})

test('R5: E-Paper — nur Schwarz/Weiß, keine Bewegung, kein Blättern, Abruf jede Minute', async () => {
  const { departuresRefreshMs, EMBED_STYLES, EMBED_SIZES } = await import('../src/lib/embed/options.ts')
  assert.ok(EMBED_STYLES.includes('epaper'))
  assert.deepEqual(EMBED_SIZES.epaper, { width: 800, height: 480 })
  assert.equal(departuresRefreshMs('epaper'), 60_000)
  for (const style of EMBED_STYLES.filter((s) => s !== 'epaper')) assert.equal(departuresRefreshMs(style), 20_000, style)
  assert.match(read('../src/routes/embed/abfahrten/[station]/+page.svelte'), /const REFRESH_MS = departuresRefreshMs\(options\.style\)/)
  assert.equal(parseEmbedOptions(new URLSearchParams('style=epaper')).style, 'epaper')

  const src = read('../src/lib/components/embed/BoardEpaper.svelte')
  const css = src.slice(src.indexOf('<style>'))
  assert.doesNotMatch(css, /animation|transition|@keyframes/, 'keine Bewegung')
  assert.doesNotMatch(src, /setInterval|pageBeat|PAGE_INTERVAL_MS/, 'kein Blättern')
  const colors = [...css.matchAll(/#[0-9a-f]{3,6}\b|rgba?\(/gi)].map((m) => m[0].toLowerCase())
  assert.deepEqual([...new Set(colors)].sort(), ['#000', '#fff'], 'nur Schwarz und Weiß')
  assert.match(src, /t\('embed\.moreRows', \{ count: hidden \}\)/, 'Rest wird gezählt statt durchgeblättert')
  assert.match(read('../src/lib/components/embed/EmbedBoard.svelte'), /\{:else if style === 'epaper'\}\n  <BoardEpaper \{\.\.\.board\} \/>/)
  assert.match(read('../src/routes/(site)/einbetten/+page.svelte'), /epaper: \{ label: 'embed\.builder\.styleEpaper'/)
  assert.match(read('../src/routes/(site)/widgets/+page.svelte'), /style: 'epaper', label:/)
  assert.match(read('../docs/EMBED_STYLES.md'), /## `epaper` — E-Paper/)
})

test('E-Paper: „+ n weitere" bekommt eigenen Platz, CSS-Höhen aus denselben Konstanten', async () => {
  const { epaperRowCount, EPAPER_ROW_SLOT: R, EPAPER_MORE_SLOT: M } = await import('../src/lib/components/embed/board.ts')
  assert.equal(epaperRowCount(3, 3 * R, null), 3, 'alles passt: kein Hinweis')
  assert.equal(epaperRowCount(5, 3 * R, null), 2, 'eine Zeile weicht dem Hinweis')
  assert.equal(epaperRowCount(5, R, null), 0, 'nur eine Zeile hoch: Hinweis statt abgeschnittener Zeile')
  assert.equal(epaperRowCount(5, R + M, null), 1)
  assert.equal(epaperRowCount(5, 10 * R, 2), 2, 'rows begrenzt')
  assert.equal(epaperRowCount(0, 0, null), 0)
  for (let h = M; h < 800; h += 13) {
    for (const total of [0, 1, 4, 12]) {
      const n = epaperRowCount(total, h, null)
      const used = n * R + (n < total ? M : 0)
      assert.ok(n === total || used <= h, `passt bei ${h}px/${total}`)
    }
  }
  const src = read('../src/lib/components/embed/BoardEpaper.svelte')
  assert.match(src, /style:--row-h="\{ROW_SLOT - 1\}px" style:--more-h="\{MORE_SLOT - 1\}px"/)
  assert.match(src, /height: calc\(var\(--row-h\) \+ var\(--extra, 0\) \* var\(--badge-line\)\);/)
  assert.match(src, /height: var\(--more-h\);/)
  // Farbschema bei E-Paper: im Konfigurator gesperrt und erklärt, nicht im Einbettcode.
  const builder = read('../src/routes/(site)/einbetten/+page.svelte')
  assert.match(builder, /disabled=\{hasFixedTheme\(style\)\}/)
  assert.match(builder, /t\('embed\.builder\.themeEpaper'\)/)
  assert.equal(embedQuery({ ...DEFAULT_EMBED_OPTIONS, style: 'epaper', theme: 'dark' }, 'departures'), '?style=epaper')
})

test('Störungsanzeige: nur öffi, Modern, E-Paper; Linienpräfix entfällt, Linienfilter unter dem Titel', async () => {
  const { DISRUPTION_STYLES, effectiveStyle, embedQuery, DEFAULT_EMBED_OPTIONS } = await import('../src/lib/embed/options.ts')
  const { parseBuilderConfig } = await import('../src/lib/embed/config.ts')
  const { stripLinePrefix } = await import('../src/lib/embed/rows.ts')
  assert.deepEqual([...DISRUPTION_STYLES], ['oeffi', 'modern', 'epaper'])
  for (const style of /** @type {const} */ (['tram', 'led', 'segment', 'mix'])) {
    assert.equal(effectiveStyle('disruptions', style), 'oeffi')
    assert.equal(effectiveStyle('departures', style), style, 'Abfahrten behalten jeden Stil')
    assert.equal(embedQuery({ ...DEFAULT_EMBED_OPTIONS, style, housing: 'blue' }, 'disruptions'), '', 'kein Bim-/U-Bahn-Rest im Einbettcode')
    assert.equal(parseBuilderConfig(new URLSearchParams(`kind=disruptions&style=${style}`)).options.style, 'oeffi')
  }
  assert.equal(effectiveStyle('disruptions', 'modern'), 'modern')

  assert.equal(stripLinePrefix('2: Verkehrsunfall', ['2']), 'Verkehrsunfall')
  assert.equal(stripLinePrefix('5, 12: Albertgasse', ['5', '12']), 'Albertgasse')
  assert.equal(stripLinePrefix('u6: Neue Donau, ab 1:00', ['U6']), 'Neue Donau, ab 1:00')
  assert.equal(stripLinePrefix('U4: Ersatz für U1', ['U1']), 'U4: Ersatz für U1', 'fremde Linie im Präfix bleibt stehen')
  assert.equal(stripLinePrefix('Bauarbeiten S-Bahn', ['S1']), 'Bauarbeiten S-Bahn')

  const page = readFileSync(new URL('../src/routes/embed/stoerungen/+page.svelte', import.meta.url), 'utf-8')
  assert.match(page, /effectiveStyle\('disruptions', options\.style\)/)
  assert.match(page, /titleLines=\{options\.lines\}/, 'Linienfilter klein unter dem Titel statt im Titeltext')
  const configurator = readFileSync(new URL('../src/routes/(site)/einbetten/+page.svelte', import.meta.url), 'utf-8')
  assert.match(configurator, /kind === 'disruptions' \? DISRUPTION_STYLES : EMBED_STYLES/)
})

test('Störungsanzeige: Meldungen zu vielen Linien zeigen alle Linien, Seiten nach Höhe', async () => {
  const { BADGES_PER_LINE, badgeLineCount, pageRows, epaperFit, epaperRowCount, EPAPER_ROW_SLOT: R, EPAPER_MORE_SLOT: M } = await import('../src/lib/components/embed/board.ts')
  assert.equal(BADGES_PER_LINE, 3)
  assert.deepEqual([0, 1, 3, 4, 6, 10].map((n) => badgeLineCount(Array.from({ length: n }, (_, i) => String(i)))), [1, 1, 1, 2, 2, 4])
  const h = (/** @type {number} */ x) => x
  assert.deepEqual(pageRows([1, 1, 1, 1], h, 2, null), [[1, 1], [1, 1]])
  assert.deepEqual(pageRows([1, 3, 1], h, 2, null), [[1], [3], [1]], 'zu hohe Zeile bekommt eine eigene Seite')
  assert.deepEqual(pageRows([1, 1, 1], h, 10, 2), [[1, 1], [1]], 'rows begrenzt je Seite')
  assert.deepEqual(pageRows([], h, 10, null), [[]])
  // Gleiche Höhen: dasselbe Ergebnis wie bisher.
  for (const [total, height] of [[5, 3 * R], [3, 3 * R], [5, R + M]]) {
    assert.equal(epaperFit(Array(total).fill(R), height, null), epaperRowCount(total, height, null))
  }
  assert.equal(epaperFit([R, 2 * R, R], 3 * R, null), 1, 'hohe Zeile verdrängt die nächste, Hinweis braucht Platz')
  for (const name of ['BoardModern', 'BoardOeffi', 'BoardEpaper']) {
    const src = read(`../src/lib/components/embed/${name}.svelte`)
    assert.doesNotMatch(src, /row\.lines\.slice\(0, 3\)/, `${name}: keine Linie abschneiden`)
    assert.match(src, /board\.titleLines/, `${name}: Linienfilter unter dem Titel`)
  }
  // Modern: Spalte nie schmäler als die gemessene Badge-Breite.
  const modern = read('../src/lib/components/embed/BoardModern.svelte')
  assert.match(modern, /Math\.max\(badgeColumn, rowH > 0 \? measuredBadges \/ rowH : 0\)/)
})

test('Downloads der eigenen Schriften liegen bei und sind von /lizenzen verlinkt', () => {
  const page = read('../src/routes/(site)/(pages)/lizenzen/+page.svx')
  for (const file of ['oeffi-punktmatrix-glyphen.json', 'oeffi-segments.json']) {
    assert.ok(existsSync(new URL(`../static/downloads/${file}`, import.meta.url)), file)
    assert.ok(page.includes(`/downloads/${file}`), file)
  }
  const glyphs = JSON.parse(read('../static/downloads/oeffi-punktmatrix-glyphen.json'))
  assert.match(glyphs.license, /CC0/)
  assert.ok(Object.keys(glyphs.glyphs).length > 50)
  const segments = JSON.parse(read('../static/downloads/oeffi-segments.json'))
  assert.match(segments.license, /OFL|Open Font License/)
  assert.match(segments.copyright, /Gabor Heja/)
})

test('Bahnhof und Flughafen: URL, Störungsanzeige, festes Farbschema', () => {
  for (const style of /** @type {const} */ (['bahnhof', 'flughafen'])) {
    const opts = parseEmbedOptions(new URLSearchParams(`style=${style}&theme=light`))
    assert.equal(opts.style, style)
    assert.equal(hasFixedTheme(style), true)
    // Farbschema wirkt nicht und bleibt aus dem Einbettcode.
    assert.equal(embedQuery(opts, 'departures'), `?style=${style}`)
    // Nur Abfahrten: die Störungsanzeige fällt auf öffi zurück.
    assert.equal(effectiveStyle('disruptions', style), 'oeffi')
    assert.equal(embedQuery(opts, 'disruptions'), '?theme=light')
  }
  assert.equal(hasFixedTheme('modern'), false)
})

test('Uhrzeit Wien: Sommer- und Winterzeit', () => {
  assert.equal(viennaTime('2026-12-13T20:24:00.000Z'), '21:24')
  assert.equal(viennaTime('2026-07-01T22:05:00.000Z'), '00:05')
  assert.equal(viennaTime('2026-08-17T19:19:05.000+0200'), '19:19')
})

test('departureRows: eine Zeile je Abfahrt, chronologisch, tatsächliche Zeit', () => {
  /** @param {string} planned @param {string | null} real @param {number} countdown */
  const dep = (planned, real, countdown, towards = 'Ziel') => ({
    towards,
    barrier_free: true,
    air_conditioned: null,
    countdown,
    time_planned: planned,
    time_real: real,
  })
  const platforms = [
    {
      id: 1, rbl: 1, line_name: 'U1', direction: 'H', platform_label: '1',
      departures: [dep('2026-12-13T20:24:00Z', '2026-12-13T20:22:30Z', 1, 'Leopoldau'), dep('2026-12-13T20:30:00Z', '2026-12-13T20:31:10Z', 9, 'Leopoldau')],
    },
    {
      id: 2, rbl: 2, line_name: '13A', direction: 'R', platform_label: null,
      departures: [dep('2026-12-13T20:25:00Z', null, 4, 'Alser Straße')],
    },
    { id: 3, rbl: 3, line_name: 'D', direction: 'H', platform_label: 'C', departures: [] },
  ]
  const rows = departureRows(platforms, { lines: [], alertLines: new Set(['13A']) })
  assert.deepEqual(
    rows.map((r) => [r.line, r.time, r.scheduledOnly, r.platform, r.alert]),
    [
      // Früher als geplant: nur die tatsächliche Zeit, keine Planzeit.
      ['U1', '21:22', false, '1', false],
      // Ohne Echtzeit: Planzeit, gekennzeichnet.
      ['13A', '21:25', true, null, true],
      ['U1', '21:31', false, '1', false],
    ],
  )
  assert.equal(new Set(rows.map((r) => r.key)).size, rows.length)
  assert.deepEqual(departureRows(platforms, { lines: ['13a'.toUpperCase()], alertLines: new Set() }).map((r) => r.line), ['13A'])
})

test('departureRowsWithTrains: ÖBB-Züge laut Fahrplan in derselben Zeitfolge, mit Zugnummer und „über“', () => {
  const platforms = [
    {
      id: 1, rbl: 1, line_name: 'U6', direction: 'H', platform_label: '2',
      departures: [
        { towards: 'Siebenhirten', barrier_free: true, air_conditioned: true, countdown: 3, time_planned: '2026-12-19T09:03:00Z', time_real: '2026-12-19T09:03:30Z' },
        { towards: 'Siebenhirten', barrier_free: true, air_conditioned: true, countdown: 9, time_planned: '2026-12-19T09:09:00Z', time_real: null },
      ],
    },
  ]
  const now = Date.parse('2026-12-19T09:00:00Z')
  /** @param {string} time @param {string} line @param {string} nr @param {string[]} via @param {string} [towards] @param {string | null} [platform] */
  const train = (time, line, nr, via, towards = 'Wiener Neustadt Hbf', platform = /** @type {string | null} */ ('1')) => ({
    time_planned: time, line, operator: 'oebb', towards, platform, train_number: nr, via,
  })
  const trains = [
    // Schon abgefahren (mehr als eine Minute): fällt weg.
    train('2026-12-19T09:57:00+01:00', 'S60', 'S 29545', ['Meidling']),
    train('2026-12-19T10:06:00+01:00', 'REX62', 'REX 2012', ['Meidling', 'Mödling', 'Baden', 'Bad Vöslau']),
    // Zugnummer, die nur die Linie wiederholt, wird nicht gezeigt.
    train('2026-12-19T10:05:00+01:00', 'S1', 'S 1', [], 'Gänserndorf', null),
    // Doppelt geliefert: nur einmal.
    train('2026-12-19T10:06:00+01:00', 'REX62', 'REX 2012', ['Meidling', 'Mödling', 'Baden', 'Bad Vöslau']),
  ]
  const rows = departureRowsWithTrains(platforms, trains, now, { lines: [], alertLines: new Set(['S1']) })
  assert.deepEqual(
    rows.map((r) => [r.line, r.time, r.scheduledOnly, r.platform, r.trainNumber ?? null, r.via ?? null, r.alert]),
    [
      ['U6', '10:03', false, '2', null, null, false],
      ['S1', '10:05', true, null, null, [], true],
      ['REX62', '10:06', true, '1', 'REX 2012', ['Meidling', 'Mödling', 'Baden', 'Bad Vöslau'], false],
      ['U6', '10:09', true, '2', null, null, false],
    ],
  )
  assert.equal(rows[2].countdown, 6)
  assert.deepEqual(rows.map((r) => !!r.fromTimetable), [false, true, true, false])
  assert.equal(new Set(rows.map((r) => r.key)).size, rows.length)
  // Linienfilter gilt auch für Züge.
  assert.deepEqual(departureRowsWithTrains(platforms, trains, now, { lines: ['REX62'], alertLines: new Set() }).map((r) => r.line), ['REX62'])
  // Ohne Züge wie departureRows.
  assert.deepEqual(departureRowsWithTrains(platforms, [], now, { lines: [], alertLines: new Set() }), departureRows(platforms, { lines: [], alertLines: new Set() }))
})

test('Bahnhof: Punkte für baldige Abfahrten, Uhr mit Sekunden', async () => {
  const { bahnhofDot, viennaClockSeconds } = await import('../src/lib/components/embed/timetable.ts')
  assert.deepEqual([0, 2, 3, 5, 6].map(bahnhofDot), ['soon', 'soon', 'near', 'near', null])
  assert.equal(viennaClockSeconds(new Date('2026-12-13T20:07:05Z')), '21:07:05')
})

test('Tafeln: Zeilenzahl aus Höhe, natürlicher Höhe und maxRows', async () => {
  const { boardRowCount, AUTO_ROWS } = await import('../src/lib/components/embed/board.ts')
  assert.equal(boardRowCount(true, null, 0, 30), AUTO_ROWS)
  assert.equal(boardRowCount(true, 3, 0, 30), 3)
  assert.equal(boardRowCount(false, null, 300, 30), 10)
  assert.equal(boardRowCount(false, 4, 300, 30), 4)
  assert.equal(boardRowCount(false, null, 10, 30), 1)
  assert.equal(boardRowCount(false, null, 300, 0), 300)
})
