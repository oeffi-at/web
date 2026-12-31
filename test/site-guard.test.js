// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Wächter (Plan „Mehrere Städte“, T10): Adressen und Seitenname stehen nur im
// Städte-Verzeichnis (src/lib/site/cities.ts). Eine neue feste Adresse an
// anderer Stelle würde nach dem Umzug auf öffi.at/<stadt> falsch bleiben.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const FIXED = /wien\.öffi\.at|wien\.xn--ffi-rna\.at/

/** Datei → höchste erlaubte Zahl an Zeilen mit fester Adresse, mit Grund.
    @type {Record<string, number>} */
const ALLOWED = {
  'src/lib/components/help/HelpArticleBody.svelte': 1, // Kommentar zur Adresse in der Google-Quellenauswahl
  'src/lib/site/cities.ts': 3, // das Verzeichnis selbst
  'src/lib/settingsTransfer.ts': 1, // Formatkennung alter Sicherungen, muss lesbar bleiben
  'src/lib/changelog.ts': 2, // Neuerungen-Karte zum Umzug nennt die frühere Adresse (de, en)
  'src/lib/api/client.ts': 1, // Kommentar zur alten API-Adresse
  'server.js': 2, // Kommentar zur Weiterleitung zwischen den Adressen
  'server/umzug-page.js': 2, // Kommentar: wozu die Übergabeseite da ist
  'src/lib/site/handover.ts': 1, // Kommentar
  'src/lib/site/handoverClient.ts': 1, // Kommentar
  'server/site.js': 5, // frühere Adresse je Stadt und ihre Weiterleitung auf öffi.at/<stadt>
}

/** @param {string} dir @returns {Generator<string>} */
function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(full)
    else if (/\.(ts|js|svelte|svx|html)$/.test(entry.name)) yield full
  }
}

test('feste Adressen (wien.öffi.at) stehen nur im Städte-Verzeichnis und in begründeten Ausnahmen', () => {
  /** @type {Record<string, number>} */
  const found = {}
  for (const file of [...files(join(root, 'src')), ...files(join(root, 'server')), join(root, 'server.js')]) {
    const count = readFileSync(file, 'utf8').split('\n').filter((line) => FIXED.test(line)).length
    if (count > 0) found[relative(root, file).replaceAll('\\', '/')] = count
  }
  for (const [file, count] of Object.entries(found)) {
    assert.ok(count <= (ALLOWED[file] ?? 0), `${file}: ${count} Zeile(n) mit fester Adresse, erlaubt ${ALLOWED[file] ?? 0}. Adresse über SITE/canonicalUrl aus #lib/site beziehen.`)
  }
})

test('stadtbezogene Routen liegen unter [city=city], allgemeine nicht', async () => {
  const { CITY_SECTIONS } = await import('../src/lib/site/paths.ts')
  const cityDirs = readdirSync(join(root, 'src/routes/[city=city]')).filter((name) => !name.startsWith('(') && !name.startsWith('+'))
  assert.deepEqual(cityDirs.sort(), [...CITY_SECTIONS].filter(Boolean).sort())
  const general = readdirSync(join(root, 'src/routes/(site)'))
  for (const section of CITY_SECTIONS) if (section) assert.ok(!general.includes(section), `${section} gehört unter [city=city]`)
})
