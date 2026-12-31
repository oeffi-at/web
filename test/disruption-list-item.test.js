// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Redesign V2: jede sichtbare Störungszeile muss mit genau einer Interaktion
// zu /stoerung/{id} führen (kein Accordion, kein zweiter Klick auf eine
// ID-Pill). Statt eines vollen Komponenten-Renderers (den dieses Projekt
// bewusst nicht einsetzt, siehe package.json) prüft dieser Test die
// tatsächliche Svelte-AST (parse() aus svelte/compiler) von
// DisruptionListItem.svelte: das Wurzelelement muss ein echtes <a>-Element
// mit href="/stoerung/{d.id}" sein — nicht nur irgendein Link irgendwo im
// Markup, und nicht ein <div>/<button>, das einen Link erst nach dem
// Aufklappen freigibt.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'svelte/compiler'

const COMPONENTS_DIR = fileURLToPath(new URL('../src/lib/components', import.meta.url))
const ROUTES_DIR = fileURLToPath(new URL('../src/routes', import.meta.url))

/** @param {string} relPath */
function parseComponent(relPath) {
  const src = readFileSync(`${COMPONENTS_DIR}/${relPath}`, 'utf-8')
  return { src, ast: parse(src, { modern: true }) }
}

/** @param {any} ast */
function rootElement(ast) {
  return ast.fragment.nodes.find((/** @type {any} */ n) => n.type === 'RegularElement')
}

/**
 * @param {any} el
 * @param {string} name
 */
function attr(el, name) {
  return el.attributes.find((/** @type {any} */ a) => a.type === 'Attribute' && a.name === name)
}

/** Rekonstruiert `href="a{expr}b{expr2}"` als vereinfachten String wie
    "/stoerung/" + "d.id" — reicht, um die Zielroute zu erkennen, ohne den
    vollen Ausdrucksbaum nachzubilden.
    @param {any} hrefAttr */
function hrefSignature(hrefAttr) {
  return hrefAttr.value
    .map((/** @type {any} */ part) =>
      part.type === 'Text'
        ? part.data
        : `{${part.expression.type === 'MemberExpression'
            ? `${part.expression.object.name}.${part.expression.property.name}`
            : part.expression.type}}`
    )
    .join('')
}

test('DisruptionListItem: root element is a real <a> to /stoerung/{d.id}', () => {
  const { ast, src } = parseComponent('DisruptionListItem.svelte')
  const el = rootElement(ast)
  assert.equal(el?.name, 'a', 'root element should be <a>, not a wrapper div/button (no accordion trigger)')

  const href = attr(el, 'href')
  assert.ok(href, '<a> must have an href attribute')
  // Der Link läuft über cityHref (Stadt im Pfad, #lib/site/current.ts).
  const call = href.value.expression ?? href.value[0]?.expression
  assert.equal(call?.callee?.name, 'cityHref')
  assert.equal(src.slice(call.arguments[0].start, call.arguments[0].end), '`/stoerung/${d.id}`')
})

test('DisruptionListItem: no separate ID-link/badge hidden behind a second click', () => {
  const { src } = parseComponent('DisruptionListItem.svelte')
  // Ein zweites <a href="/stoerung/...">, das erst in aufgeklapptem Inhalt
  // sichtbar würde, gäbe es hier als zweites Vorkommen des Patterns.
  const occurrences = [...src.matchAll(/`\/stoerung\//g)]
  assert.equal(occurrences.length, 1, 'expected exactly one link to /stoerung/{id} — no second, hidden access path')
})

for (const [label, routePath] of [
  ['Startseite', '[city=city]/(app)/+page.svelte'],
  ['Archiv', '[city=city]/archiv/+page.svelte'],
]) {
  test(`${label}: renders disruptions via DisruptionListItem, not an Accordion`, () => {
    const src = readFileSync(`${ROUTES_DIR}/${routePath}`, 'utf-8')
    assert.match(src, /DisruptionListItem/, `${label} should render disruption rows via DisruptionListItem`)
    assert.doesNotMatch(src, /ui\/accordion/, `${label} must not use the old Accordion-based navigation`)
  })
}
