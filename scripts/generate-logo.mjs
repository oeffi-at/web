#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only
// Generates the web logo assets from docs/logo-paket/ (the
// editable Inkscape source) — converts the "wien"/"öffi.at" <text> elements
// to <path> (browsers must not depend on Inter being loaded/available to
// render the wordmark correctly, and a favicon is rasterized, where text
// elements don't survive at all), produces light + dark variants, and
// rasterizes the square app-icon variant already present in the same
// source file into every favicon/touch-icon size static/ currently serves.
//
// Re-run this script whenever docs/logo-paket/*.svg changes:
//   node scripts/generate-logo.mjs
//
// Why a static font instance instead of the bundled variable font directly:
// opentype.js (2.x) does not interpolate variable-font axes — it always
// reads the font's default master, which for this Inter file is Weight 400
// (Regular), not the 800 (ExtraBold/"Ultra-Bold") the source SVG specifies.
// `pnpm run generate-logo` instances a static ExtraBold (wght=800, opsz=32
// — matching a large display-size use) via fonttools (Python) first; see
// the `instance-font` step below. opentype.js's own text-shaping path
// (font.getPath(string, …)) also throws on one of this font's OpenType
// substitution lookups it doesn't implement — per-glyph layout via
// font.charToGlyph() (a plain cmap lookup, no GSUB feature processing)
// sidesteps that entirely, which is all a plain wordmark with no ligatures
// needs anyway.

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import * as opentype from 'opentype.js/dist/opentype.mjs'
import sharp from 'sharp'
import pngToIco from 'png-to-ico'
import { optimize } from 'svgo'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const logoDir = path.join(root, 'docs', 'logo-paket')
const staticDir = path.join(root, 'static')
const tmpDir = path.join(root, '.logo-build-tmp')
mkdirSync(tmpDir, { recursive: true })

const SOURCE_SVG = path.join(logoDir, 'wien-oeffiat-logo-wappen-editierbar.svg')
const VARIABLE_FONT = path.join(logoDir, 'fonts', 'Inter-VariableFont_opsz,wght.ttf')
const STATIC_FONT = path.join(tmpDir, 'Inter-ExtraBold-static.ttf')

const RED = '#e60012'
const ANTHRACITE = '#20272d'

// ── 1. Instance a static ExtraBold (800) master from the variable font ──
console.log('Instancing static Inter ExtraBold (wght=800, opsz=32)…')
execFileSync(
  'python3',
  [
    '-m',
    'fontTools.varLib.instancer',
    VARIABLE_FONT,
    'wght=800',
    'opsz=32',
    '-o',
    STATIC_FONT,
  ],
  { stdio: 'inherit' },
)

const font = opentype.parse(
  (() => {
    const buf = readFileSync(STATIC_FONT)
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
  })(),
)

/**
 * Per-glyph layout (see module doc for why not font.getPath(string, …)):
 * walks each character, places its glyph outline at the current pen
 * position, and advances by the glyph's own width plus the SVG
 * letter-spacing value (same semantics as CSS/SVG `letter-spacing`,
 * applied after every glyph including the last — harmless here since
 * nothing follows).
 */
function layoutText(text, x, y, fontSize, letterSpacing) {
  const combined = new opentype.Path()
  let penX = x
  for (const char of text) {
    const glyph = font.charToGlyph(char)
    const glyphPath = glyph.getPath(penX, y, fontSize)
    combined.extend(glyphPath)
    penX += (glyph.advanceWidth / font.unitsPerEm) * fontSize + letterSpacing
  }
  return combined
}

