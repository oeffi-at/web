#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only
// Screenshot-Abnahme.
//
// Läuft gegen einen ECHTEN Produktions-Build (adapter-node), nicht gegen
// `vite dev` — nur so sind gehashte Assets, der MapLibre-Worker-Pfad
// (docs/BASEMAP.md) und Precompression real. Baut NICHT selbst: `pnpm build`
// braucht PUBLIC_API_BASE und dauert, ein versehentlicher Rebuild mitten in
// einer Abnahme wäre überraschend. Erwartet einen fertigen build/-Ordner und
// bricht mit einer klaren Anleitung ab, wenn er fehlt.
//
// Aufruf:
//   PUBLIC_API_BASE=https://api.wien.oeffi.at pnpm build
//   node scripts/screenshots.mjs [--disruption-id=<id>] [--station-id=<id>]
//
// Fehlende IDs werden best-effort live nachgeschlagen: die erste aktive
// Meldung aus /v1/disruptions bzw. eine Suche nach "Praterstern" — demselben
// Beispielnamen, den abfahrtsmonitor/+page.svelte selbst als Vorschlag zeigt
// (EXAMPLE_CANDIDATE_NAMES). Schlägt auch das fehl, wird nur die betroffene
// Seite übersprungen, nicht die ganze Abnahme abgebrochen — derselbe
// "ein Backend-Ausfall reißt nicht alles mit"-Grundsatz wie beim Rest der App
// (siehe z. B. sitemap-news.xml, das bei fehlendem Backend leer statt kaputt
// ausliefert).
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { OPERATOR_ENV } from './fixtures/operator-env.mjs'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const PORT = 4173
const ORIGIN = `http://localhost:${PORT}`
const OUT_DIR = path.join(ROOT, 'screenshots')
const EXAMPLE_STATION_NAME = 'Praterstern'

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
}
const THEMES = /** @type {const} */ (['light', 'dark'])

/** .env von Hand geparst statt mit dotenv: nur ein einzelner bekannter
    Schlüssel wird gebraucht, eine zusätzliche Abhängigkeit lohnt sich nicht.
    @param {string} key */
function readEnvValue(key) {
  try {
    const content = readFileSync(path.join(ROOT, '.env'), 'utf-8')
    const line = content.split('\n').find((l) => l.trim().startsWith(`${key}=`))
    return line ? line.slice(line.indexOf('=') + 1).trim() : undefined
  } catch {
    return undefined
  }
}

function parseArgs() {
  /** @type {Record<string, string | true>} */
  const args = {}
  for (const arg of process.argv.slice(2)) {
    const [key, value] = arg.replace(/^--/, '').split('=')
    args[key] = value ?? true
  }
  return args
}

/** @param {string | undefined} apiBase */
async function findDisruptionId(apiBase) {
  if (!apiBase) return null
  try {
    const res = await fetch(`${apiBase}/v1/disruptions?status=active&per_page=1`)
    if (!res.ok) return null
    const body = await res.json()
    return body?.data?.[0]?.id ?? null
  } catch {
    return null
  }
}

/** @param {string | undefined} apiBase */
async function findStationId(apiBase) {
  if (!apiBase) return null
  try {
    const res = await fetch(`${apiBase}/v1/stations?q=${encodeURIComponent(EXAMPLE_STATION_NAME)}`)
    if (!res.ok) return null
    const body = await res.json()
    return body?.data?.[0]?.id ?? null
  } catch {
    return null
  }
}

/**
 * oeffi-api erlaubt CORS nur von der echten Produktions-Origin
 * (wien.öffi.at) — `localhost` sieht hier nie ein Access-Control-Allow-Origin
 * und jeder Browser-`fetch()` scheitert. Betrifft nicht die SSR-Antwort
 * (Node-zu-Node, kein CORS), aber `+page.ts` lädt bewusst mit `load`s
 * eigenem, nicht getracktem `fetch` (siehe Kommentar dort) und wird darum
 * nach der Hydrierung im Browser ein zweites Mal client-seitig aufgerufen —
 * das schlägt lokal fehl und ersetzt die bereits korrekt gerenderte Seite
 * durch eine Fehlerseite, obwohl in Produktion (gleiche Origin) alles
 * funktioniert. Statt das App-Verhalten für den Test zu verbiegen, wird hier
 * nur die Transportschicht repariert: Anfragen an die API werden serverseitig
 * (ohne CORS) weitergereicht und die Antwort mit einem offenen
 * Access-Control-Allow-Origin zurückgegeben — echte Daten, nur ohne die
 * lokale Origin-Einschränkung.
 * @param {import('@playwright/test').BrowserContext} context
 * @param {string | undefined} apiBase
 */
async function bypassApiCors(context, apiBase) {
  if (!apiBase) return
  await context.route(`${apiBase}/**`, async (route) => {
    try {
      const req = route.request()
      const upstream = await fetch(req.url(), {
        method: req.method(),
        headers: { accept: 'application/json' },
        body: ['GET', 'HEAD'].includes(req.method()) ? undefined : (req.postDataBuffer() ?? undefined),
      })
      const body = Buffer.from(await upstream.arrayBuffer())
      const headers = Object.fromEntries(upstream.headers.entries())
      delete headers['content-encoding']
      delete headers['content-length']
      headers['access-control-allow-origin'] = '*'
      await route.fulfill({ status: upstream.status, headers, body })
    } catch {
      await route.continue()
    }
  })
}

