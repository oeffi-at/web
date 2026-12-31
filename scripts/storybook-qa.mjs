// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Prüft jede Story aus storybook-static/ in hell und dunkel: Sie rendert ohne
 * Fehler, axe findet keine Verstöße (WCAG 2.2 AA). Ausnahmen stehen in der
 * Story unter `parameters.a11y.options.rules`, mit Begründung.
 *
 * Usage: pnpm test:storybook   baut Storybook und prüft
 * Bilder liegen danach unter screenshots/storybook/.
 */
import { chromium } from '@playwright/test'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const site = path.join(root, 'storybook-static')
const output = path.join(root, 'screenshots/storybook')
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js')
/** @type {Record<string, string>} */
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }

const server = createServer(async (req, res) => {
  const file = path.join(site, decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname))
  const body = file.startsWith(site + path.sep) ? await readFile(file).catch(() => null) : null
  res.writeHead(body ? 200 : 404, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body)
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(undefined)))
const address = server.address()
const origin = `http://127.0.0.1:${typeof address === 'object' ? address?.port : ''}`

/** @type {{ entries: Record<string, { id: string, type: string }> }} */
const index = JSON.parse(await readFile(path.join(site, 'index.json'), 'utf-8'))
const stories = Object.values(index.entries).filter((entry) => entry.type === 'story')
if (stories.length === 0) throw new Error('Keine Stories gefunden')

await mkdir(output, { recursive: true })
const browser = await chromium.launch()
/** @type {string[]} */
const problems = []
for (const theme of ['light', 'dark']) {
  await Promise.all(stories.map(async ({ id }) => {
    const page = await browser.newPage({ viewport: { width: 1024, height: 768 } })
    page.on('pageerror', (error) => problems.push(`${id} (${theme}): ${error.message}`))
    try {
      // a11y.manual: Sonst prüft das Storybook-Addon die Story selbst mit axe, und zwei
      // gleichzeitige Läufe auf einer Seite brechen ab („Axe is already running“).
      await page.goto(`${origin}/iframe.html?viewMode=story&id=${id}&globals=theme:${theme};a11y.manual:!true`)
      await page.locator('body.sb-show-main #storybook-root > *').first().waitFor()
      await page.evaluate(() => document.fonts.ready)
      if ((await page.locator('html.dark').count() === 1) !== (theme === 'dark')) problems.push(`${id}: Theme ${theme} nicht aktiv`)
      await page.screenshot({ path: path.join(output, `${id}-${theme}.png`) })
      await page.addScriptTag({ path: axe })
      const violations = await page.evaluate(async () => {
        const w = /** @type {any} */ (window)
        const story = w.__STORYBOOK_PREVIEW__.currentRender.story
        const result = await w.axe.run('#storybook-root', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], rules: story.parameters.a11y?.options?.rules ?? {} })
        return result.violations.map((/** @type {any} */ v) => `${v.id}: ${v.nodes.map((/** @type {any} */ n) => `${n.target} ${n.any[0]?.message ?? ''}`).join('; ')}`)
      })
      problems.push(...violations.map((/** @type {string} */ v) => `${id} (${theme}) ${v}`))
    } catch (error) {
      problems.push(`${id} (${theme}): ${error instanceof Error ? error.message : error}`)
    } finally {
      await page.close()
    }
  }))
}
await browser.close()
server.close()

if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`PASS ${stories.length} Stories in hell und dunkel`)