// ── 2. Build the wordmark path data ──
// No GPOS kerning-pair adjustment (per-glyph layout deliberately skips the
// shaping engine, see module doc) — the naive per-glyph advance renders very
// slightly wider than Inkscape's own kerned text did, so "öffi.at" no
// longer quite fits the source file's 800px-wide canvas at its original
// size. The source stays untouched; only this generated output's canvas is
// widened enough to fit, based on the real measured bounding box, rather
// than guessing a fixed margin.
const wien = layoutText('wien', 389.91031, 132.30482, 112, -5)
// Lage von „öffi.at“ in der Vorlage: x, Grundlinie y, Schriftgröße, Zeichenabstand.
const OEFFI_AT = { x: 331, y: 250, size: 184, spacing: -8 }
// Höhe der Zeichenfläche der Vorlage (viewBox 0 0 800 285); das Symbol steht darin mittig.
const CANVAS_HEIGHT = 285
const oeffiAt = layoutText('öffi.at', OEFFI_AT.x, OEFFI_AT.y, OEFFI_AT.size, OEFFI_AT.spacing)
const wienPath = wien.toPathData(3)
const oeffiAtPath = oeffiAt.toPathData(3)
const oeffiAtBox = oeffiAt.getBoundingBox()
const oeffiAtCenteredPath = layoutText(
  'öffi.at',
  OEFFI_AT.x,
  OEFFI_AT.y + (CANVAS_HEIGHT / 2 - (oeffiAtBox.y1 + oeffiAtBox.y2) / 2),
  OEFFI_AT.size,
  OEFFI_AT.spacing,
).toPathData(3)

const canvasWidth = Math.ceil(Math.max(800, oeffiAtBox.x2 + 10))
console.log(
  'Generated path data for "wien" (%d chars) and "öffi.at" (%d chars); canvas width %d.',
  wienPath.length,
  oeffiAtPath.length,
  canvasWidth,
)

// ── 3. Splice the paths into the source SVG in place of the <text> elements ──
const sourceSvg = readFileSync(SOURCE_SVG, 'utf-8')

function replaceTextWithPath(svg, textId, fill, d) {
  const re = new RegExp(`<text[^>]*id="${textId}"[^>]*>[^<]*</text>`, 's')
  if (!re.test(svg)) {
    throw new Error(`Could not find <text id="${textId}"> in source SVG`)
  }
  return svg.replace(re, `<path d="${d}" fill="${fill}" id="${textId}" aria-hidden="true" />`)
}

// Swaps just one element's own fill="…" by its id — used for the icon parts
// (rect4 window frame, circle5/circle6 headlights) that must move in the
// OPPOSITE direction of the blanket anthracite→white dark-mode flip below,
// see buildWordmark's dark-mode branch for why. Attribute order in the
// source isn't guaranteed (fill precedes id here, but that's incidental),
// so this matches the whole self-closing tag first (any element name) and
// rewrites fill= only within that substring.
function replaceFillById(svg, id, newFill) {
  const tagRe = new RegExp(`<[a-z]+\\b[^>]*\\bid="${id}"[^>]*/>`)
  const match = svg.match(tagRe)
  if (!match) {
    throw new Error(`Could not find element id="${id}" in source SVG`)
  }
  const replacedTag = match[0].replace(/\bfill="[^"]*"/, `fill="${newFill}"`)
  return svg.replace(tagRe, replacedTag)
}

// The source document's square app-icon variant ("page 2" in Inkscape) is a
// second, unrelated group (g8-6) sitting at a large y-offset — outside the
// wordmark's own viewBox, so invisible when rendered, but still literal
// markup that would otherwise ship to every browser on every page. Cut it
// here rather than relying on the viewBox to hide it.
const APP_ICON_GROUP_RE = /<g\s+transform="matrix\(0\.92789219[\s\S]*?<\/g>\s*<\/g>\s*/

// Gruppe „wien“ (g23): Stadtwappen (g20) und das Wort „wien“ (text8). Die
// neutrale Fassung für allgemeine Seiten und die Stadtauswahl (Plan „Mehrere
// Städte“, docs/STAEDTE.md) lässt sie weg; eine weitere Stadt ersetzt sie
// später durch ihr Wappen und ihren Namen.
const CITY_GROUP_RE = /<g\b[^>]*id="g23"[\s\S]*?<\/g>[\s\S]*?<\/g>\s*/

/**
 * `city: 'wien'` erzeugt die Wortmarke mit Wappen und Stadtname, `city: null`
 * die neutrale Fassung ohne beides.
 */