/** @param {string} url @param {number} timeoutMs */
async function waitForServer(url, timeoutMs = 30_000) {
  const start = Date.now()
  for (;;) {
    try {
      const res = await fetch(url)
      if (res.status < 500) return
    } catch {
      // noch nicht bereit
    }
    if (Date.now() - start > timeoutMs) {
      throw new Error(`Server unter ${url} antwortete nicht innerhalb von ${timeoutMs}ms`)
    }
    await sleep(300)
  }
}

async function main() {
  const buildHandler = path.join(ROOT, 'build', 'handler.js')
  if (!existsSync(buildHandler)) {
    console.error('build/ fehlt. Zuerst PUBLIC_API_BASE=<...> pnpm build ausführen, dann erneut aufrufen.')
    process.exit(1)
  }

  const args = parseArgs()
  const apiBase = readEnvValue('PUBLIC_API_BASE')
  const disruptionId = /** @type {string | null} */ (args['disruption-id'] ?? (await findDisruptionId(apiBase)))
  const stationId = /** @type {string | null} */ (args['station-id'] ?? (await findStationId(apiBase)))

  if (!disruptionId) console.warn('Keine Störungs-ID gefunden/angegeben — Störungsdetail-Screenshots werden übersprungen.')
  if (!stationId) console.warn('Keine Stations-ID gefunden/angegeben — Abfahrtsmonitor-Screenshot wird übersprungen.')

  const pages = [
    { name: 'home', path: '/' },
    { name: 'home-filtered', path: '/?types=construction' },
    ...(disruptionId
      ? [
          { name: 'disruption', path: `/stoerung/${disruptionId}` },
          { name: 'disruption-map', path: `/stoerung/${disruptionId}`, openMap: true },
        ]
      : []),
    ...(stationId ? [{ name: 'monitor', path: `/abfahrtsmonitor?station=${stationId}` }] : []),
    { name: 'line', path: '/linie/u1' },
    { name: 'archive', path: '/archiv' },
  ]

  mkdirSync(OUT_DIR, { recursive: true })

  console.log(`Starte Produktions-Server auf ${ORIGIN} …`)
  const server = spawn('node', ['server.js'], {
    cwd: ROOT,
    env: { ...OPERATOR_ENV, ...process.env, PORT: String(PORT), MAINTENANCE_MODE: 'false' },
    stdio: 'pipe',
  })
  server.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`))
  server.stderr.on('data', (d) => process.stderr.write(`[server] ${d}`))

  let exitCode = 0
  try {
    await waitForServer(`${ORIGIN}/`)

    const browser = await chromium.launch()
    let shotCount = 0
    /** @type {string[]} */
    const issues = []

    for (const theme of THEMES) {
      for (const [viewportName, viewport] of Object.entries(VIEWPORTS)) {
        const context = await browser.newContext({ viewport, colorScheme: theme })
        await bypassApiCors(context, apiBase)
        const page = await context.newPage()

        page.on('console', (msg) => {
          if (msg.type() === 'error') issues.push(`[${theme}/${viewportName}] console.error: ${msg.text()}`)
        })
        page.on('response', (res) => {
          if (res.status() >= 400) issues.push(`[${theme}/${viewportName}] ${res.status()} ${res.url()}`)
        })

        for (const p of pages) {
          try {
            // Kleine Pause vor jeder Navigation: die WL-Live-API ist pro IP
            // rate-limitiert (siehe abfahrtsmonitor/+page.svelte-Kommentar zu
            // REFRESH_INTERVAL_MS). 28 Seitenaufrufe in dichter Folge haben
            // beim ersten Testlauf echte 503 disruption_fetch_failed auf der
            // Störungsdetailseite ausgelöst — kein App-Fehler, sondern
            // Kontingent, das dieses Skript selbst verbraucht hat.
            await sleep(500)
            await page.goto(`${ORIGIN}${p.path}`, { waitUntil: 'networkidle', timeout: 20_000 })
            if (p.openMap) {
              const mapButton = page.getByRole('button', { name: /karte/i }).first()
              if ((await mapButton.count()) > 0) {
                await mapButton.click()
                await page.waitForTimeout(1500) // MapLibre-Chunk + erstes Tile-Rendering
              }
            }
            const dir = path.join(OUT_DIR, theme, viewportName)
            mkdirSync(dir, { recursive: true })
            await page.screenshot({ path: path.join(dir, `${p.name}.png`), fullPage: true })
            shotCount++
          } catch (e) {
            issues.push(`[${theme}/${viewportName}] ${p.name}: ${/** @type {Error} */ (e).message}`)
          }
        }
        await context.close()
      }
    }

    await browser.close()

    console.log(`\n${shotCount} Screenshots unter ${OUT_DIR}/`)
    if (issues.length > 0) {
      console.warn(`\n${issues.length} Auffälligkeit(en):`)
      for (const issue of issues) console.warn(`  - ${issue}`)
      exitCode = 1
    }
  } finally {
    server.kill()
  }

  process.exit(exitCode)
}

main()
