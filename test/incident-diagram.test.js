// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

// Feinschliff des Liniendiagramms für die
// Störungsdetailseite — showTransfers-Prop (Umsteigebadges sind dort
// Rauschen), und die Windowing-Regression aus Phase 3/4: singleVariantDirection
// trägt die VOLLE, unangetastete Variante — ohne `focusStationIds` an
// LineRouteDiagram würde das komplette Liniennetz statt eines Ausschnitts
// gerendert.
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const LINE_DIR = fileURLToPath(new URL('../src/lib/components/line', import.meta.url))
const PAGE_PATH = fileURLToPath(
  new URL('../src/routes/[city=city]/stoerung/[id]/+page.svelte', import.meta.url),
)

const diagramSrc = readFileSync(`${LINE_DIR}/LineRouteDiagram.svelte`, 'utf-8')
const desktopTrackSrc = readFileSync(`${LINE_DIR}/LineRouteDesktopTrack.svelte`, 'utf-8')
const mobileStopSrc = readFileSync(`${LINE_DIR}/LineRouteStop.svelte`, 'utf-8')
const pageSrc = readFileSync(PAGE_PATH, 'utf-8')

test('showTransfers ist ein Prop auf allen drei Diagramm-Komponenten', () => {
  for (const src of [diagramSrc, desktopTrackSrc, mobileStopSrc]) {
    assert.match(src, /showTransfers\??:\s*boolean/, 'showTransfers muss deklariert sein')
  }
})

test('showTransfers defaultet auf true (Verhalten auf /linie/[slug] bleibt unverändert)', () => {
  for (const src of [diagramSrc, desktopTrackSrc, mobileStopSrc]) {
    assert.match(src, /showTransfers = true/)
  }
})

test('LineRouteDiagram reicht showTransfers an beide Kind-Komponenten durch', () => {
  assert.match(diagramSrc, /<LineRouteStop[^>]*\{showTransfers\}/s)
  assert.match(diagramSrc, /<LineRouteDesktopTrack[^>]*\{showTransfers\}/s)
})

test('terminusStationIds wird weiterhin aus der vollen Variante berechnet, nicht aus dem Fenster', () => {
  // terminusIdsFor(variant.stops) — nicht terminusIdsFor(visibleStops) — sonst
  // würde ein Fokusfenster-Rand fälschlich als Linienende markiert.
  assert.match(diagramSrc, /terminusStationIds=\{terminusIdsFor\(variant\.stops\)\}/)
  assert.doesNotMatch(diagramSrc, /terminusIdsFor\(visibleStops\)/)
})

test('Störungsdetailseite setzt focusStationIds auf beiden LineRouteDiagram-Aufrufen (Windowing-Regression)', () => {
  // singleVariantDirection trägt die volle, unangetastete Variante
  // (incidentRoute.ts) — ohne focusStationIds würde die komplette Route
  // gerendert statt eines Ausschnitts um die betroffenen Stationen.
  const occurrences = [...pageSrc.matchAll(/<LineRouteDiagram/g)]
  assert.equal(occurrences.length, 2, 'erwartet genau zwei LineRouteDiagram-Aufrufe (mobile + desktop)')
  const diagramBlocks = pageSrc.split('<LineRouteDiagram').slice(1)
  for (const block of diagramBlocks) {
    const propsChunk = block.slice(0, block.indexOf('/>'))
    assert.match(propsChunk, /focusStationIds=\{highlightIds\}/)
    assert.match(propsChunk, /showTransfers=\{false\}/)
  }
})

test('nur der Desktop-Aufruf bekommt eine engere slotWidth (Mobile hat kein Slot-Raster)', () => {
  const diagramBlocks = pageSrc.split('<LineRouteDiagram').slice(1)
  const withSlotWidth = diagramBlocks.filter((b) => /slotWidth=/.test(b.slice(0, b.indexOf('/>'))))
  assert.equal(withSlotWidth.length, 1)
})