function buildWordmark({ oeffiAtFill, iconFill, city = 'wien' }) {
  let svg = sourceSvg
  svg = svg.replace(APP_ICON_GROUP_RE, '')
  if (city === null) {
    if (!CITY_GROUP_RE.test(svg)) throw new Error('Could not find the city group (g23) in source SVG')
    svg = svg.replace(CITY_GROUP_RE, '')
    // Der Ausdruck erwartet genau eine Gruppe (Wappen) in der Stadtgruppe.
    // Ändert sich die Verschachtelung der Vorlage, bliebe ein loses </g> zurück.
    if ((svg.match(/<g\b/g) ?? []).length !== (svg.match(/<\/g>/g) ?? []).length) {
      throw new Error('City group (g23) has an unexpected structure; adjust CITY_GROUP_RE')
    }
    // Ohne die Zeile „wien“ darüber stünde „öffi.at“ zu tief neben dem
    // Symbol: auf die Mitte der Zeichenfläche (= Mitte des Symbols) setzen.
    svg = replaceTextWithPath(svg, 'text13', oeffiAtFill, oeffiAtCenteredPath)
  } else {
    svg = replaceTextWithPath(svg, 'text8', RED, wienPath)
    svg = replaceTextWithPath(svg, 'text13', oeffiAtFill, oeffiAtPath)
  }
  if (iconFill) {
    // Dark mode: every anthracite icon part (tram body, pantograph, rails,
    // window mullion/rect5) becomes light — otherwise it's invisible against
    // a dark page background. Red is left untouched. A blanket flip alone
    // washes out every part of the icon that was already white in the light
    // source, though: rect4 (window frame) and rect5 (inner pane, anthracite
    // → flipped to white by the line below) would both end up white, and
    // circle5/circle6 (headlights) were already white — all four merge into
    // the now-white body with no detail left at all. Those parts are
    // therefore flipped the OTHER way (white → anthracite) so they keep
    // reading against the now-light body, mirroring the light-mode
    // composition (dark body / light details) instead of erasing it
    // (an all-white tram looked broken).
    svg = svg.replaceAll(new RegExp(ANTHRACITE, 'gi'), iconFill)
    for (const id of ['rect4', 'circle5', 'circle6']) {
      svg = replaceFillById(svg, id, ANTHRACITE)
    }
  }
  // Width widened to canvasWidth (see comment above); no explicit viewBox
  // existed in the source (width/height doubled as the implicit one), so
  // one is added here instead of just changing width/height.
  svg = svg.replace(
    /width="800"\s+height="285"\s+viewBox="0 0 800 285"/,
    `width="${canvasWidth}" height="285" viewBox="0 0 ${canvasWidth} 285"`,
  )
  return svg
}

// Strips Inkscape/Sodipodi editor metadata (namedview, guides, page
// definitions, editor-only attributes) and dead defs, and drops the
// hand-written SVG comments — none of it renders, all of it ships bytes to
// every visitor. The editable source in docs/logo-paket/ is untouched;
// only this generated web asset is minified.
function minifySvg(svg) {
  const result = optimize(svg, {
    // preset-default no longer removes the viewBox itself (SVGO 4) — good,
    // it must stay: it's what makes width/height (dropped below) optional.
    plugins: [
      'preset-default',
      // Not removeXMLNS: these files are saved standalone and loaded via
      // <img src>/favicon <link>, not inlined into the page — they need
      // their own xmlns to render as documents in their own right.
      'removeDimensions',
      { name: 'removeAttrs', params: { attrs: '(inkscape|sodipodi):.*' } },
    ],
  })
  return result.data
}

const lightSvg = minifySvg(buildWordmark({ oeffiAtFill: ANTHRACITE, iconFill: null }))
const darkSvg = minifySvg(buildWordmark({ oeffiAtFill: '#ffffff', iconFill: '#ffffff' }))

