// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** Hält fest, was Suchmaschinen und Links von außen sehen: Status, Weiterleitungsziel,
 * Titel, Canonical, Meta-/OG-Angaben, JSON-LD und alle internen Links einer festen
 * Liste von Adressen, dazu Sitemaps, robots.txt und Manifest im Wortlaut.
 *
 * Usage:
 *   node scripts/seo-snapshot.mjs --write   Stand nach scripts/fixtures/seo-snapshot.json schreiben
 *   node scripts/seo-snapshot.mjs           gegen den gespeicherten Stand vergleichen (Exit 1 bei Abweichung)
 *   … --no-build                            vorhandenes build/ verwenden
 *
 * Läuft wie die Browser-QA gegen die synthetische API (scripts/fixtures/qa-api-server.mjs)
 * und über `node server.js`, also mit denselben Weiterleitungen wie in Produktion.
 * Gedacht für Umbauten, die nichts Sichtbares ändern dürfen: jede Abweichung ist dann
 * ein Fehler. Prüft außerdem, dass jede stadtbezogene Seite unter `/wien/…` antwortet und
 * kein Link, kein Canonical und keine Sitemap-Adresse eine Seite ohne Stadt nennt. Ändert sich etwas absichtlich, den Stand mit
 * --write neu schreiben und den Diff der JSON-Datei im PR prüfen.
 * Überschreibt build/ im Repository.
 */
import { startQaApi } from './fixtures/qa-api-server.mjs'
import { execFileSync, spawn } from 'node:child_process'
import { OPERATOR_ENV } from './fixtures/operator-env.mjs'
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const SNAPSHOT = path.join(root, 'scripts/fixtures/seo-snapshot.json')
const APP_PORT = 4197
const API_PORT = 4198
const origin = `http://localhost:${APP_PORT}`
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'

const CITY = 'wien'
const CITY_SECTIONS = new Set(['', 'linien', 'linie', 'haltestelle', 'stoerung', 'archiv', 'statistik', 'betreiber', 'abfahrtsmonitor'])
const isCityPage = p => CITY_SECTIONS.has(p.split(/[?#]/)[0].split('/')[1] ?? '')
const withCity = p => (isCityPage(p) ? (p === '/' ? `/${CITY}` : `/${CITY}${p}`) : p)
const args = new Set(process.argv.slice(2))

/**
 * Seiten: Kopfangaben und Links. Hier ohne Stadt notiert; abgerufen werden die
 * stadtbezogenen unter `/wien/…` (`withCity`). `/datenschutz` und `/impressum` haben heute
 * weder Titel noch Beschreibung oder Canonical (bestehende Lücke); der Stand
 * hält das so fest, wie es ist.
 */
const PAGES = [
  '/', '/linien', '/linie/1', '/linie/2', '/haltestelle/1001-qa-station', '/abfahrtsmonitor',
  '/stoerung/qa-acute', '/stoerung/qa-construction', '/stoerung/qa-incident-joint', '/stoerung/qa-oebb',
  '/archiv', '/statistik', '/betreiber', '/betreiber/wiener-linien', '/betreiber/oebb',
  '/hilfe', '/hilfe/homescreen', '/hilfe/meine-linien', '/neuerungen', '/einstellungen', '/feeds',
  '/einbetten', '/widgets', '/datenschutz', '/impressum', '/lizenzen',
  '/embed/stoerungen', '/embed/abfahrten/1002',
]
/** Nur Status und Weiterleitungsziel. */
const REDIRECTS = [
  '/?id=12345', '/?archive=1', '/karte', '/karte?lines=U1', '/status', '/linie/U1', '/haltestelle/1001',
  '/abfahrtsmonitor?station=1001', '/stoerung/gibt-es-nicht', '/linie/gibt-es-nicht', '/gibt-es-nicht',
  '/wien/linie/U1', '/wien/haltestelle/1001', '/wien/abfahrtsmonitor?station=1001',
  // Startadresse ohne Stadt führt zur Stadt; Stadt-Seiten ohne Stadt und allgemeine Seiten mit Stadt gibt es nicht.
  '/', '/?modes=tram', '/linien', '/linie/1', '/archiv', '/wien/hilfe',
]
/** Im Wortlaut. */
const RAW = ['/sitemap.xml', '/sitemap-news.xml', '/robots.txt', '/manifest.webmanifest']

/** Entfernt, was sich von Lauf zu Lauf ändert, ohne dass sich die Seite ändert. */
function normalize(text, apiOrigin) {
  return text
    .replaceAll(apiOrigin, '<api>')
    .replaceAll(origin, '<app>')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})/g, '<zeit>')
    .replace(/\d{4}-\d{2}-\d{2}/g, '<datum>')
    // Titel der Testmeldungen tragen das Tagesdatum (`QA acute (15.12.2026)`).
    .replace(/\b\d{2}\.\d{2}\.\d{4}\b/g, '<datum>')
    .replace(/\?=?v=?\d+\.\d+\.\d+/g, '?v')
    .replace(/\?v=d\d+\.[a-z0-9]+/g, '?v')
}

