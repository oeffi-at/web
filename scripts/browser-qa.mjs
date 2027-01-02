// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/** Browser-Regressionstest und Screenshot-Matrix im realen Produktionsszenario.
 * Usage: pnpm test:browser
 *
 * Läuft wie im Betrieb (docs/DEPLOYMENT.md, release.yml):
 * - Build mit PUBLIC_API_BASE auf eine echte, separat laufende API-Origin
 *   (synthetische Fixture-API, scripts/fixtures/qa-api-server.mjs) — CSP,
 *   $app/env/public und SSR zeigen also wirklich auf sie;
 * - Upload-Verzeichnis nur aus build/, server/, server.js, package.json und
 *   pnpm-lock.yaml mit `pnpm install --prod --frozen-lockfile`;
 * - Start über `node server.js` mit nur den Betriebsvariablen (PORT, OPERATOR_*).
 * Kein fetch-Patch, keine im Browser abgefangenen API-Aufrufe; Fehlerfälle
 * schaltet die Fixture-API selbst. Es werden keine produktiven APIs
 * kontaktiert und keine Meldungen abgeschickt.
 * Überschreibt build/ im Repository.
 */
import { startQaApi } from './fixtures/qa-api-server.mjs'
import { OPERATOR_ENV } from './fixtures/operator-env.mjs'
import { chromium, expect } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { cp, mkdir, mkdtemp, rm, writeFile, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url))
const output = path.join(root, 'screenshots/browser-qa')
const APP_PORT = 4187
const API_PORT = 4188
const origin = `http://localhost:${APP_PORT}`
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'

const api = await startQaApi(API_PORT)
/** @type {import('node:child_process').ChildProcess | undefined} */
let server
let serverLog = ''
const deployDir = await mkdtemp(path.join(tmpdir(), 'oeffi-browser-qa-'))

