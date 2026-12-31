// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

import test from 'node:test'
import assert from 'node:assert/strict'
import { BRAND, CITIES, DEFAULT_CITY, isCityKey, siteFor } from '../src/lib/site/cities.ts'
import { CITY_SECTIONS, canonicalUrl, cityPath, routePathname } from '../src/lib/site/paths.ts'

test('Städte-Verzeichnis: Wien ist die Standardstadt, Schlüssel sind Pfadsegmente', () => {
  assert.equal(BRAND, 'öffi.at')
  assert.equal(DEFAULT_CITY, 'wien')
  for (const [key, city] of Object.entries(CITIES)) {
    assert.equal(city.key, key)
    assert.match(key, /^[a-z]+$/)
    assert.ok(!CITY_SECTIONS.has(key), `${key} darf kein Seitenbereich sein`)
  }
  assert.ok(isCityKey('wien'))
  for (const other of ['hilfe', 'embed', '', 'Wien', 'constructor', 'toString']) assert.ok(!isCityKey(other), other)
})

test('Adressen heute: ohne Stadt im Pfad, Origin wien.öffi.at', () => {
  assert.equal(cityPath('wien', '/', false), '/')
  assert.equal(cityPath('wien', '/linie/u6', false), '/linie/u6')
  assert.equal(cityPath('wien', '/archiv?q=u6#liste', false), '/archiv?q=u6#liste')
  const site = siteFor(false)
  assert.deepEqual(site, { name: 'öffi.at', origin: 'https://wien.öffi.at', originAscii: 'https://wien.xn--ffi-rna.at' })
  assert.equal(canonicalUrl('/linie/u6', site), 'https://wien.öffi.at/linie/u6')
  assert.equal(new URL(site.origin).origin, site.originAscii)
})

test('Adressen nach dem Umzug: Stadt als erstes Pfadsegment, Origin öffi.at', () => {
  assert.equal(cityPath('wien', '/', true), '/wien')
  assert.equal(cityPath('wien', '/linie/u6', true), '/wien/linie/u6')
  assert.equal(cityPath('wien', '/?q=u6', true), '/wien?q=u6')
  assert.equal(cityPath('wien', '/archiv?q=u6#liste', true), '/wien/archiv?q=u6#liste')
  const site = siteFor(true)
  assert.equal(site.name, 'öffi.at')
  assert.equal(canonicalUrl(cityPath('wien', '/linie/u6', true), site), 'https://öffi.at/wien/linie/u6')
  assert.equal(new URL(site.origin).origin, site.originAscii)
})

test('reroute heute: Adressen ohne Stadt führen auf die Wien-Route', () => {
  assert.equal(routePathname('/', false), '/wien')
  assert.equal(routePathname('/linie/u6', false), '/wien/linie/u6')
  assert.equal(routePathname('/stoerung/u6-2026-12-04-k7m3x/', false), '/wien/stoerung/u6-2026-12-04-k7m3x/')
  for (const section of CITY_SECTIONS) if (section) assert.equal(routePathname(`/${section}`, false), `/wien/${section}`)
  // Allgemeine Seiten, Einbettungen und Technik bleiben, wo sie sind.
  for (const p of ['/hilfe', '/hilfe/homescreen', '/einstellungen', '/embed/stoerungen', '/og/stoerung/x.png', '/sitemap.xml', '/linien-x'])
    assert.equal(routePathname(p, false), undefined, p)
  // Mit Stadt gibt es die Seite heute nicht: keine zweite Adresse für denselben Inhalt.
  assert.equal(routePathname('/wien', false), '/-/wien')
  assert.equal(routePathname('/wien/linie/u6', false), '/-/wien/linie/u6')
})

test('reroute nach dem Umzug: Adressen sind schon die Routen', () => {
  for (const p of ['/', '/wien', '/wien/linie/u6', '/linie/u6', '/hilfe']) assert.equal(routePathname(p, true), undefined, p)
})

test('gemischte Listen: sitePath setzt die Stadt nur vor stadtbezogene Seiten', async () => {
  const { sitePath, pathWithoutCity } = await import('../src/lib/site/paths.ts')
  assert.equal(sitePath('wien', '/linien', true), '/wien/linien')
  assert.equal(sitePath('wien', '/', true), '/wien')
  assert.equal(sitePath('wien', '/archiv?q=u6', true), '/wien/archiv?q=u6')
  for (const general of ['/hilfe', '/hilfe/homescreen', '/einbetten', '/feeds', '/embed/stoerungen', 'https://status.example/', '//example.org/linien', '#anker']) {
    assert.equal(sitePath('wien', general, true), general)
  }
  assert.equal(sitePath('wien', '/linien', false), '/linien')

  assert.equal(pathWithoutCity('/wien/linie/u6', true), '/linie/u6')
  assert.equal(pathWithoutCity('/wien', true), '/')
  assert.equal(pathWithoutCity('/hilfe', true), '/hilfe')
  assert.equal(pathWithoutCity('/linie/u6', false), '/linie/u6')
})

test('server/site.js (läuft ohne src/) hält dieselben Städte und Pfade', async () => {
  const server = await import('../server/site.js')
  assert.deepEqual(server.CITY_KEYS, Object.keys(CITIES))
  assert.equal(server.DEFAULT_CITY, DEFAULT_CITY)
  for (const on of [false, true]) {
    for (const path of ['/', '/archiv', '/stoerung/123', '/linie/u1', '/?modes=tram', '/#top']) {
      assert.equal(server.cityPath(path, on), cityPath(DEFAULT_CITY, path, on), `${path} ${on}`)
    }
  }
  assert.equal(server.readCityPaths(new URL('./gibt-es-nicht.json', import.meta.url)), true)
})

test('server.js leitet alte Adressen auf die Adressform des Builds weiter', async () => {
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../server.js', import.meta.url), 'utf8')
  assert.match(src, /readCityPaths\(new URL\('\.\/build\/site\.json', import\.meta\.url\)\)/)
  assert.match(src, /Location: cityPath\(`\/stoerung\/\$\{id\}`, CITY_PATHS\)/)
  assert.match(src, /Location: cityPath\('\/archiv', CITY_PATHS\)/)
  assert.match(src, /Location: cityPath\(target, CITY_PATHS\)/)
})