const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null
const decode = s => s.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>')

function extract(html) {
  const head = /<head[^>]*>([\s\S]*?)<\/head>/.exec(html)?.[1] ?? ''
  const meta = {}
  for (const tag of head.match(/<meta\b[^>]*>/g) ?? []) {
    const key = attr(tag, 'name') ?? attr(tag, 'property')
    if (!key || key === 'viewport' || key.startsWith('theme-color') || key.startsWith('msapplication') || key.includes('web-app-capable') || key.includes('status-bar')) continue
    meta[key] = decode(attr(tag, 'content') ?? '')
  }
  const links = {}
  for (const tag of head.match(/<link\b[^>]*>/g) ?? []) {
    const rel = attr(tag, 'rel')
    if (rel !== 'canonical' && rel !== 'alternate' && rel !== 'manifest') continue
    const key = rel === 'alternate' ? `alternate ${attr(tag, 'type') ?? attr(tag, 'hreflang') ?? ''}` : rel
    links[key] = [decode(attr(tag, 'href') ?? ''), attr(tag, 'title')].filter(v => v !== null).map(decode).join(' | ')
  }
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => {
    try { return JSON.parse(m[1]) } catch { return m[1] }
  })
  const hrefs = new Set()
  for (const tag of html.match(/<a\b[^>]*>/g) ?? []) {
    const href = attr(tag, 'href')
    if (href && (href.startsWith('/') || href.startsWith('?') || href.startsWith(origin))) hrefs.add(decode(href))
  }
  return {
    title: decode(/<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? ''),
    meta, links, jsonLd, hrefs: [...hrefs].sort(),
  }
}

async function snapshot(apiOrigin) {
  const out = { pages: {}, redirects: {}, raw: {} }
  const norm = v => JSON.parse(normalize(JSON.stringify(v), apiOrigin))
  for (const p of PAGES.map(withCity)) {
    const res = await fetch(origin + p, { redirect: 'manual' })
    const base = { status: res.status, location: res.headers.get('location'), robots: res.headers.get('x-robots-tag') }
    out.pages[p] = norm(res.status === 200 ? { ...base, ...extract(await res.text()) } : base)
  }
  for (const p of REDIRECTS) {
    const res = await fetch(origin + p, { redirect: 'manual' })
    out.redirects[p] = norm({ status: res.status, location: res.headers.get('location') })
  }
  for (const p of RAW) {
    const res = await fetch(origin + p)
    out.raw[p] = { status: res.status, type: res.headers.get('content-type'), body: normalize(await res.text(), apiOrigin).split('\n') }
  }
  return out
}

/** Flache Liste „pfad: wert“ für einen lesbaren Vergleich. */
function flatten(value, prefix = '', acc = new Map()) {
  if (value !== null && typeof value === 'object') {
    const entries = Array.isArray(value) ? value.map((v, i) => [String(i), v]) : Object.entries(value)
    if (entries.length === 0) acc.set(prefix, Array.isArray(value) ? '[]' : '{}')
    for (const [k, v] of entries) flatten(v, prefix ? `${prefix} › ${k}` : k, acc)
  } else acc.set(prefix, JSON.stringify(value))
  return acc
}

/**
 * Wächter für die Adressform: jede stadtbezogene Seite antwortet unter
 * `/wien/…`, und kein interner Link, kein Canonical und keine Sitemap-Adresse
 * nennt eine Seite ohne Stadt.
 */

