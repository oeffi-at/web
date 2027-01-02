// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// verhindert den Rückfall auf den direktionalen
// Vorfilter, der auf der Störungsdetailseite bereits denselben Fehler
// verursacht hatte (Phase 3: "3 betroffene Haltestellen im Text, nur 1
// Marker im Diagramm") — hier auf der Linienseite dieselbe Fehlerklasse,
// nur über mehrere gleichzeitig aktive Störungen aggregiert.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const PAGE_PATH = fileURLToPath(
  new URL('../src/routes/[city=city]/linie/[slug]/+page.svelte', import.meta.url),
)
const src = readFileSync(PAGE_PATH, 'utf-8')

test('die Linienseite nutzt incidentRoute.ts (dieselbe Engine wie die Störungsdetailseite)', () => {
  assert.match(src, /from '#lib\/incidentRoute\.js'/)
  assert.match(src, /resolveIncidentRoute\(/)
  assert.match(src, /preferDirectionCode:\s*selectedDirection\.code/)
})

test('der alte direktionale Vorfilter ist nicht zurückgekehrt', () => {
  for (const name of ['affectedDirectionsByStation', 'dirs.has(direction.code)']) {
    assert.doesNotMatch(src, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `${name} darf nicht wieder auftauchen`)
  }
})

test('eine Störung trägt nur bei, wenn preferDirectionCode tatsächlich griff (rendering.directionCode-Abgleich)', () => {
  // Sonst würde eine Störung, deren Stationen für eine ANDERE Richtung besser
  // aufgelöst wurden, hier trotzdem mit hineingenommen — exakt das alte
  // "beide Panels markieren, nur weil beide bedient werden"-Problem.
  assert.match(src, /res\.rendering\?\.directionCode\s*!==\s*selectedDirection\.code/)
})

test('das Diagramm nutzt die neue Auflösung, auf allen Breiten dasselbe', () => {
  const occurrences = [...src.matchAll(/affectedStationIds=\{affectedStationIdsForSelectedDirection\}/g)]
  assert.equal(occurrences.length, 1)
  assert.equal([...src.matchAll(/<LineRouteDiagram/g)].length, 1)
})

test('Diagramm-Panel-Kopfzeile nennt nur die Richtung, keine erfundene "Letzte Aktualisierung"', () => {
  // Prüft die tatsächliche t()-Aufrufstelle, nicht den gesamten Dateitext —
  // erklärende Kommentare (HTML- wie JS-Kommentare) dürfen den Begriff
  // "Letzte Aktualisierung" selbst nennen, ohne dass das ein Fund ist.
  const headingCall = src.match(/t\('line\.diagramHeading',\s*\{([^}]*)\}\)/)
  assert.ok(headingCall, 'diagramHeading-Aufruf nicht gefunden')
  assert.doesNotMatch(headingCall[1], /time|updated|aktualisiert/i, 'diagramHeading darf keinen Zeitstempel-Parameter bekommen')
})

test('$effect-Reset der Richtung bei Linienwechsel und lineColor() bleiben unangetastet', () => {
  assert.match(src, /selectedDirectionCode = route\.directions\[0\]\?\.code/)
  // Prüft die tatsächliche Zuweisung, nicht den gesamten Dateitext — der
  // erklärende Kopfkommentar nennt "route.line.color" selbst, genau um zu
  // begründen, warum es NICHT die Quelle ist.
  assert.match(src, /const lineColor = \$derived\(resolveLineColor\(lineName\)\)/)
})

test('die Kontextkarte zeichnet den Verlauf aus den bereits geladenen Routendaten (kein Netz-Abruf)', () => {
  assert.match(src, /<ContextMapCard/)
  assert.match(src, /const mapSegments = \$derived\.by/)
  assert.doesNotMatch(src, /fetchMapData|MapDataResponse|ContextMap\b/)
})

test('Linienseite: Störungsabschnitte in der Karte wie im Diagramm, Störungsliste mit Beschreibung', () => {
  const page = readFileSync(fileURLToPath(new URL('../src/routes/[city=city]/linie/[slug]/+page.svelte', import.meta.url)), 'utf-8')
  assert.match(page, /affectedIds: affectedStationIdsForSelectedDirection/)
  assert.match(page, /badges: false/)
  // Beschreibung aus derselben lokalisierten Ansicht wie der Titel (ADR-0034).
  assert.match(page, /\bwithDescription\b/)
  assert.match(page, /stationLabel=\{stationLabel\(d\)\}/)
})

test('„keine akute Störung“ steht nur da, wenn der Abruf geklappt hat', () => {
  assert.match(src, /\{#if data\.disruptionsLoaded && acuteDisruptions\.length === 0\}/)
  const load = readFileSync(fileURLToPath(new URL('../src/routes/[city=city]/linie/[slug]/+page.ts', import.meta.url)), 'utf-8')
  assert.match(load, /await fetchLineDisruptions\(route\.line\.name\)\)\s*disruptionsLoaded = true/)
})
