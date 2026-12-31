// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Erzeugt src/lib/embed/u3Segments.ts aus den Quell-SVGs von WU3 Segments
 * (Gábor Heja and contributors, SIL Open Font License 1.1,
 * https://github.com/gheja/wu3-segments).
 *
 * Usage: node scripts/build-u3-segments.mjs <pfad-zum-wu3-segments-checkout>
 *
 * Jede Zeichen-SVG besteht aus einer Teilmenge derselben 84 Segmente wie
 * `src/characters/base_v0.2.svg`. Das Skript misst alle Pfade im Browser
 * (getBBox), ordnet jedes Zeichensegment dem passenden Grundsegment zu und
 * schreibt die Grundsegmente einmal plus je Zeichen die Liste der
 * beleuchteten Segmente — statt ~400 kB Pfaddaten rund 15 kB.
 * Von mehreren Versionen eines Zeichens gewinnt die höchste.
 *
 * Die Ableitung heißt „öffi Segments": Die OFL verlangt für veränderte
 * Fassungen keinen anderen Namen, solange kein Reserved Font Name erklärt
 * ist (WU3 Segments erklärt keinen) — der eigene Name trennt die Ableitung
 * trotzdem sauber vom Original. Lizenztext: static/licenses/OFL-oeffi-segments.txt.
 */
import { chromium } from '@playwright/test'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const source = process.argv[2]
if (!source) {
  console.error('Usage: node scripts/build-u3-segments.mjs <wu3-segments-checkout>')
  process.exit(1)
}
const dir = path.join(source, 'src/characters')
const BASE = 'base_v0.2.svg'
const revision = execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()

/** @param {string} v */
const version = (v) => v.replace(/^v/, '').split('.').map(Number)
/** @param {number[]} a @param {number[]} b */
const newer = (a, b) => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0)
  return false
}

/** @type {Map<string, { file: string, version: string, flags: string[] }>} */
const chosen = new Map()
for (const file of readdirSync(dir)) {
  if (!file.endsWith('.svg') || file.startsWith('base_')) continue
  const [name, v, ...flags] = file.replace(/\.svg$/, '').split('#')
  const char = name.startsWith('U+') ? String.fromCodePoint(parseInt(name.slice(2), 16)) : name
  const current = chosen.get(char)
  if (!current || newer(version(v), version(current.version))) chosen.set(char, { file, version: v, flags })
}

const browser = await chromium.launch()
const page = await browser.newPage()
/** @param {string} file */
async function measure(file) {
  await page.setContent(readFileSync(path.join(dir, file), 'utf8'))
  return page.evaluate(() =>
    [...document.querySelectorAll('path')].map((p) => {
      const b = p.getBBox()
      return { x: b.x, y: b.y, w: b.width, h: b.height, d: p.getAttribute('d') ?? '' }
    }),
  )
}

const measured = await measure(BASE)
// base_v0.2.svg enthält einzelne Segmente doppelt (übereinander): zusammenführen.
/** @type {typeof measured} */
const base = []
/** @type {number[]} Index in `measured` → Index in `base` */
const canonical = measured.map((seg) => {
  const i = base.findIndex((b) => Math.abs(b.x - seg.x) + Math.abs(b.y - seg.y) + Math.abs(b.w - seg.w) + Math.abs(b.h - seg.h) < 0.05)
  if (i >= 0) return i
  base.push(seg)
  return base.length - 1
})
/** @type {Record<string, number[]>} */
const glyphs = {}
const notes = []
for (const [char, info] of [...chosen].sort(([a], [b]) => a.localeCompare(b))) {
  const lit = new Set()
  for (const seg of await measure(info.file)) {
    let best = -1
    let distance = Infinity
    measured.forEach((b, i) => {
      const d =
        Math.hypot(b.x + b.w / 2 - (seg.x + seg.w / 2), b.y + b.h / 2 - (seg.y + seg.h / 2)) +
        Math.abs(b.w - seg.w) +
        Math.abs(b.h - seg.h)
      if (d < distance) {
        distance = d
        best = i
      }
    })
    if (distance > 0.5) throw new Error(`${info.file}: Segment ohne Gegenstück in ${BASE} (Abstand ${distance.toFixed(2)})`)
    lit.add(canonical[best])
  }
  glyphs[char] = [...lit].sort((a, b) => a - b)
  if (info.flags.length > 0) notes.push(`${char} (${info.flags.join(', ')})`)
}
await browser.close()

if (canonical.some((c, i) => c !== i)) console.log(`${measured.length - base.length} doppelte Segmente in ${BASE} zusammengeführt`)
const xs = base.flatMap((b) => [b.x, b.x + b.w])
const ys = base.flatMap((b) => [b.y, b.y + b.h])
const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }
/** Text aus der Quelle (Dateinamen) sicher in einen Blockkommentar schreiben: nie ein „*\/". */
const commentSafe = (/** @type {string} */ text) => text.replaceAll('*/', '* /')
const round = (/** @type {number} */ n) => Math.round(n * 100) / 100
/** Zahlen im Pfad auf zwei Nachkommastellen — die Abweichung liegt weit unter einem Bildschirmpixel. */
const compact = (/** @type {string} */ d) =>
  d.replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, (n) => String(round(Number(n)))).replace(/\s+/g, ' ').trim()

const out = `/**
 * öffi Segments — Segmentgeometrie der Anzeiger „U-Bahn alt" (Stil \`segment\`).
 *
 * Abgeleitet von WU3 Segments, Copyright (c) 2024, Gabor Heja and
 * contributors (https://github.com/gheja/wu3-segments), lizenziert unter der
 * SIL Open Font License 1.1 (https://openfontlicense.org). Diese Ableitung
 * steht unter derselben Lizenz; Lizenztext: static/licenses/OFL-oeffi-segments.txt.
 *
 * Erzeugt von scripts/build-u3-segments.mjs aus Revision ${revision} —
 * nicht von Hand bearbeiten. Änderungen: nur die Grundsegmente plus je
 * Zeichen die beleuchteten Segmente, Zahlen auf 2 Nachkommastellen gerundet.
 *
 * Laut Autor teils Schätzungen (nicht vom Original abgelesen):
 * ${commentSafe(notes.join(', '))}.
 */

/** Umrandung aller Segmente in den Koordinaten der Pfade. */
export const U3_BOX = { x: ${round(box.x)}, y: ${round(box.y)}, w: ${round(box.w)}, h: ${round(box.h)} } as const

/** Alle ${base.length} Segmente eines Zeichenfelds als SVG-Pfad. */
export const U3_SEGMENTS: readonly string[] = [
${base.map((b) => `  ${JSON.stringify(compact(b.d))},`).join('\n')}
]

/** Beleuchtete Segmente (Indizes in U3_SEGMENTS) je Zeichen; Großbuchstaben, Ziffern, Satzzeichen, ÄÖÜß. */
export const U3_GLYPHS: Readonly<Record<string, readonly number[]>> = {
${Object.entries(glyphs).map(([c, l]) => `  ${JSON.stringify(c)}: [${l.join(', ')}],`).join('\n')}
}
`
writeFileSync(path.join(root, 'src/lib/embed/u3Segments.ts'), out)
console.log(`u3Segments.ts: ${base.length} Segmente, ${Object.keys(glyphs).length} Zeichen, ${out.length} Bytes`)
