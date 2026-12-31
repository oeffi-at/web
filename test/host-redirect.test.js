// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Umzug nach öffi.at/<stadt> (Plan „Mehrere Städte“, T14): welche Adresse
// wohin weiterleitet. Die Regeln stehen in server/site.js, server.js ruft sie
// vor allem anderen auf.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CITY_SECTIONS, HOST_REDIRECT_MAX_AGE, MOVE_MARKER, hostRedirect } from '../server/site.js'
import { CITY_SECTIONS as APP_SECTIONS, MOVE_MARKER as APP_MARKER, withoutMoveMarker } from '../src/lib/site/paths.ts'

const MAIN = 'xn--ffi-rna.at'
const WIEN = 'wien.xn--ffi-rna.at'

/** @param {string} host @param {string} target @param {boolean} cityPaths */
const redirect = (host, target, cityPaths) => hostRedirect(host, new URL(target, 'http://localhost'), cityPaths)

test('server/site.js kennt dieselben stadtbezogenen Bereiche wie die App', () => {
  assert.deepEqual([...CITY_SECTIONS].sort(), [...APP_SECTIONS].sort())
})

test('vor dem Umzug: öffi.at und www.öffi.at leiten auf wien.öffi.at, sonst nichts', () => {
  assert.equal(redirect(MAIN, '/linie/u6?x=1', false), `https://${WIEN}/linie/u6?x=1`)
  assert.equal(redirect(`www.${MAIN}`, '/', false), `https://${WIEN}/`)
  assert.equal(redirect(WIEN, '/linie/u6', false), null)
  assert.equal(redirect('localhost', '/linie/u6', false), null)
})

test('nach dem Umzug: stadtbezogene Seiten ziehen mit genau einer Weiterleitung nach öffi.at/wien', () => {
  const cases = {
    '/': '/wien',
    '/?modes=tram': '/wien?modes=tram',
    '/linien': '/wien/linien',
    '/linie/u6': '/wien/linie/u6',
    '/haltestelle/karlsplatz-60200627': '/wien/haltestelle/karlsplatz-60200627',
    '/stoerung/u6-2026-12-04-k7m3x': '/wien/stoerung/u6-2026-12-04-k7m3x',
    '/archiv?q=u6&page=2': '/wien/archiv?q=u6&page=2',
    '/statistik': '/wien/statistik',
    '/betreiber/wiener-linien': '/wien/betreiber/wiener-linien',
    '/abfahrtsmonitor?station=60200627': '/wien/abfahrtsmonitor?station=60200627',
  }
  for (const [from, to] of Object.entries(cases)) {
    const target = redirect(WIEN, from, true)
    assert.equal(target, `https://${MAIN}${to}`, from)
    // Das Ziel leitet selbst nicht mehr weiter.
    assert.equal(hostRedirect(MAIN, new URL(/** @type {string} */ (target)), true), null, from)
  }
})

test('nach dem Umzug: allgemeine Seiten ziehen ohne Stadt um, mit Zusatz gegen gemerkte Weiterleitungen', () => {
  for (const path of ['/hilfe', '/hilfe/homescreen', '/einstellungen', '/einbetten', '/widgets', '/feeds', '/neuerungen', '/datenschutz', '/impressum', '/lizenzen', '/sitemap.xml', '/sitemap-news.xml', '/status', '/og/linie/u6.png', '/gibt-es-nicht']) {
    assert.equal(redirect(WIEN, path, true), `https://${MAIN}${path}?von=wien`, path)
  }
  assert.equal(redirect(WIEN, '/einbetten?station=1&style=bahnhof', true), `https://${MAIN}/einbetten?station=1&style=bahnhof&von=wien`)
  assert.equal(redirect(WIEN, '/hilfe?von=wien', true), `https://${MAIN}/hilfe?von=wien`)
})

// Vor dem Umzug leitete öffi.at/<pfad> dauerhaft auf wien.öffi.at/<pfad>, und
// Browser merken sich eine 301 ohne Ablauf. `visit` spielt einen Browser nach,
// der sich diese alte Weiterleitung für jede Adresse gemerkt hat, die es vor
// dem Umzug gab (also ohne Stadt im Pfad und ohne den Zusatz).
test('nach dem Umzug: auch mit gemerkter alter Weiterleitung endet jede Adresse nach wenigen Schritten', () => {
  /** @param {string} start */
  const visit = (start) => {
    let current = new URL(start)
    const seen = new Set()
    for (let step = 0; step < 10; step += 1) {
      assert.ok(!seen.has(current.href), `Schleife bei ${start}: ${current.href}`)
      seen.add(current.href)
      const existedBefore = !current.pathname.startsWith('/wien') && !current.searchParams.has(MOVE_MARKER)
      const cached = existedBefore && current.host !== WIEN ? hostRedirect(current.host, current, false) : null
      const next = cached ?? hostRedirect(current.host, current, true)
      if (!next) return current.href
      current = new URL(next)
    }
    assert.fail(`zu viele Weiterleitungen bei ${start}`)
  }
  for (const path of ['/', '/?modes=tram', '/linie/u6', '/archiv?q=u6', '/hilfe', '/hilfe/homescreen', '/einstellungen', '/einbetten?station=1', '/sitemap.xml', '/?id=12345', '/?archive=1', '/karte?lines=U6', '/gibt-es-nicht']) {
    for (const host of [MAIN, `www.${MAIN}`, WIEN]) {
      // Die gemerkte Weiterleitung greift bei jedem Schritt neu; ohne Zusatz
      // käme `öffi.at/hilfe` deshalb nie an. Das Ziel ist stabil, wenn der
      // Server (nicht der Browser-Speicher) es ohne Weiterleitung beantwortet.
      const end = new URL(visit(`https://${host}${path}`))
      assert.equal(end.host, MAIN, `${host}${path}`)
      assert.equal(hostRedirect(end.host, end, true), null, `${host}${path}`)
    }
  }
})

