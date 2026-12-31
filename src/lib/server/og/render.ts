// SPDX-FileCopyrightText: 2026 Klaus Kirnbauer
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Rendert Share-Bilder (card.ts) zu PNG: satori → SVG → resvg-wasm → PNG.
 *
 * Bewusst die WASM-Variante von resvg statt des nativen Bindings: Das
 * Release (release.yml) baut node_modules auf dem CI-Runner; eine WASM-Datei
 * ist plattformunabhängig, ein natives Binding müsste zur Zielmaschine passen.
 *
 * Schriften (Inter, OFL 1.1, statische WOFF-Schnitte — satori kann weder
 * WOFF2 noch Variable Fonts) und die Wortmarke stecken per `?inline`/`?raw`
 * im Server-Bundle; zur Laufzeit wird nur die resvg-WASM-Datei aus den
 * Produktions-node_modules gelesen.
 */
import satori from 'satori'
import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff?inline'
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff?inline'
import logoSvg from '#lib/assets/logo-wordmark-dark.svg?raw'
import { OG_HEIGHT, OG_WIDTH, type OgNode } from './card.js'

/** `data:…;base64,…` → Bytes. */
function dataUriBytes(uri: string): Buffer {
  return Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')
}

export const OG_LOGO = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}`

const FONTS = [
  { name: 'Inter', data: dataUriBytes(inter400), weight: 400 as const, style: 'normal' as const },
  { name: 'Inter', data: dataUriBytes(inter700), weight: 700 as const, style: 'normal' as const },
]

let wasmReady: Promise<void> | null = null
function ensureWasm(): Promise<void> {
  wasmReady ??= (async () => {
    const require = createRequire(import.meta.url)
    await initWasm(await readFile(require.resolve('@resvg/resvg-wasm/index_bg.wasm')))
  })().catch((cause) => {
    // Nächster Aufruf versucht es erneut, statt dauerhaft am Fehler zu hängen.
    wasmReady = null
    throw cause
  })
  return wasmReady
}

export async function renderOgPng(node: OgNode): Promise<Uint8Array> {
  await ensureWasm()
  // satori erwartet ein React-Element; OgNode hat genau dessen Form.
  const svg = await satori(node as unknown as Parameters<typeof satori>[0], { width: OG_WIDTH, height: OG_HEIGHT, fonts: FONTS })
  return new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng()
}
