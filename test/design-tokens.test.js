// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// reine Textprüfung von `src/routes/tokens.css` und
// `src/routes/layout.css`, kein
// echter CSS-Parser nötig (die Dateien haben eine einfache, flache Struktur aus
// zwei Blöcken `:root { ... }` und `.dark { ... }` plus @utility-Regeln).
// Fängt den Fehler ab, ein neues --surface-*/--notice-*-Token nur in einem
// der beiden Themes zu definieren — das Panel-/Kategorie-System aus Phase 1
// wäre dann in genau einem Theme kaputt, ohne dass ein Build das meldet.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildTokens, load } from '../scripts/build-tokens.mjs'
import { materialColors, toRgb } from '../scripts/tokens-kotlin.mjs'

const read = (/** @type {string} */ file) => readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url)), 'utf-8')
const css = read('src/routes/layout.css')
const tokensCss = read('src/routes/tokens.css')

/** Inhalt des Blocks aus tokens.css und layout.css zusammen. @param {string} selector */
const blockFor = (selector) => blockIn(tokensCss, selector) + blockIn(css, selector)

/** Extrahiert den Inhalt des ersten `{...}`-Blocks nach einem Selektor wie
    ":root" oder ".dark" (keine verschachtelten Blöcke in diesen Selektoren,
    ein einfacher Klammer-Scan reicht). @param {string} css @param {string} selector */
function blockIn(css, selector) {
  const start = css.indexOf(`${selector} {`)
  assert.ok(start !== -1, `Selector "${selector}" nicht gefunden`)
  const braceStart = css.indexOf('{', start)
  let depth = 0
  for (let i = braceStart; i < css.length; i++) {
    if (css[i] === '{') depth++
    if (css[i] === '}') {
      depth--
      if (depth === 0) return css.slice(braceStart + 1, i)
    }
  }
  throw new Error(`Kein schließendes "}" für ${selector} gefunden`)
}

/** @param {string} block */
function customPropertyNames(block) {
  return [...block.matchAll(/(--[a-z0-9-]+):/g)].map((m) => m[1])
}

const rootBlock = blockFor(':root')
const darkBlock = blockFor('.dark')
const rootProps = new Set(customPropertyNames(rootBlock))
const darkProps = new Set(customPropertyNames(darkBlock))

test('erzeugte Dateien entsprechen design/tokens (sonst: pnpm tokens)', async () => {
  for (const [file, content] of Object.entries(await buildTokens())) assert.equal(read(file), content, `${file} ist veraltet`)
})

test('tokens.css: hell und dunkel haben dieselben Farben', () => {
  const colors = (/** @type {string} */ selector) => customPropertyNames(blockIn(tokensCss, selector)).filter((p) => p !== '--font-family')
  assert.deepEqual(colors(':root'), colors('.dark'))
})

