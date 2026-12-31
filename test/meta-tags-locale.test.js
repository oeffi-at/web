// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Issue #88: Google zeigte englische Seitentitel. Der Server rendert de-AT,
// aber initLocale() schaltet im Browser per navigator.language auf Englisch —
// auch beim Googlebot, der JavaScript mit en-US rendert. Titel, Description
// und Open Graph müssen deshalb über tMeta() (immer Deutsch) statt über das
// reaktive t() entstehen. Dieser Test prüft die Quelltexte aller Seiten, die
// <MetaTags> einbinden.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

/** @param {string} dir @returns {string[]} */
function svelteFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return svelteFiles(path)
    return entry.name.endsWith('.svelte') ? [path] : []
  })
}

const pages = svelteFiles(join(root, 'src/routes'))
  .map((path) => ({ path, source: readFileSync(path, 'utf8') }))
  .filter(({ source }) => source.includes('<MetaTags'))

test('es gibt Seiten mit <MetaTags>', () => {
  assert.ok(pages.length > 0)
})

for (const { path, source } of pages) {
  test(`${path.slice(root.length)}: <MetaTags> übersetzt nicht mit t()`, () => {
    // Erfasst nur selbstschließende <MetaTags … />. Jedes andere Vorkommen
    // (mit Children, ohne />) lässt den Test laut scheitern statt still
    // durchzulaufen.
    const blocks = [...source.matchAll(/<MetaTags[\s\S]*?\/>/g)].map(([block]) => block)
    assert.equal(blocks.length, source.match(/<MetaTags\b/g)?.length, 'jedes <MetaTags> muss selbstschließend sein')
    for (const block of blocks) {
      assert.doesNotMatch(block, /\bt\(/, block)
    }
    // Abgeleitete Meta-Werte, die als Prop übergeben werden: nur das Muster
    // `const meta… = …` (z. B. metaTitle auf /linie/[slug]). Andere Namen
    // (let, ogTitle …) deckt dieser Test nicht ab.
    for (const [line] of source.matchAll(/const meta\w*\s*=.*$/gm)) {
      assert.doesNotMatch(line, /\bt\(/, line)
    }
  })
}

test('MetaTags.svelte nutzt kein t()', () => {
  const source = readFileSync(join(root, 'src/lib/components/MetaTags.svelte'), 'utf8')
  assert.doesNotMatch(source, /\bt\(/)
})