const logoOutDir = path.join(root, 'src', 'lib', 'assets')
mkdirSync(logoOutDir, { recursive: true })
writeFileSync(path.join(logoOutDir, 'logo-wordmark-light.svg'), lightSvg)
writeFileSync(path.join(logoOutDir, 'logo-wordmark-dark.svg'), darkSvg)
const neutralLightSvg = minifySvg(buildWordmark({ oeffiAtFill: ANTHRACITE, iconFill: null, city: null }))
const neutralDarkSvg = minifySvg(buildWordmark({ oeffiAtFill: '#ffffff', iconFill: '#ffffff', city: null }))
writeFileSync(path.join(logoOutDir, 'logo-wordmark-neutral-light.svg'), neutralLightSvg)
writeFileSync(path.join(logoOutDir, 'logo-wordmark-neutral-dark.svg'), neutralDarkSvg)
console.log('Wrote src/lib/assets/logo-wordmark-neutral-{light,dark}.svg (%d + %d bytes)', neutralLightSvg.length, neutralDarkSvg.length)
console.log(
  'Wrote src/lib/assets/logo-wordmark-{light,dark}.svg (%d + %d bytes)',
  lightSvg.length,
  darkSvg.length,
)

// ── 4. Extract the square app-icon variant for favicons/touch-icons ──
// rect24 + g8-6 already share one coordinate frame in the source file
// (rect24 untransformed, g8-6's own matrix transform maps its local path
// coordinates onto the same area) — copying both verbatim into a fresh
// document with a matching viewBox reproduces the icon with no coordinate
// math of my own.
const rectMatch = sourceSvg.match(/<rect[^>]*id="rect24"[\s\S]*?\/>/)
const iconGroupMatch = sourceSvg.match(/<g\s+transform="matrix\(0\.92789219[\s\S]*?<\/g>\s*<\/g>/)
if (!rectMatch || !iconGroupMatch) {
  throw new Error('Could not find the app-icon source elements (rect24 / g8-6)')
}
const appIconSvgRaw = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" viewBox="-12.84219 419.51154 300 300">
  ${rectMatch[0]}
  ${iconGroupMatch[0]}
</svg>
`
const appIconSvg = minifySvg(appIconSvgRaw)
const appIconPath = path.join(tmpDir, 'app-icon.svg')
writeFileSync(appIconPath, appIconSvg)
writeFileSync(path.join(staticDir, 'favicon.svg'), appIconSvg)
console.log('Wrote static/favicon.svg (%d bytes)', appIconSvg.length)

// ── 5. Rasterize every PNG size static/ currently serves ──
const PNG_TARGETS = [
  'favicon-16x16.png',
  'favicon-32x32.png',
  // apple-touch-icon*.png (randlos) und die maskierbaren Manifest-Icons
  // erzeugt generate-app-icons.mjs, siehe Schritt 7.
  'android-icon-48x48.png',
  'android-icon-72x72.png',
  'android-icon-96x96.png',
  'android-icon-144x144.png',
  'android-icon-192x192.png',
  'android-icon-512x512.png',
  'android-chrome-192x192.png',
  'android-chrome-512x512.png',
  'mstile-70x70.png',
  'mstile-144x144.png',
  'mstile-150x150.png',
  'mstile-310x310.png',
]

function sizeFromFilename(name) {
  const m = name.match(/(\d+)x\d+/)
  if (!m) throw new Error(`PNG_TARGETS: Größe fehlt im Dateinamen ${name} (erwartet z. B. 32x32)`)
  return Number(m[1])
}

console.log('Rasterizing %d PNG sizes…', PNG_TARGETS.length)
for (const filename of PNG_TARGETS) {
  const size = sizeFromFilename(filename)
  await sharp(appIconPath).resize(size, size).png().toFile(path.join(staticDir, filename))
}

// ── 6. Bundle favicon.ico from three small sizes ──
const icoBuffer = await pngToIco([
  path.join(staticDir, 'favicon-16x16.png'),
  path.join(staticDir, 'favicon-32x32.png'),
  path.join(staticDir, 'android-icon-48x48.png'),
])
writeFileSync(path.join(staticDir, 'favicon.ico'), icoBuffer)
console.log('Wrote static/favicon.ico')

// ── 7. Homescreen icons (apple-touch, maskable) from static/favicon.svg ──
const { generateAppIcons } = await import('./generate-app-icons.mjs')
await generateAppIcons()

console.log('Done.')