async function checkCityPaths() {
  const problems = []
  const siteOrigin = 'https://öffi.at'
  for (const p of PAGES) {
    const target = withCity(p)
    const res = await fetch(origin + target, { redirect: 'manual' })
    if (res.status !== 200) { problems.push(`${target}: Status ${res.status}${res.headers.get('location') ? ` → ${res.headers.get('location')}` : ''}`); continue }
    const page = extract(await res.text())
    if (args.has('--titles')) console.log(`${target}\t${page.title}`)
    for (const href of page.hrefs) {
      const path = href.startsWith(origin) ? href.slice(origin.length) || '/' : href
      if (path.startsWith('/') && isCityPage(path)) problems.push(`${target}: Link ohne Stadt ${href}`)
    }
    const canonical = page.links.canonical
    if (canonical !== undefined) {
      const want = siteOrigin + target
      if (canonical !== want && canonical !== want + '/') problems.push(`${target}: Canonical ${canonical}, erwartet ${want}`)
    }
    for (const [key, value] of flatten(page.jsonLd)) {
      const text = JSON.parse(value)
      if (typeof text === 'string' && text.includes('wien.öffi.at')) problems.push(`${target}: JSON-LD ${key} nennt die alte Adresse: ${text}`)
    }
    if (page.title.includes('wien.öffi.at')) problems.push(`${target}: Titel nennt die alte Adresse: ${page.title}`)
  }
  for (const p of PAGES.filter(p => isCityPage(p) && p !== '/')) {
    const res = await fetch(origin + p, { redirect: 'manual' })
    if (res.status === 200) problems.push(`${p}: ohne Stadt weiterhin erreichbar (doppelte Adresse)`)
  }
  for (const p of ['/', '/?modes=tram', '/?id=12345', '/?archive=1', '/karte', '/karte?lines=U1', `/${CITY}/haltestelle/1001`, `/${CITY}/abfahrtsmonitor?station=1001`]) {
    const res = await fetch(origin + p, { redirect: 'manual' })
    const location = res.headers.get('location')
    if (!location || !location.startsWith(`/${CITY}`)) problems.push(`${p}: Weiterleitung ${res.status} → ${location}, erwartet /${CITY}/…`)
  }
  for (const p of ['/sitemap.xml', '/sitemap-news.xml', '/robots.txt']) {
    const body = await (await fetch(origin + p)).text()
    for (const [, loc] of body.matchAll(/(?:<loc>|Sitemap: |Disallow: )([^<\n]+)/g)) {
      const path = loc.startsWith('http') ? (loc.startsWith(siteOrigin + '/') ? loc.slice(siteOrigin.length) : null) : loc
      if (path === null) problems.push(`${p}: fremde Adresse ${loc}`)
      else if (isCityPage(path)) problems.push(`${p}: Adresse ohne Stadt ${loc}`)
    }
  }
  return problems
}

const api = await startQaApi(API_PORT)
let server
let code = 0
try {
  if (!args.has('--no-build')) execFileSync(pnpm, ['build'], { cwd: root, stdio: 'inherit', env: { ...process.env, PUBLIC_API_BASE: api.origin, VITE_CITY_PATHS: 'true' } })
  let log = ''
  server = spawn(process.execPath, ['server.js'], { cwd: root, env: { PATH: process.env.PATH, PORT: String(APP_PORT), ...OPERATOR_ENV }, stdio: ['ignore', 'pipe', 'pipe'] })
  server.stdout?.on('data', d => { log += d })
  server.stderr?.on('data', d => { log += d })
  let up = false
  for (let i = 0; i < 100 && server.exitCode === null; i++) { try { if ((await fetch(origin + '/hilfe')).ok) { up = true; break } } catch {} await delay(100) }
  if (!up) throw new Error(`server.js ist nicht gestartet:\n${log}`)

  const problems = await checkCityPaths()
  if (problems.length === 0) console.log(`Stadt im Pfad: keine Auffälligkeit (${PAGES.length} Seiten).`)
  else { console.error(`Stadt im Pfad: ${problems.length} Auffälligkeit(en):\n\n${problems.join('\n')}`); code = 1 }
  const current = await snapshot(api.origin)
  if (args.has('--write')) {
    await writeFile(SNAPSHOT, JSON.stringify(current, null, 1) + '\n')
    console.log(`Stand geschrieben: ${path.relative(root, SNAPSHOT)} (${PAGES.length} Seiten, ${REDIRECTS.length} Weiterleitungen, ${RAW.length} Dateien)`)
  } else {
    const before = flatten(JSON.parse(await readFile(SNAPSHOT, 'utf8')))
    const after = flatten(current)
    const diffs = []
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(key) !== after.get(key)) diffs.push(`${key}\n    vorher:  ${before.get(key) ?? '(fehlt)'}\n    nachher: ${after.get(key) ?? '(fehlt)'}`)
    }
    if (diffs.length === 0) console.log(`Keine Abweichung (${PAGES.length} Seiten, ${REDIRECTS.length} Weiterleitungen, ${RAW.length} Dateien).`)
    else {
      console.error(`${diffs.length} Abweichung(en):\n\n${diffs.slice(0, 80).join('\n\n')}${diffs.length > 80 ? `\n\n… und ${diffs.length - 80} weitere` : ''}`)
      code = 1
    }
  }
} catch (error) {
  console.error(error)
  code = 1
} finally {
  server?.kill('SIGTERM')
  await api.close()
}
process.exit(code)