/** Kontrast nach WCAG. @param {number[]} one @param {number[]} two */
function contrast(one, two) {
  const [dark, light] = [one, two]
    .map((rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)))
    .map(([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b)
    .sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

test('--control-border hebt sich mit mindestens 3:1 von den Flächen ab (WCAG 1.4.11)', () => {
  for (const [theme, block] of [['hell', blockIn(tokensCss, ':root')], ['dunkel', blockIn(tokensCss, '.dark')]]) {
    const value = (/** @type {string} */ name) => toRgb(block.match(new RegExp(`--${name}: ([^;]+);`))?.[1] ?? '')
    for (const surface of ['background', 'muted', 'card', 'popover']) {
      const ratio = contrast(value('control-border'), value(surface))
      assert.ok(ratio >= 3, `${theme}, ${surface}: ${ratio.toFixed(2)}:1`)
    }
  }
})

test('oklch wird wie im Browser nach RGB umgerechnet', () => {
  assert.deepEqual(toRgb('oklch(0.967 0.001 286.375)'), [244, 244, 245])
  assert.deepEqual(toRgb('oklch(14.1% .005 285.823)'), [9, 9, 11])
  assert.throws(() => toRgb('rgba(0, 0, 0, 0.5)'))
})

test('App: Schrift auf jeder Material-3-Fläche erreicht 4,5:1 (WCAG AA)', async () => {
  for (const theme of /** @type {const} */ (['light', 'dark'])) {
    const colors = materialColors(await load(['base.json', 'app/scale.json', 'material.json', `color.${theme}.json`]), theme)
    const pairs = Object.keys(colors).filter((name) => name.startsWith('on-')).map((name) => [name, name.slice(3)])
    const surfaces = Object.keys(colors).filter((name) => name.startsWith('surface-container'))
    pairs.push(['inverse-on-surface', 'inverse-surface'], ['inverse-primary', 'inverse-surface'], ['error', 'error-container'])
    for (const surface of surfaces) pairs.push(['on-surface', surface], ['on-surface-variant', surface])
    assert.ok(pairs.length > 20)
    for (const [text, surface] of pairs) {
      const ratio = contrast(colors[text], colors[surface])
      assert.ok(ratio >= 4.5, `${theme}, ${text} auf ${surface}: ${ratio.toFixed(2)}:1`)
    }
  }
})

test('Farben passen zu jeder Fläche, auf der sie vorkommen', () => {
  const colors = (/** @type {string} */ theme) => /** @type {Record<string, { $value: string }>} */ (JSON.parse(read(`design/tokens/color.${theme}.json`)).color)
  assert.deepEqual(Object.keys(colors('light')), Object.keys(colors('dark')))
  for (const theme of ['light', 'dark']) {
    const value = (/** @type {string} */ name) => toRgb(colors(theme)[name].$value)
    for (const surface of ['background', 'card', 'surface-inset', 'muted']) {
      const texts = ['foreground', 'muted-foreground', 'primary', 'destructive', 'success', 'notice-construction', 'notice-elevator', 'notice-stop-change', 'notice-planned']
      for (const [name, min] of /** @type {[string, number][]} */ ([...texts.map((text) => [text, 4.5]), ['control-border', 3]])) {
        const ratio = contrast(value(name), value(surface))
        assert.ok(ratio >= min, `${theme}, ${name} auf ${surface}: ${ratio.toFixed(2)}:1`)
      }
    }
    for (const tile of Object.keys(colors(theme)).filter((name) => name.startsWith('tile-'))) {
      const ratio = contrast([255, 255, 255], value(tile))
      assert.ok(ratio >= 3, `${theme}, weißes Symbol auf ${tile}: ${ratio.toFixed(2)}:1`)
    }
  }
})

test('scale.json entspricht den Werten in layout.css', () => {
  const scale = JSON.parse(read('design/tokens/scale.json'))
  for (const [key, px] of [['0\\.5', 3], ['1', 5], ['1\\.5', 5], ['2', 8], ['2\\.5', 8], ['3', 13], ['3\\.5', 13], ['5', 21], ['8', 34]]) {
    assert.ok(css.includes(`--spacing-${key}: ${scale.space[px].$value};`), `spacing ${key}`)
  }
  for (const [name, { $value }] of Object.entries(scale.radius).filter(([name]) => !name.startsWith('$'))) {
    assert.ok(css.includes(`--radius-${name}: ${$value};`), `radius ${name}`)
  }
  const pageTitle = css.slice(css.indexOf('@media (min-width: 640px)'))
  const { fontSize: titleSize, fontWeight: titleWeight, letterSpacing: titleSpacing } = scale.text['page-title'].$value
  assert.ok(pageTitle.includes(`font-size: ${titleSize};`), 'page-title ab 640 px')
  // Am Handy steht der Seitentitel in der Größe von heading-lg.
  const small = blockIn(css, '@utility page-title')
  for (const line of [`font-size: ${scale.text['heading-lg'].$value.fontSize};`, `font-weight: ${titleWeight};`, `letter-spacing: ${titleSpacing};`]) assert.ok(small.includes(line), `page-title: ${line}`)
  for (const name of ['section-label', 'eyebrow']) {
    const block = blockIn(css, `@utility ${name}`)
    const { fontSize, fontWeight, letterSpacing } = scale.text[name].$value
    for (const line of [`font-size: ${fontSize};`, `font-weight: ${fontWeight};`, `letter-spacing: ${letterSpacing};`]) assert.ok(block.includes(line), `${name}: ${line}`)
  }
})

test('text-card-title entspricht scale.json', () => {
  const { fontSize, lineHeight } = JSON.parse(read('design/tokens/scale.json')).text['card-title'].$value
  assert.ok(css.includes(`--text-card-title: ${fontSize};`))
  assert.ok(css.includes(`--text-card-title--line-height: ${lineHeight};`))
})

test('Komponenten und Seiten verwenden nur benannte Schriftgrößen', () => {
  const src = fileURLToPath(new URL('../src/', import.meta.url))
  const files = readdirSync(src, { recursive: true, encoding: 'utf-8' }).filter((f) => f.endsWith('.svelte') && !f.replaceAll('\\', '/').startsWith('lib/components/ui/'))
  assert.ok(files.length > 50)
  for (const file of files) assert.doesNotMatch(readFileSync(src + file, 'utf-8'), /\btext-\[[\d.]+(px|rem|em)\]/, file)
})

test('jedes --surface-*-Token aus :root existiert auch in .dark', () => {
  const surfaceTokens = [...rootProps].filter((p) => p.startsWith('--surface-'))
  assert.ok(surfaceTokens.length >= 4, 'erwartet mindestens surface-1/-2/-3/-border')
  for (const token of surfaceTokens) {
    assert.ok(darkProps.has(token), `${token} fehlt in .dark`)
  }
})

test('jedes --notice-*-Token aus :root existiert auch in .dark', () => {
  const noticeTokens = [...rootProps].filter((p) => p.startsWith('--notice-'))
  assert.ok(noticeTokens.length >= 4, 'erwartet mindestens construction/elevator/stop-change/planned')
  for (const token of noticeTokens) {
    assert.ok(darkProps.has(token), `${token} fehlt in .dark`)
  }
})

test('Schatten gibt es in beiden Themes', () => {
  for (const token of ['--elevation-raised', '--elevation-floating']) {
    assert.ok(rootProps.has(token), `${token} fehlt in :root`)
    assert.ok(darkProps.has(token), `${token} fehlt in .dark`)
  }
})

test('--panel-radius existiert in beiden Themes', () => {
  assert.ok(rootProps.has('--panel-radius'))
  assert.ok(darkProps.has('--panel-radius'))
})

test('page-shell-Utility bleibt definiert', () => {
  assert.match(css, /@utility page-shell\s*\{/)
})

test('neue Flächen-/Typo-Utilities sind definiert', () => {
  for (const name of ['panel', 'panel-flush', 'row-hit', 'eyebrow', 'section-label', 'page-title']) {
    assert.match(css, new RegExp(`@utility ${name}\\s*\\{`), `@utility ${name} fehlt`)
  }
})

test('Reduced-Motion-Block bleibt erhalten', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
})

test('Innenabstände und Lücken bleiben in den Stufen des Goldenen Schnitts', () => {
  const offScale = /(?<![\w-])(?:p[xytrbl]?|gap(?:-[xy])?|space-[xy])-(?:4|6|7|10)(?![\w.[])/g
  const found = []
  const src = fileURLToPath(new URL('../src/', import.meta.url))
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf-8' })) {
    if (!file.endsWith('.svelte') || file.replaceAll('\\', '/').startsWith('lib/components/ui/')) continue
    for (const [match] of readFileSync(src + file, 'utf-8').matchAll(offScale)) found.push(`${file}: ${match}`)
  }
  assert.deepEqual(found, [])
})
