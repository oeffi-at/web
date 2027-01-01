// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Erzeugt aus den Design-Tokens (design/tokens/*.json) die Dateien der Website und der App:
 * - src/routes/tokens.css: CSS-Variablen für hell (`:root`) und dunkel (`.dark`)
 * - src/lib/tokens.ts: Linienfarben und dunkle Farben für Code ohne CSS (Badges, Karte, Share-Bilder)
 * - design/android/OeffiTokens.kt: Theme für die Android-App (scripts/tokens-kotlin.mjs)
 *
 * Usage: pnpm tokens          schreibt alle Dateien
 *        pnpm tokens --check  meldet nur, ob sie veraltet sind
 *
 * Werte werden unverändert übernommen, Verweise wie `{color.background}`
 * werden zu `var(--background)`.
 */
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import StyleDictionary from 'style-dictionary'
import { kotlinFile } from './tokens-kotlin.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const source = (/** @type {string} */ name) => path.join(root, 'design/tokens', name)

/** color.background → --background, line.night-text → --line-night-text, shape.radius → --radius
 * @param {string[]} tokenPath */
const cssName = ([group, ...rest]) => `--${(group === 'color' || group === 'shape' ? rest : [group, ...rest]).join('-')}`

/** @param {unknown} value */
function cssValue(value) {
  if (Array.isArray(value)) return value.map((v) => (/\s/.test(v) ? `'${v}'` : v)).join(', ')
  return String(value).replace(/\{([^}]+)\}/g, (_, ref) => `var(${cssName(ref.split('.'))})`)
}

/** @param {string[]} files */
export async function load(files) {
  const sd = new StyleDictionary({ source: files.map(source), platforms: { web: { transforms: [] } } })
  // Style Dictionary prüft hier auch, ob jeder Verweis ein Ziel hat.
  return (await sd.getPlatformTokens('web')).allTokens
}

/** @typedef {Awaited<ReturnType<typeof load>>[number]} Token */

/** @param {string} selector @param {Token[]} tokens */
const cssBlock = (selector, tokens) =>
  `${selector} {\n${tokens
    .map((t) => `${t.$description ? `\t/* ${t.$description} */\n` : ''}\t${cssName(t.path)}: ${cssValue(t.original.$value)};\n`)
    .join('')}}\n`

/** Nur Textwerte: Listen (z. B. Schriften) und Objekte brechen ab, statt falsch in der Datei zu landen. @param {unknown} value */
const tsString = (value) => {
  if (typeof value !== 'string') throw new TypeError(`Token-Wert ist kein Text: ${JSON.stringify(value)}`)
  return `'${value.replace(/[\\']/g, '\\$&')}'`
}

/** @param {string} name @param {Token[]} tokens */
const tsObject = (name, tokens) =>
  `export const ${name} = {\n${tokens.map((t) => `  ${tsString(t.path.slice(1).join('-'))}: ${tsString(t.$value)},\n`).join('')}} as const\n`

const HEADER = 'Erzeugt aus design/tokens/ mit `pnpm tokens`. Nicht von Hand ändern.'
const LICENSE = ['SPDX-FileCopyrightText: 2026 Klaus Kirnbauer', 'SPDX-License-Identifier: AGPL-3.0-only']

/** @returns {Promise<Record<string, string>>} Pfad ab Repository → Inhalt */
export async function buildTokens() {
  const light = await load(['base.json', 'color.light.json'])
  const dark = await load(['color.dark.json'])
  // Die App hat eigene Farben und Maße (design/tokens/app), die Website folgt später.
  const app = ['base.json', 'app/scale.json', 'material.json']
  const group = (/** @type {Token[]} */ tokens, /** @type {string} */ name) => tokens.filter((t) => t.path[0] === name)
  return {
    'src/routes/tokens.css': `/*\n * ${LICENSE.join('\n * ')}\n *\n * ${HEADER}\n */\n\n${cssBlock(':root', light.filter((t) => t.path[0] !== 'line'))}\n${cssBlock('.dark', dark)}`,
    'src/lib/tokens.ts': `// ${LICENSE.join('\n// ')}\n\n// ${HEADER}\n\n${tsObject('LINE', group(light, 'line'))}\n${tsObject('DARK', group(dark, 'color'))}`,
    'design/android/OeffiTokens.kt': kotlinFile({
      light: await load([...app, 'app/color.light.json']),
      dark: await load([...app, 'app/color.dark.json']),
      header: `// ${LICENSE.join('\n// ')}\n\n// ${HEADER}\n`,
    }),
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  for (const [file, content] of Object.entries(await buildTokens())) {
    const target = path.join(root, file)
    if (!check) await writeFile(target, content)
    else if ((await readFile(target, 'utf-8').catch(() => '')) !== content) {
      console.error(`${file} ist veraltet, bitte \`pnpm tokens\` ausführen.`)
      process.exitCode = 1
    }
  }
}