async function navigate(page, pathname) {
  await page.evaluate(href => { const a = document.createElement('a'); a.href = href; a.id = 'qa-navigation'; a.textContent = 'QA'; document.body.append(a); a.click(); a.remove() }, pathname)
  await page.waitForURL(url => url.pathname.replace(/\/$/, '') === pathname.split('?')[0].replace(/\/$/, ''))
  await page.waitForTimeout(120)
}
const results = []
const errors = []
let browser
try {
  await mkdir(output, { recursive: true })

  // 1. Build gegen die Fixture-API (wie der Release-Build gegen die echte API).
  console.log(`Build mit PUBLIC_API_BASE=${api.origin} …`)
  execFileSync(pnpm, ['build'], { cwd: root, stdio: 'inherit', env: { ...process.env, PUBLIC_API_BASE: api.origin } })

  // 2. Upload-Verzeichnis wie release.yml: nur diese Dateien, nur Produktions-Dependencies.
  console.log(`Deploy-Verzeichnis ${deployDir} …`)
  for (const entry of ['build', 'server', 'server.js', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml']) {
    await cp(path.join(root, entry), path.join(deployDir, entry), { recursive: true })
  }
  execFileSync(pnpm, ['install', '--prod', '--frozen-lockfile'], { cwd: deployDir, stdio: 'inherit' })

  // 3. Start wie im Betrieb: `node server.js`, nur PORT und Betreiberangaben gesetzt.
  server = spawn(process.execPath, ['server.js'], { cwd: deployDir, env: { PATH: process.env.PATH, PORT: String(APP_PORT), ...OPERATOR_ENV }, stdio: ['ignore', 'pipe', 'pipe'] })
  server.stdout?.on('data', d => { serverLog += d })
  server.stderr?.on('data', d => { serverLog += d })
  let up = false
  for (let i = 0; i < 100 && server.exitCode === null; i++) { try { if ((await fetch(origin + '/hilfe')).ok) { up = true; break } } catch {} await delay(100) }
  if (!up) throw new Error(`server.js ist nicht gestartet:\n${serverLog}`)

  // Belegt, dass wirklich server.js (nicht adapter-nodes eigenes index.js) antwortet.
  {
    const help = await fetch(origin + '/hilfe')
    expect(help.headers.get('x-content-type-options')).toBe('nosniff')
    expect(help.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(help.headers.get('x-frame-options')).toBe('DENY')
    const legacy = await fetch(origin + '/?archive=1', { redirect: 'manual' })
    expect(legacy.status).toBe(301)
    expect(legacy.headers.get('location')).toBe('/wien/archiv')
    const csp = help.headers.get('content-security-policy') ?? (await help.text()).match(/http-equiv="content-security-policy" content="([^"]*)"/)?.[1] ?? ''
    expect(csp).toContain(`connect-src 'self' ${api.origin}`)
    // Startseite serverseitig gerendert (oeffi-api ADR-0051): die Meldungen stehen schon im HTML.
    const home = await (await fetch(origin + '/wien')).text()
    expect(home).toContain('href="/wien/stoerung/qa-acute"')
    // Aktion (ADR-0050, Task V6b): eine eigene Zeile, nicht unter den Haltestellenhinweisen.
    expect(home).toContain('href="/wien/stoerung/qa-campaign"')
    expect(home).toContain('Aktion der Wiener Linien')
    expect(home.match(/href="\/wien\/stoerung\/qa-campaign"/g)?.length).toBe(1)
    expect(home).not.toContain('Aktionsplatz</')
    // Betreiberseiten: Meldungen, Linien und Statistik stehen im ausgelieferten HTML.
    const overview = await (await fetch(origin + '/wien/betreiber')).text()
    expect(overview).toContain('href="/wien/betreiber/wiener-linien"')
    expect(overview).toContain('href="/wien/betreiber/oebb"')
    const wl = await fetch(origin + '/wien/betreiber/wiener-linien')
    expect(wl.status).toBe(200)
    const wlHtml = await wl.text()
    expect(wlHtml).toContain('href="/wien/stoerung/qa-acute"')
    expect(wlHtml).toContain('data-testid="operator-lines"')
    expect(wlHtml).toContain('data-testid="operator-stats"')
    expect(wlHtml).not.toContain('href="/wien/stoerung/qa-campaign"')
    expect(await (await fetch(origin + '/wien/betreiber/oebb')).text()).toContain('href="/wien/stoerung/qa-oebb"')
    expect((await fetch(origin + '/wien/betreiber/gibt-es-nicht')).status).toBe(404)
    // Linien- und Störungsseite verlinken auf ihren Betreiber.
    expect(await (await fetch(origin + '/wien/linie/2')).text()).toContain('href="/wien/betreiber/wiener-linien"')
    expect(await (await fetch(origin + '/wien/stoerung/qa-acute')).text()).toContain('href="/wien/betreiber/wiener-linien"')
  }

  browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] })
  for (const locale of (process.env.QA_EDGE_ONLY ? [] : ['de-AT', 'en'])) for (const theme of ['light', 'dark']) for (const width of [320, 390, 768, 1440, 1920]) {
    const context = await browser.newContext({ viewport: { width, height: 960 }, locale, colorScheme: theme })
    await context.addInitScript(({ locale, theme }) => { localStorage.setItem('oeffi:locale', locale); localStorage.setItem('mode-watcher-mode', theme) }, { locale, theme })
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(`${width}/${locale}/${theme}: ${e.message}`))
    page.on('console', m => { if (/hydrat/i.test(m.text())) errors.push(`${width}/${locale}/${theme}: ${m.text()}`) })
    // Mobile and desktop diagrams both exist in the DOM (CSS switch), so count only what is visible.
    const shown = (/** @type {string} */ text) => page.getByText(text, { exact: true }).filter({ visible: true })
    await page.goto(origin + '/hilfe')
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.locator('h1')).toHaveText(locale === 'en' ? 'Help' : 'Hilfe')
    await page.screenshot({ path: `${output}/${width}-${locale}-${theme}-help.png`, fullPage: true })
    // Alter Anker der einseitigen Hilfe führt zum eigenen Thema.
    await page.goto(origin + '/hilfe#streckenvarianten')
    await expect(page).toHaveURL(/\/hilfe\/streckenvarianten$/)
    await expect(page.locator('h1')).toHaveText(locale === 'en' ? 'Route variants' : 'Streckenvarianten')
    await page.screenshot({ path: `${output}/${width}-${locale}-${theme}-help-topic.png`, fullPage: true })
    for (const pathname of ['/neuerungen', '/feeds', '/wien/linie/1', '/wien/linie/2', '/wien/linie/3', '/wien', '/wien/archiv', '/wien/statistik', '/wien/haltestelle/1001-qa-station']) {
      await navigate(page, pathname)
      if (pathname.startsWith('/wien/haltestelle/')) {
        // Am Handy zwei Tabs, ab lg beide Bereiche nebeneinander. Der rote Streifen im Tab Abfahrten öffnet die Störungen.
        if (width < 1024) {
          await expect(page.getByTestId('station-acute-strip')).toBeVisible()
          await expect(page.getByText('QA elevator', { exact: true })).toBeHidden()
          await page.getByTestId('station-acute-strip').click()
          await expect(page).toHaveURL(/#stoerungen$/)
        }
        await expect(page.getByTestId('station-acute')).toBeVisible()
        await expect(page.getByText('QA elevator', { exact: true })).toBeVisible()
      }
      if (pathname === '/neuerungen') await expect(page.locator('h1')).toHaveText(locale === 'en' ? "What's new" : 'Neuerungen')
      if (pathname === '/wien') {
        // Zwei Haltestellenhinweise an derselben Haltestelle: eine Zeile, sie führt in den Störungsbereich der Haltestelle.
        const bundles = page.locator('[data-testid="stop-notices"] > *')
        await expect(bundles).toHaveCount(1)
        await expect(bundles.first()).toHaveAttribute('href', /^\/wien\/haltestelle\/\d+-[^#]+#stoerungen$/)
        await bundles.first().screenshot({ path: `${output}/${width}-${locale}-${theme}-stop-notice-bundle.png` })
        await expect(page.locator('a[href="/wien/stoerung/qa-acute"]')).toBeVisible()
        // Ab lg steht rechts die gewählte Meldung, zuerst die oberste der Liste. Darunter öffnet ein Klick die Seite.
        const pane = page.getByTestId('notice-pane')
        if (width < 1024) await expect(pane).toBeHidden()
        else {
          const title = pane.locator('h2').first()
          await expect(title).toHaveText('QA acute')
          await expect(page.locator('h1')).toHaveCount(1)
          const second = page.locator('[data-testid="acute-panel"] a[href*="/stoerung/"]').nth(1)
          const target = await second.getAttribute('href')
          await second.click()
          await expect(page).toHaveURL(origin + target)
          await expect(second).toHaveAttribute('aria-current', 'true')
          await expect(title).not.toHaveText('QA acute')
          await page.screenshot({ path: `${output}/${width}-${locale}-${theme}-notice-pane.png` })
          // Ein Filter gilt für die Übersicht, nicht für die Adresse der Meldung.
          await page.locator('main button', { hasText: locale === 'en' ? 'Construction' : 'Bauarbeiten' }).click()
          await expect(page).toHaveURL(/\/wien\?/)
          await expect(title).toHaveText('QA construction')
          await expect(page.locator('a[href="/wien/stoerung/qa-construction"]').first()).toBeInViewport()
          await page.goBack()
          await navigate(page, '/wien')
        }
      }
      if (pathname === '/wien/statistik') {
        await expect(page.getByRole('img', { name: locale === 'en' ? /per day/i : /pro Tag/i })).toBeVisible()
        await expect(page.locator('main ol li')).toHaveCount(2)
      }
      if (pathname === '/feeds') {
        await expect(page.locator('h1')).toHaveText('Feeds')
        for (const format of ['rss', 'atom']) await expect(page.locator(`main a[href$="/v1/feeds/disruptions.${format}"]`)).toHaveCount(1)
      }
      if (pathname === '/wien/linie/1') { await expect(page.locator('#line-variant')).toHaveCount(0); await expect(shown('Mitte 0')).toHaveCount(1) }
      if (pathname === '/wien/linie/1') {
        // Hinweise an Haltestellen: eine Zeile je Haltestelle, führt in den Bereich Störungen der Haltestelle.
        await expect(page.locator('[data-testid="stop-notices"] a[href$="#stoerungen"]')).toHaveCount(1)
        await expect(page.getByTestId('line-acute')).toBeVisible()
      }
      if (pathname.startsWith('/wien/linie/')) await expect(page.locator('main ol').filter({ visible: true }).first()).toBeVisible()
      if (pathname === '/wien/linie/2' || pathname === '/wien/linie/3') {
        const select = page.locator('#line-variant')
        await expect(select).toHaveValue('private-pattern-1')
        await expect(shown('Mitte 1')).toHaveCount(1)
        await select.selectOption('private-pattern-0')
        await expect(shown('Mitte 0')).toHaveCount(1)
        await expect(shown('Mitte 1')).toHaveCount(0)
        if (pathname === '/wien/linie/2') await expect(page.getByRole('button', { name: /Verläufe|routes/ })).toHaveCount(0)
        if (pathname === '/wien/linie/3') {
          // 60 variants: only main route + 4 short workings until "show all".
          await expect(select.locator('option')).toHaveCount(5)
          const toggle = page.getByRole('button', { name: locale === 'en' ? 'Show all routes (60)' : 'Alle Verläufe anzeigen (60)' })
          await expect(toggle).toHaveAttribute('aria-expanded', 'false')
          await toggle.click()
          await expect(select.locator('option')).toHaveCount(60)
          await expect(select.locator('optgroup')).toHaveCount(2)
          // The directionless variant is never offered (ADR-0038).
          await expect(select.locator('option[value="private-pattern-99"]')).toHaveCount(0)
          await select.selectOption('private-pattern-12')
          await expect(shown('Mitte 12')).toHaveCount(1)
          await page.getByRole('button', { name: `${locale === 'en' ? 'Towards' : 'Richtung'} Ende 80`, exact: true }).click()
          await expect(select).toHaveCount(0)
          await expect(shown('Mitte 80')).toHaveCount(1)
          await page.getByRole('button', { name: `${locale === 'en' ? 'Towards' : 'Richtung'} Ende 1`, exact: true }).click()
          await expect(select).toHaveValue('private-pattern-1')
          await expect(select.locator('option')).toHaveCount(5)
        }
      }
      if (pathname.startsWith('/wien/linie/')) {
        const content = await page.locator('body').innerText()
        expect(content).not.toContain('private-pattern-')
      }
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
      await page.screenshot({ path: `${output}/${width}-${locale}-${theme}-${pathname.replaceAll('/', '-') || 'home'}.png`, fullPage: true })
    }
    if (width < 640) {
      const bottomBefore = await page.locator('nav').last().innerText()
      await page.getByRole('button', { name: locale === 'en' ? 'Menu' : 'Menü', exact: true }).click()
      for (const name of locale === 'en' ? ['Help', "What's new", 'Feeds'] : ['Hilfe', 'Neuerungen', 'Feeds']) await expect(page.getByRole('dialog').getByRole('link', { name, exact: true })).toBeVisible()
      await page.getByRole('dialog').getByRole('link', { name: locale === 'en' ? 'Help' : 'Hilfe', exact: true }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      expect(await page.locator('nav').last().innerText()).toBe(bottomBefore)
    }
    const footer = page.locator('footer nav')
    for (const href of ['/datenschutz', '/impressum', 'https://status.xn--ffi-rna.at/', '/hilfe', '/neuerungen', '/feeds']) await expect(footer.locator(`a[href="${href}"]`)).toHaveCount(1)
    await expect(page.locator('head link[rel="alternate"][type="application/rss+xml"]')).toHaveCount(1)
    results.push({ width, locale, theme, status: 'passed' })
    console.log(`PASS ${width} ${locale} ${theme}`)
    await context.close()
  }
  // Edge cases and interaction details, independent from the visual matrix.
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, locale: 'de-AT' })
  const page = await context.newPage()
  page.on('pageerror', e => errors.push(e.message))
  const shown = (/** @type {string} */ text) => page.getByText(text, { exact: true }).filter({ visible: true })
  await page.goto(origin + '/hilfe/problem-melden')
  await expect(page.locator('a[href^="mailto:"]').first()).toBeAttached()
  // Suche in der Hilfe-Übersicht, Umlaut umschrieben.
  await page.goto(origin + '/hilfe')
  await page.locator('#help-search').fill('stoerungen')
  await expect(page.locator('a[href="/hilfe/stoerungen"]').filter({ visible: true })).toHaveCount(1)
  // Auch Inhalte zählen: „Aufzug" steht nur im Text der Meldungsarten.
  await page.locator('#help-search').fill('aufzug')
  await expect(page.locator('a[href="/hilfe/stoerungen"]').filter({ visible: true })).toHaveCount(1)
  for (const [line, text] of [['4', 'keine eindeutige'], ['5', 'keine Haltestellen'], ['6', 'keine Haltestellen']]) {
    await navigate(page, `/wien/linie/${line}`)
    await expect(page.locator('#line-variant')).toHaveCount(0)
    await expect(page.getByText(new RegExp(text)).filter({ visible: true }).first()).toBeVisible()
  }
  // Lange Linie: zwei Spalten, aufgeklappte Abfahrten lassen jede Haltestelle in ihrer Spalte.
  await navigate(page, '/wien/linie/7')
  const left = async (/** @type {string} */ name) => (await page.getByTestId('line-route').getByRole('button', { name, exact: true }).boundingBox())?.x ?? NaN
  const columns = [await left('Haltestelle 12'), await left('Haltestelle 13')]
  expect(columns[1] - columns[0]).toBeGreaterThan(200)
  await page.getByTestId('line-route').getByRole('button', { name: 'Haltestelle 2', exact: true }).click()
  expect([await left('Haltestelle 12'), await left('Haltestelle 13')]).toEqual(columns)
  await navigate(page, '/wien/linie/2')
  const select = page.locator('#line-variant')
  await select.focus()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect(select).toHaveValue('private-pattern-0')
  // Inspect real MapLibre instances through CDP; no test hooks in application code.
  await page.getByRole('button', { name: /Karte anzeigen/ }).click()
  await expect(page.locator('.maplibregl-canvas')).toBeVisible()
  const chunks = path.join(deployDir, 'build/client/_app/immutable/chunks')
  let mapChunk
  for (const file of await readdir(chunks)) {
    if (file.endsWith('.js') && (await readFile(path.join(chunks, file), 'utf8')).includes(' as NavigationControl,')) { mapChunk = file; break }
  }
  expect(mapChunk).toBeTruthy()
  const cdp = await context.newCDPSession(page)
  const prototype = await cdp.send('Runtime.evaluate', { expression: `(async () => (await import('/_app/immutable/chunks/${mapChunk}')).Map.prototype)()`, awaitPromise: true })
  expect(prototype.exceptionDetails).toBeUndefined()
  const objects = await cdp.send('Runtime.queryObjects', { prototypeObjectId: prototype.result.objectId })
  const mapStopNames = async () => {
    const value = await cdp.send('Runtime.callFunctionOn', { objectId: objects.objects.objectId, functionDeclaration: "function() { const map = this.find(m => m.getSource('route-stops')); return map?.getStyle().sources['route-stops'].data.features.map(f => f.properties.name); }", returnByValue: true })
    if (value.exceptionDetails) console.log('MAP ERROR', JSON.stringify(value.exceptionDetails))
    return value.result.value
  }
  await expect.poll(mapStopNames, { timeout: 20000 }).toEqual(['Start 0', 'Mitte 0', 'Ende 0'])
  await select.selectOption('private-pattern-1')
  await expect.poll(mapStopNames, { timeout: 20000 }).toEqual(['Start 1', 'Mitte 1', 'Ende 1'])
  await expect(shown('Mitte 1')).toHaveCount(1)
  await page.screenshot({ path: `${output}/map-selected-variant.png`, fullPage: true })
  await select.selectOption('private-pattern-0')
  await cdp.detach()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(shown('Mitte 0')).toHaveCount(1)
  // Haltestellenhinweis: unter der Kurzinfo die Details der zugehörigen Meldung (stop_notice.group).
  await navigate(page, '/wien/stoerung/qa-short-1')
  const parentDetails = page.locator('section[aria-labelledby="stop-notice-parent-heading"]')
  await expect(parentDetails.locator('h2')).toHaveText('QA construction')
  await expect(parentDetails.locator('a[href="/wien/stoerung/qa-construction"]')).toHaveCount(1)
  await page.screenshot({ path: `${output}/390-stop-notice-parent.png`, fullPage: true })
  // Vorfall (oeffi-api ADR-0047): jede Meldungsseite zeigt alle laufenden Texte, gleicher Text je Linie als ein Block; frühere eingeklappt.
  for (const id of ['qa-incident-joint', 'qa-incident-2']) {
    await navigate(page, `/wien/stoerung/${id}`)
    await expect(page.locator('h1')).toHaveText('Rettungseinsatz')
    const body = page.getByTestId('incident-body')
    await expect(body.locator(':scope > [data-testid="incident-block"]')).toHaveCount(1)
    await expect(body.locator(':scope > [data-testid="incident-block"]')).toContainText('Nach einer Fahrtbehinderung kommt es zu unterschiedlichen Intervallen.')
    await expect(body.locator(':scope > [data-testid="incident-block"]')).not.toContainText('Linie 1:')
    await expect(page.getByTestId('incident-ended')).toContainText('1 frühere Meldung')
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://öffi.at/wien/stoerung/qa-incident-joint')
    // Die beendete Meldung eines laufenden Vorfalls ist nicht „veraltet“.
    await expect(page.getByText('Diese Meldung ist nicht mehr aktuell')).toHaveCount(0)
  }
  await page.screenshot({ path: `${output}/390-incident.png`, fullPage: true })
  await page.getByTestId('incident-ended').getByRole('button').click()
  await expect(page.getByTestId('incident-ended')).toContainText('Linie 2: Fahrtbehinderung in Richtung Ende 2.')
  // Startseite: der Vorfall ist ein Eintrag (eine der beiden laufenden Meldungen), ohne „zugehörige Meldungen“ für die andere.
  await navigate(page, '/wien')
  await expect(page.locator('a[href="/wien/stoerung/qa-incident-1"], a[href="/wien/stoerung/qa-incident-2"]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: /zugehörige Meldung/ })).toHaveCount(0)
  await navigate(page, '/wien/stoerung/qa-elevator')
  await expect(page.locator('h1')).toHaveText('QA elevator')
  await page.getByRole('link', { name: 'Problem melden', exact: true }).click()
  const mail = page.getByRole('link', { name: 'E-Mail vorbereiten' })
  await expect(mail).toHaveAttribute('href', /^mailto:/)
  expect(decodeURIComponent(await mail.getAttribute('href'))).toContain('https://öffi.at/wien/stoerung/qa-elevator')
  await page.setViewportSize({ width: 1440, height: 960 })
  // Seit der Hilfe-Übersicht führt der Link direkt zum Thema „Problem melden".
  await expect(page).toHaveURL(/\/hilfe\/problem-melden\?meldung=qa-elevator$/)
  await page.getByRole('button', { name: /Sprache/ }).click()
  await expect(page.locator('h1')).toHaveText('Report a problem')
  await expect(mail).toHaveCount(0)
  await page.getByRole('button', { name: /language/i }).click()
  await expect(page.locator('h1')).toHaveText('Problem melden')
  // Aufzug: Pill „Außer Betrieb“ (elevator_notice, oeffi-api ADR-0046);
  // „Betrifft mich noch“ bei Aufzugsstörungen ja, bei Bauarbeiten nicht.
  await navigate(page, '/wien/stoerung/qa-elevator')
  await expect(page.locator('[data-elevator-notice="outage"]').first()).toHaveText('Außer Betrieb')
  await expect(page.getByRole('button', { name: 'Betrifft mich noch' })).toHaveCount(1)
  await navigate(page, '/wien/stoerung/qa-construction')
  await expect(page.locator('h1')).toHaveText('QA construction')
  await expect(page.getByRole('button', { name: 'Betrifft mich noch' })).toHaveCount(0)
  await navigate(page, '/wien?types=elevator')
  await expect(page.locator('a[href="/wien/stoerung/qa-elevator"] [data-elevator-notice="outage"]')).toHaveText('Außer Betrieb')
  await page.screenshot({ path: `${output}/elevator-notice-pill.png`, fullPage: true })
  // Archive: date dropdown, status and calendar range must agree across the
  // visible label, the URL and the request actually sent to the API.
  /** @type {URLSearchParams[]} */
  const archiveQueries = []
  page.on('request', r => { const u = new URL(r.url()); if (u.pathname === '/v1/disruptions' && u.searchParams.get('status') === 'all') archiveQueries.push(u.searchParams) })
  const lastQuery = () => archiveQueries.at(-1)
  const daysAgo = (/** @type {string | null | undefined} */ iso) => iso ? Math.round((Date.now() - Date.parse(iso)) / 86_400_000) : null
  const dateButton = page.getByRole('button', { name: /^Zeitraum/ })
  const statusButton = page.getByRole('button', { name: /Status|Aktiv|Geplant|Beendet/ }).first()
  const urlParam = (/** @type {string} */ key) => new URL(page.url()).searchParams.get(key)
  const toggleStatus = async (/** @type {string} */ name) => {
    await statusButton.click()
    await page.getByRole('menuitemcheckbox', { name }).click()
    await page.keyboard.press('Escape')
  }
  const pickPreset = async (/** @type {string} */ name) => {
    await dateButton.click()
    await page.getByRole('menuitemradio', { name }).click()
  }
  await navigate(page, '/wien/archiv')
  // Default: last 7 days.
  await expect(dateButton).toHaveText(/Letzte 7 Tage/)
  await expect.poll(() => daysAgo(lastQuery()?.get('from'))).toBeGreaterThanOrEqual(7)
  expect(daysAgo(lastQuery()?.get('from'))).toBeLessThanOrEqual(8)
  expect(urlParam('preset')).toBe('7d')
  // Dropdown → 30 days: label, URL and request change together.
  const before30 = archiveQueries.length
  await pickPreset('Letzte 30 Tage')
  await expect(dateButton).toHaveText(/Letzte 30 Tage/)
  await expect.poll(() => archiveQueries.length).toBeGreaterThan(before30)
  expect(daysAgo(lastQuery()?.get('from'))).toBeGreaterThanOrEqual(30)
  expect(daysAgo(lastQuery()?.get('from'))).toBeLessThanOrEqual(31)
  expect(lastQuery()?.get('to')).toBeTruthy()
  await expect.poll(() => urlParam('preset')).toBe('30d')
  // Dropdown → reset: no range anywhere, reloaded without `from`.
  const beforeReset = archiveQueries.length
  await pickPreset('Zurücksetzen')
  await expect(dateButton).toHaveText('Zeitraum')
  await expect.poll(() => archiveQueries.length).toBeGreaterThan(beforeReset)
  expect(lastQuery()?.get('from')).toBeNull()
  await expect.poll(() => urlParam('preset')).toBeNull()
  expect(urlParam('from')).toBeNull()
  // 7 days + Aktiv: the range stays, `to` bounds it.
  await pickPreset('Letzte 7 Tage')
  await toggleStatus('Aktiv')
  await expect.poll(() => lastQuery()?.get('lifecycle')).toBe('active')
  await expect(dateButton).toHaveText(/Letzte 7 Tage/)
  expect(lastQuery()?.get('from')).toBeTruthy()
  expect(lastQuery()?.get('to')).toBeTruthy()
  // + Geplant: the past preset is visibly reset to "all", no range is sent,
  // and no past preset is offered any more.
  await toggleStatus('Geplant')
  await expect.poll(() => lastQuery()?.get('lifecycle')).toBe('active,planned')
  await expect(dateButton).toHaveText('Zeitraum')
  expect(lastQuery()?.get('from')).toBeNull()
  expect(lastQuery()?.get('to')).toBeNull()
  await expect.poll(() => urlParam('preset')).toBeNull()
  expect(urlParam('status')).toBe('active,planned')
  await dateButton.click()
  await expect(page.getByRole('menuitemradio')).toHaveCount(1)
  await page.keyboard.press('Escape')
  // Geplant → off: nothing is restored, `to=now` returns for active only.
  await toggleStatus('Geplant')
  await expect.poll(() => lastQuery()?.get('lifecycle')).toBe('active')
  await expect(dateButton).toHaveText('Zeitraum')
  expect(lastQuery()?.get('from')).toBeNull()
  expect(lastQuery()?.get('to')).toBeTruthy()
  // Shared URL: Geplant + a past preset loads as "all".
  await page.goto(origin + '/wien/archiv?status=planned&preset=7d&from=2026-01-01&to=2026-01-08')
  await expect.poll(() => lastQuery()?.get('lifecycle')).toBe('planned')
  await expect(dateButton).toHaveText('Zeitraum')
  expect(lastQuery()?.get('from')).toBeNull()
  expect(lastQuery()?.get('to')).toBeNull()
  await expect.poll(() => urlParam('preset')).toBeNull()
  // Shared URL: Geplant + a custom range (future days) bounds from/to exactly.
  await page.goto(origin + '/wien/archiv?status=planned&from=2026-10-01&to=2026-10-15&preset=custom')
  await expect.poll(() => lastQuery()?.get('to')).toBe(new Date(new Date(2026, 9, 16).getTime() - 1).toISOString())
  expect(lastQuery()?.get('lifecycle')).toBe('planned')
  expect(lastQuery()?.get('from')).toBe(new Date(2026, 9, 1).toISOString())
  expect(urlParam('preset')).toBe('custom')
  await expect(dateButton).toHaveText(/^Zeitraum: 01\.10\.2026 – 15\.10\.2026\s*$/)
  // Reload with a preset in the URL: loads that preset's range.
  await page.goto(origin + '/wien/archiv')
  await pickPreset('Letzte 30 Tage')
  // Erst neu laden, wenn der Preset wirklich in der URL steht (goto replace ist asynchron).
  await expect.poll(() => urlParam('preset')).toBe('30d')
  await page.reload()
  await expect(dateButton).toHaveText(/Letzte 30 Tage/)
  await expect.poll(() => daysAgo(lastQuery()?.get('from'))).toBeGreaterThanOrEqual(30)

  // Statistik ohne Treffer und bei Ausfall.
  await page.goto(origin + '/wien/statistik')
  await expect(page.locator('main ol li')).toHaveCount(2)
  const filtered = page.waitForResponse(r => r.url().includes('/v1/disruptions/stats') && new URL(r.url()).searchParams.get('type') === 'planned')
  await page.getByRole('button', { name: 'Geplant', exact: true }).click()
  await filtered
  await expect(page.getByText('Keine Meldungen für diese Auswahl.', { exact: true })).toBeVisible()
  await expect(page.locator('main ol li')).toHaveCount(0)
  await api.fail('/v1/disruptions/stats')
  await page.goto(origin + '/wien/statistik')
  await expect(page.getByText('Beim Abruf der Statistik ist ein Fehler aufgetreten.')).toBeVisible()
  await api.reset()

  // API-Ausfall: Seiten ohne API-Abhängigkeit bleiben erreichbar.
  await api.fail('/v1/')
  await page.goto(origin + '/hilfe/in-der-naehe')
  await expect(page.locator('h1')).toHaveText('In der Nähe')
  await page.goto(origin + '/neuerungen')
  await expect(page.locator('h1')).toHaveText('Neuerungen')
  await api.reset()
  await context.close()
  expect(errors).toEqual([])
  console.log('PASS edge cases, keyboard, resize, report context and outage access')

  // Meine Linien (Task E1) und Export/Import (Task E2): nur im Browser.
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 900 }, locale: 'de-AT' })
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(`my-lines: ${e.message}`))
    await page.goto(origin + '/wien')
    await page.waitForLoadState('networkidle')
    await expect(page.getByTestId('my-lines')).toHaveCount(0)
    await page.goto(origin + '/wien/linie/1')
    const toggle = page.getByTestId('my-line-toggle')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await page.goto(origin + '/wien')
    await expect(page.getByTestId('my-lines').locator('a[href="/wien/stoerung/qa-acute"]')).toHaveCount(1)
    await page.screenshot({ path: `${output}/390-my-lines.png`, fullPage: false })
    await page.reload()
    await expect(page.getByTestId('my-lines')).toBeVisible()
    // Export als Code, Browserdaten weg, Code wieder einlesen.
    await page.goto(origin + '/einstellungen')
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(1)
    await page.getByRole('button', { name: 'Code kopieren' }).click()
    const code = await page.getByTestId('settings-code').inputValue()
    expect(code).toMatch(/^OEFFI3\./)
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(0)
    await page.getByTestId('settings-code-input').fill('kaputt')
    await page.getByRole('button', { name: 'Code einlesen' }).click()
    await expect(page.getByTestId('settings-message')).toContainText('keine gültige')
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(0)
    await page.getByTestId('settings-code-input').fill(code)
    await page.getByRole('button', { name: 'Code einlesen' }).click()
    // Erst Vorschau, übernommen wird nichts ohne Bestätigung.
    await expect(page.getByTestId('settings-preview')).toBeVisible()
    await expect(page.locator('#settings-preview')).toBeFocused()
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(0)
    await page.getByRole('button', { name: 'Zusammenführen' }).click()
    await expect(page.getByTestId('settings-message')).toContainText('1 Linien')
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(1)
    await page.screenshot({ path: `${output}/390-settings.png`, fullPage: true })
    // Datei-Import.
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await page.getByTestId('settings-file').setInputFiles({ name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'wien.öffi.at/einstellungen', version: 1, exportedAt: new Date().toISOString(), myLines: ['2', '1'], favoriteStations: [] })) })
    await page.getByRole('button', { name: 'Ersetzen' }).click()
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(2)
    // Übertragen per Link: Inhalt nur im Fragment, nach dem Öffnen Vorschau, Fragment wieder weg.
    await page.getByRole('button', { name: 'Link zum Übertragen' }).click()
    const link = await page.getByTestId('settings-link').inputValue()
    expect(link).toMatch(/\/einstellungen#profil=OEFFI3\./)
    await expect(page.getByTestId('settings-last-backup')).toContainText('Zuletzt gesichert')
    await page.evaluate(() => localStorage.clear())
    const requested = []
    page.on('request', (r) => requested.push(r.url()))
    await page.goto(link)
    await expect(page.getByTestId('settings-preview')).toBeVisible()
    expect(page.url()).not.toContain('#')
    expect(requested.filter((u) => u.includes('OEFFI'))).toEqual([])
    await page.getByRole('button', { name: 'Zusammenführen' }).click()
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(2)
    // Darstellung direkt auf der Seite, dann alles löschen.
    await page.getByRole('radio', { name: 'Dunkel' }).check()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('radio', { name: 'Hell' }).check()
    await page.getByRole('button', { name: 'Alle Daten auf deinem Gerät löschen' }).click()
    await page.getByRole('button', { name: 'Löschen', exact: true }).click()
    await page.waitForLoadState('load')
    await expect(page.getByTestId('settings-my-lines').getByRole('link')).toHaveCount(0)
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('oeffi:meine')))).toEqual([])
    // Betreiberseite.
    await page.goto(origin + '/wien/betreiber/wiener-linien')
    await expect(page.locator('h1')).toHaveText('Wiener Linien')
    await page.screenshot({ path: `${output}/390-operator.png`, fullPage: true })
    await context.close()
    expect(errors).toEqual([])
    console.log('PASS my lines, settings export/import and operator page')
  }

  // Einbett-Anzeigen (/embed/) und Konfigurator (/einbetten)
  {
    const context = await browser.newContext({ viewport: { width: 640, height: 900 }, locale: 'de-AT' })
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(`embed: ${e.message}`))

    // Framing nur hier erlaubt, und keine Suchtreffer.
    const head = await page.request.get(origin + '/embed/abfahrten/1002?style=tram')
    expect(head.headers()['content-security-policy']).toContain('frame-ancestors *')
    expect(head.headers()['x-robots-tag']).toBe('noindex')
    expect((await page.request.get(origin + '/hilfe')).headers()['content-security-policy'] ?? '').not.toContain('frame-ancestors *')

    for (const theme of ['light', 'dark']) for (const style of ['oeffi', 'modern', 'tram', 'led', 'segment', 'mix', 'epaper']) {
      await page.goto(`${origin}/embed/abfahrten/1002?style=${style}&theme=${theme}&height=auto`)
      await expect(page.locator('h1').first()).toHaveText('QA Umstieg')
      await page.waitForTimeout(300)
      await page.screenshot({ path: `${output}/embed-${style}-${theme}.png`, fullPage: true })
    }
    // Bim- und U-Bahn-Anzeiger mischen keine Linientypen.
    await page.goto(origin + '/embed/abfahrten/1002?style=tram')
    await expect(page.locator('.sr-only li')).toHaveText([/^1 — Bim Ziel/])
    await page.goto(origin + '/embed/abfahrten/1002?style=segment')
    await expect(page.locator('.sr-only li')).toHaveCount(2)
    await expect(page.locator('.sr-only li').first()).toContainText('U1, Gleis')
    // Datenstand in der Fußzeile; fällt die Aktualisierung aus, bleiben die Daten stehen und es wird gewarnt.
    await page.goto(origin + '/embed/abfahrten/1002?style=tram')
    await expect(page.locator('.credit')).toContainText(/Stand \d{2}:\d{2}/)
    await api.fail('/v1/stations/1002/departures')
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect(page.locator('.credit')).toContainText('Aktualisierung fehlgeschlagen')
    await expect(page.locator('.sr-only li')).toHaveText([/^1 — Bim Ziel/])
    await page.screenshot({ path: `${output}/embed-tram-stale.png`, fullPage: true })
    await api.reset()
    // Störungs-iframe (Task 7, ADR-0051): ein Abruf von /v1/overview statt der Seiten
    // von /v1/disruptions; bei gleichem Stand antwortet die API dem Browser mit 304.
    let pagedListCalls = 0
    const onEmbedRequest = (/** @type {import('@playwright/test').Request} */ r) => { if (new URL(r.url()).pathname === '/v1/disruptions') pagedListCalls++ }
    page.on('request', onEmbedRequest)
    api.overviewStatuses.length = 0
    await page.goto(origin + '/embed/stoerungen?style=tram')
    await expect(page.locator('h1').first()).toHaveText('Störungen in Wien')
    await expect.poll(() => api.overviewStatuses.length).toBeGreaterThan(0)
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await expect.poll(() => api.overviewStatuses.length).toBeGreaterThan(1)
    expect(api.overviewStatuses.at(-1)).toBe(304)
    expect(pagedListCalls).toBe(0)
    page.off('request', onEmbedRequest)

    // Konfigurator: Linieneingabe, Prüfung, Fokus, Vorschau-Farbschema.
    await page.setViewportSize({ width: 1280, height: 1000 })
    await page.goto(origin + '/einbetten?station=1002')
    await expect(page.getByText('QA Umstieg', { exact: true })).toBeVisible()
    const lines = page.locator('#embed-lines')
    await lines.click()
    await page.keyboard.type('U1')
    await page.keyboard.press('Enter')
    await page.keyboard.type('1')
    await page.keyboard.press('Enter')
    await expect(page.locator('#embed-lines-status')).toContainText('gültig')
    await expect(page.locator('input[name=style][value=mix]')).toBeChecked()
    await expect(page.locator('input[name=style][value=tram]')).toBeDisabled()
    await page.waitForTimeout(1200)
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('embed-lines')
    await page.keyboard.type('X9')
    await page.keyboard.press('Enter')
    await expect(page.locator('#embed-lines-status')).toContainText('hält nicht in QA Umstieg')
    await expect(page.locator('textarea')).toHaveValue('')
    await page.keyboard.press('Backspace')
    await expect(page.locator('textarea')).toHaveValue(/data-oeffi-embed[\s\S]*embed\.js/)
    // Ungültige Zeilenzahl: Hinweis statt stillem Rückfall auf „auto", kein Code, keine Vorschau.
    await page.locator('#embed-rows').fill('2.5')
    await expect(page.locator('#embed-rows-hint')).toContainText('ganze Zahl')
    await expect(page.locator('textarea')).toHaveValue('')
    await expect(page.locator('.preview-stage iframe')).toHaveCount(0)
    await page.locator('#embed-rows').fill('')
    await expect(page.locator('textarea')).toHaveValue(/data-oeffi-embed/)
    await page.getByRole('button', { name: 'Vorschau hell' }).click()
    await expect.poll(() => page.locator('.preview-stage iframe').getAttribute('src')).toContain('theme=dark')
    await page.screenshot({ path: `${output}/einbetten.png`, fullPage: true })
    await context.close()
    expect(errors).toEqual([])
    console.log('PASS embeds and configurator')
  }

  // Aufgabe 5: Vorlagen, Code ohne Skript, Stand in der Adresse, Landingpage /widgets.
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 }, locale: 'de-AT' })
    const page = await context.newPage()
    page.on('pageerror', e => errors.push(`widgets: ${e.message}`))
    const search = () => new URL(page.url()).searchParams

    await page.goto(origin + '/einbetten?preset=display&station=1002')
    await expect(page.getByText('QA Umstieg', { exact: true })).toBeVisible()
    await expect(page.locator('button[data-preset=display]')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('input[name=code][value=iframe]')).toBeChecked()
    await expect(page.locator('textarea')).toHaveValue(/^<iframe src="[^"]*\/embed\/abfahrten\/1002\?style=mix&amp;theme=dark" [^>]*height:520px;border:0" loading="lazy"><\/iframe>$/)
    // Zurückgeschrieben wird der volle Stand, die Haltestelle bleibt erhalten.
    await expect.poll(() => search().toString()).toBe('station=1002&theme=dark&code=iframe')
    // Eine Änderung hebt die Markierung auf und landet in der Adresse.
    await page.locator('#embed-theme').selectOption('light')
    await expect(page.locator('button[data-preset=display]')).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(() => search().get('theme')).toBe('light')
    await page.locator('input[name=code][value=script]').check({ force: true })
    await expect(page.locator('textarea')).toHaveValue(/height=auto[\s\S]*embed\.js/)
    await expect.poll(() => search().get('code')).toBe(null)
    // Vorlage per Klick: Haltestelle bleibt, Reste werden zurückgesetzt.
    await page.locator('button[data-preset=verein]').click()
    await expect.poll(() => search().toString()).toBe('station=1002&style=oeffi&rows=4')
    await expect(page.locator('#embed-rows')).toHaveValue('4')
    // Neu laden: derselbe Stand.
    await page.reload()
    await expect(page.locator('input[name=style][value=oeffi]')).toBeChecked()
    await expect(page.locator('button[data-preset=verein]')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('button[data-preset=artikel]').click()
    await expect(page.locator('input[name=kind][value=disruptions]')).toBeChecked()
    await expect.poll(() => search().toString()).toBe('kind=disruptions&style=oeffi&theme=light&rows=5')
    await page.screenshot({ path: `${output}/einbetten-preset.png`, fullPage: true })

    // Landingpage: Hero und Galerie live vom „Karlsplatz" (per Name aufgelöst), Links in den Konfigurator.
    await page.goto(origin + '/widgets')
    await expect(page.locator('h1')).toHaveText('Abfahrtsanzeigen für deine Website')
    await expect(page.locator('section.hero iframe')).toHaveAttribute('src', /^\/embed\/abfahrten\/1002\?style=mix&theme=light&height=auto$/)
    await expect(page.locator('#stile li[data-style]')).toHaveCount(9)
    await expect(page.locator('#stile li[data-style=segment] iframe')).toHaveAttribute('src', /style=segment.*rows=3/)
    await expect(page.locator('a[data-preset=hotel]')).toHaveAttribute('href', '/einbetten?station=1002&style=modern&theme=dark&rows=6')
    await expect(page.locator('a[href="/lizenzen#einbettungen"]')).toHaveCount(1)
    // Höhe aus der Anzeige übernommen (postMessage), nicht die Starthöhe.
    await expect.poll(() => page.locator('section.hero iframe').evaluate(el => el.style.height)).not.toBe('520px')
    await page.locator('#stile').scrollIntoViewIfNeeded()
    await page.waitForTimeout(800)
    await page.screenshot({ path: `${output}/widgets.png`, fullPage: true })
    await page.setViewportSize({ width: 390, height: 900 })
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.screenshot({ path: `${output}/widgets-390.png`, fullPage: true })
    await page.locator('a[data-preset=artikel]').click()
    await expect(page.locator('input[name=kind][value=disruptions]')).toBeChecked()
    // Ohne Treffer: Beispieldaten statt einer leeren Seite.
    await api.fail('/v1/stations')
    await page.goto(origin + '/widgets')
    await expect(page.locator('section.hero iframe')).toHaveAttribute('src', /^\/embed\/vorschau\?style=mix/)
    await expect(page.locator('section.hero figcaption')).toContainText('Beispieldaten')
    await api.reset()
    await context.close()
    expect(errors.filter(e => !e.includes('widgets: hero station'))).toEqual([])
    console.log('PASS widgets, presets and config URL')
  }

  {
    // Share-Bilder (og:image) aus dem Upload-Verzeichnis: prüft, dass satori
    // und die resvg-WASM-Datei in den Produktions-node_modules auflösbar sind.
    for (const path of ['/og/stoerung/qa-acute.png', '/og/haltestelle/1002.png']) {
      const res = await fetch(origin + path)
      const body = Buffer.from(await res.arrayBuffer())
      expect(res.status, path).toBe(200)
      expect(res.headers.get('content-type'), path).toBe('image/png')
      expect(body.subarray(1, 4).toString('latin1'), path).toBe('PNG')
      await writeFile(`${output}/og${path.replaceAll('/', '-')}`, body)
    }
    expect((await fetch(origin + '/og/stoerung/gibt-es-nicht.png')).status).toBe(404)
    const html = await (await fetch(origin + '/wien/stoerung/qa-acute')).text()
    expect(html).toMatch(/<meta property="og:image" content="https:\/\/xn--ffi-rna\.at\/og\/stoerung\/qa-acute\.png\?v=/)
    console.log('PASS share images')
  }
} finally {
  await writeFile(`${output}/results.json`, JSON.stringify({ results, errors }, null, 2))
  await browser?.close()
  server?.kill()
  await api.close()
  await rm(deployDir, { recursive: true, force: true })
}