test('der Zusatz heißt in Server und App gleich, die App nimmt ihn aus der Adresse', () => {
  assert.equal(MOVE_MARKER, APP_MARKER)
  assert.equal(withoutMoveMarker(new URL('https://x.test/hilfe?von=wien')), '/hilfe')
  assert.equal(withoutMoveMarker(new URL('https://x.test/einbetten?station=1&von=wien&style=a#code')), '/einbetten?station=1&style=a#code')
  assert.equal(withoutMoveMarker(new URL('https://x.test/hilfe')), null)
  // Nur der eigene Zusatz, kein fremder Parameter gleichen Namens.
  assert.equal(withoutMoveMarker(new URL('https://x.test/hilfe?von=anderswo')), null)
})

test('Weiterleitungen zwischen den Adressen dürfen Browser nur begrenzt behalten', () => {
  const src = readFileSync(new URL('../server.js', import.meta.url), 'utf8')
  assert.ok(HOST_REDIRECT_MAX_AGE > 0 && HOST_REDIRECT_MAX_AGE <= 7 * 86400)
  assert.match(src, /writeHead\(301, \{ Location: moved, 'Cache-Control': `public, max-age=\$\{HOST_REDIRECT_MAX_AGE\}` \}\)/)
})

test('nach dem Umzug: eine Adresse, die die Stadt schon nennt, bekommt sie nicht doppelt', () => {
  assert.equal(redirect(WIEN, '/wien/linie/u6', true), `https://${MAIN}/wien/linie/u6`)
})

test('nach dem Umzug: uralte Adressen behalten Pfad und Query, die Hauptadresse löst sie auf', () => {
  assert.equal(redirect(WIEN, '/?id=12345', true), `https://${MAIN}/?id=12345&von=wien`)
  assert.equal(redirect(WIEN, '/?archive=1', true), `https://${MAIN}/?archive=1&von=wien`)
  assert.equal(redirect(WIEN, '/karte?lines=U6', true), `https://${MAIN}/karte?lines=U6&von=wien`)
})

test('nach dem Umzug: Einbettungen, Übergabe und Dateien bleiben unter wien.öffi.at erreichbar', () => {
  for (const path of ['/embed/stoerungen?theme=dark', '/embed/abfahrten/60200627', '/embed.js', '/umzug.html', '/_app/immutable/chunks/x.js', '/basemap/vienna.pmtiles', '/vendor/maplibre/maplibre-gl-worker.mjs', '/downloads/logo.zip', '/licenses/x.txt', '/robots.txt', '/favicon.ico', '/favicon.svg', '/error.css', '/manifest.webmanifest', '/apple-touch-icon.png']) {
    assert.equal(redirect(WIEN, path, true), null, path)
  }
  // Nur die Einbettungen selbst, nicht Seiten, die ähnlich heißen.
  assert.equal(redirect(WIEN, '/einbetten', true), `https://${MAIN}/einbetten?von=wien`)
  assert.equal(redirect(WIEN, '/embed', true), `https://${MAIN}/embed?von=wien`)
})

test('nach dem Umzug: frühere Adressen ohne Stadt unter öffi.at und www.öffi.at führen zur ersten Stadt', () => {
  for (const host of [MAIN, `www.${MAIN}`]) {
    assert.equal(redirect(host, '/linie/u6?x=1', true), `https://${MAIN}/wien/linie/u6?x=1`, host)
    assert.equal(redirect(host, '/archiv', true), `https://${MAIN}/wien/archiv`, host)
    assert.equal(redirect(host, '/stoerung/abc', true), `https://${MAIN}/wien/stoerung/abc`, host)
  }
  // Startadresse, allgemeine Seiten, uralte Adressen und Adressen mit Stadt: unter der Hauptadresse keine Weiterleitung.
  for (const path of ['/', '/?modes=tram', '/hilfe', '/einstellungen', '/embed/stoerungen', '/?id=12345', '/?archive=1', '/karte?lines=U6', '/wien', '/wien/linie/u6', '/sitemap.xml']) {
    assert.equal(redirect(MAIN, path, true), null, path)
    assert.equal(redirect(`www.${MAIN}`, path, true), `https://${MAIN}${path}`, path)
  }
})

test('nach dem Umzug: www.öffi.at leitet auf öffi.at, öffi.at und fremde Hosts bleiben', () => {
  assert.equal(redirect(`www.${MAIN}`, '/wien/linie/u6?x=1', true), `https://${MAIN}/wien/linie/u6?x=1`)
  assert.equal(redirect(MAIN, '/wien/linie/u6', true), null)
  assert.equal(redirect(MAIN, '/', true), null)
  assert.equal(redirect('localhost', '/linie/u6', true), null)
  assert.equal(redirect('', '/linie/u6', true), null)
  assert.equal(redirect('__proto__', '/linie/u6', true), null)
})

test('server.js wendet die Weiterleitung vor Statusseite, Wartung und App an', () => {
  const src = readFileSync(new URL('../server.js', import.meta.url), 'utf8')
  const call = src.indexOf('hostRedirect(host, url, CITY_PATHS)')
  assert.ok(call !== -1)
  assert.ok(call < src.indexOf('isStatusPath(url.pathname)'))
  assert.ok(call < src.indexOf("process.env.MAINTENANCE_MODE === 'true'"))
  assert.ok(call < src.indexOf('handler(req, res)'))
})
